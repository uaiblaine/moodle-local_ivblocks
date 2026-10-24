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
 * Paste from Word and Excel into an Editor.js editor as clean, faithful blocks.
 *
 * A capture-phase listener on the editor's holder takes a paste whose HTML comes from Word or Excel
 * before Editor.js's own listener (on the same holder, bubble phase) sees it, cleans the HTML into
 * standard HTML any editor could take (local_ivblocks/paste/office), turns that into Editor.js block data
 * (local_ivblocks/paste/blocks) and inserts the blocks through the editor's API. Any other
 * paste is left to Editor.js, and to the Markdown handler, which takes only plain text. Each editor,
 * nested ones included, installs its own listener, and a listener acts only on pastes inside its own
 * holder. See docs/PLAN-paste.md.
 *
 * @module     local_ivblocks/paste
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import {getStrings} from 'core/str';
import {add as addToast} from 'core/toast';
import {cleanOffice, officeSource} from 'local_ivblocks/paste/office';
import {htmlToBlocks} from 'local_ivblocks/paste/blocks';

export {cleanOffice, officeSource};

/**
 * Pasted Office HTML as Editor.js blocks: the editor-agnostic cleaner, then the Editor.js adapter.
 *
 * @param {string} html The clipboard's text/html.
 * @param {Object} options {rtf: the clipboard's text/rtf, tools: the target editor's block tools (all
 *     when absent), inline: true for lines of inline HTML instead of blocks}.
 * @returns {Object} {clean: the clean HTML, blocks, html (inline only), notices: {imagesSkipped,
 *     columnsDropped, tablesSplit}}.
 */
export const convert = (html, options = {}) => {
    const cleaned = cleanOffice(html, {rtf: options.rtf});
    const result = htmlToBlocks(cleaned.html, {tools: options.tools, inline: options.inline});
    result.notices.imagesSkipped += cleaned.notices.imagesSkipped;
    return Object.assign({clean: cleaned.html}, result);
};

/** @type {WeakMap<HTMLElement, Function>} The listener installed on each editor's holder. */
const holders = new WeakMap();

/** @type {string[]} Blocks a paste adds blocks after; inside any other block it is pasted inline (D9). */
const BLOCK_TARGETS = ['paragraph', 'header', 'list', 'quote'];

/** @type {number} Blocks a document keeps, as document::MAX_BLOCKS. */
const MAX_BLOCKS = 500;

/**
 * The holder of the editor a node belongs to: the nearest registered holder up from it.
 *
 * @param {Node} node The paste's target.
 * @returns {HTMLElement|null}
 */
const holderOf = (node) => {
    for (let element = node instanceof Element ? node : node.parentElement; element; element = element.parentElement) {
        if (holders.has(element)) {
            return element;
        }
    }
    return null;
};

/**
 * Whether a paste goes into a native text field, which the browser fills with plain text.
 *
 * @param {Node} node The paste's target.
 * @returns {boolean}
 */
const isNativeInput = (node) => node instanceof HTMLInputElement || node instanceof HTMLTextAreaElement;

/**
 * The messages for what a paste left out, as {key, a} for lang strings.
 *
 * @param {Object} notices The converter's counters, plus blocksDropped.
 * @returns {Object[]}
 */
const messages = (notices) => {
    const list = [];
    if (notices.imagesSkipped) {
        list.push({key: 'pasteimagesskipped', a: notices.imagesSkipped});
    }
    if (notices.columnsDropped) {
        list.push({key: 'pastecolumnsdropped', a: notices.columnsDropped});
    }
    if (notices.tablesSplit) {
        list.push({key: 'pastetablesplit', a: notices.tablesSplit});
    }
    if (notices.blocksDropped) {
        list.push({key: 'pasteblocksdropped', a: notices.blocksDropped});
    }
    return list;
};

/**
 * Tell the author what a paste left out, in one toast: the page's notification area is behind the modal.
 *
 * @param {Object[]} list Messages as {key, a}.
 * @returns {Promise<void>}
 */
const showNotices = async(list) => {
    const strings = await getStrings(list.map(({key, a}) => ({key, component: 'local_ivblocks', param: a})));
    await addToast(strings.join('<br>'), {type: 'info', autohide: false, closeButton: true});
};

/**
 * Upload the images of the pasted blocks, in order; an image that cannot be read or stored is left out.
 * The upload reports its own errors (fbmain's uploadImage()), so only images never sent are counted.
 *
 * @param {Object[]} blocks Blocks from convert().
 * @param {Function|undefined} upload (File) => Promise of the Image tool's upload response.
 * @param {Object} notices Counters; imagesSkipped is raised here.
 * @returns {Promise<Object[]>} The blocks to insert.
 */
const uploadImages = async(blocks, upload, notices) => {
    const kept = [];
    let number = 0;
    for (const block of blocks) {
        if (block.type !== 'image') {
            kept.push(block);
            continue;
        }
        number++;
        let file = null;
        try {
            // A data URI (Word's RTF pictures, embedded images) or the blob Safari makes of a pasted image.
            const blob = await (await fetch(block.source.src)).blob();
            const extension = (blob.type.split('/')[1] || 'png').replace('jpeg', 'jpg');
            file = new File([blob], `image-${number}.${extension}`, {type: blob.type});
        } catch (e) {
            file = null;
        }
        if (!file || !upload) {
            notices.imagesSkipped++;
            continue;
        }
        const response = await upload(file);
        if (response && response.success && response.file && response.file.url) {
            kept.push(Object.assign({}, block, {data: Object.assign({}, block.data, {file: {url: response.file.url}})}));
        }
    }
    return kept;
};

/**
 * Insert blocks after the block the paste was made in, replacing it when it is an empty paragraph, as
 * Editor.js does with a paste of several blocks; the caret ends in the last one.
 *
 * @param {Object} editor The Editor.js instance.
 * @param {Object|null} target The BlockAPI of the block the paste was made in.
 * @param {Object[]} blocks The blocks.
 * @param {Object} notices Counters; blocksDropped is set here when the document is full.
 * @returns {Promise<void>}
 */
const insertBlocks = async(editor, target, blocks, notices) => {
    const api = editor.blocks;
    let index = target ? api.getBlockIndex(target.id) : -1;
    if (index === undefined || index < 0) {
        index = api.getBlocksCount() - 1;
    }
    const replace = Boolean(target) && target.name === 'paragraph' && target.isEmpty && api.getBlockIndex(target.id) >= 0;
    const room = MAX_BLOCKS - api.getBlocksCount() + (replace ? 1 : 0);
    const kept = blocks.slice(0, Math.max(0, room));
    notices.blocksDropped = blocks.length - kept.length;
    let at = replace ? index : index + 1;
    for (const block of kept) {
        const inserted = api.insert(block.type, block.data, undefined, at, false, replace && at === index);
        if (block.tunes && inserted && inserted.id) {
            await api.update(inserted.id, block.data, block.tunes);
        }
        at++;
    }
    if (kept.length) {
        editor.caret.setToBlock(at - 1, 'end');
    }
};

/**
 * Handle one Office paste.
 *
 * @param {ClipboardEvent} event The paste.
 * @param {string} html The clipboard's text/html.
 * @param {Object} editor The Editor.js instance.
 * @param {Object} options The options given to installPasteCleaner().
 * @returns {Promise<void>}
 */
const handlePaste = async(event, html, editor, options) => {
    const rtf = event.clipboardData.getData('text/rtf');
    const target = typeof editor.blocks.getBlockByElement === 'function'
        ? editor.blocks.getBlockByElement(event.target) || null
        : null;
    const inBlock = target && BLOCK_TARGETS.includes(target.name) && !event.target.closest('.cdx-quote__caption');
    let result;
    if (!inBlock) {
        // A field of our own tools, a table cell, a caption: the content goes in at the caret as lines.
        result = convert(html, {rtf, inline: true});
        if (result.html) {
            document.execCommand('insertHTML', false, result.html);
        }
    } else {
        result = convert(html, {rtf, tools: options.tools});
        const blocks = result.blocks;
        if (blocks.length === 1 && blocks[0].type === 'paragraph') {
            // One paragraph goes in at the caret, as Editor.js pastes inline content.
            document.execCommand('insertHTML', false, blocks[0].data.text);
        } else {
            const ready = await uploadImages(blocks, options.upload, result.notices);
            await insertBlocks(editor, target, ready, result.notices);
        }
    }
    const list = messages(result.notices);
    if (list.length) {
        await (options.notify || showNotices)(list);
    }
};

/**
 * Take Word and Excel pastes in an editor.
 *
 * @param {HTMLElement} holder The editor's holder.
 * @param {Object} editor The Editor.js instance.
 * @param {Object} options {upload: (File) => Promise of the Image tool's upload response, onError: (Error) =>
 *     void; tools: the block tools to convert to, the editor's configured ones when absent; notify:
 *     ([{key, a}]) => void for what a paste left out, a toast when absent}.
 */
export const installPasteCleaner = (holder, editor, options = {}) => {
    // An editor created again in the same holder replaces the listener of the one before.
    if (holders.has(holder)) {
        holder.removeEventListener('paste', holders.get(holder), true);
    }
    const configured = editor.configuration && editor.configuration.tools;
    const settings = Object.assign({tools: configured ? Object.keys(configured).concat('paragraph') : null}, options);
    const listener = (event) => {
        const html = event.clipboardData ? event.clipboardData.getData('text/html') : '';
        // Before the editor is ready it has no block API, and Editor.js keeps the paste.
        if (!html || !editor.blocks || !officeSource(html) || holderOf(event.target) !== holder || isNativeInput(event.target)) {
            return;
        }
        // Before Editor.js's listener on this holder: it would upload the picture of the selection Excel and
        // Word put beside the HTML, or paste the HTML as it is (D3).
        event.preventDefault();
        event.stopImmediatePropagation();
        handlePaste(event, html, editor, settings).catch(settings.onError || (() => undefined));
    };
    holders.set(holder, listener);
    holder.addEventListener('paste', listener, true);
};
