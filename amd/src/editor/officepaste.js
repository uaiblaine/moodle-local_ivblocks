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
 * Word, Excel and Google Docs HTML made ready for the editor's own HTML parser (docs/PLAN-v3.md, D7).
 *
 * The editor-independent cleaner (local_ivblocks/paste/office, with Gutenberg's raw-handling filters ported in
 * local_ivblocks/paste/filters) writes the payload out as clean, standard HTML: Word lists as nested `ul`/`ol` with
 * their start numbers, Excel's class formatting on the cells, merged cells kept, Google Docs' wrappers gone,
 * comments dropped and footnotes after the text, Word's `file:` images taken from the RTF beside the HTML. This
 * module applies the editor's two rules to it, and Tiptap's schema-driven parser then reads it into nodes:
 * - headings move one level down into the editor's 2 to 4 (Title and Heading 1 to 2, Heading 2 to 3, the rest
 *   to 4), the shift of owner answer Q3 in docs/PLAN-paste.md;
 * - an image the clipboard carries (a data URI from the RTF, the blob Safari makes) gets a stand-in source,
 *   PENDING and its number, for the paste handler to upload and replace (editor/paste.js); any other image (a
 *   web address, which is never fetched, or one with no picture) is dropped and counted, since the server keeps
 *   only images whose file is in the item's own area.
 *
 * @module     local_ivblocks/editor/officepaste
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import {cleanOffice, officeSource} from 'local_ivblocks/paste/office';

export {officeSource};

/** @type {string} The stand-in source of an image waiting for its upload, followed by its number. */
export const PENDING = 'local-ivblocks-paste:';

/**
 * The editor's heading level for a pasted one: one level down, within 2 to 4.
 *
 * @param {number} level The pasted level, 1 to 6.
 * @returns {number}
 */
export const editorLevel = (level) => Math.max(2, Math.min(4, level + 1));

/**
 * Office or Google Docs HTML as the HTML the editor parses.
 *
 * @param {string} html The clipboard's text/html.
 * @param {Object} options {rtf: the clipboard's text/rtf; uploads: whether the caller uploads the images the
 *     clipboard carries (a paste), or they are dropped (a drop of HTML, which has no upload step)}.
 * @returns {Object} {html, images: the sources PENDING numbers stand for, in order, notices: {imagesSkipped}}.
 */
export const cleanForEditor = (html, options = {}) => {
    const cleaned = cleanOffice(html, {rtf: options.rtf || ''});
    const doc = new DOMParser().parseFromString(`<!doctype html><html><body>${cleaned.html}</body></html>`, 'text/html');
    Array.from(doc.body.querySelectorAll('h1, h2, h3, h4, h5, h6')).forEach((heading) => {
        const moved = doc.createElement(`h${editorLevel(Number(heading.localName.slice(1)))}`);
        moved.append(...heading.childNodes);
        heading.replaceWith(moved);
    });
    const images = [];
    let skipped = cleaned.notices.imagesSkipped;
    Array.from(doc.body.querySelectorAll('img')).forEach((image) => {
        const src = (image.getAttribute('src') || '').trim();
        if (options.uploads && /^(data:image\/|blob:)/i.test(src)) {
            image.setAttribute('src', PENDING + images.length);
            images.push(src);
        } else {
            image.remove();
            skipped++;
        }
    });
    return {html: doc.body.innerHTML, images, notices: {imagesSkipped: skipped}};
};
