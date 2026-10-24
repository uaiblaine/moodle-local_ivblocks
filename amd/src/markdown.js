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
 * Markdown in the block editor (docs/PLAN-markdown.md): a text turned into blocks and inserted, from the
 * import launcher (tools/markdownimport.js) or a paste, and the typing shortcuts (mdshortcuts.js) attached.
 *
 * The vendored marked is loaded once the editor is ready, for the paste, or on the first import. What a
 * conversion leaves out is said in a toast, because the modal form hides the page's notification area.
 *
 * @module     local_ivblocks/markdown
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import {getString} from 'core/str';
import {add as addToast} from 'core/toast';
import Notification from 'core/notification';
import {LIMITS, isMarkdown, tokensToBlocks} from 'local_ivblocks/mdconvert';
import {attachShortcuts} from 'local_ivblocks/mdshortcuts';

/** @type {Promise<Function>|null} marked's lexer, once loaded. */
let lexerPromise = null;

/**
 * The vendored marked's lexer. Moodle's lazy AMD import hands back the module value itself.
 *
 * @returns {Promise<Function>}
 */
export const loadLexer = () => {
    if (!lexerPromise) {
        lexerPromise = import('local_ivblocks/libraries/marked').then((module) => {
            const marked = module.default || module;
            return (text) => marked.lexer(text);
        });
    }
    return lexerPromise;
};

/**
 * Tell the author what a conversion could not bring in.
 *
 * @param {Object} result The conversion: images turned into launchers, and whether a cap cut something.
 * @returns {Promise<void>}
 */
const announce = async(result) => {
    if (result.images > 0) {
        await addToast(getString('markdownimages', 'local_ivblocks', result.images), {type: 'warning', autohide: false,
            closeButton: true});
    }
    if (result.cut) {
        await addToast(getString('markdowncut', 'local_ivblocks'), {type: 'warning', autohide: false, closeButton: true});
    }
};

/**
 * Convert a Markdown text and insert its blocks after a block, or in its place.
 *
 * @param {Object} api The editor or a tool's API: blocks and caret.
 * @param {string} text The Markdown.
 * @param {number} index The block the text was pasted into or imported from.
 * @param {boolean} replace Whether that block goes: an empty paragraph, or the import launcher.
 * @returns {Promise<number>} The number of blocks inserted.
 */
export const insertMarkdown = async(api, text, index, replace) => {
    const lexer = await loadLexer();
    const capacity = LIMITS.blocks - api.blocks.getBlocksCount() + (replace ? 1 : 0);
    const result = tokensToBlocks(lexer(text), capacity);
    if (result.blocks.length > 0) {
        api.blocks.insertMany(result.blocks, index + 1);
        if (replace) {
            api.blocks.delete(index);
        }
        const last = index + result.blocks.length - (replace ? 1 : 0);
        try {
            api.caret.setToBlock(last, 'end');
        } catch (e) {
            // A launcher block has no input to put the caret in; the focus simply stays where it was.
        }
    }
    await announce(result);
    return result.blocks.length;
};

/**
 * @type {RegExp} Clipboard HTML written by Word, Excel, PowerPoint or Google Docs: left to the Office paste
 *     handler and Editor.js, never read as Markdown.
 */
const OFFICE_HTML = /urn:schemas-microsoft-com|mso-|docs-internal-guid|ProgId|google-sheets-html-origin/i;

/** @type {string} Elements that make clipboard HTML rich text rather than a copy of plain text. */
const RICH_ELEMENTS = 'h1, h2, h3, h4, h5, h6, ul, ol, li, table, blockquote, strong, b, em, i, u, img, a, hr';

/**
 * Whether the clipboard's HTML is only a wrapper around its text, as a code editor's copy is (`<div>` and
 * `<span>` for colours), so its text/plain is what the author meant. No HTML at all counts.
 *
 * @param {string} html The clipboard's text/html.
 * @returns {boolean}
 */
export const isPlainHtml = (html) => {
    if (!html || html.trim() === '') {
        return true;
    }
    if (OFFICE_HTML.test(html)) {
        return false;
    }
    const doc = new DOMParser().parseFromString(html, 'text/html');
    return !doc.body.querySelector(RICH_ELEMENTS);
};

/** @type {string[]} Block types a Markdown paste may add blocks after; in any other, only inline Markdown converts. */
const TEXT_BLOCKS = ['paragraph', 'header', 'quote', 'list'];

/**
 * Convert Markdown pasted as plain text (decision D1 of docs/PLAN-markdown.md).
 *
 * Listens in the capture phase on the holder, before Editor.js's own paste handler, and stops the event
 * only when it converts. A paste waits for nothing: until marked has loaded, every paste goes to Editor.js.
 * Clipboard HTML that is rich text, Office's above all, is left alone for the other handlers.
 *
 * @param {Object} editor The Editor.js instance.
 * @param {HTMLElement} holder The editor's holder.
 */
const attachPaste = (editor, holder) => {
    let lexer = null;
    loadLexer().then((loaded) => {
        lexer = loaded;
        return loaded;
    }).catch(() => null);

    holder.addEventListener('paste', (e) => {
        const target = e.target instanceof Element ? e.target : null;
        if (!lexer || !e.clipboardData || !target || target.closest('input, textarea')
                || !target.closest('[contenteditable="true"]')) {
            return;
        }
        const text = e.clipboardData.getData('text/plain');
        if (text.trim() === '' || !isPlainHtml(e.clipboardData.getData('text/html'))) {
            return;
        }
        const tokens = lexer(text);
        if (!isMarkdown(tokens)) {
            return;
        }
        const index = editor.blocks.getCurrentBlockIndex();
        const block = index >= 0 ? editor.blocks.getBlockByIndex(index) : null;
        if (!block) {
            return;
        }
        const result = tokensToBlocks(tokens);
        if (result.blocks.length === 1 && result.blocks[0].type === 'paragraph') {
            // Inline Markdown only: its markup goes in at the caret, in any text field.
            e.preventDefault();
            e.stopImmediatePropagation();
            document.execCommand('insertHTML', false, result.blocks[0].data.text);
            return;
        }
        if (!TEXT_BLOCKS.includes(block.name) || !block.holder.contains(target)) {
            return;
        }
        e.preventDefault();
        e.stopImmediatePropagation();
        insertMarkdown(editor, text, index, block.name === 'paragraph' && block.isEmpty).catch(Notification.exception);
    }, true);
};

/**
 * Markdown in the editor: paste and typing shortcuts.
 *
 * @param {Object} editor The Editor.js instance, ready.
 * @param {HTMLElement} holder The editor's holder.
 */
export const attachMarkdown = (editor, holder) => {
    attachPaste(editor, holder);
    attachShortcuts(editor, holder);
};
