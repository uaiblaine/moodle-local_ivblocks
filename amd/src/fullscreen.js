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
 * A full-screen switch for the modal form that holds the block editor.
 *
 * The modal takes the whole window through a class and CSS, not the browser's Fullscreen API: the
 * file picker and the alternative-text dialogue open as further modals on the page, which an element
 * in browser full screen would hide. The choice is remembered in this browser for the next editor.
 *
 * @module     local_ivblocks/fullscreen
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import {getStrings} from 'core/str';

/** @type {string} The localStorage key of the remembered choice. */
const STORAGE_KEY = 'local_ivblocks_fullscreen';

/** @type {string} The class that puts the modal dialogue at full screen (styles.css). */
const FULL = 'local-ivblocks-modal-full';

/** @type {string} Icon: four corners pointing out. */
const ICON_ENTER = '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" '
    + 'stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
    + '<path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3"/></svg>';

/** @type {string} Icon: four corners pointing in. */
const ICON_EXIT = '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" '
    + 'stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
    + '<path d="M8 3v3a2 2 0 0 1-2 2H3M21 8h-3a2 2 0 0 1-2-2V3M3 16h3a2 2 0 0 1 2 2v3M16 21v-3a2 2 0 0 1 2-2h3"/></svg>';

/**
 * The remembered choice; storage can be missing or blocked, which reads as "not full screen".
 *
 * @returns {boolean}
 */
const remembered = () => {
    try {
        return window.localStorage.getItem(STORAGE_KEY) === '1';
    } catch (e) {
        return false;
    }
};

/**
 * Remember the choice when storage allows it.
 *
 * @param {boolean} full Whether the modal is at full screen.
 */
const remember = (full) => {
    try {
        window.localStorage.setItem(STORAGE_KEY, full ? '1' : '0');
    } catch (e) {
        // Storage blocked: the choice lasts until the modal closes.
    }
};

/**
 * Put a full-screen switch in the header of the modal that holds the editor, once per modal.
 *
 * @param {HTMLElement} holder The editor's holder.
 * @returns {Promise<void>}
 */
export const addFullscreenToggle = async(holder) => {
    const dialog = holder.closest('.modal-dialog');
    const header = dialog ? dialog.querySelector('.modal-header') : null;
    if (!header || header.querySelector('.local-ivblocks-fullscreen')) {
        return;
    }
    const root = dialog.closest('.modal');
    const [enter, exit] = await getStrings([
        {key: 'fullscreenenter', component: 'local_ivblocks'},
        {key: 'fullscreenexit', component: 'local_ivblocks'},
    ]);
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'btn btn-link local-ivblocks-fullscreen';

    const show = (full) => {
        dialog.classList.toggle(FULL, full);
        if (full && root) {
            // Flexbook makes the modal draggable by its header; a dragged modal keeps its offset otherwise.
            root.style.left = '';
            root.style.top = '';
        }
        button.setAttribute('aria-pressed', full ? 'true' : 'false');
        button.title = full ? exit : enter;
        button.setAttribute('aria-label', button.title);
        button.innerHTML = full ? ICON_EXIT : ICON_ENTER;
        // Editor.js chooses its narrow layout from the holder's width, measured again on a window resize.
        window.dispatchEvent(new Event('resize'));
    };
    button.addEventListener('click', () => {
        const full = !dialog.classList.contains(FULL);
        show(full);
        remember(full);
    });
    const close = header.querySelector('.btn-close, .close');
    header.insertBefore(button, close);
    show(remembered());
};
