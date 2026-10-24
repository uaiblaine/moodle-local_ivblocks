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
 * Editor.js tool "Markdown": a text area where Markdown is pasted, typed or read from a file, then
 * converted into blocks that replace this one.
 *
 * The block is a launcher and never stores itself: validate() refuses it, so one left unconverted is not
 * saved. A file is read in the browser and never uploaded.
 *
 * @module     local_ivblocks/tools/markdownimport
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import {add as addToast} from 'core/toast';
import {getString} from 'core/str';
import Notification from 'core/notification';
import {insertMarkdown} from 'local_ivblocks/markdown';

/** @type {string} Toolbox icon: the Markdown mark, an M and a down arrow in a frame. */
const ICON = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" '
    + 'stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'
    + '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M6 15V9l3 3 3-3v6"/><path d="M17 9v6m-2-2 2 2 2-2"/></svg>';

/** @type {string} What the file dialogue offers: Markdown and plain text. */
const ACCEPT = '.md,.markdown,.txt,text/markdown,text/plain';

/**
 * Read a file as text.
 *
 * @param {File} file The file.
 * @returns {Promise<string>}
 */
const readText = (file) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(reader.error);
    reader.readAsText(file);
});

export default class MarkdownImport {
    /**
     * The toolbox entry; fbmain.js replaces the title with the translated one.
     *
     * @returns {Object}
     */
    static get toolbox() {
        return {title: 'Markdown', icon: ICON};
    }

    /**
     * Enter is a new line in the text area, not a new block.
     *
     * @returns {boolean}
     */
    static get enableLineBreaks() {
        return true;
    }

    /**
     * Constructor.
     *
     * @param {Object} params Editor.js tool parameters.
     * @param {Object} params.api The editor API.
     * @param {Object} params.config The tool config: `placeholder`, `open` and `convert`.
     * @param {Object} params.block The block's own API.
     */
    constructor({api, config, block}) {
        this.api = api;
        this.config = config || {};
        this.block = block;
        this.textarea = null;
    }

    /**
     * The block's element: the text area, a button that reads a file into it and one that converts it.
     *
     * @returns {HTMLElement}
     */
    render() {
        const wrapper = document.createElement('div');
        wrapper.className = 'local-ivblocks-markdownimport';

        this.textarea = document.createElement('textarea');
        this.textarea.className = 'form-control local-ivblocks-markdownimport-text';
        this.textarea.rows = 8;
        this.textarea.placeholder = this.config.placeholder || '';
        this.textarea.setAttribute('aria-label', this.config.placeholder || MarkdownImport.toolbox.title);
        // Editor.js reads Enter, Backspace and Tab as block navigation; in the text area they are text.
        this.textarea.addEventListener('keydown', (e) => e.stopPropagation());

        const file = document.createElement('input');
        file.type = 'file';
        file.accept = ACCEPT;
        file.hidden = true;
        file.addEventListener('change', () => {
            if (file.files.length > 0) {
                this.load(file.files[0]);
            }
            file.value = '';
        });

        const open = document.createElement('button');
        open.type = 'button';
        open.className = 'btn btn-secondary';
        open.textContent = this.config.open || 'Open a Markdown file';
        open.addEventListener('click', () => file.click());

        const convert = document.createElement('button');
        convert.type = 'button';
        convert.className = 'btn btn-primary';
        convert.textContent = this.config.convert || 'Convert to blocks';
        convert.addEventListener('click', () => this.convert().catch(Notification.exception));

        const actions = document.createElement('div');
        actions.className = 'local-ivblocks-markdownimport-actions';
        actions.append(open, convert, file);
        wrapper.append(this.textarea, actions);
        return wrapper;
    }

    /**
     * Focus the text area once the block is in the editor.
     */
    rendered() {
        this.textarea.focus();
    }

    /**
     * Put a file's text in the text area.
     *
     * @param {File} file The chosen file.
     * @returns {Promise<void>}
     */
    async load(file) {
        try {
            this.textarea.value = await readText(file);
            this.textarea.focus();
        } catch (e) {
            await addToast(getString('markdownfileerror', 'local_ivblocks'), {type: 'danger', autohide: false, closeButton: true});
        }
    }

    /**
     * Replace this block with the blocks of its text.
     *
     * @returns {Promise<void>}
     */
    async convert() {
        if (this.textarea.value.trim() === '') {
            this.textarea.focus();
            return;
        }
        await insertMarkdown(this.api, this.textarea.value, this.api.blocks.getBlockIndex(this.block.id), true);
    }

    /**
     * Nothing to store.
     *
     * @returns {Object}
     */
    save() {
        return {};
    }

    /**
     * Never saved: a launcher left in the document is dropped by the editor.
     *
     * @returns {boolean}
     */
    validate() {
        return false;
    }
}
