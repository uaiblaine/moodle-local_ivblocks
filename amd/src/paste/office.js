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
 * Pasted Word and Excel HTML as clean, standard HTML, for any editor.
 *
 * The payload is parsed with DOMParser (no script runs, no image loads), the filters of
 * local_ivblocks/paste/filters turn Word's private structures into standard ones (lists, notes, images),
 * and the result is written out from scratch: nothing of the payload's markup is copied. The output
 * holds only these elements, and only these attributes:
 *
 * - blocks: `h1`–`h6` (Word's Title is `h1`), `p`, `ul`, `ol` (`type`, `start`), `li`, `blockquote` of `p`,
 *   `table` with `thead`/`tbody`, `tr`, `th`, `td` (`colspan`, `rowspan`), `hr`, `img` (`src`, `alt`);
 * - inline: `b`, `i`, `u`, `s`, `sub`, `sup`, `mark`, `a` (`href`, web or mail only), `br`.
 *
 * Headings keep Word's levels, lists their full depth and tables their merged cells: limits and level
 * shifts belong to the editor that receives the HTML (local_ivblocks/editor/officepaste for this plugin's). See
 * docs/PLAN-paste.md, D13.
 *
 * @module     local_ivblocks/paste/office
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import {readStyleSheets, styleOf} from 'local_ivblocks/paste/styles';
import {BLOCKS, SKIPPED, escapeHtml, inlineParts} from 'local_ivblocks/paste/inline';
import {commentRemover, deepFilter, headRemover, headingMarker, imageCorrector, msListConverter, wordNotes}
    from 'local_ivblocks/paste/filters';
import {rtfPictures} from 'local_ivblocks/paste/rtf';

/**
 * Where pasted HTML comes from: 'excel', 'word' (Word on Windows, the Mac or the web), 'gdocs' (Google Docs,
 * whose bold wrapper and lists inside lists need the same cleaning), or null for anything else, which is left
 * to the editor (D2).
 *
 * @param {string} html The clipboard's text/html.
 * @returns {string|null}
 */
export const officeSource = (html) => {
    if (/id=["']?docs-internal-guid-/.test(html)) {
        return 'gdocs';
    }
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
 * An attribute written out, its value escaped.
 *
 * @param {string} name The attribute name.
 * @param {string} value The value.
 * @returns {string}
 */
const attribute = (name, value) => ` ${name}="${escapeHtml(value).replace(/"/g, '&quot;')}"`;

/**
 * Whether an element holds block content, so it is walked as a container instead of read as inline text.
 *
 * @param {Element} element The element.
 * @returns {boolean}
 */
export const holdsBlocks = (element) => Array.from(element.children).some((child) => BLOCKS.has(child.localName)
    || child.localName === 'img' || holdsBlocks(child));

/**
 * Inline parts written out: text as is, each image as its own `img`, so `p` never holds one.
 *
 * @param {Object[]} parts Parts from inlineParts().
 * @param {string} tag The element that wraps text, such as "p" or "h2".
 * @returns {string}
 */
const partsHtml = (parts, tag) => parts.map((part) => (part.image
    ? `<img${attribute('src', part.image.src)}${part.image.alt ? attribute('alt', part.image.alt) : ''}>`
    : `<${tag}>${part.html}</${tag}>`)).join('');

/**
 * Inline parts written out in one run: images stay where they stood, for the receiving editor to decide.
 *
 * @param {Object[]} parts Parts from inlineParts().
 * @returns {string}
 */
const inlineHtml = (parts) => parts.map((part) => (part.image ? partsHtml([part], '') : part.html)).join('');

/**
 * A cell's content without the bold around all of it, or null when it is not bold throughout. A cell of
 * Word holds its text in a paragraph, an Excel cell holds it bare: both count.
 *
 * @param {string} html The cell's clean HTML.
 * @returns {string|null}
 */
const unbolded = (html) => {
    const paragraph = /^<p>([\s\S]*)<\/p>$/.exec(html);
    const inner = paragraph && !paragraph[1].includes('<p>') ? paragraph[1] : html;
    if (!/^<b>[\s\S]*<\/b>$/.test(inner) || inner.indexOf('</b>') !== inner.length - 4) {
        return null;
    }
    return paragraph && inner === paragraph[1] ? `<p>${inner.slice(3, -4)}</p>` : inner.slice(3, -4);
};

/**
 * A list element written out with its items and nested lists.
 *
 * @param {Element} list The ul or ol.
 * @param {Object} context The conversion context.
 * @returns {string}
 */
const listHtml = (list, context) => {
    let open = list.localName;
    if (open === 'ol') {
        const type = list.getAttribute('type') || '';
        const start = parseInt(list.getAttribute('start'), 10);
        open += /^[1aAiI]$/.test(type) ? attribute('type', type) : '';
        open += start > 1 ? attribute('start', String(start)) : '';
    }
    const items = [];
    Array.from(list.children).forEach((child) => {
        if (child.localName === 'ul' || child.localName === 'ol') {
            // A list right inside a list (Google Docs writes them so) belongs to the item before it, or to an
            // item of its own when it comes first.
            const html = listHtml(child, context);
            if (items.length) {
                items[items.length - 1].nested += html;
            } else {
                items.push({text: '', nested: html});
            }
            return;
        }
        const nested = Array.from(child.children).filter((element) => element.localName === 'ul' || element.localName === 'ol');
        nested.forEach((element) => element.remove());
        items.push({
            text: inlineHtml(inlineParts(child, context)),
            nested: nested.map((element) => listHtml(element, context)).join(''),
        });
    });
    const html = items.filter((item) => item.text !== '' || item.nested !== '')
        .map((item) => `<li>${item.text}${item.nested}</li>`);
    return html.length ? `<${open}>${html.join('')}</${list.localName}>` : '';
};

/**
 * A table written out: merged cells kept, a heading row marked (D7).
 *
 * The heading row is the `thead` or a first row of `th`, or a first row whose filled cells are all bold,
 * Word's and Excel's usual header; its bold goes, since a heading row is shown bold. A one-cell table (a
 * single Excel cell) is not a table: its content comes back as a paragraph.
 *
 * @param {HTMLTableElement} table The table.
 * @param {Object} context The conversion context.
 * @returns {string}
 */
const tableHtml = (table, context) => {
    const rows = Array.from(table.rows).map((tr) => ({
        head: tr.parentElement.localName === 'thead',
        cells: Array.from(tr.cells).map((cell) => ({
            th: cell.localName === 'th',
            html: holdsBlocks(cell) ? blocksHtml(cell, context) : inlineHtml(inlineParts(cell, context)),
            colspan: Math.min(parseInt(cell.getAttribute('colspan'), 10) || 1, 1000),
            rowspan: Math.min(parseInt(cell.getAttribute('rowspan'), 10) || 1, 1000),
        })),
    })).filter((row) => row.cells.length);
    if (!rows.length) {
        return '';
    }
    if (rows.length === 1 && rows[0].cells.length === 1 && rows[0].cells[0].colspan === 1) {
        const html = rows[0].cells[0].html;
        const isBlocks = /^<(p|h\d|ul|ol|table|blockquote|hr|img)\b/.test(html);
        return html === '' || isBlocks ? html : `<p>${html}</p>`;
    }
    const first = rows[0].cells;
    const filled = first.filter((cell) => cell.html !== '');
    const heading = rows.length > 1 && filled.length > 0
        && (rows[0].head || first.every((cell) => cell.th) || filled.every((cell) => unbolded(cell.html) !== null));
    const rowHtml = (row, tag) => '<tr>' + row.cells.map((cell) => {
        const plain = tag === 'th' ? unbolded(cell.html) : null;
        const html = plain === null ? cell.html : plain;
        const spans = (cell.colspan > 1 ? attribute('colspan', String(cell.colspan)) : '')
            + (cell.rowspan > 1 ? attribute('rowspan', String(cell.rowspan)) : '');
        return `<${tag}${spans}>${html}</${tag}>`;
    }).join('') + '</tr>';
    const body = (heading ? rows.slice(1) : rows).map((row) => rowHtml(row, 'td')).join('');
    return '<table>' + (heading ? `<thead>${rowHtml(rows[0], 'th')}</thead>` : '') + `<tbody>${body}</tbody></table>`;
};

/**
 * One element of a container as clean HTML.
 *
 * @param {Element} node The element.
 * @param {Object} context The conversion context.
 * @returns {Object|null} {html, quote: whether it joins a quote}, {container: true} for an element to walk
 *     into, or null for inline content.
 */
const blockOf = (node, context) => {
    const tag = node.localName;
    const className = node.getAttribute('class') || '';
    if (/^h[1-6]$/.test(tag) || /\bMsoTitle\b/.test(className)) {
        return {html: partsHtml(inlineParts(node, context), /^h[1-6]$/.test(tag) ? tag : 'h1')};
    }
    if (/\bMso(Intense)?Quote\b/.test(className)) {
        return {html: partsHtml(inlineParts(node, context), 'p'), quote: true};
    }
    if (/^(p|li|dt|dd|pre|address)$/.test(tag)) {
        return {html: partsHtml(inlineParts(node, context), 'p')};
    }
    switch (tag) {
        case 'ul':
        case 'ol':
            return {html: listHtml(node, context)};
        case 'table':
            return {html: tableHtml(node, context)};
        case 'blockquote':
            return {html: blocksHtml(node, context).replace(/<(\/?)h\d>/g, '<$1p>'), quote: true};
        case 'hr':
            return {html: '<hr>'};
        case 'img':
            return {html: partsHtml([{image: context.image(node)}], 'p')};
        default:
            return BLOCKS.has(tag) || holdsBlocks(node) ? {container: true} : null;
    }
};

/**
 * The blocks of a container written out, in order.
 *
 * @param {Element} container The element to walk.
 * @param {Object} context The conversion context.
 * @returns {string}
 */
const blocksHtml = (container, context) => {
    const out = [];
    let loose = null;
    let quote = [];
    const flushQuote = () => {
        if (quote.length) {
            out.push(`<blockquote>${quote.join('')}</blockquote>`);
            quote = [];
        }
    };
    const flush = () => {
        if (loose) {
            out.push(partsHtml(inlineParts(loose, context), 'p'));
            loose = null;
        }
    };
    const push = (html, inQuote = false) => {
        flush();
        if (!inQuote) {
            flushQuote();
        }
        (inQuote ? quote : out).push(html);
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
        const block = blockOf(node, context);
        if (block === null) {
            loose = loose || container.ownerDocument.createElement('span');
            loose.append(node.cloneNode(true));
        } else if (block.container) {
            flush();
            flushQuote();
            out.push(blocksHtml(node, context));
        } else {
            push(block.html, block.quote);
        }
    });
    flush();
    flushQuote();
    return out.join('');
};

/**
 * Pasted Office HTML as clean HTML.
 *
 * @param {string} html The clipboard's text/html.
 * @param {Object} options {rtf: the clipboard's text/rtf, whose pictures stand in for Word's `file:` images}.
 * @returns {{html: string, notices: Object}} notices: {imagesSkipped}, the images no editor could show.
 */
export const cleanOffice = (html, options = {}) => {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const sheets = readStyleSheets(doc);
    const context = {
        // Excel writes a cell's formatting as a class; Word's classes are paragraph styles, which a block
        // already expresses, so they are not read as inline formatting.
        classes: officeSource(html) === 'excel' ? sheets.classes : {},
        lists: sheets.lists,
        pictures: options.rtf ? rtfPictures(options.rtf) : [],
        fileIndex: 0,
        notices: {imagesSkipped: 0},
    };
    context.image = (image) => ({src: image.getAttribute('src') || '', alt: image.getAttribute('alt') || ''});
    wordNotes(doc.body);
    context.fileImages = Array.from(doc.body.querySelectorAll('img'))
        .filter((image) => /^file:/i.test((image.getAttribute('src') || '').trim())).length;
    deepFilter(doc.body.childNodes, [headRemover, commentRemover, headingMarker, msListConverter, imageCorrector], doc, context);
    // A paragraph left with only Word's marker span (a list item the converter did not take) loses the span.
    Array.from(doc.body.querySelectorAll('[style]')).filter((element) => styleOf(element)['mso-list'] === 'ignore')
        .forEach((element) => element.remove());
    return {html: blocksHtml(doc.body, context), notices: context.notices};
};
