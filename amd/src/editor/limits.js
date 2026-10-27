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
 * The server's caps on blocks, applied in the editor so the author learns of one before the save cuts there.
 *
 * The caps are document::normalise()'s, passed in by the form (fbform::editor_context(), `data-limits`); the table's
 * and the lists' shape what a paste brings in (editor/fit.js), the others are held here:
 * - maxBlocks: blocks in the whole document, counted where they sit in the document, a container's body or a
 *   quote (document::MAX_BLOCKS); a list's and a table's own blocks belong to their list or table;
 * - containerBlocks: blocks in one body, quote, list item or table cell (document::CONTAINER_MAX_BLOCKS);
 * - accordionPanels: panels in one accordion (document::ACCORDION_MAX_PANELS);
 * - flipcardRun: consecutive flip cards, which the learner page draws as one grid (document::FLIPCARD_RUN_MAX).
 *   Two cards side by side are one run whatever the order they came in, so a full run takes no more cards; a
 *   block between two cards starts a new one;
 * - toc: tables of contents in the document (document::TOC_MAX);
 * - gallery: images in one gallery card (document::GALLERY_MAX), wherever the card sits. galleryMin
 *   (document::GALLERY_MIN) is read here too, for the "/" entry, which inserts an image block for a single file.
 *
 * buttonText (document::BUTTON_TEXT_MAX), the longest text of a button card, is read here too and held by its popover
 * (nodes.js).
 *
 * maxBytes (the context's upload limit, document::upload_max_bytes()), videoBytes (document::VIDEO_MAX_BYTES) and
 * videoTracks (document::VIDEO_TRACKS_MAX) are read here too and held where a file is chosen or a track added, and
 * mediaTitle, fileCaption and trackLabel (document::MEDIA_TITLE_MAX, FILE_CAPTION_MAX, TRACK_LABEL_MAX) by the cards'
 * fields (editor/media.js). bookmarkTitle, bookmarkDescription and bookmarkPublisher (document::BOOKMARK_TITLE_MAX,
 * BOOKMARK_DESCRIPTION_MAX, BOOKMARK_PUBLISHER_MAX) are held by the bookmark popover's fields (editor/bookmark.js).
 *
 * mathLength (document::MATH_MAX), the longest TeX of a formula, is read here with the others but held where a
 * formula is written: the popover's text area, the typing rule and the selection's "Formula" (editor/math.js), and
 * the fit of a paste or an import (editor/fit.js).
 *
 * One ProseMirror filterTransaction holds every path that changes the document: typing, paste, drop, a drag of a
 * block, the menus, undo and redo, and Tiptap's own commands. A transaction is refused, whole, when it takes the
 * document further past a cap than it was; a document that arrives past one (it never should, the server caps
 * every save) can still be edited down. The editor counts every block, empty lines included, where the server
 * drops empty paragraphs before counting: the editor stops at the cap or before the server would, never after.
 *
 * @module     local_ivblocks/editor/limits
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import {Extension, Plugin, PluginKey} from 'local_ivblocks/libraries/tiptap';

/** @type {string[]} The cap names, most specific first: the order a refusal is reported in. */
export const CAPS = ['toc', 'gallery', 'flipcardRun', 'accordionPanels', 'containerBlocks', 'maxBlocks'];

/** @type {string[]} Nodes whose children count as blocks of the document (document::blocks(), $counted). */
const COUNTED = ['doc', 'ivBody', 'blockquote'];

/** @type {string[]} Nodes holding at most containerBlocks blocks (document::blocks(), 'body', 'quote', 'item', 'cell'). */
const HOLDERS = ['ivBody', 'blockquote', 'listItem', 'tableCell', 'tableHeader'];

/** @type {Object} The guard's plugin key: commands find the running guard through it. */
export const limitsKey = new PluginKey('ivLimits');

/**
 * The caps, from the form's limits; a cap the form does not give is no cap in the editor (the server's still
 * holds), since the numbers live on the server only.
 *
 * @param {Object|null} given The form's limits.
 * @returns {Object} Cap name => number.
 */
export const capsOf = (given) => {
    const caps = {};
    ['maxBlocks', 'containerBlocks', 'accordionPanels', 'flipcardRun', 'toc', 'tableRows', 'tableColumns', 'listDepth',
        'listItems', 'mathLength', 'buttonText', 'gallery', 'galleryMin', 'maxBytes', 'videoBytes', 'videoTracks',
        'mediaTitle', 'fileCaption', 'trackLabel', 'bookmarkTitle', 'bookmarkDescription', 'bookmarkPublisher']
        .forEach((name) => {
            const value = given ? Number(given[name]) : NaN;
            caps[name] = Number.isInteger(value) && value > 0 ? value : Infinity;
        });
    return caps;
};

/**
 * How many nodes of a type a document holds, at any depth.
 *
 * @param {Object} doc The document.
 * @param {string} name The node type's name.
 * @returns {number}
 */
export const countOf = (doc, name) => {
    let found = 0;
    doc.descendants((node) => {
        found += node.type.name === name ? 1 : 0;
        return !node.isTextblock;
    });
    return found;
};

/**
 * How far a document is past each cap: the blocks over a cap, summed over every node that has one.
 *
 * Only nodes that hold blocks are walked; a text block's inline content never counts.
 *
 * @param {Object} doc The document.
 * @param {Object} caps What capsOf() returns.
 * @returns {Object} Cap name => blocks past it (0 within it).
 */
export const excess = (doc, caps) => {
    const over = {toc: 0, gallery: 0, flipcardRun: 0, accordionPanels: 0, containerBlocks: 0, maxBlocks: 0};
    let blocks = 0;
    let tocs = 0;
    const visit = (node) => {
        const name = node.type.name;
        if (COUNTED.includes(name)) {
            blocks += node.childCount;
        }
        if (HOLDERS.includes(name)) {
            over.containerBlocks += Math.max(0, node.childCount - caps.containerBlocks);
        }
        if (name === 'accordion') {
            over.accordionPanels += Math.max(0, node.childCount - caps.accordionPanels);
        }
        let run = 0;
        node.forEach((child) => {
            tocs += child.type.name === 'tableOfContents' ? 1 : 0;
            if (child.type.name === 'gallery') {
                const images = Array.isArray(child.attrs.images) ? child.attrs.images.length : 0;
                over.gallery += Math.max(0, images - caps.gallery);
            }
            run = child.type.name === 'flipcard' ? run + 1 : 0;
            if (run > caps.flipcardRun) {
                over.flipcardRun++;
            }
            if (!child.isTextblock && !child.isLeaf) {
                visit(child);
            }
        });
    };
    visit(doc);
    over.maxBlocks = Math.max(0, blocks - caps.maxBlocks);
    over.toc = Math.max(0, tocs - caps.toc);
    return over;
};

/**
 * The cap a change goes further past, or null when it keeps every cap.
 *
 * @param {Object} before excess() of the document before.
 * @param {Object} after excess() of the document after.
 * @returns {string|null} One of CAPS.
 */
export const refusalBetween = (before, after) => CAPS.find((name) => after[name] > before[name]) || null;

/**
 * The cap a new document would go further past than the state's, by the editor's running guard; null when it
 * keeps every cap, or when the editor runs no guard.
 *
 * @param {Object} state The editor state.
 * @param {Object} doc The document a change would make.
 * @returns {string|null} One of CAPS.
 */
export const refusalOf = (state, doc) => {
    const guard = limitsKey.get(state);
    if (!guard || doc === state.doc) {
        return null;
    }
    return refusalBetween(guard.spec.measure(state.doc), guard.spec.measure(doc));
};

/**
 * Whether a transaction keeps every cap; for the menus, which show an action they would refuse as unavailable.
 *
 * @param {Object} state The editor state.
 * @param {Object|null} tr The transaction, or null for an action that cannot run at all.
 * @returns {boolean}
 */
export const allows = (state, tr) => tr !== null && refusalOf(state, tr.doc) === null;

/**
 * The guard as an extension.
 *
 * @param {Object} caps What capsOf() returns.
 * @param {Function} refuse Called with the cap's name when a transaction is refused; not for the transactions
 *     another plugin appends (StarterKit's trailing line after a last divider or table), which the author did not
 *     make and which are refused without a word.
 * @returns {Object} A Tiptap extension.
 */
export const limitGuard = (caps, refuse) => Extension.create({
    name: 'ivLimits',
    addProseMirrorPlugins() {
        const measured = new WeakMap();
        const measure = (doc) => {
            if (!measured.has(doc)) {
                measured.set(doc, excess(doc, caps));
            }
            return measured.get(doc);
        };
        let view = null;
        return [new Plugin({
            key: limitsKey,
            measure,
            view: (editorView) => {
                view = editorView;
                return {};
            },
            filterTransaction: (tr, state) => {
                if (!tr.docChanged) {
                    return true;
                }
                const cap = refusalBetween(measure(state.doc), measure(tr.doc));
                // ProseMirror marks an appended transaction only once it passed the filters; one is told apart by its
                // state, which is the one its root transaction made, not the view's.
                if (cap !== null && (!view || state === view.state)) {
                    refuse(cap);
                }
                return cap === null;
            },
        })];
    },
});
