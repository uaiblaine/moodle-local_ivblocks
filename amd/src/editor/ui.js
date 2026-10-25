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
 * The editor's small DOM controls: buttons, a menu button, an inline prompt and a roving toolbar.
 *
 * Framework-free and without core imports, like every editor module: the text comes in as arguments, from
 * editor_strings::tool_config(). Every control lives inside the modal form, so Enter in one of its inputs
 * is stopped before the form sees it and submits.
 *
 * @module     local_ivblocks/editor/ui
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

/**
 * A button that runs an action, without taking the focus from the editor on a mouse press.
 *
 * @param {string} text The visible text, also its accessible name.
 * @param {Function} run What a click does.
 * @param {string} className Extra classes.
 * @returns {HTMLButtonElement}
 */
export const button = (text, run, className = 'btn btn-sm btn-outline-secondary') => {
    const element = document.createElement('button');
    element.type = 'button';
    element.className = className;
    element.textContent = text;
    // A press would move the focus, and with it the editor's selection the action applies to.
    element.addEventListener('mousedown', (e) => e.preventDefault());
    element.addEventListener('click', (e) => {
        e.preventDefault();
        if (element.getAttribute('aria-disabled') !== 'true') {
            run();
        }
    });
    return element;
};

/**
 * Mark a control as unavailable while keeping it focusable, so a roving toolbar never loses its stop.
 *
 * @param {HTMLElement} element The control.
 * @param {boolean} disabled Whether it is unavailable.
 */
export const setDisabled = (element, disabled) => {
    element.setAttribute('aria-disabled', disabled ? 'true' : 'false');
    element.classList.toggle('disabled', disabled);
};

/**
 * A plain-text input; Enter does nothing, because in the modal form it would submit the form.
 *
 * @param {string} value The current text.
 * @param {string} placeholder The text shown while it is empty.
 * @param {Function} onInput Called with the new text on every change.
 * @returns {HTMLInputElement}
 */
export const textInput = (value, placeholder, onInput) => {
    const element = document.createElement('input');
    element.type = 'text';
    element.className = 'form-control form-control-sm';
    element.value = value || '';
    element.placeholder = placeholder || '';
    element.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            e.stopPropagation();
        }
    });
    element.addEventListener('input', () => onInput(element.value));
    return element;
};

/**
 * A control with its visible label: a text input or a checkbox inside a label element.
 *
 * @param {string} text The label.
 * @param {HTMLInputElement} input The control.
 * @returns {HTMLLabelElement}
 */
export const labelled = (text, input) => {
    const label = document.createElement('label');
    label.className = 'local-ivblocks-ed-labelled';
    const span = document.createElement('span');
    span.textContent = text;
    if (input.type === 'checkbox') {
        label.append(input, span);
    } else {
        label.append(span, input);
    }
    return label;
};

/**
 * A checkbox.
 *
 * @param {boolean} checked Its state.
 * @param {Function} onChange Called with the new state.
 * @returns {HTMLInputElement}
 */
export const checkbox = (checked, onChange) => {
    const element = document.createElement('input');
    element.type = 'checkbox';
    element.checked = !!checked;
    element.addEventListener('change', () => onChange(element.checked));
    return element;
};

/**
 * A button that opens a menu of actions, following the ARIA menu button pattern.
 *
 * @param {string} text The button's text.
 * @param {Array} items {label, run, active (optional: a function telling whether the entry is the current one)}.
 * @returns {Object} {element: the wrapper, toggle: the button, refresh: marks the current entry}.
 */
export const menuButton = (text, items) => {
    const wrapper = document.createElement('div');
    wrapper.className = 'local-ivblocks-ed-menu';
    const list = document.createElement('div');
    list.className = 'local-ivblocks-ed-menu-list';
    list.setAttribute('role', 'menu');
    list.hidden = true;

    const close = (focusToggle) => {
        list.hidden = true;
        toggle.setAttribute('aria-expanded', 'false');
        if (focusToggle) {
            toggle.focus();
        }
    };
    const entries = items.map((item) => {
        const entry = button(item.label, () => {
            close(false);
            item.run();
        }, 'local-ivblocks-ed-menu-item');
        entry.setAttribute('role', 'menuitem');
        entry.tabIndex = -1;
        return entry;
    });
    const toggle = button(text, () => {
        if (list.hidden) {
            list.hidden = false;
            toggle.setAttribute('aria-expanded', 'true');
            entries[0].focus();
        } else {
            close(true);
        }
    });
    toggle.setAttribute('aria-haspopup', 'menu');
    toggle.setAttribute('aria-expanded', 'false');
    list.addEventListener('keydown', (e) => {
        const index = entries.indexOf(document.activeElement);
        const moves = {ArrowDown: index + 1, ArrowUp: index - 1, Home: 0, End: entries.length - 1};
        if (e.key in moves) {
            e.preventDefault();
            entries[(moves[e.key] + entries.length) % entries.length].focus();
        } else if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            close(true);
        } else if (e.key === 'Tab') {
            close(false);
        }
    });
    wrapper.addEventListener('focusout', (e) => {
        if (!wrapper.contains(e.relatedTarget)) {
            close(false);
        }
    });
    list.append(...entries);
    wrapper.append(toggle, list);
    return {
        element: wrapper,
        toggle,
        refresh: () => items.forEach((item, index) => {
            if (item.active) {
                entries[index].setAttribute('aria-checked', item.active() ? 'true' : 'false');
                entries[index].setAttribute('role', 'menuitemradio');
            }
        }),
    };
};

/**
 * Ask for one line of text in a row of the editor, instead of the browser's prompt dialogue, which a
 * modal page cannot style and some browsers block.
 *
 * @param {HTMLElement} host Where the row goes; a row already there is replaced.
 * @param {Object} options {label, value, ok, cancel}: the input's label, its first value, the two buttons' text.
 * @returns {Promise<string|null>} The text, or null when the author cancels.
 */
export const prompt = (host, options) => new Promise((resolve) => {
    host.textContent = '';
    const row = document.createElement('div');
    row.className = 'local-ivblocks-ed-prompt';
    const input = textInput(options.value || '', '', () => null);
    const settle = (value) => {
        row.remove();
        resolve(value);
    };
    input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            settle(input.value.trim());
        } else if (e.key === 'Escape') {
            // The modal closes on Escape too: only the prompt does.
            e.preventDefault();
            e.stopPropagation();
            settle(null);
        }
    });
    row.append(
        labelled(options.label, input),
        button(options.ok, () => settle(input.value.trim()), 'btn btn-sm btn-primary'),
        button(options.cancel, () => settle(null), 'btn btn-sm btn-secondary'),
    );
    host.append(row);
    input.focus();
    input.select();
});

/**
 * Give a toolbar one tab stop and arrow keys between its controls (the ARIA toolbar pattern).
 *
 * @param {HTMLElement} toolbar The element with role="toolbar"; its controls are its buttons and its menu buttons.
 */
export const rovingToolbar = (toolbar) => {
    const controls = () => [...toolbar.querySelectorAll('button:not([role^="menuitem"])')];
    const current = (target) => controls().forEach((control) => {
        control.tabIndex = control === target ? 0 : -1;
    });
    current(controls()[0]);
    toolbar.addEventListener('focusin', (e) => {
        if (controls().includes(e.target)) {
            current(e.target);
        }
    });
    toolbar.addEventListener('keydown', (e) => {
        const all = controls();
        const index = all.indexOf(e.target);
        if (index < 0) {
            return;
        }
        const moves = {ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: all.length - 1};
        if (e.key in moves) {
            e.preventDefault();
            all[(moves[e.key] + all.length) % all.length].focus();
        }
    });
};
