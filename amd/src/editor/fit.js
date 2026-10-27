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
 * Pasted and imported content brought within the server's caps before it is inserted, so the author learns at
 * once what a save would have cut without a word (docs/PLAN-v3.md, D7).
 *
 * Two steps:
 * - fitContent() reshapes the content where document::normalise() would cut inside a block: a list nested deeper
 *   than listDepth brings its items up to the deepest level kept, a list of more than listItems items continues
 *   in a second list (its numbering carried), a table of more than tableRows rows is split into several tables
 *   with the heading row repeated (owner answer Q4 of docs/PLAN-paste.md), columns past tableColumns are left out
 *   (spans clipped as the server clips them), and a list item, quote, cell or container body keeps its first
 *   containerBlocks blocks;
 * - fittedInsert() inserts as many of the content's top-level blocks, in order, as the block caps' guard
 *   (limits.js) lets in where the caret is; the rest is left out and counted, so the document never goes past a
 *   cap and what is already in it never changes for the paste.
 *
 * A table of contents is held to caps.toc as a whole document is: the content keeps as many as the document has
 * room for (none when it holds one already) and drops the others, wherever they sit, which the caller reports with
 * the limits note of the `toc` cap (tocsDropped). A formula whose TeX is longer than caps.mathLength is left out
 * whole, never cut (a cut formula is a wrong one, document::tex()), and reported with the limits note of that cap
 * (mathDropped). A gallery of more than caps.gallery images keeps its first ones, as document::gallery() does, and is
 * reported with the limits note of the `gallery` cap (galleriesCut).
 *
 * The content is ProseMirror JSON in fitContent(), so the same rules serve the Office paste, the Markdown paste
 * and import, and any other paste.
 *
 * @module     local_ivblocks/editor/fit
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import {Fragment, Slice, TextSelection} from 'local_ivblocks/libraries/tiptap';
import {refusalOf} from 'local_ivblocks/editor/limits';

/** @type {string[]} The list nodes. */
const LISTS = ['bulletList', 'orderedList'];

/** @type {string[]} Nodes holding at most containerBlocks blocks, as limits.js HOLDERS. */
const HOLDERS = ['ivBody', 'blockquote', 'listItem', 'tableCell', 'tableHeader'];

/** @type {string[]} Nodes that must hold a block, which get an empty paragraph when a cut leaves them none. */
const NEED_BLOCK = ['listItem', 'tableCell', 'tableHeader', 'blockquote', 'ivBody'];

/**
 * A fresh set of counters of what a fit left out or changed.
 *
 * @returns {Object} listsFlattened, listsSplit, tablesSplit, columnsDropped, blocksDropped: each a number.
 */
export const newNotices = () => ({listsFlattened: 0, listsSplit: 0, tablesSplit: 0, columnsDropped: 0, blocksDropped: 0});

/**
 * A node's children, never undefined.
 *
 * @param {Object} node A JSON node.
 * @returns {Object[]}
 */
const childrenOf = (node) => (Array.isArray(node.content) ? node.content : []);

/**
 * A list item's content made valid: a paragraph first, as the schema's `paragraph block*` wants.
 *
 * @param {Object[]} content The blocks.
 * @returns {Object[]}
 */
const itemContent = (content) => (content.length && content[0].type === 'paragraph' ? content
    : [{type: 'paragraph'}, ...content]);

/**
 * The blocks of one holder (or of the top level), each fitted, capped at containerBlocks for a holder.
 *
 * @param {Object[]} nodes The blocks.
 * @param {Object} caps limits.js capsOf().
 * @param {Object} notices Counters.
 * @param {number} lists How many lists enclose these blocks.
 * @param {boolean} holder Whether these are a holder's blocks.
 * @returns {Object[]}
 */
const fitBlocks = (nodes, caps, notices, lists, holder) => {
    let out = [];
    nodes.forEach((node) => out.push(...fitNode(node, caps, notices, lists)));
    if (holder && out.length > caps.containerBlocks) {
        notices.blocksDropped += out.length - caps.containerBlocks;
        out = out.slice(0, caps.containerBlocks);
    }
    return out;
};

/**
 * The items of a list too deep to keep, and of every list inside them, as one flat run of items.
 *
 * @param {Object} list The list.
 * @param {Object} caps limits.js capsOf().
 * @param {Object} notices Counters.
 * @returns {Object[]} listItem nodes.
 */
const flatItems = (list, caps, notices) => childrenOf(list).filter((item) => item.type === 'listItem').flatMap((item) => {
    const own = childrenOf(item).filter((child) => !LISTS.includes(child.type));
    const nested = childrenOf(item).filter((child) => LISTS.includes(child.type));
    const kept = {...item, content: itemContent(fitBlocks(own, caps, notices, caps.listDepth, true))};
    return [kept, ...nested.flatMap((sublist) => flatItems(sublist, caps, notices))];
});

/**
 * A list fitted: its items' blocks, the lists inside them no deeper than listDepth, and at most listItems items
 * per list, the rest continuing in the next list.
 *
 * @param {Object} list The list.
 * @param {Object} caps limits.js capsOf().
 * @param {Object} notices Counters.
 * @param {number} lists How many lists enclose it.
 * @returns {Object[]} One list, or several.
 */
const fitList = (list, caps, notices, lists) => {
    const depth = lists + 1;
    const items = [];
    childrenOf(list).filter((item) => item.type === 'listItem').forEach((item) => {
        const own = [];
        const moved = [];
        childrenOf(item).forEach((child) => {
            if (LISTS.includes(child.type) && depth >= caps.listDepth) {
                // The server's list() drops a list inside listDepth lists, items and all: its items join this list.
                notices.listsFlattened++;
                moved.push(...flatItems(child, caps, notices));
            } else {
                own.push(child);
            }
        });
        items.push({...item, content: itemContent(fitBlocks(own, caps, notices, depth, true))}, ...moved);
    });
    if (items.length <= caps.listItems) {
        return [{...list, content: items}];
    }
    notices.listsSplit++;
    const out = [];
    const start = list.attrs && Number.isInteger(list.attrs.start) ? list.attrs.start : 1;
    for (let from = 0; from < items.length; from += caps.listItems) {
        const attrs = list.type === 'orderedList' ? {...(list.attrs || {}), start: start + from} : list.attrs;
        out.push({...list, ...(attrs ? {attrs} : {}), content: items.slice(from, from + caps.listItems)});
    }
    return out;
};

/**
 * A cell's span in one direction.
 *
 * @param {Object} cell The cell.
 * @param {string} name colspan or rowspan.
 * @returns {number}
 */
const span = (cell, name) => {
    const value = cell.attrs ? Number(cell.attrs[name]) : 1;
    return Number.isInteger(value) && value > 1 ? value : 1;
};

/**
 * A cell with a span changed; a column width list that no longer matches the span goes.
 *
 * @param {Object} cell The cell.
 * @param {string} name colspan or rowspan.
 * @param {number} value The span.
 * @returns {Object}
 */
const withSpan = (cell, name, value) => {
    if (span(cell, name) === value) {
        return cell;
    }
    const attrs = {...(cell.attrs || {}), [name]: value};
    if (name === 'colspan' && Array.isArray(attrs.colwidth) && attrs.colwidth.length !== value) {
        attrs.colwidth = null;
    }
    return {...cell, attrs};
};

/**
 * Rows whose row spans end inside them, as document::cell() clips them.
 *
 * @param {Object[]} rows The rows.
 * @returns {Object[]}
 */
const clipRows = (rows) => rows.map((row, index) => ({
    ...row,
    content: childrenOf(row).map((cell) => withSpan(cell, 'rowspan', Math.min(span(cell, 'rowspan'), rows.length - index))),
}));

/**
 * A table fitted: at most tableColumns columns per row (counted by spans, as the server counts them), and at most
 * tableRows rows per table, a longer one split with its heading row repeated.
 *
 * @param {Object} table The table.
 * @param {Object} caps limits.js capsOf().
 * @param {Object} notices Counters.
 * @param {number} lists How many lists enclose it.
 * @returns {Object[]} One table, or several.
 */
const fitTable = (table, caps, notices, lists) => {
    let widest = 0;
    const rows = childrenOf(table).filter((row) => row.type === 'tableRow').map((row) => {
        const cells = [];
        let columns = 0;
        let width = 0;
        childrenOf(row).forEach((cell) => {
            width += span(cell, 'colspan');
            if (columns >= caps.tableColumns) {
                return;
            }
            const wide = Math.min(span(cell, 'colspan'), caps.tableColumns - columns);
            columns += wide;
            const content = fitBlocks(childrenOf(cell), caps, notices, lists, true);
            cells.push({...withSpan(cell, 'colspan', wide), content: content.length ? content : [{type: 'paragraph'}]});
        });
        widest = Math.max(widest, width);
        return {...row, content: cells};
    }).filter((row) => row.content.length);
    if (widest > caps.tableColumns) {
        notices.columnsDropped += widest - caps.tableColumns;
    }
    if (!rows.length) {
        return [];
    }
    if (rows.length <= caps.tableRows) {
        return [{...table, content: clipRows(rows)}];
    }
    notices.tablesSplit++;
    const head = rows[0].content.every((cell) => cell.type === 'tableHeader') ? rows[0] : null;
    const out = [{...table, content: clipRows(rows.slice(0, caps.tableRows))}];
    const size = head && caps.tableRows > 1 ? caps.tableRows - 1 : caps.tableRows;
    for (let from = caps.tableRows; from < rows.length; from += size) {
        const part = rows.slice(from, from + size);
        out.push({...table, content: clipRows(head && size < caps.tableRows ? [head, ...part] : part)});
    }
    return out;
};

/**
 * One block fitted, as one or more blocks.
 *
 * @param {Object} node The block.
 * @param {Object} caps limits.js capsOf().
 * @param {Object} notices Counters.
 * @param {number} lists How many lists enclose it.
 * @returns {Object[]}
 */
const fitNode = (node, caps, notices, lists) => {
    if (!node || typeof node !== 'object') {
        return [];
    }
    if (LISTS.includes(node.type)) {
        return fitList(node, caps, notices, lists);
    }
    if (node.type === 'table') {
        return fitTable(node, caps, notices, lists);
    }
    if (!Array.isArray(node.content) || node.type === 'paragraph' || node.type === 'heading' || node.type === 'ivTitle') {
        return [node];
    }
    const holder = HOLDERS.includes(node.type);
    let content = holder ? fitBlocks(node.content, caps, notices, lists, true)
        : node.content.flatMap((child) => fitNode(child, caps, notices, lists));
    if (!content.length && NEED_BLOCK.includes(node.type)) {
        content = [{type: 'paragraph'}];
    }
    return [{...node, content}];
};

/**
 * Nodes without the tables of contents past a number, in document order.
 *
 * @param {Object[]} nodes The nodes.
 * @param {Object} room {left: how many more tables of contents may stay, dropped: how many were taken out}; both
 *     are updated.
 * @returns {Object[]}
 */
const withoutTocs = (nodes, room) => nodes.flatMap((node) => {
    if (node && node.type === 'tableOfContents') {
        if (room.left > 0) {
            room.left--;
            return [node];
        }
        room.dropped++;
        return [];
    }
    return node && Array.isArray(node.content) ? [{...node, content: withoutTocs(node.content, room)}] : [node];
});

/**
 * Nodes without the formulas whose TeX is longer than a cap, wherever they sit; a holder they leave empty is filled
 * by fitNode() afterwards.
 *
 * @param {Object[]} nodes The nodes.
 * @param {number} cap The longest TeX.
 * @param {Object} room {mathDropped: how many were taken out}, updated.
 * @returns {Object[]}
 */
const withoutLongMath = (nodes, cap, room) => nodes.flatMap((node) => {
    if (node && (node.type === 'inlineMath' || node.type === 'blockMath')) {
        const latex = node.attrs && typeof node.attrs.latex === 'string' ? node.attrs.latex : '';
        if (latex.length > cap) {
            room.mathDropped++;
            return [];
        }
        return [node];
    }
    return node && Array.isArray(node.content) ? [{...node, content: withoutLongMath(node.content, cap, room)}] : [node];
});

/**
 * Nodes whose galleries hold at most a number of images, the first ones kept, wherever they sit.
 *
 * @param {Object[]} nodes The nodes.
 * @param {number} cap The most images of a gallery.
 * @param {Object} room {galleriesCut: how many galleries lost images}, updated.
 * @returns {Object[]}
 */
const withGalleriesCut = (nodes, cap, room) => nodes.map((node) => {
    if (node && node.type === 'gallery') {
        const images = node.attrs && Array.isArray(node.attrs.images) ? node.attrs.images : [];
        if (images.length <= cap) {
            return node;
        }
        room.galleriesCut++;
        return {...node, attrs: {...node.attrs, images: images.slice(0, cap)}};
    }
    return node && Array.isArray(node.content) ? {...node, content: withGalleriesCut(node.content, cap, room)} : node;
});

/**
 * Content brought within the caps that apply inside its blocks.
 *
 * @param {Object[]|null} nodes The content's top-level blocks, as JSON (a Fragment's toJSON()).
 * @param {Object} caps limits.js capsOf(), with listDepth and listItems.
 * @param {number} lists How many lists enclose the place it goes to.
 * @param {number} tocs How many tables of contents the document holds already.
 * @returns {Object} {nodes, notices (newNotices()), changed: whether anything was changed, tocsDropped: the
 *     tables of contents left out, mathDropped: the formulas left out, galleriesCut: the galleries cut to caps.gallery}.
 */
export const fitContent = (nodes, caps, lists = 0, tocs = 0) => {
    const notices = newNotices();
    const before = Array.isArray(nodes) ? nodes : [];
    const room = {left: Math.max(0, caps.toc - tocs), dropped: 0, mathDropped: 0, galleriesCut: 0};
    const cap = caps.mathLength === undefined ? Infinity : caps.mathLength;
    const images = caps.gallery === undefined ? Infinity : caps.gallery;
    const fitted = withoutLongMath(withGalleriesCut(before, images, room), cap, room);
    const after = withoutTocs(fitted.flatMap((node) => fitNode(node, caps, notices, lists)), room);
    return {nodes: after, notices, changed: JSON.stringify(after) !== JSON.stringify(before), tocsDropped: room.dropped,
        mathDropped: room.mathDropped, galleriesCut: room.galleriesCut};
};

/**
 * A slice of JSON blocks opened as ProseMirror opens pasted HTML: down the first and last blocks to their text,
 * stopping at an isolating node (a table cell, a container), so a paragraph's text joins the line at the caret.
 *
 * @param {Object} schema The editor's schema.
 * @param {Object[]} nodes The blocks.
 * @returns {Object} A Slice.
 */
export const sliceOf = (schema, nodes) => Slice.maxOpen(Fragment.fromJSON(schema, nodes), false);

/**
 * The first blocks of a slice; the cut end is closed.
 *
 * @param {Object} slice The slice.
 * @param {number} count How many of its top-level blocks.
 * @returns {Object} A Slice.
 */
const headOf = (slice, count) => {
    if (count >= slice.content.childCount) {
        return slice;
    }
    const kept = [];
    slice.content.forEach((node, offset, index) => {
        if (index < count) {
            kept.push(node);
        }
    });
    return new Slice(Fragment.fromArray(kept), count > 0 ? slice.openStart : 0, 0);
};

/**
 * Whether a slice goes in as whole blocks beside the textblock holding the caret, instead of joining its line: the
 * caret is in a non-empty textblock and the slice starts with a block other than a plain paragraph (ProseMirror
 * would merge a pasted heading, list or table into that line, losing its kind). A paragraph or inline text joins
 * the line as ProseMirror does; an empty textblock is replaced.
 *
 * @param {Object} selection The selection the slice goes to.
 * @param {Object} slice The slice.
 * @returns {boolean}
 */
export const blocksFirst = (selection, slice) => {
    const first = slice.content.firstChild;
    return selection.empty && selection.$from.parent.isTextblock && selection.$from.parent.content.size > 0
        && first !== null && first.isBlock && first.type.name !== 'paragraph';
};

/**
 * The transaction that puts a slice at a selection, as many of its top-level blocks as the caps let in.
 *
 * @param {Object} state The editor state.
 * @param {Object|null} selection Where it goes, or null for the state's selection.
 * @param {Object} slice The slice.
 * @returns {Object} {tr: the transaction, or null when no block fits; kept and dropped: blocks; cap: the cap the
 *     whole slice would have gone past, or null}.
 */
export const fittedInsert = (state, selection, slice) => {
    const from = (selection || state.selection).$from;
    const asBlocks = blocksFirst(selection || state.selection, slice);
    const make = (count) => {
        const tr = state.tr;
        if (selection) {
            tr.setSelection(selection);
        }
        const head = headOf(slice, count);
        if (!asBlocks) {
            return tr.replaceSelection(head);
        }
        // Whole blocks beside the textblock, never merged into it: at its end after it, at its start before it,
        // in its middle after splitting it.
        const closed = new Slice(head.content, 0, head.openEnd);
        let gap = from.parentOffset === 0 ? from.before() : from.after();
        if (from.parentOffset > 0 && from.parentOffset < from.parent.content.size) {
            tr.split(from.pos);
            gap = from.pos + 1;
        }
        tr.replaceRange(gap, gap, closed);
        return tr.setSelection(TextSelection.near(tr.doc.resolve(tr.mapping.map(gap, 1)), -1));
    };
    const total = slice.content.childCount;
    const whole = make(total);
    const cap = refusalOf(state, whole.doc);
    if (cap === null) {
        return {tr: whole, kept: total, dropped: 0, cap: null};
    }
    // More blocks never fit better than fewer: the largest count that keeps every cap, by halving.
    let low = 1;
    let high = total - 1;
    let best = null;
    while (low <= high) {
        const middle = Math.floor((low + high) / 2);
        const tr = make(middle);
        if (refusalOf(state, tr.doc) === null) {
            best = {tr, kept: middle};
            low = middle + 1;
        } else {
            high = middle - 1;
        }
    }
    return best ? {tr: best.tr, kept: best.kept, dropped: total - best.kept, cap}
        : {tr: null, kept: 0, dropped: total, cap};
};
