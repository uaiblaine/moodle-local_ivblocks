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
 * What the editor's menus do, apart from how they are drawn: the "/" menu's entries and filter, "turn into",
 * inserting, moving, duplicating and deleting a block, the link rule and the table caps.
 *
 * Every change that moves content is checked against the schema before it is dispatched (moveNodeAt(),
 * duplicateNodeAt(), deleteNodeAt()), so a block never lands where the schema refuses it: an accordion, reveal,
 * flip card or callout never goes into an ivBody, and nothing but text goes into an ivTitle. The server applies
 * the same schema again on save (document::normalise()). The block caps are editor/limits.js's guard, which
 * refuses any transaction past one; the menus ask it first (refusalOf()) to show an entry as unavailable.
 *
 * @module     local_ivblocks/editor/commands
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import {Extension, Fragment, NodeSelection, Slice, TextSelection} from 'local_ivblocks/libraries/tiptap';
import {NEW_CONTAINERS, bodyAfterTitle, containerTransaction, tocTransaction} from 'local_ivblocks/editor/nodes';
import {refusalOf} from 'local_ivblocks/editor/limits';

/** @type {string[]} The kinds of "turn into", in the order the menus list them. */
export const TURN_INTO = ['paragraph', 'heading2', 'heading3', 'heading4', 'bulletList', 'orderedList', 'quote'];

/**
 * The "/" menu's entries, in the order it lists them: the entry's id (its string key in the tool config's `slash`
 * section), its icon, and words that find it besides its name, which are not shown (the usual short names, so
 * "h2" or "ul" work in every language).
 *
 * @type {Array}
 */
export const SLASH_ITEMS = [
    {id: 'paragraph', icon: 'text', keys: 'p paragraph text', kind: 'turn'},
    {id: 'heading2', icon: 'heading2', keys: 'h2 heading title', kind: 'turn'},
    {id: 'heading3', icon: 'heading3', keys: 'h3 heading subtitle', kind: 'turn'},
    {id: 'heading4', icon: 'heading4', keys: 'h4 heading', kind: 'turn'},
    {id: 'bulletList', icon: 'bulletList', keys: 'ul bullet list', kind: 'turn'},
    {id: 'orderedList', icon: 'orderedList', keys: 'ol numbered ordered list', kind: 'turn'},
    {id: 'quote', icon: 'quote', keys: 'blockquote quote', kind: 'turn'},
    {id: 'divider', icon: 'divider', keys: 'hr divider rule line separator', kind: 'divider'},
    {id: 'toc', icon: 'toc', keys: 'toc contents summary index', kind: 'toc'},
    {id: 'table', icon: 'table', keys: 'table grid', kind: 'table'},
    {id: 'image', icon: 'image', keys: 'image picture photo upload', kind: 'image'},
    {id: 'gallery', icon: 'gallery', keys: 'gallery images photos album', kind: 'gallery'},
    {id: 'file', icon: 'file', keys: 'file document pdf download attachment', kind: 'media'},
    {id: 'audio', icon: 'audio', keys: 'audio sound music podcast mp3', kind: 'media'},
    {id: 'video', icon: 'video', keys: 'video movie clip mp4 upload', kind: 'media'},
    {id: 'moodleImage', icon: 'moodleImage', keys: 'image picture moodle files repository', kind: 'image'},
    {id: 'embed', icon: 'embed', keys: 'video youtube vimeo embed slides docs h5p geogebra', kind: 'embed'},
    {id: 'bookmark', icon: 'bookmark', keys: 'bookmark link preview card url', kind: 'bookmark'},
    {id: 'math', icon: 'math', keys: 'math formula equation tex latex', kind: 'math'},
    {id: 'accordion', icon: 'accordion', keys: 'accordion collapse panel toggle', kind: 'container'},
    {id: 'reveal', icon: 'reveal', keys: 'reveal answer hidden toggle', kind: 'container'},
    {id: 'flipcard', icon: 'flipcard', keys: 'flipcard flip card', kind: 'container'},
    {id: 'callout', icon: 'callout', keys: 'callout warning note alert', kind: 'container'},
    {id: 'button', icon: 'button', keys: 'button link call action cta', kind: 'button'},
    {id: 'emoji', icon: 'emoji', keys: 'emoji smiley icon', kind: 'emoji'},
    {id: 'markdown', icon: 'markdown', keys: 'markdown md import file', kind: 'markdown'},
];

/**
 * Text folded for a search: lower case and without accents, so "titulo" finds "Título".
 *
 * @param {string} text The text.
 * @returns {string}
 */
const fold = (text) => String(text || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/**
 * Where a position sits, for what the menus offer there.
 *
 * @param {Object} $pos A resolved position.
 * @returns {Object} {inTitle, inBody, inCell}: in a container's title, in a container's body, in a table cell.
 */
export const placeOf = ($pos) => {
    const place = {inTitle: false, inBody: false, inCell: false};
    for (let depth = $pos.depth; depth > 0; depth--) {
        const name = $pos.node(depth).type.name;
        place.inTitle = place.inTitle || name === 'ivTitle';
        place.inBody = place.inBody || name === 'ivBody';
        place.inCell = place.inCell || name === 'tableCell' || name === 'tableHeader';
    }
    return place;
};

/**
 * How well a word matches an entry's name or keywords: 0 when a name starts with it, 1 when a word of a name
 * starts with it, 2 for any other substring, null for no match.
 *
 * @param {string[]} names The folded name and keywords of the entry.
 * @param {string} word The folded word.
 * @returns {?number}
 */
const wordRank = (names, word) => {
    let best = null;
    names.forEach((name) => {
        let rank = null;
        if (name.startsWith(word)) {
            rank = 0;
        } else if (name.split(/[^a-z0-9]+/).some((part) => part.startsWith(word))) {
            rank = 1;
        } else if (name.includes(word)) {
            rank = 2;
        }
        if (rank !== null && (best === null || rank < best)) {
            best = rank;
        }
    });
    return best;
};

/**
 * The rank of an entry for a query: the worst rank among the query's words, or null when a word matches
 * nothing. The name and the keywords rank alike, so "/tab" and "/table" both find the table first.
 *
 * @param {Object} item The entry, with its `label`.
 * @param {string[]} words The query's folded words.
 * @returns {?number}
 */
const matchRank = (item, words) => {
    const names = [fold(item.label), ...item.keys.split(/\s+/).map(fold)];
    let rank = 0;
    for (const word of words) {
        const found = wordRank(names, word);
        if (found === null) {
            return null;
        }
        rank = Math.max(rank, found);
    }
    return rank;
};

/**
 * The "/" menu's entries that fit a place, filtered by what the author typed after the "/", and ranked: names
 * that start with it, then names with a word that starts with it, then any other match (keywords count like
 * names; accents and case do not matter); within each group of a typed query the shorter name first, so "/table"
 * picks "Table" before "Table of contents", then the menu's order (all of it, for an empty query).
 *
 * A container (accordion, reveal, flip card, callout) and the table of contents sit at the top level only. From
 * inside a container's body or a table cell they would land outside the block the author is writing in, so they are
 * not offered there; and a table is not offered inside a table.
 *
 * @param {Object} strings The tool config's `slash` section: id => name, and `<id>Desc` => the one-line description.
 * The description is shown, not searched: words in it would add matches of rank 2 and reorder the tie-break.
 * @param {string} query What follows the "/".
 * @param {Object} place What placeOf() returns for the caret.
 * @returns {Array} The entries, each with its `label`.
 */
export const slashItems = (strings, query, place) => {
    const words = fold(query).split(/\s+/).filter((word) => word !== '');
    return SLASH_ITEMS
        .filter((item) => !(['container', 'toc'].includes(item.kind) && (place.inBody || place.inCell)))
        .filter((item) => !(item.kind === 'table' && place.inCell))
        .map((item) => ({...item, label: strings[item.id] || item.id, description: strings[`${item.id}Desc`] || ''}))
        .map((item, order) => ({item, order, rank: matchRank(item, words)}))
        .filter((found) => found.rank !== null)
        .sort((a, b) => (a.rank - b.rank) || (words.length ? a.item.label.length - b.item.label.length : 0) || (a.order - b.order))
        .map((found) => found.item);
};

/**
 * Whether the selection's blocks already are of a kind.
 *
 * @param {Object} editor The editor.
 * @param {string} kind One of TURN_INTO.
 * @returns {boolean}
 */
export const isKind = (editor, kind) => {
    switch (kind) {
        case 'paragraph':
            return editor.isActive('paragraph') && !editor.isActive('bulletList') && !editor.isActive('orderedList')
                && !editor.isActive('blockquote');
        case 'heading2':
        case 'heading3':
        case 'heading4':
            return editor.isActive('heading', {level: Number(kind.slice(-1))});
        case 'bulletList':
            return editor.isActive('bulletList');
        case 'orderedList':
            return editor.isActive('orderedList');
        case 'quote':
            return editor.isActive('blockquote');
        default:
            return false;
    }
};

/**
 * The text alignment of each text block in a range, in document order (null for none).
 *
 * @param {Object} doc The document.
 * @param {number} from The range's start.
 * @param {number} to The range's end.
 * @returns {Array}
 */
const alignmentsBetween = (doc, from, to) => {
    const found = [];
    doc.nodesBetween(from, to, (node) => {
        if (node.isTextblock) {
            found.push(node.attrs.textAlign === undefined ? null : node.attrs.textAlign);
            return false;
        }
        return true;
    });
    return found;
};

/**
 * A chain step that gives the text blocks of the selection back their alignments, in order.
 *
 * Every kind of "turn into" keeps the selection's text blocks and their order, but resets their attributes:
 * clearNodes() makes each a plain paragraph and setHeading() a heading of the level alone. A block of a type with
 * no alignment (none in this schema) is passed over.
 *
 * @param {Array} saved What alignmentsBetween() read before the change.
 * @returns {Function} A command for chain().command().
 */
const restoreAlignments = (saved) => ({tr}) => {
    let index = 0;
    const {from, to} = tr.selection;
    tr.doc.nodesBetween(from, to, (node, pos) => {
        if (!node.isTextblock) {
            return true;
        }
        const align = saved[index++];
        if (align !== undefined && node.attrs.textAlign !== undefined && node.attrs.textAlign !== align) {
            tr.setNodeMarkup(pos, undefined, {...node.attrs, textAlign: align});
        }
        return false;
    });
    return true;
};

/**
 * The chain that turns the selection's blocks into a kind, or null when they already are.
 *
 * A text style lifts the blocks out of a list or a quote first, as Notion does; a list of the other kind is
 * switched in place. The lift stops at a container's body and at a table cell, which are isolating. Each block
 * keeps its text alignment.
 *
 * @param {Object} chain A chain of the editor's.
 * @param {Object} editor The editor.
 * @param {string} kind One of TURN_INTO.
 * @returns {Object|null}
 */
const turnChain = (chain, editor, kind) => {
    if (isKind(editor, kind)) {
        return null;
    }
    const {from, to} = editor.state.selection;
    const saved = alignmentsBetween(editor.state.doc, from, to);
    let turned;
    switch (kind) {
        case 'paragraph':
            // Lifting resets every text block to the paragraph, its container's default.
            turned = chain.clearNodes();
            break;
        case 'heading2':
        case 'heading3':
        case 'heading4':
            turned = chain.clearNodes().setHeading({level: Number(kind.slice(-1))});
            break;
        case 'bulletList':
            turned = editor.isActive('orderedList') ? chain.toggleBulletList() : chain.clearNodes().toggleBulletList();
            break;
        case 'orderedList':
            turned = editor.isActive('bulletList') ? chain.toggleOrderedList() : chain.clearNodes().toggleOrderedList();
            break;
        case 'quote':
            turned = chain.clearNodes().toggleBlockquote();
            break;
        default:
            return null;
    }
    return turned.command(restoreAlignments(saved));
};

/**
 * The document a "turn into" would make, or null when it cannot run.
 *
 * A dry run of the real chain: can() would test each step on the unchanged document, and wrapping a list's line
 * in a quote only fits once the line is out of the list.
 *
 * @param {Object} editor The editor.
 * @param {string} kind One of TURN_INTO.
 * @returns {Object|null}
 */
const turnDryRun = (editor, kind) => {
    let doc = null;
    const chain = turnChain(editor.chain().setMeta('preventDispatch', true), editor, kind);
    const ran = chain ? chain.command(({tr}) => {
        doc = tr.doc;
        return true;
    }).run() : false;
    return ran ? doc : null;
};

/**
 * Whether the selection's blocks can be turned into a kind: never in a title, which holds plain text, nor when the
 * result goes past a cap (a quote is a block of its own around its lines, so wrapping counts one block more).
 *
 * @param {Object} editor The editor.
 * @param {string} kind One of TURN_INTO.
 * @returns {boolean}
 */
export const canTurnInto = (editor, kind) => {
    if (placeOf(editor.state.selection.$from).inTitle || !editor.state.selection.$from.parent.isTextblock) {
        return false;
    }
    if (isKind(editor, kind)) {
        return true;
    }
    const doc = turnDryRun(editor, kind);
    return doc !== null && refusalOf(editor.state, doc) === null;
};

/**
 * Turn the selection's blocks into a kind.
 *
 * @param {Object} editor The editor.
 * @param {string} kind One of TURN_INTO.
 * @returns {boolean} Whether the blocks are of that kind now.
 */
export const turnInto = (editor, kind) => {
    if (!canTurnInto(editor, kind)) {
        return false;
    }
    const chain = turnChain(editor.chain().focus(), editor, kind);
    return chain ? chain.run() : true;
};

/**
 * Whether a document fits the schema; every move and copy is checked with it before it is dispatched.
 *
 * @param {Object} doc A document.
 * @returns {boolean}
 */
const fits = (doc) => {
    try {
        doc.check();
        return true;
    } catch (e) {
        return false;
    }
};

/**
 * The transaction that inserts a block at the caret, or null when it does not fit there: in place of the caret's
 * empty line, or after the caret's block, going up to the first level that accepts it; then the caret goes into
 * it, or onto a new empty line after a block that holds no text (a divider, an image, a video), as typing would
 * expect, unless that line alone would go past a block cap. A caret in a title inserts at the start of its
 * container's body, since a title holds text only.
 *
 * @param {Object} state The editor state.
 * @param {Object} json The block, as JSON.
 * @returns {Object|null}
 */
export const insertBlockTransaction = (state, json) => {
    const node = state.schema.nodeFromJSON(json);
    const tr = state.tr;
    const body = bodyAfterTitle(state.selection.$from);
    if (body !== null) {
        tr.setSelection(TextSelection.near(tr.doc.resolve(body + 1)));
    }
    const {$from} = tr.selection;
    let at = null;
    const parent = $from.parent;
    if ($from.depth > 0 && parent.isTextblock && parent.content.size === 0) {
        const container = $from.node($from.depth - 1);
        const index = $from.index($from.depth - 1);
        if (container.canReplace(index, index + 1, Fragment.from(node))) {
            at = $from.before();
            tr.replaceWith(at, $from.after(), node);
        }
    }
    for (let depth = $from.depth; at === null && depth > 0; depth--) {
        const container = $from.node(depth - 1);
        const index = $from.indexAfter(depth - 1);
        if (container.canReplace(index, index, Fragment.from(node))) {
            at = $from.after(depth);
            tr.insert(at, node);
        }
    }
    if (at === null && $from.depth === 0) {
        at = tr.selection.to;
        tr.insert(at, node);
    }
    if (at === null || !fits(tr.doc)) {
        return null;
    }
    const $after = tr.doc.resolve(at + node.nodeSize);
    if (node.isAtom || node.isLeaf) {
        const next = $after.nodeAfter;
        const end = at + node.nodeSize;
        const line = Fragment.from(state.schema.nodes.paragraph.create());
        if (next && next.isTextblock) {
            tr.setSelection(TextSelection.create(tr.doc, end + 1));
        } else if (refusalOf(state, tr.doc.replace(end, end, new Slice(line, 0, 0))) === null
                || refusalOf(state, tr.doc) !== null) {
            tr.insert(end, line);
            tr.setSelection(TextSelection.create(tr.doc, end + 1));
        } else {
            // The empty line after it is a courtesy: where a cap leaves it no room, the block goes in alone, selected.
            tr.setSelection(NodeSelection.create(tr.doc, at));
        }
    } else {
        tr.setSelection(TextSelection.near(tr.doc.resolve(at + 1)));
    }
    return tr.scrollIntoView();
};

/**
 * Insert a block at the caret (insertBlockTransaction()). The transaction still meets the block caps' guard,
 * which refuses it, and tells the author, past a cap.
 *
 * @param {Object} editor The editor.
 * @param {Object} json The block, as JSON.
 * @returns {boolean} Whether it was inserted.
 */
export const insertBlock = (editor, json) => {
    const {state, view} = editor;
    const tr = insertBlockTransaction(state, json);
    if (tr === null) {
        return false;
    }
    view.dispatch(tr);
    view.focus();
    return editor.state.doc !== state.doc;
};

/**
 * A new table as JSON: a header row and empty cells, as the "/" menu inserts it.
 *
 * @param {number} rows Its rows, the header row included.
 * @param {number} columns Its columns.
 * @returns {Object}
 */
export const newTable = (rows, columns) => ({
    type: 'table',
    content: Array.from({length: rows}, (row, index) => ({
        type: 'tableRow',
        content: Array.from({length: columns}, () => ({
            type: index === 0 ? 'tableHeader' : 'tableCell',
            content: [{type: 'paragraph'}],
        })),
    })),
});

/**
 * Insert one of our containers from a menu: after the top-level block holding the caret (nodes.js
 * containerTransaction()), since a container sits at the top level only. A flip card next to a full run of cards
 * is refused by the caps' guard: two cards side by side are one run.
 *
 * @param {Object} editor The editor.
 * @param {string} type accordion, reveal, flipcard or callout.
 */
export const insertNewContainer = (editor, type) => {
    editor.view.dispatch(containerTransaction(editor.state, NEW_CONTAINERS[type]()));
    editor.view.focus();
};

/** @type {Object} A new block formula, as the "/" menu inserts it: no TeX yet, which its popover asks for. */
const NEW_MATH = {type: 'blockMath', attrs: {latex: ''}};

/** @type {Object} A new button card, as the "/" menu inserts it: no text or link yet, which its popover asks for. */
const NEW_BUTTON = {type: 'button', attrs: {text: '', url: '', align: 'left'}};

/**
 * The position of the block of a type that insertBlock() has just inserted: the block before the caret's new line, or
 * the selected node where a cap left no room for that line (insertBlockTransaction()).
 *
 * @param {Object} editor The editor.
 * @param {string} name The node type.
 * @returns {number|null}
 */
const insertedAt = (editor, name) => {
    const {selection, doc} = editor.state;
    if (selection instanceof NodeSelection) {
        return selection.node.type.name === name ? selection.from : null;
    }
    if (selection.$from.depth > 0) {
        const $line = doc.resolve(selection.$from.before());
        return $line.nodeBefore && $line.nodeBefore.type.name === name ? $line.pos - $line.nodeBefore.nodeSize : null;
    }
    return null;
};

/**
 * Insert a block formula at the caret (insertBlock()) and open its popover.
 *
 * @param {Object} editor The editor.
 * @param {Function} open (pos) => void: opens the formula popover (editor/math.js).
 * @returns {boolean} Whether it was inserted.
 */
export const insertMath = (editor, open) => {
    if (!insertBlock(editor, NEW_MATH)) {
        return false;
    }
    const pos = insertedAt(editor, 'blockMath');
    if (pos !== null) {
        open(pos);
    }
    return true;
};

/**
 * Insert a button card at the caret (insertBlock()) and open its popover, which asks for its text and link.
 *
 * @param {Object} editor The editor.
 * @param {Function} open (pos) => void: opens the button popover (editor/nodes.js openButton()).
 * @returns {boolean} Whether it was inserted.
 */
export const insertButton = (editor, open) => {
    if (!insertBlock(editor, NEW_BUTTON)) {
        return false;
    }
    const pos = insertedAt(editor, 'button');
    if (pos !== null) {
        open(pos);
    }
    return true;
};

/**
 * Insert a bookmark card at the caret (insertBlock()), then hand its position on: to the popover for a card without a
 * link, to the preview's fill for one whose link the "/" query named (editor/bookmark.js).
 *
 * @param {Object} editor The editor.
 * @param {string} url The card's link, or '' for none yet.
 * @param {Function} then (pos) => void, called with the new card's position.
 * @returns {boolean} Whether it was inserted.
 */
export const insertBookmark = (editor, url, then) => {
    if (!insertBlock(editor, {type: 'bookmark', attrs: {url, title: '', description: '', publisher: '', thumbnail: ''}})) {
        return false;
    }
    const pos = insertedAt(editor, 'bookmark');
    if (pos !== null) {
        then(pos);
    }
    return true;
};

/**
 * Insert the table of contents from a menu, at the top level (nodes.js tocTransaction()). A second one is refused
 * by the caps' guard, which tells the author.
 *
 * @param {Object} editor The editor.
 */
export const insertToc = (editor) => {
    editor.view.dispatch(tocTransaction(editor.state));
    editor.view.focus();
};

/**
 * The cap a "/" menu entry would go past where the caret is, or null when it fits.
 *
 * A dry run of the entry's own insert, on the document without the "/query" the menu deletes first, so an entry
 * picked on a line of its own replaces that line as it will. An image or a video is chosen only after the menu
 * closes, so a stand-in of the same type takes its place: whatever its source, it counts as one block in the
 * same spot.
 *
 * @param {Object} editor The editor.
 * @param {Object} item The entry (SLASH_ITEMS).
 * @param {Object|null} range {from, to}: the "/query", or null.
 * @returns {string|null} One of limits.js CAPS.
 */
export const slashRefusal = (editor, item, range = null) => {
    const state = range ? editor.state.apply(editor.state.tr.delete(range.from, range.to)) : editor.state;
    let tr = null;
    switch (item.kind) {
        case 'turn':
            // A "turn into" goes past a cap only by wrapping lines in a quote, which is a block of its own.
            if (isKind(editor, item.id)) {
                return null;
            }
            return refusalOf(editor.state, turnDryRun(editor, item.id) || editor.state.doc);
        case 'divider':
            tr = insertBlockTransaction(state, {type: 'horizontalRule'});
            break;
        case 'table':
            tr = insertBlockTransaction(state, newTable(1, 1));
            break;
        case 'image':
            tr = insertBlockTransaction(state, {type: 'image', attrs: {src: 'about:blank'}});
            break;
        case 'gallery':
            // An image block when one file is chosen: the same one block in the same spot.
            tr = insertBlockTransaction(state, {type: 'gallery', attrs: {images: [], caption: ''}});
            break;
        case 'media':
            // The entry's id is the card's node type: file, audio or video.
            tr = insertBlockTransaction(state, {type: item.id, attrs: {src: 'about:blank'}});
            break;
        case 'embed':
            tr = insertBlockTransaction(state, {type: 'embed'});
            break;
        case 'bookmark':
            tr = insertBlockTransaction(state, {type: 'bookmark', attrs: {url: 'about:blank'}});
            break;
        case 'math':
            tr = insertBlockTransaction(state, NEW_MATH);
            break;
        case 'button':
            tr = insertBlockTransaction(state, NEW_BUTTON);
            break;
        case 'container':
            tr = containerTransaction(state, NEW_CONTAINERS[item.id]());
            break;
        case 'toc':
            // A second table of contents is refused by the guard's `toc` cap, named by the limits string.
            tr = tocTransaction(state);
            break;
        case 'emoji':
            // The picker inserts text, which no cap counts.
            return null;
        case 'markdown':
            // The import inserts what fits and says what was left out (editor/fit.js): it is never refused whole.
            return null;
    }
    return tr === null ? null : refusalOf(state, tr.doc);
};

/**
 * The block a position is in that a move, a copy or a delete applies to, from the inside out: a title and a
 * body belong to their container, a list item's first line to its item, a cell's content to its table, and a
 * flip card's front image to its card.
 *
 * @param {Object} state The editor state.
 * @returns {number[]} The positions of the candidates, innermost first.
 */
export const movableAt = (state) => {
    const {selection} = state;
    const found = [];
    if (selection instanceof NodeSelection) {
        const $node = state.doc.resolve(selection.from);
        if (!(selection.node.type.name === 'image' && $node.parent.type.name === 'flipcard')) {
            found.push(selection.from);
        }
    }
    const {$from} = selection;
    for (let depth = $from.depth; depth > 0; depth--) {
        const node = $from.node(depth);
        const parent = $from.node(depth - 1);
        const name = node.type.name;
        if (['ivTitle', 'ivBody', 'tableRow', 'tableCell', 'tableHeader'].includes(name)) {
            continue;
        }
        if (node.isTextblock && parent.type.name === 'listItem' && $from.index(depth - 1) === 0) {
            continue;
        }
        if (['tableCell', 'tableHeader'].includes(parent.type.name)) {
            continue;
        }
        found.push($from.before(depth));
    }
    return found;
};

/**
 * Where the selection goes after a block moved: kept in the moved block when it was there, so the caret stays
 * where the author was typing; otherwise at the block's start.
 *
 * @param {Object} tr The transaction that moved it.
 * @param {Object} selection The selection before the move.
 * @param {number} from The block's old position.
 * @param {number} to The block's old end.
 * @param {number} start The block's new position.
 * @param {Object} node The block.
 */
const keepSelection = (tr, selection, from, to, start, node) => {
    const shift = start - from;
    if (selection.from >= from && selection.to <= to) {
        if (selection instanceof NodeSelection) {
            tr.setSelection(NodeSelection.create(tr.doc, selection.from + shift));
        } else {
            tr.setSelection(TextSelection.create(tr.doc, selection.anchor + shift, selection.head + shift));
        }
    } else if (node.isAtom) {
        tr.setSelection(NodeSelection.create(tr.doc, start));
    } else {
        tr.setSelection(TextSelection.near(tr.doc.resolve(start + 1)));
    }
};

/**
 * A transaction that moves the block at a position one place up or down, or null when it cannot go there.
 *
 * The block changes places with its neighbour, which it passes whole: a paragraph moved past an accordion goes
 * to the other side of it, never into it. At either end of a container's body it leaves the container, to the
 * top level before or after it, and an emptied body keeps an empty line. Elsewhere, at the end of its parent, it
 * does not move. The result must fit the schema.
 *
 * @param {Object} state The editor state.
 * @param {number} pos The block's position.
 * @param {number} direction -1 for up, 1 for down.
 * @returns {Object|null}
 */
export const moveNodeAt = (state, pos, direction) => {
    const node = state.doc.nodeAt(pos);
    if (!node || pos < 0) {
        return null;
    }
    const $pos = state.doc.resolve(pos);
    const parent = $pos.parent;
    const index = $pos.index();
    const end = pos + node.nodeSize;
    const tr = state.tr;
    let start;
    const target = index + direction;
    if (target >= 0 && target < parent.childCount) {
        const sibling = parent.child(target);
        const swapped = Fragment.fromArray(direction < 0 ? [node, sibling] : [sibling, node]);
        // The exact content check: a replace that does not fit would otherwise be fitted by dropping a node.
        if (!parent.canReplace(Math.min(index, target), Math.max(index, target) + 1, swapped)) {
            return null;
        }
        if (direction < 0) {
            tr.replaceWith(pos - sibling.nodeSize, end, Fragment.fromArray([node, sibling]));
            start = pos - sibling.nodeSize;
        } else {
            tr.replaceWith(pos, end + sibling.nodeSize, Fragment.fromArray([sibling, node]));
            start = pos + sibling.nodeSize;
        }
    } else if (parent.type.name === 'ivBody' && $pos.depth >= 2) {
        const at = $pos.index(0) + (direction < 0 ? 0 : 1);
        if (!state.doc.canReplace(at, at, Fragment.from(node))) {
            return null;
        }
        if (parent.childCount === 1) {
            tr.replaceWith(pos, end, state.schema.nodes.paragraph.create());
        } else {
            tr.delete(pos, end);
        }
        // A container is a child of the document (the schema's `container` group): the one to leave is at depth 1.
        start = direction < 0 ? $pos.before(1) : tr.mapping.map($pos.after(1));
        tr.insert(start, node);
    } else {
        return null;
    }
    if (!fits(tr.doc)) {
        return null;
    }
    keepSelection(tr, state.selection, pos, end, start, node);
    return tr.scrollIntoView();
};

/**
 * Move the block holding the caret one place up or down (Alt+Up, Alt+Down): the innermost block that can go
 * there moves, so the caret's paragraph moves inside a quote, and the quote moves once the paragraph is at its
 * end. From a table cell the table moves, as the grip drags it. A list item stops at the end of its list, where
 * moving the whole list would surprise.
 *
 * @param {Object} editor The editor.
 * @param {number} direction -1 for up, 1 for down.
 * @returns {boolean} Whether a block moved.
 */
export const moveBlock = (editor, direction) => {
    const {state, view} = editor;
    for (const pos of movableAt(state)) {
        const tr = moveNodeAt(state, pos, direction);
        if (tr) {
            view.dispatch(tr);
            return true;
        }
        if (state.doc.nodeAt(pos).type.name === 'listItem') {
            return false;
        }
    }
    return false;
};

/**
 * A transaction that puts a copy of the block at a position right after it, or null when the copy does not fit.
 *
 * @param {Object} state The editor state.
 * @param {number} pos The block's position.
 * @returns {Object|null}
 */
export const duplicateNodeAt = (state, pos) => {
    const node = state.doc.nodeAt(pos);
    if (!node) {
        return null;
    }
    const at = pos + node.nodeSize;
    const $pos = state.doc.resolve(pos);
    const copy = node.copy(node.content);
    if (!$pos.parent.canReplace($pos.index() + 1, $pos.index() + 1, Fragment.from(copy))) {
        return null;
    }
    const tr = state.tr.insert(at, copy);
    if (!fits(tr.doc)) {
        return null;
    }
    tr.setSelection(node.isAtom ? NodeSelection.create(tr.doc, at) : TextSelection.near(tr.doc.resolve(at + 1)));
    return tr.scrollIntoView();
};

/** @type {string[]} Nodes that must hold a block: deleting their only one leaves an empty line in them. */
const HOLDERS = ['doc', 'ivBody', 'tableCell', 'tableHeader'];

/**
 * A transaction that deletes the block at a position. A block alone in a list, a quote or an accordion takes it
 * along; the only block of the document, a body or a cell becomes an empty line.
 *
 * @param {Object} state The editor state.
 * @param {number} pos The block's position.
 * @returns {Object|null}
 */
export const deleteNodeAt = (state, pos) => {
    let node = state.doc.nodeAt(pos);
    if (!node) {
        return null;
    }
    let $pos = state.doc.resolve(pos);
    while ($pos.depth > 0 && $pos.parent.childCount === 1 && !HOLDERS.includes($pos.parent.type.name)) {
        pos = $pos.before();
        node = $pos.parent;
        $pos = state.doc.resolve(pos);
    }
    const tr = $pos.parent.childCount === 1
        ? state.tr.replaceWith(pos, pos + node.nodeSize, state.schema.nodes.paragraph.create())
        : state.tr.delete(pos, pos + node.nodeSize);
    if (!fits(tr.doc)) {
        return null;
    }
    tr.setSelection(TextSelection.near(tr.doc.resolve(Math.min(pos, tr.doc.content.size))));
    return tr.scrollIntoView();
};

/**
 * Put the caret in a block, or select it when it holds no text, so the selection's commands apply to it.
 *
 * @param {Object} editor The editor.
 * @param {number} pos The block's position.
 */
export const selectBlock = (editor, pos) => {
    const {state, view} = editor;
    const node = state.doc.nodeAt(pos);
    if (!node) {
        return;
    }
    const selection = node.isAtom ? NodeSelection.create(state.doc, pos) : TextSelection.near(state.doc.resolve(pos + 1));
    view.dispatch(state.tr.setSelection(selection));
};

/**
 * A link target as the author typed it, or null when the server would refuse it.
 *
 * The rule of document::link_href(): web (http, https) and email (mailto) links, and relative ones; never
 * javascript, data or any other scheme. Browsers ignore control characters and spaces inside a scheme, so the
 * check reads the target without them. A target starting with "www." gets https, the scheme it means.
 *
 * @param {string} text What the author typed.
 * @returns {string|null}
 */
export const linkHref = (text) => {
    let href = String(text || '').trim();
    if (href === '' || href.length > 2048) {
        return null;
    }
    if (/^www\./i.test(href)) {
        href = `https://${href}`;
    }
    const compact = Array.from(href).filter((c) => c.charCodeAt(0) > 0x20 && c.charCodeAt(0) !== 0x7f).join('').toLowerCase();
    const scheme = compact.match(/^([a-z][a-z0-9+.-]*):/);
    if (scheme) {
        return ['http', 'https', 'mailto'].includes(scheme[1]) ? href : null;
    }
    // Without a scheme, a colon before the first slash, question mark or hash would still read as one.
    return /^[^/?#]*:/.test(compact) ? null : href;
};

/**
 * The table holding the caret.
 *
 * @param {Object} state The editor state.
 * @returns {Object|null} {node, pos}, or null outside a table.
 */
export const tableAt = (state) => {
    const {$from} = state.selection;
    for (let depth = $from.depth; depth > 0; depth--) {
        if ($from.node(depth).type.name === 'table') {
            return {node: $from.node(depth), pos: $from.before(depth)};
        }
    }
    return null;
};

/**
 * A table's size against the server's caps (document::TABLE_MAX_ROWS and TABLE_MAX_COLS).
 *
 * The width is the first row's: prosemirror-tables keeps every row of a table as wide as the others.
 *
 * @param {Object} table The table node.
 * @param {Object} limits {tableRows, tableColumns}.
 * @returns {Object} {rows, columns, canAddRow, canAddColumn}.
 */
export const tableSize = (table, limits) => {
    let columns = 0;
    if (table.childCount) {
        table.child(0).forEach((cell) => {
            columns += cell.attrs.colspan || 1;
        });
    }
    const rows = table.childCount;
    return {rows, columns, canAddRow: rows < limits.tableRows, canAddColumn: columns < limits.tableColumns};
};

/**
 * Whether a table's first row is a header row.
 *
 * @param {Object} table The table node.
 * @returns {boolean}
 */
export const hasHeaderRow = (table) => {
    if (!table.childCount) {
        return false;
    }
    let header = true;
    table.child(0).forEach((cell) => {
        header = header && cell.type.name === 'tableHeader';
    });
    return header;
};

/**
 * Alt+Up and Alt+Down: the keyboard's way to move a block, since the grip that drags one is for the mouse only.
 *
 * @type {Object}
 */
export const MoveKeys = Extension.create({
    name: 'ivMoveKeys',
    addKeyboardShortcuts() {
        // Handled even when nothing moves, so the browser does not move the caret to the line's start instead.
        return {
            'Alt-ArrowUp': ({editor}) => moveBlock(editor, -1) || true,
            'Alt-ArrowDown': ({editor}) => moveBlock(editor, 1) || true,
        };
    },
});
