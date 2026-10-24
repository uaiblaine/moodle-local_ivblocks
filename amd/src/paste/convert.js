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
 * Pasted Word and Excel HTML as Editor.js block data.
 *
 * The payload is parsed with DOMParser, which runs no script and loads no image, and read, never
 * copied: every block below is built from text and the few kept formats (local_ivblocks/paste/inline).
 * Word's list paragraphs become List blocks, its tables and Excel's ranges Table blocks, its headings
 * Header blocks one level down, its quote styles Quote blocks; comments, bookmarks and Word's private
 * markup go. The rules and why are in docs/PLAN-paste.md, D4 to D10. The server cleans every field
 * again (document::normalise()), so this is about fidelity, not safety.
 *
 * @module     local_ivblocks/paste/convert
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import {readStyleSheets, styleOf} from 'local_ivblocks/paste/styles';
import {BLOCKS, SKIPPED, escapeHtml, inlineParts} from 'local_ivblocks/paste/inline';
import {tableBlocks} from 'local_ivblocks/paste/table';
import {rtfPictures} from 'local_ivblocks/paste/rtf';

/** @type {number} List nesting kept, as document::LIST_MAX_DEPTH and the List tool's maxLevel. */
const LIST_MAX_DEPTH = 3;

/** @type {number} Items of one list block, as document::LIST_MAX_ITEMS. */
const LIST_MAX_ITEMS = 200;

/** @type {string} The bullet that marks an unordered item when a list is written as lines. */
const BULLET = '•';

/**
 * Where pasted HTML comes from: 'excel', 'word' (Word on Windows, the Mac or the web), or null for
 * anything else, which this converter leaves to Editor.js (D2).
 *
 * @param {string} html The clipboard's text/html.
 * @returns {string|null}
 */
export const officeSource = (html) => {
    if (/urn:schemas-microsoft-com:office:excel|<meta[^>]+content=["']?Excel\.Sheet/i.test(html)) {
        return 'excel';
    }
    if (/urn:schemas-microsoft-com:office:word|<meta[^>]+content=["']?Word\.Document|class=["']?Mso|mso-[a-z]+-?[a-z]*:/i.test(html)
            || /\bOutlineElement\b|data-contrast=/.test(html)) {
        return 'word';
    }
    return null;
};

/**
 * The heading level a Word paragraph style or heading tag maps to (D5), or 0 for none.
 *
 * @param {Element} element A paragraph-like element.
 * @returns {number}
 */
const headingLevel = (element) => {
    const tag = /^h([1-6])$/.exec(element.localName);
    if (tag) {
        return Math.min(4, Number(tag[1]) + 1);
    }
    return /\bMsoTitle\b/.test(element.getAttribute('class') || '') ? 2 : 0;
};

/**
 * Remove an element, keeping its content in its place.
 *
 * @param {Element} element The element.
 */
const unwrap = (element) => {
    element.replaceWith(...element.childNodes);
};

/**
 * Take Word's comments, footnotes and endnotes out of the document (D8). Comments go entirely; a note
 * reference becomes its label as text ("[1]") and the notes are returned, to follow the content.
 *
 * @param {HTMLElement} body The payload's body.
 * @returns {Element[]} The notes, each an element holding its paragraphs, label included.
 */
const takeNotes = (body) => {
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
            unwrap(element);
        } else if (style['mso-footnote-id'] !== undefined || style['mso-endnote-id'] !== undefined) {
            element.replaceWith(element.ownerDocument.createTextNode(element.textContent.trim()));
        }
    });
    body.querySelectorAll('.MsoCommentReference, .msocomoff, .msocomtxt, a[href^="#_msocom"]')
        .forEach((element) => element.remove());
    // The changes of a tracked document as they read accepted (Q6): deletions go, insertions stay as text.
    body.querySelectorAll('del, .msoDel').forEach((element) => element.remove());
    return notes;
};

/**
 * Describe an image met in the content. A `file:` image is numbered in document order, which is how
 * it is matched with the RTF's pictures (D10).
 *
 * @param {Element} image The img element.
 * @param {Object} context The conversion context.
 * @returns {Object} {kind: 'data'|'blob'|'rtf'|'none', src, index, alt}.
 */
const describeImage = (image, context) => {
    const src = (image.getAttribute('src') || '').trim();
    let alt = (image.getAttribute('alt') || '').replace(/\s+/g, ' ').trim();
    // Word for the Mac writes an image's origin as its alternative text: a location is no description.
    if (/^(https?|file|blob):|^[a-z]:\\/i.test(alt)) {
        alt = '';
    }
    if (/^data:image\/(png|jpe?g|gif|webp);base64,/i.test(src)) {
        return {kind: 'data', src, alt};
    }
    if (/^blob:/i.test(src)) {
        return {kind: 'blob', src, alt};
    }
    if (/^file:/i.test(src)) {
        return {kind: 'rtf', index: context.fileImages++, alt};
    }
    return {kind: 'none', alt};
};

/**
 * The marker Word typed before a list item (the `mso-list:Ignore` span), removed from the element.
 *
 * @param {Element} element The list paragraph.
 * @returns {string} The marker, white space collapsed ("1.", "a)", "·").
 */
const takeMarker = (element) => {
    let marker = '';
    Array.from(element.querySelectorAll('span')).forEach((span) => {
        if (span.isConnected && styleOf(span)['mso-list'] === 'ignore') {
            marker += span.textContent;
            span.remove();
        }
    });
    return marker.replace(/[\s\u00a0]+/g, ' ').trim();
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
    if (!letters.every((letter) => values[letter])) {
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

/**
 * One block element as a segment of the document.
 *
 * @param {Element} element A paragraph, heading or similar.
 * @param {Object} context The conversion context.
 * @returns {Object} {kind: 'paragraph'|'header'|'quote'|'item'|'continuation', ...}.
 */
const paragraphSegment = (element, context) => {
    const className = element.getAttribute('class') || '';
    const list = /^(l\d+)\s+level(\d+)/.exec(styleOf(element)['mso-list'] || '');
    const marker = list || element.querySelector('[style*="mso-list"]') ? takeMarker(element) : '';
    const level = headingLevel(element);
    if (level) {
        // A numbered heading keeps its number as text: a heading cannot be a list item (D5).
        const parts = inlineParts(element, context);
        if (marker && parts.length && parts[0].html) {
            parts[0].html = `${escapeHtml(marker)} ${parts[0].html}`;
        }
        return {kind: 'header', level, parts};
    }
    if (list) {
        return {kind: 'item', list: list[1], level: Number(list[2]), marker, parts: inlineParts(element, context)};
    }
    if (/\bMso(Intense)?Quote\b/.test(className)) {
        return {kind: 'quote', parts: inlineParts(element, context)};
    }
    if (/\bMsoListParagraph/.test(className)) {
        return {kind: 'continuation', parts: inlineParts(element, context)};
    }
    return {kind: 'paragraph', parts: inlineParts(element, context)};
};

/**
 * The inline HTML of parts, images counted as skipped: for places that hold no image.
 *
 * @param {Object[]} parts Parts from inlineParts().
 * @param {Object} context The conversion context.
 * @returns {string}
 */
const partsHtml = (parts, context) => parts.filter((part) => {
    if (part.image) {
        context.notices.imagesSkipped++;
        return false;
    }
    return true;
}).map((part) => part.html).join('<br>');

/**
 * An image block for a described image, or nothing when it cannot be copied (D10).
 *
 * @param {Object} image The image's description.
 * @param {Object} context The conversion context.
 * @returns {Object[]}
 */
const imageBlocks = (image, context) => {
    if (image.kind === 'none') {
        context.notices.imagesSkipped++;
        return [];
    }
    const block = {
        type: 'image',
        data: {file: {url: ''}, caption: '', withBorder: false, withBackground: false, stretched: false},
        source: image.kind === 'rtf' ? {kind: 'rtf', index: image.index} : {kind: image.kind, src: image.src},
    };
    if (image.alt) {
        // Stored escaped, as the alternative text tune saves it (tools/imagealt.js).
        block.tunes = {imageAlt: {text: escapeHtml(image.alt.slice(0, 250))}};
    }
    return [block];
};

/**
 * Paragraph and image blocks from parts.
 *
 * @param {Object[]} parts Parts from inlineParts().
 * @param {Object} context The conversion context.
 * @returns {Object[]}
 */
const paragraphBlocks = (parts, context) => parts.flatMap((part) => (part.image
    ? imageBlocks(part.image, context)
    : [{type: 'paragraph', data: {text: part.html}}]));

/**
 * List blocks from a run of Word list paragraphs of one list (D6).
 *
 * Items nest by Word level: deeper than the item before by more than one level nests one level down,
 * and nothing nests deeper than LIST_MAX_DEPTH. Style and counter type are the top level's, from the
 * payload's `@list` rule or, without one, from the first item's typed marker; the start number is read
 * from that marker, so a list Word continues after a paragraph keeps its numbering.
 *
 * @param {Object[]} items Segments of kind 'item' or 'continuation'.
 * @param {Object} context The conversion context.
 * @returns {Object[]}
 */
const wordListBlocks = (items, context) => {
    const top = [];
    const stack = [{level: 0, depth: 1, items: top}];
    let last = null;
    items.forEach((segment) => {
        const html = partsHtml(segment.parts, context);
        if (segment.kind === 'continuation') {
            if (last && html) {
                last.content += (last.content ? '<br>' : '') + html;
            }
            return;
        }
        while (stack.length > 1 && stack[stack.length - 1].level > segment.level) {
            stack.pop();
        }
        let container = stack[stack.length - 1];
        if (container.level === 0) {
            container.level = segment.level;
        } else if (segment.level > container.level && container.items.length && container.depth < LIST_MAX_DEPTH) {
            const parent = container.items[container.items.length - 1];
            container = {level: segment.level, depth: container.depth + 1, items: parent.items};
            stack.push(container);
        }
        last = {content: html, meta: {}, items: []};
        container.items.push(last);
    });
    const first = items.find((segment) => segment.kind === 'item');
    const definition = (context.lists[first.list] || {})[first.level];
    const type = definition ? definition.type : markerType(first.marker);
    const start = (type && markerNumber(first.marker, type)) || (definition && definition.start) || 1;
    return listBlocks(top, type, start);
};

/**
 * List blocks for items, split every LIST_MAX_ITEMS top-level items with the numbering carried on.
 *
 * @param {Object[]} items The items: {content, meta, items}.
 * @param {string|null} type The counter type, or null for an unordered list.
 * @param {number} start The first number of an ordered list.
 * @returns {Object[]}
 */
const listBlocks = (items, type, start) => {
    const kept = items.filter((item) => item.content !== '' || item.items.length);
    const blocks = [];
    for (let i = 0; i < kept.length; i += LIST_MAX_ITEMS) {
        blocks.push({
            type: 'list',
            data: {
                style: type ? 'ordered' : 'unordered',
                meta: type ? {start: start + i, counterType: type} : {},
                items: kept.slice(i, i + LIST_MAX_ITEMS),
            },
        });
    }
    return blocks;
};

/** @type {Object} The List tool's counter type for an `ol` type attribute or list-style-type. */
const HTML_COUNTERS = {
    'a': 'lower-alpha', 'A': 'upper-alpha', 'i': 'lower-roman', 'I': 'upper-roman', '1': 'numeric',
    'lower-alpha': 'lower-alpha', 'lower-latin': 'lower-alpha', 'upper-alpha': 'upper-alpha',
    'upper-latin': 'upper-alpha', 'lower-roman': 'lower-roman', 'upper-roman': 'upper-roman', 'decimal': 'numeric',
};

/**
 * The items of an HTML list (Word for the web writes real `ul`/`ol`), nesting capped at LIST_MAX_DEPTH:
 * deeper items join the deepest kept level after their parent.
 *
 * @param {Element} list The ul or ol.
 * @param {Object} context The conversion context.
 * @param {number} depth The depth of these items.
 * @returns {Object[]}
 */
const htmlListItems = (list, context, depth) => {
    const items = [];
    Array.from(list.children).forEach((child) => {
        if (child.localName === 'ul' || child.localName === 'ol') {
            // A list directly inside a list belongs to the item before it.
            const nested = htmlListItems(child, context, Math.min(depth + 1, LIST_MAX_DEPTH));
            const parent = items[items.length - 1];
            if (parent && depth < LIST_MAX_DEPTH) {
                parent.items.push(...nested);
            } else {
                items.push(...nested);
            }
            return;
        }
        const nestedLists = Array.from(child.querySelectorAll('ul, ol')).filter((nested) => !nested.parentElement.closest('ul, ol')
            || nested.parentElement.closest('ul, ol') === list);
        nestedLists.forEach((nested) => nested.remove());
        const item = {content: partsHtml(inlineParts(child, context), context), meta: {}, items: []};
        const children = nestedLists.flatMap((nested) => htmlListItems(nested, context, Math.min(depth + 1, LIST_MAX_DEPTH)));
        if (depth < LIST_MAX_DEPTH) {
            item.items = children;
            items.push(item);
        } else {
            items.push(item, ...children);
        }
    });
    return items;
};

/**
 * List blocks from an HTML list.
 *
 * @param {Element} list The ul or ol.
 * @param {Object} context The conversion context.
 * @returns {Object[]}
 */
const htmlListBlocks = (list, context) => {
    let type = null;
    if (list.localName === 'ol') {
        const declared = list.getAttribute('type') || styleOf(list)['list-style-type'] || '1';
        type = HTML_COUNTERS[declared] || 'numeric';
    }
    return listBlocks(htmlListItems(list, context, 1), type, parseInt(list.getAttribute('start'), 10) || 1);
};

/**
 * Whether an element holds block content, so it is walked as a container instead of read as inline text.
 *
 * @param {Element} element The element.
 * @returns {boolean}
 */
const holdsBlocks = (element) => Array.from(element.children).some((child) => BLOCKS.has(child.localName)
    || holdsBlocks(child));

/**
 * The segments of a container's content, in order.
 *
 * @param {Element} container The element to walk.
 * @param {Object} context The conversion context.
 * @param {Object[]} segments The segments so far, appended to.
 * @returns {Object[]}
 */
const segmentsOf = (container, context, segments = []) => {
    let loose = null;
    const flush = () => {
        if (loose) {
            segments.push({kind: 'paragraph', parts: inlineParts(loose, context)});
            loose = null;
        }
    };
    Array.from(container.childNodes).forEach((node) => {
        if (node.nodeType === Node.TEXT_NODE) {
            if (loose || node.nodeValue.trim() !== '') {
                loose = loose || container.ownerDocument.createElement('span');
                loose.append(node.cloneNode());
            }
            return;
        }
        if (node.nodeType !== Node.ELEMENT_NODE || SKIPPED.has(node.localName)) {
            return;
        }
        const tag = node.localName;
        if (/^(p|h[1-6]|li|dt|dd|pre|address)$/.test(tag)) {
            flush();
            segments.push(paragraphSegment(node, context));
        } else if (tag === 'ul' || tag === 'ol') {
            flush();
            segments.push({kind: 'blocks', blocks: htmlListBlocks(node, context)});
        } else if (tag === 'table') {
            flush();
            segments.push({kind: 'blocks', blocks: tableBlocks(node, (cell) => cellHtml(cell, context), context.notices)});
        } else if (tag === 'blockquote') {
            flush();
            segmentsOf(node, context).forEach((segment) => {
                segments.push(segment.kind === 'paragraph' ? {kind: 'quote', parts: segment.parts} : segment);
            });
        } else if (tag === 'hr') {
            flush();
            segments.push({kind: 'blocks', blocks: [{type: 'delimiter', data: {}}]});
        } else if (BLOCKS.has(tag) || holdsBlocks(node)) {
            flush();
            segmentsOf(node, context, segments);
        } else {
            loose = loose || container.ownerDocument.createElement('span');
            loose.append(node.cloneNode(true));
        }
    });
    flush();
    return segments;
};

/**
 * Blocks from segments: runs of list items become lists, runs of quote paragraphs one quote.
 *
 * @param {Object[]} segments Segments from segmentsOf().
 * @param {Object} context The conversion context.
 * @returns {Object[]}
 */
const assemble = (segments, context) => {
    const blocks = [];
    for (let i = 0; i < segments.length; i++) {
        const segment = segments[i];
        if (segment.kind === 'item') {
            const run = [segment];
            while (i + 1 < segments.length && (segments[i + 1].kind === 'continuation'
                    || (segments[i + 1].kind === 'item' && segments[i + 1].list === segment.list))) {
                run.push(segments[++i]);
            }
            blocks.push(...wordListBlocks(run, context));
        } else if (segment.kind === 'quote') {
            const lines = [partsHtml(segment.parts, context)];
            while (i + 1 < segments.length && segments[i + 1].kind === 'quote') {
                lines.push(partsHtml(segments[++i].parts, context));
            }
            const text = lines.filter((line) => line !== '').join('<br>');
            if (text !== '') {
                blocks.push({type: 'quote', data: {text, caption: '', alignment: 'left'}});
            }
        } else if (segment.kind === 'header') {
            const text = partsHtml(segment.parts.filter((part) => part.html), context);
            if (text !== '') {
                blocks.push({type: 'header', data: {text, level: segment.level}});
            }
            segment.parts.filter((part) => part.image).forEach((part) => blocks.push(...imageBlocks(part.image, context)));
        } else if (segment.kind === 'blocks') {
            blocks.push(...segment.blocks);
        } else {
            blocks.push(...paragraphBlocks(segment.parts, context));
        }
    }
    return blocks;
};

/**
 * Blocks of an element's content.
 *
 * @param {Element} container The element.
 * @param {Object} context The conversion context.
 * @returns {Object[]}
 */
const blocksOf = (container, context) => assemble(segmentsOf(container, context), context);

/**
 * A counter as the list shows it: 3, c, C, iii or III.
 *
 * @param {number} number The number.
 * @param {string} type The counter type.
 * @returns {string}
 */
const counterText = (number, type) => {
    if (type === 'lower-alpha' || type === 'upper-alpha') {
        let text = '';
        for (let n = number; n > 0; n = Math.floor((n - 1) / 26)) {
            text = String.fromCharCode(97 + ((n - 1) % 26)) + text;
        }
        return type === 'upper-alpha' ? text.toUpperCase() : text;
    }
    if (type === 'lower-roman' || type === 'upper-roman') {
        const numerals = [[1000, 'm'], [900, 'cm'], [500, 'd'], [400, 'cd'], [100, 'c'], [90, 'xc'], [50, 'l'], [40, 'xl'],
            [10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i']];
        let rest = number;
        let text = '';
        numerals.forEach(([value, numeral]) => {
            while (rest >= value) {
                text += numeral;
                rest -= value;
            }
        });
        return type === 'upper-roman' ? text.toUpperCase() : text;
    }
    return String(number);
};

/**
 * Blocks as lines of inline HTML, for a place that holds no blocks: a field of our own tools, a table
 * cell, a footnote. Lists become marked lines, tables one line per row, images are counted as skipped.
 *
 * @param {Object[]} blocks Blocks.
 * @param {Object} context The conversion context.
 * @returns {string[]}
 */
const blockLines = (blocks, context) => blocks.flatMap((block) => {
    switch (block.type) {
        case 'paragraph':
        case 'header':
        case 'quote':
            return [block.data.text];
        case 'list': {
            const lines = [];
            const walk = (items, depth) => items.forEach((item, i) => {
                const meta = block.data.meta;
                const number = (depth ? 1 : meta.start) + i;
                const mark = block.data.style === 'ordered' ? `${counterText(number, meta.counterType)}.` : BULLET;
                lines.push(`${'\u00a0'.repeat(depth * 4)}${mark} ${item.content}`);
                walk(item.items, depth + 1);
            });
            walk(block.data.items, 0);
            return lines;
        }
        case 'table':
            return block.data.content.map((row) => row.filter((cell) => cell !== '').join(' | ')).filter((line) => line !== '');
        case 'image':
            context.notices.imagesSkipped++;
            return [];
        default:
            return [];
    }
});

/**
 * A table cell's content as inline HTML: its paragraphs as lines.
 *
 * @param {Element} cell The td or th.
 * @param {Object} context The conversion context.
 * @returns {string}
 */
const cellHtml = (cell, context) => {
    if (!holdsBlocks(cell)) {
        // Excel's cells hold text and <br>, styled by their own class.
        const parts = inlineParts(cell, context);
        return partsHtml(parts, context);
    }
    return blockLines(blocksOf(cell, context), context).join('<br>');
};

/**
 * The note paragraphs that follow the content: a delimiter, then "[1] Text." per note (D8).
 *
 * @param {Element[]} notes Note elements from takeNotes().
 * @param {Object} context The conversion context.
 * @returns {Object[]}
 */
const noteBlocks = (notes, context) => {
    const blocks = notes.map((note) => {
        // The note's own back-reference was turned into its label by takeNotes(): "[1] Text."
        const text = blockLines(blocksOf(note, context), context).join('<br>');
        return {type: 'paragraph', data: {text}};
    }).filter((block) => block.data.text !== '');
    return blocks.length ? [{type: 'delimiter', data: {}}].concat(blocks) : [];
};

/**
 * Blocks the target editor has no tool for, rewritten with the tools it has (D9): headings and quotes
 * become paragraphs, lists and tables paragraphs of lines; delimiters go, images are skipped.
 *
 * @param {Object[]} blocks Blocks.
 * @param {Set<string>|null} tools The target editor's block tools; null for all.
 * @param {Object} context The conversion context.
 * @returns {Object[]}
 */
const fitToTools = (blocks, tools, context) => (tools ? blocks.flatMap((block) => {
    if (tools.has(block.type)) {
        return [block];
    }
    if (block.type === 'header') {
        return [{type: 'paragraph', data: {text: `<b>${block.data.text}</b>`}}];
    }
    if (block.type === 'list' || block.type === 'table') {
        return blockLines([block], context).map((text) => ({type: 'paragraph', data: {text}}));
    }
    if (block.type === 'image') {
        context.notices.imagesSkipped++;
        return [];
    }
    return block.type === 'quote' ? [{type: 'paragraph', data: {text: block.data.text}}] : [];
}) : blocks);

/**
 * Pasted Office HTML as Editor.js blocks.
 *
 * @param {string} html The clipboard's text/html.
 * @param {Object} options {rtf: the clipboard's text/rtf, tools: block tool names of the target editor
 *     (all when absent), inline: true to get lines of inline HTML for a field instead of blocks}.
 * @returns {Object} {blocks, html (inline only), pictures (the RTF's), notices: {imagesSkipped,
 *     columnsDropped, tablesSplit}}. An image block carries `source` ({kind: 'data'|'blob', src} or
 *     {kind: 'rtf', index}) and an empty URL until it is uploaded.
 */
export const convert = (html, options = {}) => {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const sheets = readStyleSheets(doc);
    const context = {
        // Excel writes a cell's formatting as a class; Word's classes are paragraph styles, which a block
        // already expresses, so they are not read as inline formatting.
        classes: officeSource(html) === 'excel' ? sheets.classes : {},
        lists: sheets.lists,
        fileImages: 0,
        notices: {imagesSkipped: 0, columnsDropped: 0, tablesSplit: 0},
    };
    context.image = (image) => describeImage(image, context);
    const notes = takeNotes(doc.body);
    let blocks = blocksOf(doc.body, context).concat(noteBlocks(notes, context));
    const pictures = options.rtf ? rtfPictures(options.rtf) : [];
    // Word's file: images are matched with the RTF's pictures by order; with a different count the
    // match would be a guess, so none is made.
    blocks = blocks.filter((block) => {
        if (!block.source || block.source.kind !== 'rtf') {
            return true;
        }
        const picture = pictures.length === context.fileImages ? pictures[block.source.index] : null;
        if (picture && picture.type) {
            return true;
        }
        context.notices.imagesSkipped++;
        return false;
    });
    if (options.inline) {
        return {html: blockLines(blocks, context).join('<br>'), blocks: [], pictures, notices: context.notices};
    }
    const tools = options.tools ? new Set(options.tools) : null;
    return {blocks: fitToTools(blocks, tools, context), pictures, notices: context.notices};
};
