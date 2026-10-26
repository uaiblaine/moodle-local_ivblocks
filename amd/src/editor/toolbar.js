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
 * The editor's only fixed toolbar, shown at full screen (owner answer 5 of docs/PLAN-v3.md): undo, redo, emoji and the
 * Markdown import. Out of full screen styles.css hides it, and blocks come from the "/" menu and the "+" handle.
 *
 * Also the keyboard way between the text and the toolbars: Alt+F10 goes from the text to the first toolbar on
 * show (the selection's, the table's, the selected image's, then this one) and on to the next, and Escape in a
 * toolbar goes back to the text.
 *
 * @module     local_ivblocks/editor/toolbar
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import {Extension, Plugin, TextSelection} from 'local_ivblocks/libraries/tiptap';
import {iconButton, rovingToolbar, setDisabled, stopKey} from 'local_ivblocks/editor/ui';

/**
 * Fill the full-screen toolbar and keep undo and redo in step with the history.
 *
 * @param {Object} editor The editor.
 * @param {HTMLElement} element The toolbar's element.
 * @param {Object} strings The tool config's `full` section.
 * @param {Function} importMarkdown (button) => void: opens the Markdown import dialogue under the button.
 * @param {Function} pickEmoji (button) => void: opens the emoji picker under the button.
 */
export const createFullToolbar = (editor, element, strings, importMarkdown, pickEmoji) => {
    const s = strings || {};
    element.className = 'local-ivblocks-ed-fulltoolbar local-ivblocks-ed-toolbar';
    element.setAttribute('role', 'toolbar');
    element.setAttribute('aria-label', s.label);
    const undo = iconButton(s.undo, 'undo', () => editor.chain().focus().undo().run());
    const redo = iconButton(s.redo, 'redo', () => editor.chain().focus().redo().run());
    const markdown = iconButton(s.markdown, 'markdown', () => importMarkdown(markdown));
    const emoji = iconButton(s.emoji, 'emoji', () => pickEmoji(emoji));
    element.append(undo, redo, emoji, markdown);
    rovingToolbar(element);
    const refresh = () => {
        setDisabled(undo, !editor.can().undo());
        setDisabled(redo, !editor.can().redo());
    };
    editor.on('transaction', refresh);
    refresh();
};

/**
 * Whether a toolbar is on show: in the page, not hidden by the floating menus (visibility) nor by styles.css
 * (display, the full-screen toolbar out of full screen).
 *
 * @param {HTMLElement} element The toolbar.
 * @returns {boolean}
 */
const onShow = (element) => !!element && element.isConnected && element.style.visibility !== 'hidden'
    && window.getComputedStyle(element).display !== 'none';

/**
 * Focus a toolbar at its current stop.
 *
 * @param {HTMLElement} element The toolbar.
 */
const focusToolbar = (element) => {
    const stop = element.querySelector('button[tabindex="0"]') || element.querySelector('button');
    if (stop) {
        stop.focus();
    }
};

/**
 * Alt+F10 and Escape between the text and the toolbars.
 *
 * @param {HTMLElement} holder The editor's holder.
 * @param {Object} editor The editor.
 * @param {Function} toolbars Returns the toolbars in their order, missing ones as null.
 */
export const toolbarKeys = (holder, editor, toolbars) => {
    holder.addEventListener('keydown', (e) => {
        const all = toolbars().filter(onShow);
        const inside = all.find((element) => element.contains(e.target));
        if (e.key === 'F10' && e.altKey) {
            if (editor.view.dom.contains(e.target) && all.length) {
                stopKey(e);
                focusToolbar(all[0]);
            } else if (inside) {
                stopKey(e);
                const next = all[all.indexOf(inside) + 1];
                if (next) {
                    focusToolbar(next);
                } else {
                    editor.commands.focus();
                }
            }
        } else if (e.key === 'Escape' && inside && !e.target.closest('[role="menu"]')) {
            // A menu inside a toolbar closes on its own Escape, which it stops before it gets here.
            stopKey(e);
            editor.commands.focus();
        }
    });
};

/**
 * Escape inside the editor never reaches the modal, which would close and drop the unsaved edits. The inner
 * parts act first (a menu or a popover closes, the toolbar hands back to the text, the selection collapses);
 * this stops what is left at the holder, where core's modal has not seen it yet (it listens on the modal's root).
 * Other fields of the modal are outside the holder and keep their Escape.
 *
 * @param {HTMLElement} holder The editor's holder.
 */
export const escapeGuard = (holder) => {
    holder.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            e.stopPropagation();
        }
    });
};

/**
 * Escape in the text with text selected: the selection collapses, which closes the selection toolbar. With
 * nothing selected it does nothing (escapeGuard() keeps it from the modal).
 *
 * @type {Object}
 */
export const EscapeKeys = Extension.create({
    name: 'ivEscapeKeys',
    addProseMirrorPlugins() {
        return [new Plugin({
            props: {
                handleKeyDown: (view, event) => {
                    const {selection} = view.state;
                    if (event.key !== 'Escape' || selection.empty || !(selection instanceof TextSelection)) {
                        return false;
                    }
                    event.stopPropagation();
                    view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, selection.head)));
                    return true;
                },
            },
        })];
    },
});
