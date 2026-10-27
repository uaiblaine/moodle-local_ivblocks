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

/**
 * Tests for the content type inside mod_flexbook: the learner render through the module's own fragment
 * callback, and the image file following the interaction when the activity is duplicated and when the
 * course is backed up and restored.
 *
 * The plugin supports Moodle 4.5, whose moodle-cs cannot read PHPUnit attributes, so the coverage
 * stays in this docblock.
 *
 * @package    local_ivblocks
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 * @covers     \local_ivblocks\main
 */
final class integration_test extends \advanced_testcase {
    /**
     * A course with a flexbook, a teacher and a student, and one block interaction holding an image.
     *
     * @return array [course, course module, interaction record, student]
     */
    private function setup_interaction(): array {
        global $CFG;
        require_once($CFG->dirroot . '/mod/flexbook/lib.php');

        // The fragment renders a row only for an enabled content type, and the setting's install default may leave
        // this one out: it depends on what else the site installs. The Behat features set the same list.
        set_config('enablecontenttypes', 'ivplugin_richtext,local_ivblocks', 'mod_flexbook');

        $course = $this->getDataGenerator()->create_course();
        $flexbook = $this->getDataGenerator()->create_module('flexbook', ['course' => $course->id]);
        $student = $this->getDataGenerator()->create_and_enrol($course, 'student');
        $cm = get_coursemodule_from_instance('flexbook', $flexbook->id, 0, false, MUST_EXIST);
        $context = \context_module::instance($cm->id);
        $item = $this->getDataGenerator()->get_plugin_generator('mod_flexbook')->create_interaction([
            'flexbookid' => $flexbook->id,
            'type' => 'blocks',
            'title' => 'Blocks',
            'content' => document::encode(['blocks' => [
                ['type' => 'paragraph', 'data' => ['text' => 'Hello <b>learners</b>']],
                ['type' => 'image', 'data' => ['file' => ['url' => '@@PLUGINFILE@@/pic.png'], 'caption' => 'A picture']],
            ]]),
        ]);
        get_file_storage()->create_file_from_string([
            'contextid' => $context->id,
            'component' => document::COMPONENT,
            'filearea' => document::FILEAREA,
            'itemid' => $item->id,
            'filepath' => '/',
            'filename' => 'pic.png',
        ], 'png bytes');
        return [$course, $cm, $item, $student];
    }

    /**
     * A learner gets the document rendered through flexbook's fragment callback, with the image served
     * from the interaction's own area.
     */
    public function test_learner_render_through_the_fragment(): void {
        $this->resetAfterTest();
        [, $cm, $item, $student] = $this->setup_interaction();
        $this->setUser($student);

        $html = flexbook_output_fragment_getcontent(['id' => $item->id]);

        $contextid = \context_module::instance($cm->id)->id;
        // The row is in the Editor.js shape, which the read path converts with no upgrade step.
        $this->assertStringContainsString('<p>Hello <strong>learners</strong></p>', $html);
        $this->assertStringContainsString("/pluginfile.php/{$contextid}/mod_flexbook/content/{$item->id}/pic.png", $html);
        $this->assertStringContainsString('alt="A picture"', $html);
    }

    /**
     * A row in the ProseMirror shape renders through the fragment too, its container's body made of blocks.
     */
    public function test_learner_render_of_the_new_shape(): void {
        global $CFG;
        require_once($CFG->dirroot . '/mod/flexbook/lib.php');
        $this->resetAfterTest();
        [, $cm, , $student] = $this->setup_interaction();
        $flexbookid = (int) $cm->instance;
        $item = $this->getDataGenerator()->get_plugin_generator('mod_flexbook')->create_interaction([
            'flexbookid' => $flexbookid,
            'type' => 'blocks',
            'title' => 'Tree',
            'content' => document::encode(['type' => 'doc', 'content' => [
                ['type' => 'reveal', 'attrs' => ['label' => 'Show'], 'content' => [
                    ['type' => 'ivTitle', 'content' => [['type' => 'text', 'text' => 'Why?']]],
                    ['type' => 'ivBody', 'content' => [['type' => 'bulletList', 'content' => [
                        ['type' => 'listItem', 'content' => [
                            ['type' => 'paragraph', 'content' => [['type' => 'text', 'text' => 'One']]],
                        ]],
                    ]]]],
                ]],
            ]]),
        ]);
        $this->setUser($student);

        $html = preg_replace('/>\s+</', '><', flexbook_output_fragment_getcontent(['id' => $item->id]));
        $this->assertStringContainsString('<p class="local-ivblocks-reveal-prompt">Why?</p>', $html);
        $this->assertStringContainsString(
            '<div class="local-ivblocks-reveal-body"><ul class="local-ivblocks-list"><li><p>One</p></li></ul></div>',
            $html,
            'The structure survives format_text(): the purifier runs over inline markup only.'
        );
    }

    /**
     * Formulas reach the learner through Moodle's MathJax filter, which format_text() runs over the whole render: with the
     * filter on (the PHPUnit site's default) the formulas sit in its equation wrapper, and with it off in the activity
     * or the course the learner gets the TeX between its delimiters and no wrapper.
     */
    public function test_formulas_render_through_the_filter(): void {
        global $CFG;
        require_once($CFG->dirroot . '/mod/flexbook/lib.php');
        $this->resetAfterTest();
        [$course, $cm, , $student] = $this->setup_interaction();
        $context = \context_module::instance($cm->id);
        $item = $this->getDataGenerator()->get_plugin_generator('mod_flexbook')->create_interaction([
            'flexbookid' => (int) $cm->instance,
            'type' => 'blocks',
            'title' => 'Maths',
            'content' => document::encode(['type' => 'doc', 'content' => [
                ['type' => 'paragraph', 'content' => [
                    ['type' => 'text', 'text' => 'Area '],
                    ['type' => 'inlineMath', 'attrs' => ['latex' => '\\pi r^2']],
                ]],
                ['type' => 'blockMath', 'attrs' => ['latex' => 'e^{i\\pi} + 1 = 0']],
            ]]),
        ]);
        $this->setUser($student);
        $render = function () use ($item): string {
            \filter_manager::reset_caches();
            return flexbook_output_fragment_getcontent(['id' => $item->id]);
        };

        $this->assertArrayHasKey('mathjaxloader', filter_get_active_in_context($context), 'The site default: the filter on.');
        $html = $render();
        $this->assertStringContainsString('filter_mathjaxloader_equation', $html);
        $this->assertStringContainsString('\\( \\pi r^2 \\)', $html);
        $this->assertStringContainsString('\\[ e^{i\\pi} + 1 = 0 \\]', $html);
        $this->assertStringContainsString('local-ivblocks-math nolink', $html);
        $this->assertStringContainsString('local-ivblocks-math-block nolink', $html);

        filter_set_local_state('mathjaxloader', $context->id, TEXTFILTER_OFF);
        $html = $render();
        $this->assertStringNotContainsString('filter_mathjaxloader_equation', $html, 'Off in the activity.');
        $this->assertStringContainsString('<span class="local-ivblocks-math nolink">\\( \\pi r^2 \\)</span>', $html);
        $this->assertStringContainsString('\\[ e^{i\\pi} + 1 = 0 \\]', $html);

        filter_set_local_state('mathjaxloader', $context->id, TEXTFILTER_INHERIT);
        $this->assertStringContainsString('filter_mathjaxloader_equation', $render(), 'Back on.');
        filter_set_local_state('mathjaxloader', \context_course::instance($course->id)->id, TEXTFILTER_OFF);
        $this->assertStringNotContainsString('filter_mathjaxloader_equation', $render(), 'Off in the course.');
    }

    /**
     * Audio and video reach the learner through Moodle's media filter, which format_text() runs over the whole render
     * (PLAN-v5, D6): with the filter on (the PHPUnit site's default) and VideoJS enabled, each plain element becomes the
     * player's, and the video keeps its source, poster, `loop` and subtitle tracks, which VideoJS reads from the element;
     * with the filter off in the activity the learner gets the plain elements, which play by themselves. A file card's
     * link is no media link and stays as it is.
     */
    public function test_media_render_through_the_filter(): void {
        global $CFG;
        require_once($CFG->dirroot . '/mod/flexbook/lib.php');
        $this->resetAfterTest();
        [, $cm, , $student] = $this->setup_interaction();
        $context = \context_module::instance($cm->id);
        $item = $this->getDataGenerator()->get_plugin_generator('mod_flexbook')->create_interaction([
            'flexbookid' => (int) $cm->instance,
            'type' => 'blocks',
            'title' => 'Media',
            'content' => document::encode(['type' => 'doc', 'content' => [
                ['type' => 'file', 'attrs' => ['src' => '@@PLUGINFILE@@/notes.pdf', 'title' => 'Notes', 'caption' => '',
                    'name' => 'notes.pdf', 'size' => 2048]],
                ['type' => 'audio', 'attrs' => ['src' => '@@PLUGINFILE@@/talk.mp3', 'title' => 'Talk']],
                ['type' => 'video', 'attrs' => ['src' => '@@PLUGINFILE@@/clip.mp4', 'poster' => '@@PLUGINFILE@@/cover.png',
                    'caption' => 'Clip', 'loop' => true, 'tracks' => [
                        ['src' => '@@PLUGINFILE@@/en.vtt', 'lang' => 'en', 'label' => 'English'],
                        ['src' => '@@PLUGINFILE@@/pt.vtt', 'lang' => 'pt-BR', 'label' => 'Português'],
                    ]]],
            ]]),
        ]);
        $this->setUser($student);
        $render = function () use ($item): string {
            \filter_manager::reset_caches();
            return flexbook_output_fragment_getcontent(['id' => $item->id]);
        };
        $base = "/pluginfile.php/{$context->id}/mod_flexbook/content/{$item->id}/";

        $this->assertArrayHasKey('mediaplugin', filter_get_active_in_context($context), 'The site default: the filter on.');
        $html = $render();
        $this->assertSame(1, preg_match('~<video\b[^>]*>.*?</video>~s', $html, $video), 'A playable video is left.');
        $this->assertStringContainsString('video-js', $video[0], 'Moodle\'s player took the element.');
        $this->assertSame(1, preg_match('~<video\b[^>]*>~', $video[0], $tag));
        $this->assertStringContainsString(' poster="', $tag[0]);
        $this->assertStringContainsString($base . 'cover.png"', $tag[0]);
        $this->assertSame(1, preg_match('~\sloop[\s>]~', $tag[0]), 'loop is kept.');
        $this->assertStringContainsString($base . 'clip.mp4', $video[0]);
        $this->assertStringContainsString(
            '<track kind="subtitles" src="' . $CFG->wwwroot . $base . 'en.vtt" srclang="en" label="English">',
            $video[0]
        );
        $this->assertStringContainsString('srclang="pt-BR" label="Português"', $video[0]);
        $this->assertSame(1, preg_match('~<audio\b[^>]*>.*?</audio>~s', $html, $audio), 'A playable audio is left.');
        $this->assertStringContainsString($base . 'talk.mp3', $audio[0]);
        $this->assertStringContainsString(
            '<a class="local-ivblocks-file" href="' . $CFG->wwwroot . $base . 'notes.pdf" download>',
            $html
        );

        filter_set_local_state('mediaplugin', $context->id, TEXTFILTER_OFF);
        $html = preg_replace('/>\s+</', '><', $render());
        $this->assertStringNotContainsString('video-js', $html, 'Off in the activity.');
        $this->assertStringContainsString('<video controls preload="metadata" poster="' . $CFG->wwwroot . $base . 'cover.png" loop>'
            . '<source src="' . $CFG->wwwroot . $base . 'clip.mp4" type="video/mp4">', $html);
        $this->assertStringContainsString(
            '<audio controls preload="metadata" src="' . $CFG->wwwroot . $base . 'talk.mp3"></audio>',
            $html
        );
    }

    /**
     * Duplicating the activity carries the interaction, its document and its image into the copy.
     */
    public function test_duplicated_activity_keeps_the_document_and_its_image(): void {
        global $CFG, $DB;
        require_once($CFG->dirroot . '/course/lib.php');
        $this->resetAfterTest();
        $this->setAdminUser();
        [$course, $cm] = $this->setup_interaction();

        // Core 5.2 moved duplication to cmactions and deprecated duplicate_module() (MDL-86858); 4.5 and 5.1
        // have only the function.
        if (method_exists(\core_courseformat\local\cmactions::class, 'duplicate')) {
            $newcm = \core_courseformat\formatactions::cm($course)->duplicate((int) $cm->id);
        } else {
            $newcm = duplicate_module($course, get_fast_modinfo($course)->get_cm($cm->id));
        }
        // 5.x PHPUnit reports an unexpected debugging() as a notice that fails nothing; only 4.5 would fail.
        $this->assertDebuggingNotCalled();

        $this->assertNotEquals((int) $cm->id, (int) $newcm->id);
        $copy = $DB->get_record('flexbook_items', ['cmid' => $newcm->id, 'type' => 'blocks'], '*', MUST_EXIST);
        $this->assertStringContainsString('@@PLUGINFILE@@/pic.png', $copy->content);
        $newcontext = \context_module::instance($newcm->id);
        $this->assertTrue(
            get_file_storage()->file_exists($newcontext->id, document::COMPONENT, document::FILEAREA, $copy->id, '/', 'pic.png'),
            'The image moved with the interaction, under the copy\'s own item id and context.'
        );
        $this->assertSame((int) $newcontext->id, (int) $copy->contextid);
    }

    /**
     * A course backup restored into a new course carries the interaction, its document and its image, under
     * the restored item's id and context: mod_flexbook annotates the `content` area per item.
     */
    public function test_course_backup_and_restore_keeps_the_document_and_its_image(): void {
        global $CFG, $DB, $USER;
        require_once($CFG->dirroot . '/backup/util/includes/backup_includes.php');
        require_once($CFG->dirroot . '/backup/util/includes/restore_includes.php');
        $this->resetAfterTest();
        $this->setAdminUser();
        [$course, $cm] = $this->setup_interaction();

        $bc = new \backup_controller(
            \backup::TYPE_1COURSE,
            $course->id,
            \backup::FORMAT_MOODLE,
            \backup::INTERACTIVE_NO,
            \backup::MODE_IMPORT,
            $USER->id
        );
        $backupid = $bc->get_backupid();
        $bc->execute_plan();
        $bc->destroy();

        $newcourseid = \restore_dbops::create_new_course('Restored', 'restored', $course->category);
        $rc = new \restore_controller(
            $backupid,
            $newcourseid,
            \backup::INTERACTIVE_NO,
            \backup::MODE_IMPORT,
            $USER->id,
            \backup::TARGET_NEW_COURSE
        );
        $rc->execute_precheck();
        $rc->execute_plan();
        $rc->destroy();

        $newflexbookid = (int) $DB->get_field('flexbook', 'id', ['course' => $newcourseid], MUST_EXIST);
        $newcm = get_coursemodule_from_instance('flexbook', $newflexbookid, $newcourseid, false, MUST_EXIST);
        $this->assertNotEquals((int) $cm->id, (int) $newcm->id);
        $copy = $DB->get_record('flexbook_items', ['cmid' => $newcm->id, 'type' => 'blocks'], '*', MUST_EXIST);
        $this->assertStringContainsString('@@PLUGINFILE@@/pic.png', $copy->content);
        $newcontext = \context_module::instance($newcm->id);
        $this->assertSame((int) $newcontext->id, (int) $copy->contextid);
        $this->assertTrue(
            get_file_storage()->file_exists($newcontext->id, document::COMPONENT, document::FILEAREA, $copy->id, '/', 'pic.png'),
            'The image was restored with the interaction, under the restored item id and context.'
        );
    }
}
