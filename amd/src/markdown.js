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
 * Markdown in the block editor (docs/PLAN-markdown.md): a text turned into blocks and inserted, from the
 * import launcher (tools/markdownimport.js).
 *
 * The vendored marked is loaded on the first import. What a conversion leaves out is said in a
 * toast, because the modal form hides the page's notification area.
 *
 * @module     local_ivblocks/markdown
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import {getString} from 'core/str';
import {add as addToast} from 'core/toast';
import {LIMITS, tokensToBlocks} from 'local_ivblocks/mdconvert';

/** @type {Promise<Function>|null} marked's lexer, once loaded. */
let lexerPromise = null;

/**
 * The vendored marked's lexer. Moodle's lazy AMD import hands back the module value itself.
 *
 * @returns {Promise<Function>}
 */
export const loadLexer = () => {
    if (!lexerPromise) {
        lexerPromise = import('local_ivblocks/libraries/marked').then((module) => {
            const marked = module.default || module;
            return (text) => marked.lexer(text);
        });
    }
    return lexerPromise;
};

/**
 * Tell the author what a conversion could not bring in.
 *
 * @param {Object} result The conversion: images turned into launchers, and whether a cap cut something.
 * @returns {Promise<void>}
 */
const announce = async(result) => {
    if (result.images > 0) {
        await addToast(getString('markdownimages', 'local_ivblocks', result.images), {type: 'warning', autohide: false,
            closeButton: true});
    }
    if (result.cut) {
        await addToast(getString('markdowncut', 'local_ivblocks'), {type: 'warning', autohide: false, closeButton: true});
    }
};

/**
 * Convert a Markdown text and insert its blocks after a block, or in its place.
 *
 * @param {Object} api The editor or a tool's API: blocks and caret.
 * @param {string} text The Markdown.
 * @param {number} index The block the text was pasted into or imported from.
 * @param {boolean} replace Whether that block goes: an empty paragraph, or the import launcher.
 * @returns {Promise<number>} The number of blocks inserted.
 */
export const insertMarkdown = async(api, text, index, replace) => {
    const lexer = await loadLexer();
    const capacity = LIMITS.blocks - api.blocks.getBlocksCount() + (replace ? 1 : 0);
    const result = tokensToBlocks(lexer(text), capacity);
    if (result.blocks.length > 0) {
        api.blocks.insertMany(result.blocks, index + 1);
        if (replace) {
            api.blocks.delete(index);
        }
        const last = index + result.blocks.length - (replace ? 1 : 0);
        try {
            api.caret.setToBlock(last, 'end');
        } catch (e) {
            // A launcher block has no input to put the caret in; the focus simply stays where it was.
        }
    }
    await announce(result);
    return result.blocks.length;
};
