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
 * Editor.js tool "Flip card": a front and a back, side by side in the editor. Consecutive cards form one
 * grid on the learner's page (document::export_for_template()).
 *
 * @module     local_ivblocks/tools/flipcard
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import {createField, fieldHtml} from 'local_ivblocks/tools/fields';

/** @type {string} Toolbox icon: two overlapping cards. */
const ICON = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" '
    + 'stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'
    + '<rect x="3" y="7" width="12" height="14" rx="1"/>'
    + '<path d="M9 7V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1h-5"/></svg>';

export default class FlipCard {
    /**
     * The toolbox entry; fbmain.js replaces the title with the translated one.
     *
     * @returns {Object}
     */
    static get toolbox() {
        return {title: 'Flip card', icon: ICON};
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
     * What Editor.js keeps of each field on save, besides the inline tools' own tags.
     *
     * @returns {Object}
     */
    static get sanitize() {
        return {front: {br: true}, back: {br: true}};
    }

    /**
     * Constructor.
     *
     * @param {Object} params Editor.js tool parameters.
     * @param {Object} params.data The stored block data.
     * @param {Object} params.config The tool config: the placeholders.
     */
    constructor({data, config}) {
        this.config = config || {};
        this.data = {front: (data && data.front) || '', back: (data && data.back) || ''};
    }

    /**
     * The block's element: the front and the back side by side.
     *
     * @returns {HTMLElement}
     */
    render() {
        const wrapper = document.createElement('div');
        wrapper.className = 'local-ivblocks-ed-flipcard';
        this.frontField = createField(this.data.front, this.config.frontPlaceholder, 'local-ivblocks-ed-flipcard-front');
        this.backField = createField(this.data.back, this.config.backPlaceholder, 'local-ivblocks-ed-flipcard-back');
        wrapper.append(this.frontField, this.backField);
        return wrapper;
    }

    /**
     * The block's data.
     *
     * @returns {Object}
     */
    save() {
        return {front: fieldHtml(this.frontField), back: fieldHtml(this.backField)};
    }

    /**
     * A card missing either face is dropped, as document::normalise_data() drops it.
     *
     * @param {Object} saved The data save() returned.
     * @returns {boolean}
     */
    validate(saved) {
        return saved.front.trim() !== '' && saved.back.trim() !== '';
    }
}
