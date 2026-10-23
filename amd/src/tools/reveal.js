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
 * Editor.js tool "Reveal": an optional prompt, a button label and the answer the learner reveals.
 *
 * The label is plain text. Editor.js runs every saved field through its HTML sanitizer, which would drop
 * anything in it that looks like a tag (`<ok>`), so save() escapes it first; the server receives
 * `Q&amp;A &lt;ok&gt;` and stores it in that form, and the learner's page shows the text.
 *
 * @module     local_ivblocks/tools/reveal
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import {createField, createInput, fieldHtml} from 'local_ivblocks/tools/fields';

/**
 * Plain text as HTML text, so the sanitizer finds no tag in it.
 *
 * @param {string} text Plain text.
 * @returns {string}
 */
const escapeText = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** @type {string} Toolbox icon: an eye. */
const ICON = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" '
    + 'stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'
    + '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';

export default class Reveal {
    /**
     * The toolbox entry; fbmain.js replaces the title with the translated one.
     *
     * @returns {Object}
     */
    static get toolbox() {
        return {title: 'Reveal', icon: ICON};
    }

    /**
     * Enter is a line break inside the fields, not a new block.
     *
     * @returns {boolean}
     */
    static get enableLineBreaks() {
        return true;
    }

    /**
     * What Editor.js keeps of each field on save, besides the inline tools' own tags; the label keeps none.
     *
     * @returns {Object}
     */
    static get sanitize() {
        return {prompt: {br: true}, label: {}, body: {br: true}};
    }

    /**
     * Constructor.
     *
     * @param {Object} params Editor.js tool parameters.
     * @param {Object} params.data The stored block data.
     * @param {Object} params.config The tool config: placeholders and the default label.
     */
    constructor({data, config}) {
        this.config = config || {};
        const stored = data || {};
        this.data = {
            prompt: stored.prompt || '',
            // A new block starts with the default label, which the author may change.
            label: stored.label === undefined ? (this.config.defaultLabel || '') : stored.label,
            body: stored.body || '',
        };
    }

    /**
     * The block's element: the prompt, the label as a button-like input, and the answer.
     *
     * @returns {HTMLElement}
     */
    render() {
        const wrapper = document.createElement('div');
        wrapper.className = 'local-ivblocks-ed-reveal';
        this.promptField = createField(this.data.prompt, this.config.promptPlaceholder, 'local-ivblocks-ed-reveal-prompt');
        this.labelInput = createInput(this.labelText(this.data.label), this.config.labelPlaceholder,
            'local-ivblocks-ed-reveal-label');
        this.bodyField = createField(this.data.body, this.config.bodyPlaceholder, 'local-ivblocks-ed-reveal-body');
        wrapper.append(this.promptField, this.labelInput, this.bodyField);
        return wrapper;
    }

    /**
     * The text of a stored label, which is escaped both in the row and in what save() produced.
     *
     * @param {string} label The stored label.
     * @returns {string}
     */
    labelText(label) {
        const decoder = document.createElement('textarea');
        decoder.innerHTML = label;
        return decoder.value;
    }

    /**
     * The block's data.
     *
     * @returns {Object}
     */
    save() {
        return {
            prompt: fieldHtml(this.promptField),
            label: escapeText(this.labelInput.value.trim()),
            body: fieldHtml(this.bodyField),
        };
    }

    /**
     * A reveal without an answer is dropped, as document::normalise_data() drops it.
     *
     * @param {Object} saved The data save() returned.
     * @returns {boolean}
     */
    validate(saved) {
        return saved.body.trim() !== '';
    }
}
