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
 * Editor.js tool "Image from Moodle files": opens core's file picker and becomes an image block.
 *
 * The block is a launcher and never stores itself: validate() refuses it, so a cancelled pick leaves
 * nothing in the saved document. It has no text input, so Editor.js adds an empty paragraph after it when
 * it comes from the toolbox; that paragraph stays after the image and an empty one is never saved. The
 * picked file is copied into the form's draft area by the picker, and the image block that replaces this
 * one holds its draft URL, exactly as an uploaded image does.
 *
 * A Markdown conversion puts one where each Markdown image was (local_ivblocks/mdconvert): it shows that
 * image's Markdown and waits for a click, since a document can hold several.
 *
 * @module     local_ivblocks/tools/moodleimage
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

/** @type {string} Toolbox icon: a picture inside a folder. */
const ICON = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" '
    + 'stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'
    + '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>'
    + '<path d="m7 16 3-3 2 2 3-3 2 2"/></svg>';

/**
 * Move focus to a new block's first editable field once the page lets it.
 *
 * The picker hands focus back to its own target as it closes (fbmain.js pickImage()), and core's focus lock
 * (core/local/aria/focuslock) still keeps focus inside the picker when the image block replaces this one:
 * a focus() then does nothing, and so did caret.setToBlock(). The attempt repeats on the next frames until
 * the field holds the focus, for about a second.
 *
 * @param {HTMLElement} holder The new block's holder.
 * @param {number} frames Attempts left.
 */
const focusFirstInput = (holder, frames = 60) => {
    const input = holder.querySelector('[contenteditable="true"]');
    if (input) {
        input.focus();
        if (document.activeElement === input) {
            return;
        }
    }
    if (frames > 0) {
        window.requestAnimationFrame(() => focusFirstInput(holder, frames - 1));
    }
};

export default class MoodleImage {
    /**
     * The toolbox entry; fbmain.js replaces the title with the translated one.
     *
     * @returns {Object}
     */
    static get toolbox() {
        return {title: 'Image from Moodle files', icon: ICON};
    }

    /**
     * Constructor.
     *
     * @param {Object} params Editor.js tool parameters.
     * @param {Object} params.api The editor API.
     * @param {Object} params.config The tool config: `pick` (a function returning a promise of the
     *     picked file, or null when the picker closes without one) and `choose` (the button label).
     * @param {Object} params.block The block's own API.
     * @param {Object} params.data `markdown`: the Markdown image this launcher stands for, when a conversion
     *     created it.
     */
    constructor({api, config, block, data}) {
        this.api = api;
        this.config = config || {};
        this.block = block;
        this.markdown = data && typeof data.markdown === 'string' ? data.markdown : '';
        // A launcher from the toolbox opens the picker at once; one from a conversion waits for its button.
        this.opened = this.markdown !== '';
    }

    /**
     * The block's element: one button that opens the picker, pressed once on creation.
     *
     * @returns {HTMLElement}
     */
    render() {
        const wrapper = document.createElement('div');
        wrapper.className = 'local-ivblocks-moodleimage';
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'btn btn-secondary';
        button.textContent = this.config.choose || MoodleImage.toolbox.title;
        button.addEventListener('click', () => this.open());
        wrapper.appendChild(button);
        if (this.markdown !== '') {
            const hint = document.createElement('code');
            hint.className = 'local-ivblocks-moodleimage-hint';
            hint.textContent = this.markdown;
            wrapper.appendChild(hint);
        }
        return wrapper;
    }

    /**
     * Open the picker as soon as the block is in the editor, once.
     */
    rendered() {
        if (!this.opened) {
            this.opened = true;
            this.open();
        }
    }

    /**
     * Ask for a file and replace this block with an image block holding it.
     *
     * @returns {Promise<void>}
     */
    async open() {
        if (typeof this.config.pick !== 'function') {
            return;
        }
        const file = await this.config.pick();
        if (!file || !file.url) {
            return;
        }
        const index = this.api.blocks.getBlockIndex(this.block.id);
        // Arguments: type, data, config, index, needToFocus, replace.
        const image = this.api.blocks.insert('image', {file: {url: file.url}, caption: ''}, {}, index, false, true);
        focusFirstInput(image.holder);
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
