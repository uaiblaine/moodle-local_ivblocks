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

namespace local_ivblocks\privacy;

/**
 * Tests for the privacy provider: the plugin stores no personal data and says so.
 *
 * The plugin supports Moodle 4.5, whose moodle-cs cannot read PHPUnit attributes, so the coverage
 * stays in this docblock.
 *
 * @package    local_ivblocks
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 * @covers     \local_ivblocks\privacy\provider
 */
final class provider_test extends \core_privacy\tests\provider_testcase {
    /**
     * The plugin counts as compliant and its reason string resolves.
     *
     * Core's own compliance test sweeps every component but is not in the plugin's testsuite, which is
     * all moodle-plugin-ci runs, so the check is repeated here.
     */
    public function test_the_component_is_compliant(): void {
        $this->assertTrue((new \core_privacy\manager())->component_is_compliant('local_ivblocks'));
        $this->assertNotSame('', get_string(provider::get_reason(), 'local_ivblocks'));
    }
}
