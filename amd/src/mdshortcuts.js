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
 * Markdown typing shortcuts in the block editor (docs/PLAN-markdown.md).
 *
 * A marker typed at the start of a paragraph turns it into a heading, a list or a quote once the space
 * after it is typed; `---` then Enter becomes a delimiter; `**b**`, `*i*`, `_i_` and `` `c` `` become bold,
 * italic and inline code when their closing character is typed. Only in Editor.js's own text blocks: this
 * plugin's tools keep their own Enter handling and a narrower markup set.
 *
 * @module     local_ivblocks/mdshortcuts
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import {headerLevel} from 'local_ivblocks/mdconvert';

/** @type {RegExp} A block marker and the space typed after it; contenteditable types a no-break space. */
const BLOCK_MARKER = /^(#{1,6}|[-*+]|\d{1,9}[.)]|>)[ \u00a0]/;

/** @type {string[]} The text a paragraph holds when Enter turns it into a delimiter. */
const DELIMITERS = ['---', '***', '___'];

/** @type {string[]} Block types whose fields take the inline shortcuts. */
const INLINE_BLOCKS = ['paragraph', 'header', 'list', 'quote', 'table'];

/**
 * Inline shortcuts, tried in this order on the text before the caret: the closing marker has just been
 * typed. The italic patterns refuse a marker doubled before the opening one, which is the start of bold,
 * and `_` needs a word boundary before it, so snake_case stays as typed.
 * @type {Array}
 */
const INLINE = [
    {pattern: /\*\*([^*\s](?:[^*]*[^*\s])?)\*\*$/, tag: 'b'},
    {pattern: /(?<!\w)__([^_\s](?:[^_]*[^_\s])?)__$/, tag: 'b'},
    {pattern: /(?<!\*)\*([^*\s](?:[^*]*[^*\s])?)\*$/, tag: 'i'},
    {pattern: /(?<!\w)_([^_\s](?:[^_]*[^_\s])?)_$/, tag: 'i'},
    {pattern: /`([^`]+)`$/, tag: 'code'},
];

/**
 * The block the caret is in, with its index.
 *
 * @param {Object} editor The Editor.js instance.
 * @returns {Object|null} {index, block}
 */
const currentBlock = (editor) => {
    const index = editor.blocks.getCurrentBlockIndex();
    const block = index >= 0 ? editor.blocks.getBlockByIndex(index) : null;
    return block ? {index, block} : null;
};

/**
 * The number of characters between the start of an element and the caret.
 *
 * @param {HTMLElement} element The field.
 * @returns {number} -1 when the selection is not a caret inside the element.
 */
const caretOffset = (element) => {
    const selection = window.getSelection();
    if (!selection.rangeCount || !selection.isCollapsed || !element.contains(selection.anchorNode)) {
        return -1;
    }
    const range = document.createRange();
    range.selectNodeContents(element);
    range.setEnd(selection.anchorNode, selection.anchorOffset);
    return range.toString().length;
};

/**
 * The inner HTML of an element without its first characters, which are text.
 *
 * @param {HTMLElement} element The field.
 * @param {number} count Characters to drop.
 * @returns {string}
 */
const htmlAfter = (element, count) => {
    const copy = element.cloneNode(true);
    const walker = document.createTreeWalker(copy, NodeFilter.SHOW_TEXT);
    let left = count;
    while (left > 0 && walker.nextNode()) {
        const node = walker.currentNode;
        const take = Math.min(left, node.data.length);
        node.data = node.data.slice(take);
        left -= take;
    }
    return copy.innerHTML.replace(/^(&nbsp;|\s)+/, '');
};

/**
 * Put the caret at the end of a block's first field. Editor.js's caret.setToBlock(index, 'end') picks the
 * last field, which in a quote is the caption.
 *
 * @param {HTMLElement} holder The block's holder.
 */
const caretToFirstField = (holder) => {
    const field = holder.querySelector('[contenteditable="true"]');
    if (!field) {
        return;
    }
    field.focus();
    const range = document.createRange();
    range.selectNodeContents(field);
    range.collapse(false);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
};

/**
 * Turn a paragraph that starts with a block marker into that block, keeping the rest of its text.
 *
 * @param {Object} editor The Editor.js instance.
 * @returns {boolean} Whether it converted.
 */
const convertBlockMarker = (editor) => {
    const current = currentBlock(editor);
    if (!current || current.block.name !== 'paragraph') {
        return false;
    }
    const field = current.block.holder.querySelector('.ce-paragraph');
    const match = field ? BLOCK_MARKER.exec(field.textContent) : null;
    if (!match || caretOffset(field) !== match[0].length) {
        return false;
    }
    const marker = match[1];
    const rest = htmlAfter(field, match[0].length);
    let type;
    let data;
    if (marker.startsWith('#')) {
        type = 'header';
        data = {text: rest, level: headerLevel(marker.length)};
    } else if (marker === '>') {
        type = 'quote';
        data = {text: rest, caption: '', alignment: 'left'};
    } else {
        const ordered = /\d/.test(marker);
        type = 'list';
        data = {
            style: ordered ? 'ordered' : 'unordered',
            meta: ordered ? {start: Math.max(1, parseInt(marker, 10)), counterType: 'numeric'} : {},
            items: [{content: rest, meta: {}, items: []}],
        };
    }
    // Arguments: type, data, config, index, needToFocus, replace.
    const block = editor.blocks.insert(type, data, undefined, current.index, false, true);
    caretToFirstField(block.holder);
    return true;
};

/**
 * Turn a paragraph holding only `---`, `***` or `___` into a delimiter, with an empty paragraph after it.
 *
 * @param {Object} editor The Editor.js instance.
 * @returns {boolean} Whether it converted.
 */
const convertDelimiter = (editor) => {
    const current = currentBlock(editor);
    if (!current || current.block.name !== 'paragraph') {
        return false;
    }
    const field = current.block.holder.querySelector('.ce-paragraph');
    if (!field || !DELIMITERS.includes(field.textContent.trim())) {
        return false;
    }
    editor.blocks.insert('delimiter', {}, undefined, current.index, false, true);
    editor.blocks.insert('paragraph', {text: ''}, undefined, current.index + 1, true);
    editor.caret.setToBlock(current.index + 1, 'start');
    return true;
};

/**
 * Wrap the text before the caret in bold, italic or inline code when it ends in a complete pair.
 *
 * @param {Object} editor The Editor.js instance.
 * @param {HTMLElement} target The field the input happened in.
 * @returns {HTMLElement|null} The element created, if any.
 */
const convertInline = (editor, target) => {
    const current = currentBlock(editor);
    const selection = window.getSelection();
    const node = selection.anchorNode;
    if (!current || !INLINE_BLOCKS.includes(current.block.name) || !selection.isCollapsed
            || !node || node.nodeType !== Node.TEXT_NODE || !target.contains(node) || node.parentElement.closest('code, a')) {
        return null;
    }
    const before = node.data.slice(0, selection.anchorOffset);
    for (const {pattern, tag} of INLINE) {
        const match = pattern.exec(before);
        if (!match) {
            continue;
        }
        const inner = match[1];
        const start = selection.anchorOffset - match[0].length;
        const range = document.createRange();
        range.setStart(node, start);
        range.setEnd(node, selection.anchorOffset);
        range.deleteContents();
        const element = document.createElement(tag);
        if (tag === 'code') {
            element.className = 'inline-code';
        }
        element.textContent = inner;
        range.insertNode(element);
        const caret = document.createRange();
        caret.setStartAfter(element);
        caret.collapse(true);
        selection.removeAllRanges();
        selection.addRange(caret);
        return element;
    }
    return null;
};

/**
 * Type the next character after a just-formatted element rather than inside it. Browsers put a caret that
 * sits right after an inline element back at the end of that element's text, so what follows `**b**`
 * would be bold too.
 *
 * @param {InputEvent} e The beforeinput event.
 * @param {HTMLElement} element The element the last inline shortcut created.
 * @returns {Text|null} The text node typed, or null when the input was left to the browser.
 */
const typeAfter = (e, element) => {
    const selection = window.getSelection();
    if (e.inputType !== 'insertText' || !e.data || !element.isConnected || !selection.isCollapsed
            || !selection.rangeCount) {
        return null;
    }
    const caret = selection.getRangeAt(0);
    const end = document.createRange();
    end.selectNodeContents(element);
    end.collapse(false);
    const atEnd = caret.compareBoundaryPoints(Range.START_TO_START, end) === 0;
    const after = document.createRange();
    after.setStartAfter(element);
    after.collapse(true);
    if (!atEnd && caret.compareBoundaryPoints(Range.START_TO_START, after) !== 0) {
        return null;
    }
    e.preventDefault();
    // A space at the end of a field collapses and would put the caret before it; browsers type it as a
    // no-break space and rebalance it when the next character comes, as they do here.
    const text = document.createTextNode(e.data.replace(/ $/, '\u00a0'));
    element.after(text);
    const next = document.createRange();
    next.setStart(text, text.data.length);
    next.collapse(true);
    selection.removeAllRanges();
    selection.addRange(next);
    return text;
};

/**
 * Turn the no-break space typeAfter() wrote back into a plain space once text follows it, so the stored
 * markup carries no `&nbsp;` the author never typed.
 *
 * @param {Text} text The text node typeAfter() created.
 */
const rebalanceSpace = (text) => {
    const index = text.data.indexOf('\u00a0');
    if (index >= 0 && index < text.data.length - 1 && text.data[index + 1] !== ' ') {
        text.replaceData(index, 1, ' ');
    }
};

/**
 * Listen for the shortcuts on the editor's holder.
 *
 * @param {Object} editor The Editor.js instance, ready.
 * @param {HTMLElement} holder The editor's holder.
 */
export const attachShortcuts = (editor, holder) => {
    let formatted = null;
    let spaced = null;
    holder.addEventListener('beforeinput', (e) => {
        if (formatted) {
            const text = typeAfter(e, formatted);
            spaced = text && text.data.endsWith('\u00a0') ? text : null;
            formatted = null;
        }
    });
    holder.addEventListener('input', (e) => {
        if (spaced) {
            if (spaced.isConnected) {
                rebalanceSpace(spaced);
            }
            spaced = null;
        }
        if (e.inputType !== 'insertText' || !(e.target instanceof HTMLElement) || !e.target.isContentEditable) {
            return;
        }
        // The space completes a marker; a composition or autocorrection may bring it with other text.
        if (/[ \u00a0]$/.test(e.data || '') && convertBlockMarker(editor)) {
            return;
        }
        if (e.data === '*' || e.data === '_' || e.data === '`') {
            formatted = convertInline(editor, e.target);
        }
    });
    // In the capture phase: Editor.js splits the block on the same Enter.
    holder.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter' || e.shiftKey || e.isComposing || !(e.target instanceof HTMLElement)
                || !e.target.classList.contains('ce-paragraph')) {
            return;
        }
        if (convertDelimiter(editor)) {
            e.preventDefault();
            e.stopImmediatePropagation();
        }
    }, true);
};
