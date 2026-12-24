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
 * The emoji picker: a small popover grid of a fixed set of characters, opened from the "/" menu or the full-screen
 * toolbar. An emoji is ordinary text (no schema node, nothing to render), so the picker only inserts characters.
 *
 * No names ship: each button's text is the character, which a screen reader names in its reader's language.
 *
 * @module     local_ivblocks/editor/emoji
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import {button, floatAt, stopKey} from 'local_ivblocks/editor/ui';

/**
 * The set: faces, hands, marks, objects, then arrows and stars. A variation selector (U+FE0F) stays where an
 * emoji needs it to show as a picture.
 *
 * @type {Array}
 */
export const EMOJI_GROUPS = [
    ['😀', '😃', '😄', '😊', '🙂', '😉', '😍', '😂', '🤔', '😮', '😐', '😢', '😅', '😎', '🥳', '😴', '🤯'],
    ['👍', '👎', '👏', '🙌', '👋', '✋', '👉', '👈', '👆', '👇', '✍️', '🤝'],
    ['✅', '❌', '⚠️', '❓', '❗', 'ℹ️', '🔴', '🟡', '🟢', '🔵', '⭕', '🚫'],
    ['💡', '📌', '📎', '🔍', '📚', '📖', '📝', '✏️', '📅', '⏰', '⏳', '🎯', '🏆', '🎓', '🧪', '🔬', '💻', '📊', '📈', '🔑'],
    ['➡️', '⬅️', '⬆️', '⬇️', '↩️', '🔁', '⭐', '🌟', '✨', '🔥', '❤️', '💬'],
];

/** @type {number} The grid's columns where the editor has room for them (styles.css). */
export const COLUMNS = 10;

/**
 * The columns a group is drawn in: a group wraps at this many, fewer in a narrow editor, and ArrowUp and ArrowDown move by
 * a row of them. A drawn grid resolves to the list of its tracks' widths.
 *
 * @param {HTMLElement} row The group's element.
 * @returns {number} COLUMNS when the grid is not drawn.
 */
const columnsOf = (row) => {
    const tracks = String(window.getComputedStyle(row).gridTemplateColumns || '').trim().split(/\s+/);
    return tracks[0].endsWith('px') ? tracks.length : COLUMNS;
};

/** @type {number} A counter for the picker's ids, unique in the page. */
let serial = 0;

/** @type {Function|null} Closes the picker that is open, if any: one at a time. */
let closeOpen = null;

/**
 * The position an arrow key leads to.
 *
 * Left and Right walk the flow of all the buttons, Home and End go to its ends. Up and Down move one row of
 * `columns` inside a group, and across a group's edge land in the same column of the next group's first row, or of
 * the previous group's last row (a column past the row's end lands on its last button).
 *
 * @param {string} name The key.
 * @param {number} group The current group.
 * @param {number} index The current button in its group.
 * @param {number} columns How many buttons a row holds.
 * @returns {number[]|null} [group, index], or null when the key does not move (or is not an arrow).
 */
export const emojiTarget = (name, group, index, columns = COLUMNS) => {
    const lengths = EMOJI_GROUPS.map((list) => list.length);
    const last = lengths.length - 1;
    const column = index % columns;
    switch (name) {
        case 'ArrowRight':
            if (index + 1 < lengths[group]) {
                return [group, index + 1];
            }
            return group < last ? [group + 1, 0] : null;
        case 'ArrowLeft':
            if (index > 0) {
                return [group, index - 1];
            }
            return group > 0 ? [group - 1, lengths[group - 1] - 1] : null;
        case 'ArrowDown':
            if (index + columns < lengths[group]) {
                return [group, index + columns];
            }
            return group < last ? [group + 1, Math.min(column, lengths[group + 1] - 1)] : null;
        case 'ArrowUp':
            if (index - columns >= 0) {
                return [group, index - columns];
            }
            if (group === 0) {
                return null;
            }
            return [group - 1, Math.min(Math.floor((lengths[group - 1] - 1) / columns) * columns + column, lengths[group - 1] - 1)];
        case 'Home':
            return [0, 0];
        case 'End':
            return [last, lengths[last] - 1];
        default:
            return null;
    }
};

/**
 * Open the picker at a reference. Enter or a click inserts the character at the selection and closes it with the
 * focus back in the text; Escape (which never reaches the modal) and a click or focus outside close it without
 * inserting.
 *
 * @param {HTMLElement} host Where it goes: the editor's holder.
 * @param {Object} reference What it sits under (ui.js floatAt()).
 * @param {Object} editor The editor.
 * @param {Object} strings The tool config's `emoji` section: grid (the group's name), help.
 * @param {Object} options {onPick: (char) => void, called with the chosen character instead of inserting it at the
 *     selection (a callout takes it as its emoji)}.
 * @returns {Object} {element, close}.
 */
export const openEmojiPicker = (host, reference, editor, strings, options = {}) => {
    if (closeOpen) {
        closeOpen();
    }
    const s = strings || {};
    const box = document.createElement('div');
    box.className = 'local-ivblocks-ed-popover local-ivblocks-ed-emoji local-ivblocks-ed-floating';
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', s.grid);
    const help = document.createElement('div');
    help.className = 'local-ivblocks-ed-emoji-help';
    help.id = `local-ivblocks-ed-emoji-help-${++serial}`;
    help.textContent = s.help;
    box.setAttribute('aria-describedby', help.id);

    let stop = () => null;
    let closed = false;
    let armed = false;
    const close = (focusText) => {
        if (closed) {
            return;
        }
        closed = true;
        stop();
        document.removeEventListener('mousedown', outside, true);
        box.remove();
        if (closeOpen === closeThis) {
            closeOpen = null;
        }
        if (focusText) {
            editor.commands.focus();
        }
    };
    const closeThis = () => close(false);
    closeOpen = closeThis;
    const outside = (e) => {
        if (!box.contains(e.target)) {
            close(false);
        }
    };

    const rows = EMOJI_GROUPS.map((list, group) => {
        const row = document.createElement('div');
        row.className = 'local-ivblocks-ed-emoji-row';
        const buttons = list.map((char) => {
            const item = button(char, () => {
                close(false);
                if (options.onPick) {
                    options.onPick(char);
                } else {
                    editor.chain().focus().insertContent(char).run();
                }
            }, 'local-ivblocks-ed-emoji-button');
            item.tabIndex = -1;
            return item;
        });
        row.append(...buttons);
        return {row, buttons, group};
    });
    const current = (target) => rows.forEach(({buttons}) => buttons.forEach((item) => {
        item.tabIndex = item === target ? 0 : -1;
    }));
    current(rows[0].buttons[0]);
    box.addEventListener('focusin', (e) => {
        if (e.target.classList && e.target.classList.contains('local-ivblocks-ed-emoji-button')) {
            current(e.target);
        }
    });
    box.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            stopKey(e);
            close(true);
            return;
        }
        if (e.key === 'Enter' && e.target.classList.contains('local-ivblocks-ed-emoji-button')) {
            // Not left to the browser's click, so the key acts the same everywhere.
            e.preventDefault();
            e.target.click();
            return;
        }
        const group = rows.findIndex(({buttons}) => buttons.includes(e.target));
        if (group < 0) {
            return;
        }
        const target = emojiTarget(e.key, group, rows[group].buttons.indexOf(e.target), columnsOf(rows[group].row));
        if (target) {
            e.preventDefault();
            rows[target[0]].buttons[target[1]].focus();
        } else if (e.key.startsWith('Arrow') || e.key === 'Home' || e.key === 'End') {
            e.preventDefault();
        }
    });
    box.addEventListener('focusout', (e) => {
        if (!armed) {
            // Tiptap's focus command, which the "/" menu runs before its entry, moves the focus back to the text
            // on the next frame; the grid takes it again then (below).
            return;
        }
        if (!box.contains(e.relatedTarget)) {
            close(false);
        }
    });
    box.append(...rows.map(({row}) => row), help);
    host.append(box);
    document.addEventListener('mousedown', outside, true);
    stop = floatAt(box, reference);
    rows[0].buttons[0].focus();
    window.requestAnimationFrame(() => {
        if (!closed && !box.contains(document.activeElement)) {
            rows[0].buttons[0].focus();
        }
        armed = true;
    });
    return {element: box, close};
};
