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
 * Version information for the Editor.js content type.
 *
 * @package    local_ivblocks
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

defined('MOODLE_INTERNAL') || die();

$plugin->component    = 'local_ivblocks';
$plugin->release      = '0.1.0-dev';
$plugin->version      = 2026102300;
$plugin->requires     = 2024100700;
$plugin->supported    = [405, 503];
$plugin->maturity     = MATURITY_ALPHA;
$plugin->dependencies = [
    'mod_flexbook' => 2026102100,
    'mod_interactivevideo' => 2026100100,
    'ivplugin_richtext' => 2024071500,
];
