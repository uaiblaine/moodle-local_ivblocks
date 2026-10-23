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
 * Editable fields shared by this plugin's own Editor.js tools.
 *
 * Every field holds inline text with line breaks, which is all document::normalise_data() keeps for these
 * blocks. Enter inserts a `<br>` instead of the paragraph or `<div>` a browser would add, which the
 * sanitizer would strip, joining the lines; the tools declare enableLineBreaks so Editor.js does not
 * split the block on it either.
 *
 * @module     local_ivblocks/tools/fields
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

/**
 * An editable inline-text field.
 *
 * @param {string} html The stored inline HTML.
 * @param {string} placeholder The text shown while it is empty, also its accessible name.
 * @param {string} className The field's own class.
 * @returns {HTMLElement}
 */
export const createField = (html, placeholder, className) => {
    const element = document.createElement('div');
    element.className = `cdx-input local-ivblocks-ed-field ${className}`;
    element.contentEditable = 'true';
    // A generic element's aria-label is not reliably announced; as a text box its name is.
    element.setAttribute('role', 'textbox');
    element.setAttribute('aria-multiline', 'true');
    element.innerHTML = html || '';
    if (placeholder) {
        element.dataset.placeholder = placeholder;
        element.setAttribute('aria-label', placeholder);
    }
    element.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.isComposing) {
            e.preventDefault();
            e.stopPropagation();
            document.execCommand('insertLineBreak');
        }
    });
    return element;
};

/**
 * A one-line plain-text input; Enter does nothing, because in the modal form it would submit the form.
 *
 * @param {string} value The stored text.
 * @param {string} placeholder The text shown while it is empty, also its accessible name.
 * @param {string} className The input's own class.
 * @returns {HTMLInputElement}
 */
export const createInput = (value, placeholder, className) => {
    const element = document.createElement('input');
    element.type = 'text';
    element.className = `form-control form-control-sm ${className}`;
    element.value = value || '';
    element.maxLength = 100;
    if (placeholder) {
        element.placeholder = placeholder;
        element.setAttribute('aria-label', placeholder);
    }
    element.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            e.stopPropagation();
        }
    });
    return element;
};

/**
 * The inline HTML of a field, or the empty string when it holds no text: a field emptied by hand keeps a
 * stray `<br>`, which would otherwise pass for content.
 *
 * @param {HTMLElement} element The field.
 * @returns {string}
 */
export const fieldHtml = (element) => (element.textContent.trim() === '' ? '' : element.innerHTML);

/**
 * A toolbox entry with the translated title from the tool's config, when there is one.
 *
 * @param {Object} config The tool config from editor_strings::tool_config().
 * @param {Object} toolbox The tool's English toolbox entry.
 * @returns {Object}
 */
export const translatedToolbox = (config, toolbox) => ({...toolbox, title: (config && config.title) || toolbox.title});

/**
 * Plain text as HTML text. Editor.js runs every saved value through its HTML sanitizer, which drops
 * anything shaped like a tag, so a plain-text field is saved escaped; the server stores it in that form.
 *
 * @param {string} text Plain text.
 * @returns {string}
 */
export const escapeText = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/**
 * The plain text of a stored escaped value. A textarea parses what it is given as text, so nothing in
 * the value runs.
 *
 * @param {string} value The stored value.
 * @returns {string}
 */
export const unescapeText = (value) => {
    const decoder = document.createElement('textarea');
    decoder.innerHTML = value || '';
    return decoder.value;
};
