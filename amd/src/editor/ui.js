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
 * The editor's small DOM controls: buttons, a menu button, a roving toolbar, and the floating parts (a popover
 * with one field, a menu of actions) placed by Floating UI.
 *
 * Framework-free and without core imports, like every editor module: the text comes in as arguments, from
 * editor_strings::tool_config(). Every control lives inside the modal form, so Enter in one of its inputs
 * is stopped before the form sees it and submits, and Escape in a floating part closes that part only: core's
 * modal closes on any Escape that reaches its root.
 *
 * @module     local_ivblocks/editor/ui
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import {autoUpdate, computePosition, flip, offset, shift} from 'local_ivblocks/libraries/tiptap';
import {icon} from 'local_ivblocks/editor/icons';

/** @type {number} A counter for the ids of the floating parts' elements, unique in the page. */
let serial = 0;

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
 * The line that says what is wrong with a field, or with the fields of a popover, tied to each by aria-describedby. It
 * keeps a class of the plugin's: core's modal form refuses to submit while anything in it matches `.error`.
 *
 * @param {HTMLElement[]} fields The fields it describes.
 * @returns {HTMLElement} The line, empty.
 */
export const errorLine = (fields) => {
    const error = document.createElement('div');
    error.className = 'local-ivblocks-ed-error';
    error.id = `local-ivblocks-ed-error-${++serial}`;
    error.setAttribute('aria-live', 'polite');
    fields.forEach((field) => field.setAttribute('aria-describedby', error.id));
    return error;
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
 * A button named by an icon: the name is its aria-label, and its title for the mouse.
 *
 * @param {string} label The accessible name.
 * @param {string} name The icon's name (editor/icons.js).
 * @param {Function} run What a click does.
 * @param {string} className Extra classes.
 * @returns {HTMLButtonElement}
 */
export const iconButton = (label, name, run, className = 'btn btn-sm local-ivblocks-ed-icon') => {
    const element = button('', run, className);
    element.innerHTML = icon(name);
    element.setAttribute('aria-label', label);
    element.title = label;
    return element;
};

/**
 * Stop a key at a floating part: Escape would otherwise reach the modal and close it.
 *
 * @param {KeyboardEvent} e The event.
 */
export const stopKey = (e) => {
    e.preventDefault();
    e.stopPropagation();
};

/**
 * A menu entry: an optional icon and its name.
 *
 * @param {Object} item {label, icon (optional), run}.
 * @param {Function} close Closes the menu before the entry runs.
 * @returns {HTMLButtonElement}
 */
const menuEntry = (item, close) => {
    const entry = button('', () => {
        close();
        item.run();
    }, 'local-ivblocks-ed-menu-item');
    if (item.icon) {
        const glyph = document.createElement('span');
        glyph.className = 'local-ivblocks-ed-glyph';
        glyph.innerHTML = icon(item.icon);
        entry.append(glyph);
    }
    const text = document.createElement('span');
    text.textContent = item.label;
    entry.append(text);
    entry.setAttribute('role', 'menuitem');
    entry.tabIndex = -1;
    return entry;
};

/**
 * Arrow keys, Home and End between a menu's entries, the ARIA menu pattern; unavailable entries keep their stop.
 *
 * @param {KeyboardEvent} e The event.
 * @param {HTMLElement[]} entries The entries.
 * @returns {boolean} Whether the key moved the focus.
 */
const menuKeys = (e, entries) => {
    const index = entries.indexOf(document.activeElement);
    const moves = {ArrowDown: index + 1, ArrowUp: index - 1, Home: 0, End: entries.length - 1};
    if (!(e.key in moves) || !entries.length) {
        return false;
    }
    e.preventDefault();
    entries[(moves[e.key] + entries.length) % entries.length].focus();
    return true;
};

/**
 * A button that opens a menu of actions, following the ARIA menu button pattern.
 *
 * @param {string} text The button's name: its text, or its aria-label when options.icon is set.
 * @param {Array} items {label, run, icon (optional), active (optional: whether the entry is the current one),
 *     enabled (optional: whether it can run)}.
 * @param {Object} options {icon: the button's icon instead of its text, className: the button's classes, boundary:
 *     an element the open list stays inside, placed by Floating UI as the toolbar holding the button is (without
 *     it, the list hangs from the button's left edge)}.
 * @returns {Object} {element: the wrapper, toggle: the button, refresh: marks the current and the unavailable
 *     entries}.
 */
export const menuButton = (text, items, options = {}) => {
    const wrapper = document.createElement('div');
    wrapper.className = 'local-ivblocks-ed-menu';
    const list = document.createElement('div');
    list.className = 'local-ivblocks-ed-menu-list';
    list.setAttribute('role', 'menu');
    list.setAttribute('aria-label', text);
    list.hidden = true;

    let stopFloating = () => null;
    const close = (focusToggle) => {
        stopFloating();
        stopFloating = () => null;
        list.hidden = true;
        toggle.setAttribute('aria-expanded', 'false');
        if (focusToggle) {
            toggle.focus();
        }
    };
    const entries = items.map((item) => menuEntry(item, () => close(false)));
    const open = () => {
        list.hidden = false;
        toggle.setAttribute('aria-expanded', 'true');
        if (options.boundary) {
            stopFloating = floatAt(list, toggle, 'bottom-start', options.boundary);
        }
        (entries.find((entry) => entry.getAttribute('aria-disabled') !== 'true') || entries[0]).focus();
    };
    const className = options.className || 'btn btn-sm local-ivblocks-ed-icon';
    const run = () => (list.hidden ? open() : close(true));
    const toggle = options.icon ? iconButton(text, options.icon, run, className) : button(text, run, className);
    toggle.setAttribute('aria-haspopup', 'menu');
    toggle.setAttribute('aria-expanded', 'false');
    toggle.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowDown' && list.hidden) {
            e.preventDefault();
            open();
        }
    });
    list.addEventListener('keydown', (e) => {
        if (menuKeys(e, entries)) {
            return;
        }
        if (e.key === 'Escape') {
            stopKey(e);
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
            if (item.enabled) {
                setDisabled(entries[index], !item.enabled());
            }
        }),
    };
};

/**
 * Keep a floating element beside a reference while it is open, inside the editor's holder so the modal's focus
 * lock and stacking keep it usable.
 *
 * @param {HTMLElement} element The floating element, already in the page.
 * @param {Object} reference An element, or {getBoundingClientRect, contextElement}.
 * @param {string} placement Floating UI's placement.
 * @param {HTMLElement|undefined} boundary An element it stays 8px inside, as the selection toolbar stays inside the
 *     editor (bubble.js); without one, the viewport and the clipping ancestors.
 * @returns {Function} Stops following the reference.
 */
export const floatAt = (element, reference, placement = 'bottom-start', boundary = undefined) => {
    const limits = boundary ? {boundary} : {};
    const update = () => computePosition(reference, element, {
        placement,
        strategy: 'absolute',
        middleware: [offset(6), flip(limits), shift({padding: 8, ...limits})],
    }).then(({x, y}) => {
        element.style.left = `${x}px`;
        element.style.top = `${y}px`;
        return null;
    }).catch(() => null);
    return autoUpdate(reference, element, update);
};

/**
 * A popover with one field (a link, a video's address): Enter or its first button applies, Escape or Cancel
 * closes it without a change, and moving the focus out of it closes it too.
 *
 * @param {HTMLElement} host Where it goes: the editor's holder.
 * @param {Object} reference What it sits under (see floatAt()).
 * @param {Object} options {title: the popover's name, label: the field's, value, ok, cancel, remove: the
 *     third button's text, or empty for none;
 *     help: a line of help under the field, or empty for none; validate: (value) => an error text, or null when it is fine}.
 * @returns {Promise<Object|null>} {value} when applied, {remove: true} on Remove, null when closed.
 */
export const popover = (host, reference, options) => new Promise((resolve) => {
    const box = document.createElement('div');
    box.className = 'local-ivblocks-ed-popover local-ivblocks-ed-floating';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', options.title);
    const input = textInput(options.value || '', '', () => {
        error.textContent = '';
        input.removeAttribute('aria-invalid');
    });
    const error = errorLine([input]);
    let help = null;
    if (options.help) {
        help = document.createElement('div');
        help.className = 'local-ivblocks-ed-help';
        help.id = `local-ivblocks-ed-help-${serial}`;
        help.textContent = options.help;
        input.setAttribute('aria-describedby', `${help.id} ${error.id}`);
    }
    let stop = () => null;
    let settled = false;
    const settle = (result) => {
        if (settled) {
            return;
        }
        settled = true;
        stop();
        box.remove();
        resolve(result);
    };
    const apply = () => {
        const value = input.value.trim();
        const problem = options.validate ? options.validate(value) : null;
        if (problem) {
            error.textContent = problem;
            input.setAttribute('aria-invalid', 'true');
            input.focus();
            return;
        }
        settle({value});
    };
    input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            apply();
        }
    });
    box.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            stopKey(e);
            settle(null);
        }
    });
    box.addEventListener('focusout', (e) => {
        if (!box.contains(e.relatedTarget)) {
            settle(null);
        }
    });
    const row = document.createElement('div');
    row.className = 'local-ivblocks-ed-popover-buttons';
    row.append(button(options.ok, apply, 'btn btn-sm btn-primary'));
    if (options.remove) {
        row.append(button(options.remove, () => settle({remove: true}), 'btn btn-sm btn-outline-danger'));
    }
    row.append(button(options.cancel, () => settle(null), 'btn btn-sm btn-secondary'));
    box.append(labelled(options.label, input), ...(help ? [help] : []), error, row);
    host.append(box);
    stop = floatAt(box, reference);
    input.focus();
    input.select();
});

/**
 * A menu of actions opened from a point (the block grip), in groups, following the ARIA menu pattern: the focus
 * goes to its first available entry, arrows move between entries, Escape and Tab close it.
 *
 * @param {HTMLElement} host Where it goes: the editor's holder.
 * @param {Object} reference What it sits beside (see floatAt()).
 * @param {Object} options {label: the menu's name, groups: [{label (optional), items: [{label, icon, run,
 *     enabled, active (optional: whether the entry is the current choice, which makes it a menuitemradio)}]}], onClose:
 *     called once it is closed, with true when an entry ran}.
 * @returns {Object} {element, close}.
 */
export const actionMenu = (host, reference, options) => {
    const list = document.createElement('div');
    list.className = 'local-ivblocks-ed-menu-list local-ivblocks-ed-floating';
    list.setAttribute('role', 'menu');
    list.setAttribute('aria-label', options.label);
    let stop = () => null;
    let closed = false;
    const close = (ran) => {
        if (closed) {
            return;
        }
        closed = true;
        stop();
        list.remove();
        options.onClose(ran);
    };
    const entries = [];
    options.groups.forEach((group, index) => {
        if (index > 0) {
            const line = document.createElement('div');
            line.className = 'local-ivblocks-ed-menu-separator';
            line.setAttribute('role', 'separator');
            list.append(line);
        }
        const box = document.createElement('div');
        box.setAttribute('role', 'group');
        if (group.label) {
            box.setAttribute('aria-label', group.label);
            const heading = document.createElement('div');
            heading.className = 'local-ivblocks-ed-menu-heading';
            heading.setAttribute('aria-hidden', 'true');
            heading.textContent = group.label;
            box.append(heading);
        }
        group.items.forEach((item) => {
            const entry = menuEntry(item, () => close(true));
            setDisabled(entry, item.enabled ? !item.enabled() : false);
            if (item.active) {
                entry.setAttribute('role', 'menuitemradio');
                entry.setAttribute('aria-checked', item.active() ? 'true' : 'false');
            }
            entries.push(entry);
            box.append(entry);
        });
        list.append(box);
    });
    list.addEventListener('keydown', (e) => {
        if (menuKeys(e, entries)) {
            return;
        }
        if (e.key === 'Escape') {
            stopKey(e);
            close(false);
        } else if (e.key === 'Tab') {
            e.preventDefault();
            close(false);
        }
    });
    list.addEventListener('focusout', (e) => {
        if (!list.contains(e.relatedTarget)) {
            close(false);
        }
    });
    host.append(list);
    stop = floatAt(list, reference, 'right-start');
    (entries.find((entry) => entry.getAttribute('aria-disabled') !== 'true') || entries[0]).focus();
    return {element: list, close};
};

/**
 * Give a toolbar one tab stop and arrow keys between its controls (the ARIA toolbar pattern).
 *
 * @param {HTMLElement} toolbar The element with role="toolbar"; its controls are its buttons and its menu buttons.
 */
export const rovingToolbar = (toolbar) => {
    const controls = () => [...toolbar.querySelectorAll('button:not([role^="menuitem"])')]
        .filter((control) => !control.closest('[hidden]'));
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
