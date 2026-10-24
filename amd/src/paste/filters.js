// This file is part of Moodle - http://moodle.org/
//
// Moodle is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.
//
// Moodle is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
// GNU General Public License for more details.
//
// You should have received a copy of the GNU General Public License
// along with Moodle.  If not, see <http://www.gnu.org/licenses/>.

/**
 * DOM filters over pasted Office HTML, in the shape of Gutenberg's raw-handling filters.
 *
 * Each filter is a function of one node and its document, run over the whole tree deepest node first
 * (deepFilter()), mutating it in place. The traversal and the filters marked "Adapted from" follow
 * WordPress/gutenberg `packages/blocks/src/api/raw-handling/` at commit
 * f6becc15d4e81fe749ce0188139715d0896d8a10 (GPL-2.0-or-later); each says which file and what changed.
 * Gutenberg's list converter, run on this plugin's Word fixtures, merged adjacent lists, turned a list
 * starting at 3 into bullets and joined items across a skipped level into one; msListConverter() below
 * keeps its pointer walk and adds what fixed those. See docs/PLAN-paste.md, D1 and D13.
 *
 * @module     local_ivblocks/paste/filters
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import {styleOf} from 'local_ivblocks/paste/styles';

/**
 * Run filters over a node list, children before their parent, skipping nodes an earlier filter removed.
 *
 * Adapted from utils.ts, deepFilterNodeList(): the same order and the same check that a node is still
 * in the document; each filter also gets the conversion context.
 *
 * @param {NodeList|Node[]} nodes The nodes.
 * @param {Function[]} filters (node, doc, context) => void.
 * @param {Document} doc The document the nodes belong to.
 * @param {Object} context The conversion context.
 */
export const deepFilter = (nodes, filters, doc, context) => {
    Array.from(nodes).forEach((node) => {
        deepFilter(node.childNodes, filters, doc, context);
        filters.forEach((filter) => {
            if (doc.contains(node)) {
                filter(node, doc, context);
            }
        });
    });
};

/**
 * Remove script, style and document metadata.
 *
 * Adapted from head-remover.ts: Word's clipboard also carries meta, link, title and its xml islands.
 *
 * @param {Node} node The node.
 */
export const headRemover = (node) => {
    if (/^(SCRIPT|NOSCRIPT|TEMPLATE|STYLE|META|LINK|TITLE|XML)$/.test(node.nodeName)) {
        node.remove();
    }
};

/**
 * Remove HTML comments: Word's conditional comments (`<!--[if ...]>`) and the fragment markers.
 *
 * Adapted from comment-remover.ts, unchanged.
 *
 * @param {Node} node The node.
 */
export const commentRemover = (node) => {
    if (node.nodeType === Node.COMMENT_NODE) {
        node.remove();
    }
};

/**
 * Whether an element is one of Word's `mso-list:Ignore` spans, the marker Word types before a list item.
 *
 * Adapted from ms-list-ignore.ts, which removes the element; here the test alone, since a numbered
 * heading keeps its marker as text.
 *
 * @param {Node} node The node.
 * @returns {boolean}
 */
const isListMarker = (node) => node.nodeType === Node.ELEMENT_NODE && styleOf(node)['mso-list'] === 'ignore';

/**
 * The marker text of a list paragraph, and the paragraph without it.
 *
 * @param {Element} element The paragraph.
 * @returns {string} The marker, white space collapsed ("1.", "a)", "·").
 */
const takeMarker = (element) => {
    let marker = '';
    Array.from(element.querySelectorAll('*')).filter(isListMarker).forEach((span) => {
        if (span.isConnected) {
            marker += span.textContent;
            span.remove();
        }
    });
    return marker.replace(/\s+/g, ' ').trim();
};

/**
 * A numbered heading keeps its number as text (D5): its marker span becomes "1. ".
 *
 * @param {Node} node The node.
 * @param {Document} doc The document.
 */
export const headingMarker = (node, doc) => {
    if (/^H[1-6]$/.test(node.nodeName) || /\bMsoTitle\b/.test(node.getAttribute ? node.getAttribute('class') || '' : '')) {
        const marker = takeMarker(node);
        if (marker) {
            node.prepend(doc.createTextNode(`${marker} `));
        }
    }
};

/**
 * Roman numeral value, or 0 when the text is not one.
 *
 * @param {string} text The numeral.
 * @returns {number}
 */
const romanValue = (text) => {
    const values = {i: 1, v: 5, x: 10, l: 50, c: 100, d: 500, m: 1000};
    const letters = text.toLowerCase().split('');
    if (!letters.length || !letters.every((letter) => values[letter])) {
        return 0;
    }
    return letters.reduce((sum, letter, i) => {
        const value = values[letter];
        return values[letters[i + 1]] > value ? sum - value : sum + value;
    }, 0);
};

/**
 * The counter type a typed list marker shows, or null for a bullet.
 *
 * A single letter that is also a roman numeral is read as a letter, except i and I, which start
 * roman lists far more often than they stand ninth in a lettered one.
 *
 * @param {string} marker The marker text ("1.", "c)", "iv.", "·").
 * @returns {string|null}
 */
const markerType = (marker) => {
    const token = marker.split(' ')[0] || '';
    if (/^\d+[.)]?$/.test(token)) {
        return 'numeric';
    }
    const letters = /^([a-z]+)[.)]$/i.exec(token);
    if (!letters) {
        return null;
    }
    const upper = letters[1] === letters[1].toUpperCase();
    if ((letters[1].length > 1 || /^i$/i.test(letters[1])) && romanValue(letters[1])) {
        return upper ? 'upper-roman' : 'lower-roman';
    }
    if (letters[1].length === 1) {
        return upper ? 'upper-alpha' : 'lower-alpha';
    }
    return null;
};

/**
 * The number a typed marker shows, read as the list's counter type: "c." is 3 in a lettered list and
 * 100 in a roman one.
 *
 * @param {string} marker The marker text.
 * @param {string} type The counter type.
 * @returns {number} The number, or 0 when the marker shows none.
 */
const markerNumber = (marker, type) => {
    const token = (marker.split(' ')[0] || '').replace(/[.)]$/, '');
    if (/^\d+$/.test(token)) {
        return Number(token);
    }
    if (type.endsWith('roman')) {
        return romanValue(token);
    }
    if (type.endsWith('alpha') && /^[a-z]+$/i.test(token)) {
        return token.toLowerCase().split('').reduce((sum, letter) => sum * 26 + letter.charCodeAt(0) - 96, 0);
    }
    return 0;
};

/** @type {Object} The `type` attribute of an `ol`, per counter type. */
const TYPE_ATTRIBUTES = {'numeric': '1', 'lower-alpha': 'a', 'upper-alpha': 'A', 'lower-roman': 'i', 'upper-roman': 'I'};

/**
 * A list element for one Word list level: an `ol` with its type and start, or a `ul`.
 *
 * The level's kind comes from the payload's `@list` rule or, without one, from the typed marker; the
 * start from the marker, so a list Word continues after a paragraph keeps its numbering.
 *
 * @param {Document} doc The document.
 * @param {Object|undefined} definition The level's {type, start} from the style sheet.
 * @param {string} marker The first item's marker.
 * @returns {HTMLElement}
 */
const listElement = (doc, definition, marker) => {
    const type = definition ? definition.type : markerType(marker);
    if (!type) {
        return doc.createElement('ul');
    }
    const list = doc.createElement('ol');
    list.setAttribute('type', TYPE_ATTRIBUTES[type]);
    const start = markerNumber(marker, type) || (definition && definition.start) || 1;
    if (start !== 1) {
        list.setAttribute('start', String(start));
    }
    return list;
};

/** @type {WeakMap<Element, Object>} Per list made from Word paragraphs: its Word list id and its open levels. */
const wordLists = new WeakMap();

/**
 * Turn Word's list paragraphs (`<p style="mso-list:l0 level2 lfo1">`) into nested `ul`/`ol` (D6).
 *
 * Adapted from ms-list-converter.ts: a list paragraph joins the list right before it or starts one, and
 * its level decides how deep it goes. Changed: a paragraph of another Word list (another `lN`) starts a
 * new list instead of joining the one before; the list kind, counter type and start number come from the
 * `@list` rule or the marker instead of the first character of the text, which read "3." as a bullet;
 * levels are kept on a stack, so an item that skips a level nests one level down instead of joining the
 * previous item's text; and a `MsoListParagraph` without `mso-list` right after the list (Shift+Enter, an
 * indented continuation) joins the last item after a line break.
 *
 * @param {Node} node The node.
 * @param {Document} doc The document.
 * @param {Object} context The conversion context: lists, Word's list definitions.
 */
export const msListConverter = (node, doc, context) => {
    if (node.nodeName !== 'P') {
        return;
    }
    const previous = node.previousElementSibling;
    const state = previous && wordLists.get(previous);
    const match = /^(l\d+)\s+level(\d+)/.exec(styleOf(node)['mso-list'] || '');
    if (!match) {
        if (state && /\bMsoListParagraph/.test(node.getAttribute('class') || '')) {
            const item = state.stack[state.stack.length - 1].list.lastElementChild;
            if (item && node.textContent.trim() !== '') {
                item.append(doc.createElement('br'), ...node.childNodes);
            }
            node.remove();
        }
        return;
    }
    const id = match[1];
    const level = Number(match[2]);
    const definitions = context.lists[id] || {};
    const marker = takeMarker(node);
    let current = state && state.id === id ? state : null;
    if (!current) {
        const list = listElement(doc, definitions[level], marker);
        node.before(list);
        current = {id, stack: [{level, list}]};
        wordLists.set(list, current);
    }
    const stack = current.stack;
    while (stack.length > 1 && stack[stack.length - 1].level > level) {
        stack.pop();
    }
    let top = stack[stack.length - 1];
    if (level > top.level && top.list.lastElementChild) {
        const nested = listElement(doc, definitions[level], marker);
        top.list.lastElementChild.append(nested);
        top = {level, list: nested};
        stack.push(top);
    }
    const item = doc.createElement('li');
    item.append(...node.childNodes);
    top.list.append(item);
    node.remove();
};

/**
 * Take Word's comments, footnotes and endnotes out of the content (D8). Comments go entirely; a note
 * reference becomes its label as text ("[1]") and the notes follow the content after a rule. Tracked
 * changes read as accepted (Q6): deletions go, insertions stay.
 *
 * Runs once on the body, before the deep filters, since the note list must move as a whole.
 *
 * @param {HTMLElement} body The payload's body.
 */
export const wordNotes = (body) => {
    const doc = body.ownerDocument;
    const notes = [];
    Array.from(body.querySelectorAll('[style]')).forEach((element) => {
        if (!element.isConnected) {
            return;
        }
        const style = styleOf(element);
        const kind = style['mso-element'] || '';
        if (kind === 'comment-list') {
            element.remove();
        } else if (kind === 'footnote-list' || kind === 'endnote-list') {
            notes.push(...Array.from(element.querySelectorAll('[style]'))
                .filter((note) => /^(footnote|endnote)$/.test(styleOf(note)['mso-element'] || '')));
            element.remove();
        } else if (style['mso-comment-reference'] !== undefined) {
            element.replaceWith(...element.childNodes);
        } else if (style['mso-footnote-id'] !== undefined || style['mso-endnote-id'] !== undefined) {
            element.replaceWith(doc.createTextNode(element.textContent.trim()));
        }
    });
    body.querySelectorAll('.MsoCommentReference, .msocomoff, .msocomtxt, a[href^="#_msocom"], del, .msoDel')
        .forEach((element) => element.remove());
    if (notes.length) {
        body.append(doc.createElement('hr'), ...notes);
    }
};

/**
 * A picture's hex as a data URI.
 *
 * @param {Object} picture {type, hex} from rtfPictures().
 * @returns {string}
 */
const dataUri = (picture) => {
    let binary = '';
    for (let i = 0; i + 1 < picture.hex.length; i += 2) {
        binary += String.fromCharCode(parseInt(picture.hex.substr(i, 2), 16));
    }
    return `data:${picture.type};base64,${window.btoa(binary)}`;
};

/**
 * Give Word's images a source a page can read, or remove them (D10).
 *
 * Adapted from image-corrector.ts, which empties a `file:` source and drops one-pixel trackers. Changed:
 * a `file:` image takes the matching picture of the clipboard's RTF as a data URI (context.pictures, in
 * document order, used only when the counts match); one that has none is removed and counted. Data and
 * blob sources stay as they are, for the editor to upload; Word for the Mac's location-as-alt is dropped.
 *
 * @param {Node} node The node.
 * @param {Document} doc The document.
 * @param {Object} context The conversion context: pictures, fileImages (the count of `file:` images),
 *     fileIndex, notices.
 */
export const imageCorrector = (node, doc, context) => {
    if (node.nodeName !== 'IMG') {
        return;
    }
    // A picture bullet sits in the list marker, which the list converter drops with the marker.
    for (let parent = node.parentElement; parent; parent = parent.parentElement) {
        if (isListMarker(parent)) {
            return;
        }
    }
    if (node.getAttribute('width') === '1' || node.getAttribute('height') === '1') {
        node.remove();
        return;
    }
    const alt = (node.getAttribute('alt') || '').replace(/\s+/g, ' ').trim();
    if (/^(https?|file|blob):|^[a-z]:\\/i.test(alt)) {
        node.removeAttribute('alt');
    }
    const src = (node.getAttribute('src') || '').trim();
    if (!/^file:/i.test(src)) {
        return;
    }
    const picture = context.pictures.length === context.fileImages ? context.pictures[context.fileIndex] : null;
    context.fileIndex++;
    if (picture && picture.type) {
        node.setAttribute('src', dataUri(picture));
    } else {
        context.notices.imagesSkipped++;
        node.remove();
    }
};
