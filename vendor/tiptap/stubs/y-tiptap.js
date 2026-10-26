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
 * Stands in for @tiptap/y-tiptap, imported by @tiptap/extension-drag-handle for collaborative editing only
 * ({@see collaboration.js}). The drag handle reads the sync plugin's state through this key; with no such
 * plugin in the editor the state is undefined and the handle takes its non-collaborative path.
 *
 * @package    local_ivblocks
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {PluginKey} from '@tiptap/pm/state';

export const ySyncPluginKey = new PluginKey('y-sync');
export const absolutePositionToRelativePosition = () => null;
export const relativePositionToAbsolutePosition = () => 0;
