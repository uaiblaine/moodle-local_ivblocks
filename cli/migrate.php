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

/**
 * CLI: convert every stored Editor.js document of this content type to ProseMirror JSON at once (docs/PLAN-v3.md, D3).
 *
 * Optional: a stored Editor.js document is converted wherever it is read, and the first save stores the new shape.
 * The work is \local_ivblocks\local\migration's; this script reads the options and prints its report.
 *
 * @package    local_ivblocks
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

define('CLI_SCRIPT', true);

require(__DIR__ . '/../../../config.php');
require_once($CFG->libdir . '/clilib.php');

use local_ivblocks\local\migration;

[$options, $unrecognised] = cli_get_params(
    [
        'help' => false,
        'dry-run' => false,
        'execute' => false,
        'cmid' => 0,
        'courseid' => 0,
    ],
    [
        'h' => 'help',
    ]
);

if ($unrecognised) {
    cli_error(get_string('cliunknowoption', 'admin', implode("\n  ", $unrecognised)));
}

if ($options['help'] || (!$options['dry-run'] && !$options['execute'])) {
    cli_writeln(get_string('cli_migratehelp', 'local_ivblocks'));
    exit(0);
}
if ($options['dry-run'] && $options['execute']) {
    cli_error(get_string('cli_migratebothmodes', 'local_ivblocks'));
}
foreach (['cmid', 'courseid'] as $filter) {
    if (!preg_match('~^\d+$~', (string) $options[$filter])) {
        cli_error(get_string('cli_migratebadfilter', 'local_ivblocks', $filter));
    }
}

$execute = (bool) $options['execute'];
cli_heading(get_string($execute ? 'cli_migrateheadingexecute' : 'cli_migrateheadingdryrun', 'local_ivblocks'));
$migration = new migration($execute, (int) $options['cmid'], (int) $options['courseid'], function (string $line): void {
    cli_writeln($line);
});
$counts = $migration->run();
cli_writeln('');
cli_writeln(get_string('cli_migratesummary', 'local_ivblocks', (object) $counts));

exit($counts['failed'] > 0 ? 1 : 0);
