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
 * Where the editor's images come from: the browser's file dialogue, and core's file picker ("Image from
 * Moodle files").
 *
 * Both end in the form's draft area: an uploaded file through mod_flexbook's draft upload endpoint
 * (fbmain.js uploadImage()), a picked one copied there by the picker. The image node then holds the draft
 * URL, which the save rewrites, checks against the item's own area and prunes like any other.
 *
 * @module     local_ivblocks/editor/images
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

/**
 * Ask the browser for one image file.
 *
 * A dialogue closed without a file fires no event in most browsers, so that promise never settles; nothing
 * waits on it but the insert it would have made.
 *
 * @param {string[]} types The image mimetypes this site can store, offered by the dialogue.
 * @returns {Promise<File>}
 */
export const chooseFile = (types) => chooseFiles(types, false).then((files) => files[0]);

/**
 * Ask the browser for image files, several at once unless told otherwise (a gallery's images).
 *
 * As chooseFile(): a dialogue closed without a file never settles.
 *
 * @param {string[]} types The image mimetypes this site can store, offered by the dialogue.
 * @param {boolean} multiple Whether several files may be chosen.
 * @returns {Promise<File[]>} The files, in the order the browser lists them; never empty.
 */
export const chooseFiles = (types, multiple = true) => new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = types.join(',');
    input.multiple = multiple;
    input.addEventListener('change', () => {
        if (input.files && input.files.length) {
            resolve(Array.from(input.files));
        }
    });
    input.click();
});

/**
 * Open core's file picker and resolve with the URL of the file it copies into the draft area.
 *
 * As editor_tiny/utils displayFilepicker() does: the picker is a YUI module core declares on every page; its
 * templates come in the options, because the call that would register them runs before the module loads
 * (fbform::filepicker_options()). A picker closed without a choice never resolves.
 *
 * The picker is created once per client id and keeps the focus target of its first show, which it focuses
 * on close: the target is the editor's holder, which outlives every node, and focusWhenFree() then moves the
 * focus into the editor.
 *
 * @param {Object} options The options fbform::filepicker_options() built.
 * @param {HTMLInputElement} draftInput The form's draft item id field.
 * @param {HTMLElement} holder The editor's holder.
 * @returns {Promise<string|null>} The picked file's draft URL, or null when there is no picker.
 */
export const pickFromMoodle = (options, draftInput, holder) => new Promise((resolve) => {
    if (!window.Y || !window.M || !options.client_id) {
        resolve(null);
        return;
    }
    const {templates, ...pickeroptions} = options;
    window.Y.use('core_filepicker', () => {
        // Registered here, once the module exists; see fbform::filepicker_options().
        window.M.core_filepicker.set_templates(window.Y, templates || {});
        window.M.core_filepicker.show(window.Y, {
            ...pickeroptions,
            itemid: draftInput.value,
            formcallback: (file) => resolve(file && file.url ? file.url : null),
            previousActiveElement: holder,
        });
    });
});

/**
 * Focus the editor once the page lets it.
 *
 * Core's focus lock (core/local/aria/focuslock) still keeps the focus inside the closing picker when its
 * callback runs, so a focus() then does nothing: the attempt repeats on the next frames until the editor holds
 * the focus, for about a second.
 *
 * @param {Object} view The editor's ProseMirror view.
 * @param {number} frames Attempts left.
 */
export const focusWhenFree = (view, frames = 60) => {
    view.focus();
    if (!view.hasFocus() && frames > 0) {
        window.requestAnimationFrame(() => focusWhenFree(view, frames - 1));
    }
};
