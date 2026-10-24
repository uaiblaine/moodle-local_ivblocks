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
 * Editor.js tool "Accordion panel": a title over a body. Consecutive panels form one accordion on the
 * learner's page (document::export_for_template()).
 *
 * The accordion's "one panel open at a time" option lives on every panel, since each panel is a block of
 * its own; the server reads it from the group's first panel. The tune therefore writes it to the whole run
 * of consecutive panels, and a panel added or moved next to one copies it from there, so the tune shows the
 * group's state wherever the author opens it.
 *
 * @module     local_ivblocks/tools/accordion
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import {createField, fieldHtml} from 'local_ivblocks/tools/fields';

/** @type {string} Toolbox icon: stacked panels with a chevron. */
const ICON = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" '
    + 'stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'
    + '<rect x="3" y="4" width="18" height="6" rx="1"/><rect x="3" y="14" width="18" height="6" rx="1"/>'
    + '<path d="m15 6 1.5 1.5L18 6"/></svg>';

/** @type {string} Tune icon: an open panel. */
const ICON_OPEN = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" '
    + 'stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'
    + '<rect x="3" y="3" width="18" height="18" rx="1"/><path d="M3 9h18"/><path d="m9 5 1.5 1.5L12 5"/></svg>';

/** @type {string} Tune icon: one of several. */
const ICON_EXCLUSIVE = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" '
    + 'stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'
    + '<circle cx="12" cy="6" r="2"/><circle cx="12" cy="18" r="2"/><path d="M5 12h14"/></svg>';

export default class Accordion {
    /**
     * The toolbox entry; fbmain.js replaces the title with the translated one.
     *
     * @returns {Object}
     */
    static get toolbox() {
        return {title: 'Accordion panel', icon: ICON};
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
        return {title: {br: true}, body: {br: true}};
    }

    /**
     * Constructor.
     *
     * @param {Object} params Editor.js tool parameters.
     * @param {Object} params.data The stored block data.
     * @param {Object} params.config The tool config: placeholders and tune labels.
     * @param {Object} params.api The editor API.
     * @param {Object} params.block The block's own API.
     */
    constructor({data, config, api, block}) {
        this.api = api;
        this.block = block;
        this.config = config || {};
        this.isnew = !data || (data.title === undefined && data.body === undefined);
        this.data = {
            title: (data && data.title) || '',
            body: (data && data.body) || '',
            open: !!(data && data.open),
            exclusive: !!(data && data.exclusive),
        };
    }

    /**
     * The block's element: the title field over the body field.
     *
     * @returns {HTMLElement}
     */
    render() {
        this.wrapper = document.createElement('div');
        this.wrapper.className = 'local-ivblocks-ed-accordion';
        this.wrapper.dataset.exclusiveLabel = this.config.exclusive || '';
        this.titleField = createField(this.data.title, this.config.titlePlaceholder, 'local-ivblocks-ed-accordion-title');
        this.bodyField = createField(this.data.body, this.config.bodyPlaceholder, 'local-ivblocks-ed-accordion-body');
        this.wrapper.append(this.titleField, this.bodyField);
        this.showFlags();
        return this.wrapper;
    }

    /**
     * A new panel next to another one joins its accordion, so it takes the group's option.
     */
    rendered() {
        if (!this.isnew) {
            return;
        }
        this.isnew = false;
        this.joinGroup();
    }

    /**
     * A panel moved next to another one (dragged, or by the "Move up" and "Move down" tunes) joins that
     * accordion. The accordion it left keeps its option, which every one of its panels carries.
     */
    moved() {
        this.joinGroup();
    }

    /**
     * Take the option of the accordion this panel now belongs to, from the panel before it, or from the
     * panel after it when this one is first.
     */
    joinGroup() {
        const blocks = this.api.blocks;
        const index = blocks.getBlockIndex(this.block.id);
        // Range-checked first: getBlockByIndex(-1) returns the last block, not nothing.
        const panel = [index - 1, index + 1]
            .filter((i) => i >= 0 && i < blocks.getBlocksCount())
            .map((i) => blocks.getBlockByIndex(i))
            .find((neighbour) => neighbour && neighbour.name === 'accordion');
        if (!panel) {
            return;
        }
        panel.save()
            .then((saved) => {
                this.setExclusive(!!(saved && saved.data && saved.data.exclusive));
                return saved;
            })
            .catch(() => null);
    }

    /**
     * The block's tunes: open when the page loads, and one panel open at a time.
     *
     * @returns {Object[]}
     */
    renderSettings() {
        return [
            {
                icon: ICON_OPEN,
                title: this.config.open || 'Open when the page loads',
                isActive: this.data.open,
                closeOnActivate: true,
                onActivate: () => {
                    this.data.open = !this.data.open;
                    this.showFlags();
                    this.block.dispatchChange();
                },
            },
            {
                icon: ICON_EXCLUSIVE,
                title: this.config.exclusive || 'One panel open at a time',
                isActive: this.data.exclusive,
                closeOnActivate: true,
                onActivate: () => this.setGroupExclusive(!this.data.exclusive),
            },
        ];
    }

    /**
     * Write the option to every panel of this panel's run of consecutive panels.
     *
     * @param {boolean} exclusive The new value.
     */
    setGroupExclusive(exclusive) {
        const blocks = this.api.blocks;
        const index = blocks.getBlockIndex(this.block.id);
        let first = index;
        while (first > 0 && blocks.getBlockByIndex(first - 1).name === 'accordion') {
            first--;
        }
        for (let i = first; i < blocks.getBlocksCount(); i++) {
            const panel = blocks.getBlockByIndex(i);
            if (i > index && panel.name !== 'accordion') {
                break;
            }
            panel.call('setExclusive', exclusive);
        }
    }

    /**
     * Set the option on this panel; called on every panel of the group by setGroupExclusive().
     *
     * @param {boolean} exclusive The new value.
     */
    setExclusive(exclusive) {
        if (this.data.exclusive === !!exclusive) {
            return;
        }
        this.data.exclusive = !!exclusive;
        this.showFlags();
        this.block.dispatchChange();
    }

    /**
     * Show the panel's options on its element.
     */
    showFlags() {
        if (this.wrapper) {
            this.wrapper.classList.toggle('local-ivblocks-ed-open', this.data.open);
            this.wrapper.classList.toggle('local-ivblocks-ed-exclusive', this.data.exclusive);
        }
    }

    /**
     * The block's data.
     *
     * @returns {Object}
     */
    save() {
        return {
            title: fieldHtml(this.titleField),
            body: fieldHtml(this.bodyField),
            open: this.data.open,
            exclusive: this.data.exclusive,
        };
    }

    /**
     * A panel without a title is dropped, as document::normalise_data() drops it.
     *
     * @param {Object} saved The data save() returned.
     * @returns {boolean}
     */
    validate(saved) {
        return saved.title.trim() !== '';
    }
}
