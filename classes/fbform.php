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
 * The flexbook edit form of the block editor content type.
 *
 * The editor itself is mounted by local_ivblocks/fbmain into the holder this form prints. The
 * document travels in the hidden "content" field, which the JavaScript fills when the save button is
 * pressed, and the images in the user draft area named by "blocksdraftitemid". The editor posts a ProseMirror
 * document; an Editor.js one (a client of the Editor.js line still open in a browser) is converted by
 * document::decode(), and the row stores the first shape either way.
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
     * posts: that is the client's copy of the item list and decides nothing. A row in the Editor.js shape is
     * converted (document::decode()), and the result normalised before the editor sees it, since a row can
     * be written without this form (mod_flexbook's create_interaction and quick_edit services store
     * `content` as sent).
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

        $decoded = document::decode($stored);
        $stored = $decoded === null ? '' : document::encode(document::normalise($decoded, (int) $data->contextid, $itemid));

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
     * Files the document named and the save did not keep are counted, so the author learns of them whatever route brought
     * them in: the editor takes out what it recognises as foreign (amd/src/editor/paste.js), and this is what is left.
     *
     * @return \stdClass The saved row, as data_post_processing() returns it, with `filesnotkept`, how many files the document
     *     named and the save did not keep, when there are any (amd/src/fbmain.js says it).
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

        $submitted = $this->copy_pasted_files($submitted, $draftitemid);
        $rewritten = file_save_draft_area_files(
            $draftitemid,
            $fromform->contextid,
            document::COMPONENT,
            document::FILEAREA,
            $fromform->id,
            $this->editor_options(),
            $submitted
        );
        $posted = document::decode($rewritten) ?? ['type' => 'doc', 'content' => []];
        $document = document::normalise(
            $posted,
            (int) $fromform->contextid,
            (int) $fromform->id
        );
        if (document::is_empty($document)) {
            // Validation saw content, but none survived (an image whose file never reached the area, or blocks
            // with nothing to show): roll the row back and tell the author, rather than keep an empty document.
            $transaction->rollback(new \moodle_exception('nokeptblocks', 'local_ivblocks'));
        }
        $DB->set_field('flexbook_items', 'content', document::encode($document), ['id' => $fromform->id]);
        document::prune_files($document, (int) $fromform->contextid, (int) $fromform->id);
        $transaction->allow_commit();

        $saved = $this->data_post_processing($fromform);
        $files = fn(array $tree): int => count(array_filter(document::image_sources($tree), fn(string $src): bool => $src !== ''));
        $notkept = $files($posted) - $files($document);
        if ($notkept > 0) {
            $saved->filesnotkept = $notkept;
        }
        return $saved;
    }

    /**
     * Copy the files a document names in the author's other draft areas (content pasted from another form) into this
     * form's, each under a name of its own, and point the document at the copies.
     *
     * Core does this too, in file_merge_draft_areas(), which finds nothing left to do after this: it keeps the file this
     * area already holds under the same name, so the document would show that one in place of the pasted one, compares
     * names without their case, and ends the save with an exception when the other area is gone. A file that is gone gets
     * an address that names no file, so the save leaves it out and counts it. Another user's draft area is not looked at.
     *
     * @param string $content The posted document, as JSON.
     * @param int $draftitemid The form's draft item id.
     * @return string The document, naming no other draft area of the author's.
     */
    private function copy_pasted_files(string $content, int $draftitemid): string {
        global $CFG, $USER;
        $usercontextid = (int) \context_user::instance($USER->id)->id;
        $fs = get_file_storage();
        $replace = [];
        foreach (extract_draft_file_urls_from_text($content, false, $usercontextid, 'user', 'draft') as $url) {
            $address = $url[0];
            if ((int) $url['itemid'] === $draftitemid || isset($replace[$address])) {
                continue;
            }
            $name = rawurldecode($url['filename']);
            $source = $fs->get_file($usercontextid, 'user', 'draft', (int) $url['itemid'], '/', $name);
            if (!$source || $source->is_directory()) {
                $replace[$address] = str_replace("{$CFG->wwwroot}/draftfile.php", "{$CFG->wwwroot}/brokenfile.php#", $address);
                continue;
            }
            $held = $fs->get_file($usercontextid, 'user', 'draft', $draftitemid, '/', $name);
            if (!$held || $held->get_contenthash() !== $source->get_contenthash()) {
                $name = $fs->get_unused_filename($usercontextid, 'user', 'draft', $draftitemid, '/', $name);
                $fs->create_file_from_storedfile(['itemid' => $draftitemid, 'filename' => $name], $source);
            }
            $replace[$address] = \moodle_url::make_draftfile_url($draftitemid, '/', $name)->out(false);
        }
        // One pass, the longest address first: an address that starts another is not replaced inside it.
        return strtr($content, $replace);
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
            $OUTPUT->render_from_template('local_ivblocks/editor', $this->editor_context())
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
     * The context of the editor's holder (templates/editor.mustache): what local_ivblocks/fbmain needs besides the
     * document, which travels in the hidden "content" field.
     *
     * @return array toolconfig (every text of the editor, the highlight colours, and whether the activity's context
     *     draws formulas), filepicker (core's file
     *     picker options), imagetypes (the image mimetypes this site can store), filetypes (the extensions the file,
     *     audio and video cards and a video's subtitles accept, document::media_types()) and limits (the caps the editor
     *     enforces so the author learns of them, which normalise() applies again, with `maxBytes`, the largest file the
     *     draft upload takes in this context), each as JSON.
     */
    protected function editor_context(): array {
        $context = $this->get_context_for_dynamic_submission();
        return [
            'toolconfig' => json_encode(editor_strings::tool_config($context), JSON_UNESCAPED_UNICODE),
            'filepicker' => json_encode($this->filepicker_options(), JSON_UNESCAPED_UNICODE),
            'imagetypes' => json_encode(array_keys(document::image_types())),
            'filetypes' => json_encode(document::media_types()),
            'limits' => json_encode(self::editor_limits() + ['maxBytes' => document::upload_max_bytes((int) $context->id)]),
        ];
    }

    /**
     * The caps of document::normalise() that the editor enforces before a save would cut there: the table toolbar
     * (amd/src/editor/tablebar.js), the block caps' guard (amd/src/editor/limits.js), which reads each name, and the
     * shaping of pasted and imported content (amd/src/editor/fit.js), the formula popover (amd/src/editor/math.js), the
     * button card's text (amd/src/editor/nodes.js), the gallery card's images (amd/src/editor/gallery.js), and a video's
     * size and subtitle tracks and the fields of the file, audio and video cards (amd/src/editor/media.js), and the fields
     * of the bookmark card (amd/src/editor/bookmark.js). The context's own upload limit joins them in editor_context().
     *
     * @return array Cap name => the server's constant.
     */
    public static function editor_limits(): array {
        return [
            'tableRows' => document::TABLE_MAX_ROWS,
            'tableColumns' => document::TABLE_MAX_COLS,
            'maxBlocks' => document::MAX_BLOCKS,
            'containerBlocks' => document::CONTAINER_MAX_BLOCKS,
            'accordionPanels' => document::ACCORDION_MAX_PANELS,
            'flipcardRun' => document::FLIPCARD_RUN_MAX,
            'toc' => document::TOC_MAX,
            'mathLength' => document::MATH_MAX,
            'buttonText' => document::BUTTON_TEXT_MAX,
            'gallery' => document::GALLERY_MAX,
            'galleryMin' => document::GALLERY_MIN,
            'videoBytes' => document::VIDEO_MAX_BYTES,
            'videoTracks' => document::VIDEO_TRACKS_MAX,
            'mediaTitle' => document::MEDIA_TITLE_MAX,
            'fileCaption' => document::FILE_CAPTION_MAX,
            'trackLabel' => document::TRACK_LABEL_MAX,
            'bookmarkTitle' => document::BOOKMARK_TITLE_MAX,
            'bookmarkDescription' => document::BOOKMARK_DESCRIPTION_MAX,
            'bookmarkPublisher' => document::BOOKMARK_PUBLISHER_MAX,
            'listDepth' => document::LIST_MAX_DEPTH,
            'listItems' => document::LIST_MAX_ITEMS,
        ];
    }

    /**
     * The options of core's file picker for "Image from Moodle files".
     *
     * The same call lib/form/editor.php makes for Tiny's image dialogue: every repository the site
     * enables, offered only the image types the image block accepts (document::image_types(), so no SVG,
     * and no webp where core does not know it) and only as a copy into the draft area, so the picked file is an
     * ordinary draft file that the save moves, checks and prunes like an uploaded one. The draft item id is
     * added by the browser, which knows it only once the form is filled.
     *
     * @return array Options for M.core_filepicker.show().
     */
    protected function filepicker_options(): array {
        global $CFG, $PAGE;
        require_once($CFG->dirroot . '/repository/lib.php');

        $context = $this->get_context_for_dynamic_submission();
        $args = new \stdClass();
        $args->accepted_types = array_merge(...array_values(document::image_types()));
        $args->return_types = FILE_INTERNAL;
        $args->context = $context;
        $args->env = 'filepicker';
        $options = initialise_filepicker($args);
        // The picker reads only context.id, and a context object encodes to an empty JSON object.
        $options->context = ['id' => (int) $context->id];
        $options->client_id = uniqid();
        $options->env = 'editor';
        $options->maxbytes = $this->editor_options()['maxbytes'];
        $options->areamaxbytes = FILE_AREA_MAX_BYTES_UNLIMITED;
        // The templates travel with the options: the set_templates() call initialise_filepicker() queues runs
        // when the form arrives, before the picker's YUI module is loaded, and is lost. fbmain.js registers them.
        $options->templates = $PAGE->get_renderer('core', 'files')->filepicker_js_templates();
        return (array) $options;
    }

    /**
     * Refuse a document with no content.
     *
     * @param array $data Submitted data.
     * @param array $files Submitted files.
     * @return array Errors keyed by element name.
     */
    public function validation($data, $files) {
        $errors = parent::validation($data, $files);
        $document = document::decode($data['content'] ?? '');
        // Only the shape is checked here: the images still carry draft URLs until the save rewrites them, so
        // normalise() would drop them.
        if ($document === null || empty($document['content'])) {
            $errors['blocksholder'] = get_string('emptydocument', 'local_ivblocks');
        }
        return $errors;
    }
}
