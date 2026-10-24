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
 * @tiptap/core inside tiptapmarkdown.js: the main bundle's copy, which the UMD wrapper of build.mjs hands
 * to the factory as `__ivblocksTiptap`. A second copy would carry its own Extension class and helpers,
 * and its helpers twice.
 *
 * @package    local_ivblocks
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

/* global __ivblocksTiptap */
module.exports = __ivblocksTiptap.core;
