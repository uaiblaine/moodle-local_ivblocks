<?php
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

namespace local_ivblocks;

/**
 * The link preview service with its previewer swapped for one whose \curl is a canned_curl, so a whole answer, its
 * format_string() and its return allowlist included, is tested without the network.
 *
 * @package    local_ivblocks
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
class testable_link_preview extends \local_ivblocks\external\link_preview {
    /** @var canned_curl|null The \curl every request of the next calls goes through. */
    public static ?canned_curl $curl = null;

    /** @var bool Whether to answer as beside a mod_flexbook older than its staff rule (the 4.5 to 5.2 line). */
    public static bool $olderflexbook = false;

    /**
     * Whether mod_flexbook has its staff rule, unless $olderflexbook says it does not.
     *
     * @return bool
     */
    protected static function flexbook_has_staff_rule(): bool {
        return !self::$olderflexbook && parent::flexbook_has_staff_rule();
    }

    /**
     * The previewer, its requests answered by $curl.
     *
     * @return \local_ivblocks\local\link_preview
     */
    protected static function previewer(): \local_ivblocks\local\link_preview {
        return new \local_ivblocks\local\link_preview(fn(): \curl => self::$curl);
    }
}
