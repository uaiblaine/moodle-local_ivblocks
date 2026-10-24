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
 * The styles of pasted Office HTML: an element's style attribute and the payload's own style sheet.
 *
 * Both are read as text. The browser's CSS parser drops every `mso-*` property, and those carry what
 * matters here: `mso-list` (a list paragraph), `mso-highlight`, `mso-element` (comments and notes).
 * Values are lower-cased; nothing read here is ever written back as CSS.
 *
 * @module     local_ivblocks/paste/styles
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

/** @type {WeakMap<Element, Object>} The parsed style attribute of each element read so far. */
const parsed = new WeakMap();

/**
 * The declarations of a CSS block or style attribute, as property => value, both lower-cased.
 *
 * @param {string} text Declarations separated by semicolons.
 * @returns {Object}
 */
export const parseDeclarations = (text) => {
    const declarations = {};
    text.split(';').forEach((declaration) => {
        const colon = declaration.indexOf(':');
        if (colon > 0) {
            const property = declaration.slice(0, colon).trim().toLowerCase();
            declarations[property] = declaration.slice(colon + 1).replace(/\s+/g, ' ').trim().toLowerCase();
        }
    });
    return declarations;
};

/**
 * The declarations of an element's style attribute.
 *
 * @param {Element} element The element.
 * @returns {Object}
 */
export const styleOf = (element) => {
    let declarations = parsed.get(element);
    if (!declarations) {
        declarations = parseDeclarations(element.getAttribute('style') || '');
        parsed.set(element, declarations);
    }
    return declarations;
};

/**
 * Word's list format names, as the List tool's counter types; null for a bulleted level.
 *
 * Word writes no `mso-level-number-format` for a decimal level, so an absent format is decimal.
 *
 * @param {string|undefined} format The value of mso-level-number-format.
 * @returns {string|null}
 */
const counterType = (format) => {
    switch (format) {
        case 'bullet':
        case 'image':
            return null;
        case 'alpha-lower':
            return 'lower-alpha';
        case 'alpha-upper':
            return 'upper-alpha';
        case 'roman-lower':
            return 'lower-roman';
        case 'roman-upper':
            return 'upper-roman';
        default:
            return 'numeric';
    }
};

/**
 * What the payload's style sheets say: the class rules (Excel writes a cell's bold or italic as a
 * class, `.xl64 {font-weight:700}`) and Word's list definitions (`@list l0:level2 {...}`).
 *
 * @param {Document} doc The parsed payload.
 * @returns {{classes: Object, lists: Object}} classes: class name => declarations; lists: list id =>
 *     level => {type: counter type or null, start: number}.
 */
export const readStyleSheets = (doc) => {
    const classes = {};
    const lists = {};
    const text = Array.from(doc.querySelectorAll('style'), (style) => style.textContent).join('\n')
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/<!--|-->/g, '');
    const listRule = /@list\s+(l\d+):level(\d+)\s*\{([^}]*)\}/gi;
    let match;
    while ((match = listRule.exec(text)) !== null) {
        const declarations = parseDeclarations(match[3]);
        const id = match[1].toLowerCase();
        lists[id] = lists[id] || {};
        lists[id][Number(match[2])] = {
            type: counterType(declarations['mso-level-number-format']),
            start: parseInt(declarations['mso-level-start-at'], 10) || 1,
        };
    }
    const rule = /([^{}@]+)\{([^{}]*)\}/g;
    while ((match = rule.exec(text.replace(listRule, ''))) !== null) {
        const declarations = parseDeclarations(match[2]);
        match[1].split(',').forEach((selector) => {
            const name = /^\s*[a-z]*\.([\w-]+)\s*$/i.exec(selector);
            if (name) {
                classes[name[1]] = Object.assign(classes[name[1]] || {}, declarations);
            }
        });
    }
    return {classes, lists};
};

/**
 * The declarations that apply to an element: its classes' rules from the payload, then its own style
 * attribute, which wins.
 *
 * @param {Element} element The element.
 * @param {Object} classes Class rules from readStyleSheets().
 * @returns {Object}
 */
export const declarationsOf = (element, classes) => {
    const declarations = {};
    Array.from(element.classList || []).forEach((name) => Object.assign(declarations, classes[name] || {}));
    return Object.assign(declarations, styleOf(element));
};
