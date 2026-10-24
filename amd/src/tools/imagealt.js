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
 * Editor.js block tune "Alternative text" for the image block, whose tool has no such field.
 *
 * The block's settings menu gets one entry, which opens a Moodle dialogue with a text field. The text
 * is saved with the block as `tunes.imageAlt.text`, escaped like every plain-text field; the learner's
 * page uses it as the image's alt and falls back to the caption when it is empty.
 *
 * @module     local_ivblocks/tools/imagealt
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import ModalSaveCancel from 'core/modal_save_cancel';
import ModalEvents from 'core/modal_events';
import {escapeText, unescapeText} from 'local_ivblocks/tools/fields';

/** @type {string} Menu icon: the letters ALT in a frame. */
const ICON = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" '
    + 'stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'
    + '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M6 15l2-6 2 6M6.7 13h2.6M13 9v6h2M17 9h3M18.5 9v6"/></svg>';

/** @type {number} Characters kept, as document::IMAGE_ALT_MAX keeps them. */
const MAX_LENGTH = 250;

export default class ImageAlt {
    /**
     * Marks the class as a block tune.
     *
     * @returns {boolean}
     */
    static get isTune() {
        return true;
    }

    /**
     * Constructor.
     *
     * @param {Object} params Editor.js tune parameters.
     * @param {Object} params.data The stored tune data.
     * @param {Object} params.config The tune config: `title` and `help`, from editor_strings::tool_config().
     * @param {Object} params.block The block's own API.
     */
    constructor({data, config, block}) {
        this.config = config || {};
        this.block = block;
        this.text = unescapeText((data && data.text) || '');
    }

    /**
     * The settings menu entry, shown as active when the image has a text.
     *
     * @returns {Object}
     */
    render() {
        return {
            icon: ICON,
            title: this.config.title || 'Alternative text',
            isActive: this.text !== '',
            closeOnActivate: true,
            onActivate: () => this.edit(),
        };
    }

    /**
     * Open the dialogue and keep the text when it is saved.
     *
     * @returns {Promise<void>}
     */
    async edit() {
        const input = document.createElement('textarea');
        input.className = 'form-control';
        input.id = `local-ivblocks-alt-${Date.now()}`;
        input.rows = 3;
        input.maxLength = MAX_LENGTH;
        input.value = this.text;
        const label = document.createElement('label');
        label.htmlFor = input.id;
        label.textContent = this.config.title || '';
        const help = document.createElement('p');
        help.className = 'form-text text-muted small mb-0';
        help.textContent = this.config.help || '';
        const body = document.createElement('div');
        body.append(label, input, help);

        const modal = await ModalSaveCancel.create({title: this.config.title || '', body: '', removeOnClose: true});
        modal.getBody()[0].replaceChildren(body);
        modal.getRoot().on(ModalEvents.save, () => {
            this.text = input.value.trim().slice(0, MAX_LENGTH);
            this.block.dispatchChange();
        });
        modal.getRoot().on(ModalEvents.shown, () => input.focus());
        modal.show();
    }

    /**
     * The tune's data.
     *
     * @returns {Object}
     */
    save() {
        return {text: escapeText(this.text)};
    }
}
