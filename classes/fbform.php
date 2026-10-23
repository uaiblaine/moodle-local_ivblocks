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

use local_ivblocks\local\document;
use local_ivblocks\local\editor_strings;

/**
 * The flexbook edit form of the Editor.js content type.
 *
 * The editor itself is mounted by local_ivblocks/fbmain into the holder this form prints. The
 * document travels in the hidden "content" field, which the JavaScript fills from editor.save() when
 * the save button is pressed, and the images in the user draft area named by "blocksdraftitemid".
 *
 * @package    local_ivblocks
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
class fbform extends \mod_flexbook\form\base_form {
    /**
     * Prepare the draft area from the stored document.
     *
     * The document is read from the row, not from the "content" argument the editor's JavaScript
     * posts: that is the client's copy of the item list and decides nothing.
     *
     * @return void
     */
    public function set_data_for_dynamic_submission(): void {
        global $CFG;
        require_once($CFG->libdir . '/filelib.php');

        $data = $this->set_data_default();
        $itemid = (int) $data->id;
        $stored = '';
        if ($itemid > 0) {
            $stored = (string) \mod_flexbook\util::read_from_primary(
                function () use ($itemid, $data) {
                    global $DB;
                    return $DB->get_field('flexbook_items', 'content', ['id' => $itemid, 'cmid' => $data->cmid]);
                },
                'flexbook_items'
            );
        }

        $draftitemid = file_get_submitted_draft_itemid('blocksdraftitemid');
        $data->content = file_prepare_draft_area(
            $draftitemid,
            $data->contextid,
            document::COMPONENT,
            document::FILEAREA,
            $itemid > 0 ? $itemid : null,
            $this->editor_options(),
            $stored
        );
        $data->blocksdraftitemid = $draftitemid;
        $this->set_data($data);
    }

    /**
     * Save the row, then move the images out of the draft area, normalise the document and prune the area.
     *
     * The order matters: the document is normalised after file_save_draft_area_files() has rewritten
     * the draft URLs, so an image survives only if its file really reached this item's area, and the
     * area is pruned only after the document that names its files is stored.
     *
     * @return \stdClass The saved row, as data_post_processing() returns it.
     */
    public function process_dynamic_submission() {
        global $CFG, $DB;
        require_once($CFG->libdir . '/filelib.php');

        $fromform = $this->get_data();
        $fromform = $this->pre_processing_data($fromform);
        $fromform->advanced = $this->process_advanced_settings($fromform);
        $submitted = (string) $fromform->content;
        $draftitemid = (int) $fromform->blocksdraftitemid;
        unset($fromform->blocksdraftitemid);

        // One transaction from the row to the pruning: a failure between them would otherwise leave a row whose
        // content is empty, or an area pruned against a document that was never stored.
        $transaction = $DB->start_delegated_transaction();
        $fromform->content = '';
        $fromform->timemodified = time();
        if ($fromform->id > 0) {
            $DB->update_record('flexbook_items', $fromform);
        } else {
            $fromform->timecreated = $fromform->timemodified;
            $fromform->id = $DB->insert_record('flexbook_items', $fromform);
        }

        $rewritten = file_save_draft_area_files(
            $draftitemid,
            $fromform->contextid,
            document::COMPONENT,
            document::FILEAREA,
            $fromform->id,
            $this->editor_options(),
            $submitted
        );
        $document = document::normalise(
            document::decode($rewritten) ?? ['blocks' => []],
            (int) $fromform->contextid,
            (int) $fromform->id
        );
        $DB->set_field('flexbook_items', 'content', document::encode($document), ['id' => $fromform->id]);
        document::prune_files($document, (int) $fromform->contextid, (int) $fromform->id);
        $transaction->allow_commit();

        return $this->data_post_processing($fromform);
    }

    /**
     * Form definition.
     *
     * @return void
     */
    public function definition() {
        global $OUTPUT;
        $mform = &$this->_form;
        $this->standard_elements();

        $mform->addElement('text', 'title', get_string('title', 'mod_interactivevideo'));
        $mform->setType('title', PARAM_TEXT);
        $mform->setDefault('title', get_string('defaulttitle', 'mod_interactivevideo'));
        $mform->addRule('title', get_string('required'), 'required', null, 'client');

        $mform->addElement('hidden', 'content');
        $mform->setType('content', PARAM_RAW);
        $mform->addElement('hidden', 'blocksdraftitemid');
        $mform->setType('blocksdraftitemid', PARAM_INT);
        $mform->addElement(
            'static',
            'blocksholder',
            get_string('content', 'local_ivblocks'),
            $OUTPUT->render_from_template('local_ivblocks/editor', [
                'messages' => json_encode(editor_strings::messages(), JSON_UNESCAPED_UNICODE),
                'toolconfig' => json_encode(editor_strings::tool_config(), JSON_UNESCAPED_UNICODE),
            ])
        );

        $this->completion_tracking_field('none', [
            'none' => get_string('completionnone', 'mod_interactivevideo'),
            'manual' => get_string('completionmanual', 'mod_interactivevideo'),
            'view' => get_string('completiononview', 'mod_interactivevideo'),
        ]);
        $this->xp_form_field();
        $mform->hideIf('xp', 'completiontracking', 'eq', 'none');

        $this->advanced_form_fields([
            'hascompletion' => true,
        ]);

        $this->jump_section_fields(true);
        $this->close_form();
    }

    /**
     * Refuse a document with no blocks.
     *
     * @param array $data Submitted data.
     * @param array $files Submitted files.
     * @return array Errors keyed by element name.
     */
    public function validation($data, $files) {
        $errors = parent::validation($data, $files);
        $document = document::decode($data['content'] ?? '');
        // Only the shape is checked here: the images still carry draft URLs until the save rewrites them.
        if ($document === null || empty($document['blocks'])) {
            $errors['blocksholder'] = get_string('emptydocument', 'local_ivblocks');
        }
        return $errors;
    }
}
