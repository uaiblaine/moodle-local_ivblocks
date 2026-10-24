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

// NOTE: no MOODLE_INTERNAL test here, this file may be required by behat before including
// /config.php. A bare die() here exits the whole Behat process with code 0, silently, for every
// plugin on the site.

require_once(__DIR__ . '/../../../../lib/behat/behat_base.php');

/**
 * Behat step definitions for local_ivblocks.
 *
 * @package    local_ivblocks
 * @category   test
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
class behat_local_ivblocks extends behat_base {
    /**
     * Convert page names to URLs for steps like 'When I am on the "[identifier]" "[page type]" page'.
     *
     * Recognised page types are:
     * | pagetype     | identifier meaning | description                                            |
     * | Interactions | Activity name      | A flexbook's interaction list and editor (interactions.php) |
     *
     * mod_flexbook has no page type for its interaction list, and reaching it from the player through
     * the activity's navigation fails on 5.x before any step of ours: the player's templates carry
     * Bootstrap 4's sr-only class, which Behat's deprecated-styles check refuses.
     *
     * @param string $type The page type from the step.
     * @param string $identifier The activity name.
     * @return moodle_url The corresponding URL.
     * @throws Exception When the page type or the identifier cannot be resolved.
     */
    protected function resolve_page_instance_url(string $type, string $identifier): moodle_url {
        switch (strtolower($type)) {
            case 'interactions':
                return new moodle_url('/mod/flexbook/interactions.php', [
                    'id' => $this->get_cm_by_activity_name('flexbook', $identifier)->id,
                ]);

            default:
                throw new Exception('Unrecognised local_ivblocks page type "' . $type . '".');
        }
    }

    /**
     * Put a flexbook's interactions in its sequence, in the order they were created.
     *
     * mod_flexbook's generator inserts an interaction without adding it to {flexbook}.sequence, and
     * the editor's list drops every interaction the sequence does not name (uaiblaine/moodle-mod_flexbook#32).
     * Remove this step once that fix is the dependency's floor.
     *
     * @Given /^the interactions of the flexbook "(?P<name_string>(?:[^"]|\\")*)" are in its sequence$/
     * @param string $name The activity name.
     * @return void
     */
    public function the_interactions_of_the_flexbook_are_in_its_sequence(string $name): void {
        global $DB;

        $cm = $this->get_cm_by_activity_name('flexbook', $name);
        $ids = $DB->get_fieldset_select('flexbook_items', 'id', 'cmid = ?', [$cm->id], 'id');
        $DB->set_field('flexbook', 'sequence', implode(',', $ids), ['id' => $cm->instance]);
        \mod_flexbook\util::invalidate_items_cache((int) $cm->id);
    }

    /**
     * Open the edit form of an interaction through the item menu of mod_flexbook's interaction list.
     *
     * The menu is clicked by script: WebDriver refuses the click on the menu's Edit entry with "element not
     * interactable" while the entry is displayed and on top at its centre. Opening the form is the list's
     * business, not this plugin's; the steps that follow drive the editor with real input.
     *
     * @Given /^I open the editor of the flexbook interaction "(?P<title_string>(?:[^"]|\\")*)"$/
     * @param string $title The interaction's title.
     * @return void
     */
    public function i_open_the_editor_of_the_flexbook_interaction(string $title): void {
        $this->ensure_element_exists('tr.annotation .more-actions', 'css_element');
        $this->execute_script('(function() {
            const title = ' . json_encode($title) . ';
            const row = [...document.querySelectorAll("tr.annotation")].find((r) => r.textContent.includes(title));
            row.querySelector(".more-actions").click();
            document.querySelector(".more-actions-menu.show .edit").click();
        })();');
        $this->wait_for_pending_js();
    }
}
