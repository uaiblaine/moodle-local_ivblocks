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
 * The entry of amd/src/libraries/tiptap.js: everything this plugin's modules take from Tiptap, as one
 * object, which is the AMD module's value.
 *
 * Markdown is not here: it is the lazy bundle of entry-markdown.js, which reads `core` below instead
 * of bundling a second copy of @tiptap/core.
 *
 * @package    local_ivblocks
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

export {Editor, Node, Mark, Extension, mergeAttributes, getSchema, generateJSON, generateHTML, InputRule,
    wrappingInputRule, textblockTypeInputRule} from '@tiptap/core';
import {Extension as CoreExtension, attrsEqual, callOrReturn, commands, decodeHtmlEntities, encodeHtmlEntities,
    flattenExtensions, generateJSON as coreGenerateJSON, getExtensionField, getSchema as coreGetSchema, marksEqual,
    sortExtensions} from '@tiptap/core';

// What tiptapmarkdown.js imports from @tiptap/core ({@see stubs/tiptap-core.cjs}): the helpers of this bundle's
// Editor and Extension classes, not a second copy. Named, not `export * as core`, which costs 6 KB gzipped;
// build.mjs fails when @tiptap/markdown imports a name missing here.
export const core = {Extension: CoreExtension, attrsEqual, callOrReturn, commands, decodeHtmlEntities,
    encodeHtmlEntities, flattenExtensions, generateJSON: coreGenerateJSON, getExtensionField, getSchema: coreGetSchema,
    marksEqual, sortExtensions};
export {Plugin, PluginKey, TextSelection, NodeSelection} from '@tiptap/pm/state';
export {DOMParser as PMDOMParser, Fragment, Slice} from '@tiptap/pm/model';
export {default as StarterKit} from '@tiptap/starter-kit';
export {default as Image} from '@tiptap/extension-image';
export {default as Highlight} from '@tiptap/extension-highlight';
export {default as TextAlign} from '@tiptap/extension-text-align';
export {default as Subscript} from '@tiptap/extension-subscript';
export {default as Superscript} from '@tiptap/extension-superscript';
export {TableKit} from '@tiptap/extension-table';
export {Placeholder} from '@tiptap/extensions';
export {default as FileHandler} from '@tiptap/extension-file-handler';
export {default as DragHandle} from '@tiptap/extension-drag-handle';
export {default as Suggestion} from '@tiptap/suggestion';
export {BubbleMenu} from '@tiptap/extension-bubble-menu';
export {FloatingMenu} from '@tiptap/extension-floating-menu';
export {Details, DetailsSummary, DetailsContent} from '@tiptap/extension-details';
export {computePosition, autoUpdate, flip, shift, offset} from '@floating-ui/dom';
