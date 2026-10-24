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
 * The extensions that make the editor's schema: every node, mark and node attribute a document may hold.
 *
 * This list is one of the three places a node type lives (PLAN-v3, D2): the server's allow-list and the
 * renderer must agree with it. vendor/tiptap/schema.mjs loads this module from amd/build and writes the
 * schema it builds to tests/fixtures/schema.json, which PHPUnit compares with the allow-list; rebuild
 * amd/build and run it after any change here. The editor adds its interface extensions (menus, handles,
 * placeholder, file handler) to this list; none of those changes the schema.
 *
 * @module     local_ivblocks/editor/schema
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import {StarterKit, Image, Highlight, TextAlign, Subscript, Superscript, TableKit} from 'local_ivblocks/libraries/tiptap';

/**
 * The image node with the attributes of D2: the caption, drawn as the figure's figcaption by the learner
 * render, and `wide`, which the Editor.js migration keeps from an image's "stretched".
 *
 * @type {object}
 */
const IvImage = Image.extend({
    addAttributes() {
        return {
            ...(this.parent ? this.parent() : {}),
            caption: {'default': ''},
            wide: {'default': false},
        };
    },
}).configure({allowBase64: false});

/**
 * Our own nodes: the accordion, reveal, flip card, callout and embed, added here at stages S1 and S2, so
 * that the editor and the schema dump both take them from this one list.
 *
 * @returns {Array} Tiptap node extensions.
 */
const ownNodes = () => [];

/**
 * The schema-bearing extensions, configured as the editor mounts them.
 *
 * StarterKit's code block is off (D2 has none), headings are levels 2 to 4, and text alignment applies to
 * paragraphs and headings. Details, which the bundle carries, is not here: the accordion and the reveal
 * are our own nodes.
 *
 * @returns {Array} Tiptap extensions.
 */
export const extensions = () => [
    StarterKit.configure({
        heading: {levels: [2, 3, 4]},
        codeBlock: false,
        link: {openOnClick: false},
    }),
    IvImage,
    Highlight.configure({multicolor: true}),
    TextAlign.configure({types: ['heading', 'paragraph']}),
    Subscript,
    Superscript,
    TableKit.configure({table: {resizable: false}}),
    ...ownNodes(),
];
