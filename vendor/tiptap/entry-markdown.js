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
 * The entry of amd/src/libraries/tiptapmarkdown.js, loaded on first use: @tiptap/markdown and marked.
 *
 * build.mjs resolves @tiptap/core to stubs/tiptap-core.cjs, so this bundle uses the main bundle's core.
 * An editor cannot gain an extension once created: a lazy caller parses with
 * `new MarkdownManager({extensions: editor.extensionManager.baseExtensions}).parse(text)` and inserts the
 * JSON, while an editor created after the load may list `Markdown` among its extensions.
 *
 * @package    local_ivblocks
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

export {Markdown, MarkdownManager} from '@tiptap/markdown';
