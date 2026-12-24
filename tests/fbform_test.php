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
 * Tests for the flexbook edit form: a whole submission with draft files in either document shape, and what an
 * edit reads.
 *
 * The plugin supports Moodle 4.5, whose moodle-cs cannot read PHPUnit attributes, so the coverage
 * stays in this docblock.
 *
 * @package    local_ivblocks
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 * @covers     \local_ivblocks\fbform
 */
final class fbform_test extends \advanced_testcase {
    /**
     * A flexbook activity and an editing teacher, logged in.
     *
     * @return array [flexbook record, course module, module context]
     */
    private function activity(): array {
        $course = $this->getDataGenerator()->create_course();
        $flexbook = $this->getDataGenerator()->create_module('flexbook', ['course' => $course->id]);
        $teacher = $this->getDataGenerator()->create_and_enrol($course, 'editingteacher');
        $this->setUser($teacher);
        $cm = get_coursemodule_from_instance('flexbook', $flexbook->id, 0, false, MUST_EXIST);
        return [$flexbook, $cm, \context_module::instance($cm->id)];
    }

    /**
     * Put a file in the current user's draft area.
     *
     * @param int $draftitemid Draft item id.
     * @param string $filename File name.
     * @param string $bytes What the file holds; under 12 bytes, PHP raises a notice when core reads the picture's size.
     * @return string The draft URL the editor would hold for it.
     */
    private function draft_file(int $draftitemid, string $filename, string $bytes = 'not the bytes of a picture'): string {
        global $USER;
        get_file_storage()->create_file_from_string([
            'contextid' => \context_user::instance($USER->id)->id,
            'component' => 'user',
            'filearea' => 'draft',
            'itemid' => $draftitemid,
            'filepath' => '/',
            'filename' => $filename,
        ], $bytes);
        return \moodle_url::make_draftfile_url($draftitemid, '/', $filename)->out(false);
    }

    /**
     * The fields the modal posts for a new or existing interaction.
     *
     * @param \stdClass $flexbook The activity.
     * @param \context_module $context Its context.
     * @param array $fields Fields to add or override.
     * @return array
     */
    private function posted(\stdClass $flexbook, \context_module $context, array $fields): array {
        return array_merge([
            'id' => 0,
            'contextid' => $context->id,
            'annotationid' => $flexbook->id,
            'type' => 'blocks',
            'title' => 'A block document',
            'completiontracking' => 'none',
            'xp' => 0,
        ], $fields);
    }

    /**
     * A new interaction stores the normalised document, moves the image it names out of the draft area,
     * rewrites its URL, and keeps no other file.
     */
    public function test_submission_saves_document_and_only_the_named_files(): void {
        $this->resetAfterTest();
        [$flexbook, , $context] = $this->activity();
        $draftitemid = file_get_unused_draft_itemid();
        $named = $this->draft_file($draftitemid, 'named.png');
        $this->draft_file($draftitemid, 'unused.png');

        $json = json_encode(['time' => 1, 'version' => '2.31.7', 'blocks' => [
            ['id' => 'p', 'type' => 'paragraph', 'data' => ['text' => 'Hello']],
            ['id' => 'i', 'type' => 'image', 'data' => ['file' => ['url' => $named], 'caption' => 'c']],
            ['id' => 'r', 'type' => 'raw', 'data' => ['html' => '<script>x</script>']],
        ]], JSON_UNESCAPED_SLASHES);

        $form = new fbform(null, null, 'post', '', [], true, fbform::mock_ajax_submit(
            $this->posted($flexbook, $context, ['content' => $json, 'blocksdraftitemid' => $draftitemid])
        ));
        $saved = $form->process_dynamic_submission();

        // The Editor.js shape the client still posts is stored converted.
        $stored = json_decode($saved->content, true);
        $this->assertSame('doc', $stored['type']);
        $this->assertSame(['paragraph', 'image'], array_column($stored['content'], 'type'));
        $this->assertSame('@@PLUGINFILE@@/named.png', $stored['content'][1]['attrs']['src']);
        $this->assertSame($stored, document::normalise($stored), 'The row is stored normalised.');

        $files = get_file_storage()->get_area_files($context->id, document::COMPONENT, document::FILEAREA, $saved->id, 'id', false);
        $this->assertSame(['named.png'], array_values(array_map(fn($f) => $f->get_filename(), $files)));
    }

    /**
     * A ProseMirror document is saved too: an image nested in a container body moves out of the draft area and is
     * kept, and the hostile parts are dropped.
     */
    public function test_submission_of_the_new_shape(): void {
        $this->resetAfterTest();
        [$flexbook, , $context] = $this->activity();
        $draftitemid = file_get_unused_draft_itemid();
        $nested = $this->draft_file($draftitemid, 'nested.png');
        $this->draft_file($draftitemid, 'unused.png');

        $json = json_encode(['type' => 'doc', 'content' => [
            ['type' => 'reveal', 'attrs' => ['label' => 'Show'], 'content' => [
                ['type' => 'ivTitle', 'content' => [['type' => 'text', 'text' => 'Question']]],
                ['type' => 'ivBody', 'content' => [
                    ['type' => 'image', 'attrs' => ['src' => $nested, 'alt' => 'Nested']],
                    ['type' => 'accordion', 'content' => []],
                ]],
            ]],
            ['type' => 'script', 'content' => [['type' => 'text', 'text' => 'x']]],
        ]], JSON_UNESCAPED_SLASHES);
        $form = new fbform(null, null, 'post', '', [], true, fbform::mock_ajax_submit(
            $this->posted($flexbook, $context, ['content' => $json, 'blocksdraftitemid' => $draftitemid])
        ));
        $saved = $form->process_dynamic_submission();

        $stored = document::decode($saved->content);
        $this->assertSame(['reveal'], array_column($stored['content'], 'type'));
        $body = $stored['content'][0]['content'][1]['content'];
        $this->assertSame([['type' => 'image', 'attrs' => [
            'src' => '@@PLUGINFILE@@/nested.png',
            'alt' => 'Nested',
            'caption' => '',
            'wide' => false,
        ]]], $body);
        $files = get_file_storage()->get_area_files($context->id, document::COMPONENT, document::FILEAREA, $saved->id, 'id', false);
        $this->assertSame(['nested.png'], array_values(array_map(fn($f) => $f->get_filename(), $files)));
    }

    /**
     * Emoji go through the form into flexbook_items and come back byte for byte, whatever the database: a ZWJ
     * sequence, a flag, a keycap and a variation-selector character, in a paragraph and in a callout's title.
     */
    public function test_emoji_round_trip_through_the_database(): void {
        global $DB;
        $this->resetAfterTest();
        [$flexbook, , $context] = $this->activity();
        $text = "a \u{1F469}\u{1F3FD}\u{200D}\u{1F4BB} \u{1F1E7}\u{1F1F7} 1\u{FE0F}\u{20E3} \u{26A0}\u{FE0F} z";
        $json = json_encode(['type' => 'doc', 'content' => [
            ['type' => 'paragraph', 'content' => [['type' => 'text', 'text' => $text]]],
            ['type' => 'callout', 'content' => [
                ['type' => 'ivTitle', 'content' => [['type' => 'text', 'text' => $text]]],
                ['type' => 'ivBody', 'content' => [['type' => 'paragraph', 'content' => [['type' => 'text', 'text' => 'b']]]]],
            ]],
        ]], JSON_UNESCAPED_SLASHES);
        $form = new fbform(null, null, 'post', '', [], true, fbform::mock_ajax_submit(
            $this->posted($flexbook, $context, ['content' => $json, 'blocksdraftitemid' => file_get_unused_draft_itemid()])
        ));
        $saved = $form->process_dynamic_submission();

        $row = $DB->get_record('flexbook_items', ['id' => $saved->id], '*', MUST_EXIST);
        $stored = document::decode($row->content);
        $this->assertSame($text, $stored['content'][0]['content'][0]['text']);
        $this->assertSame($text, $stored['content'][1]['content'][0]['content'][0]['text']);
        $this->assertStringContainsString($text, $row->content, 'The row holds the characters, not escapes.');
    }

    /**
     * Saving again after the author removes the image deletes its file from the area.
     */
    public function test_removing_an_image_prunes_its_file(): void {
        global $USER;
        $this->resetAfterTest();
        [$flexbook, , $context] = $this->activity();
        $draftitemid = file_get_unused_draft_itemid();
        $url = $this->draft_file($draftitemid, 'gone.png');
        $first = json_encode(['blocks' => [
            ['type' => 'image', 'data' => ['file' => ['url' => $url]]],
        ]], JSON_UNESCAPED_SLASHES);
        $form = new fbform(null, null, 'post', '', [], true, fbform::mock_ajax_submit(
            $this->posted($flexbook, $context, ['content' => $first, 'blocksdraftitemid' => $draftitemid])
        ));
        $saved = $form->process_dynamic_submission();
        $fs = get_file_storage();
        $this->assertTrue($fs->file_exists($context->id, document::COMPONENT, document::FILEAREA, $saved->id, '/', 'gone.png'));

        // The edit leg prepares a draft area from the stored row, as the form does on display (draft id 0
        // makes core allocate one and copy the area into it; a non-zero id is taken as already prepared and
        // stays empty, and then core's own sync deletes the image whether or not the form prunes).
        $editdraft = 0;
        file_prepare_draft_area($editdraft, $context->id, document::COMPONENT, document::FILEAREA, $saved->id);
        $this->assertTrue(get_file_storage()->file_exists(
            \context_user::instance($USER->id)->id,
            'user',
            'draft',
            $editdraft,
            '/',
            'gone.png'
        ), 'The edit draft holds the stored image, as the form\'s would.');
        $second = json_encode(['type' => 'doc', 'content' => [
            ['type' => 'paragraph', 'content' => [['type' => 'text', 'text' => 'Only text']]],
        ]]);
        $form = new fbform(null, null, 'post', '', [], true, fbform::mock_ajax_submit(
            $this->posted($flexbook, $context, ['id' => $saved->id, 'content' => $second, 'blocksdraftitemid' => $editdraft])
        ));
        $form->process_dynamic_submission();

        $this->assertFalse($fs->file_exists($context->id, document::COMPONENT, document::FILEAREA, $saved->id, '/', 'gone.png'));
    }

    /**
     * A gallery saved through the form keeps every image's file in the item's area: the save names them, so the prune
     * that follows deletes only the unused draft file. Each image's size is read from the stored file, not taken from
     * the client, and a second save of the stored gallery keeps the same files.
     */
    public function test_gallery_files_survive_the_save(): void {
        global $USER;
        $this->resetAfterTest();
        [$flexbook, , $context] = $this->activity();
        $draftitemid = file_get_unused_draft_itemid();
        $png = function (int $width, int $height): string {
            $image = imagecreatetruecolor($width, $height);
            ob_start();
            imagepng($image);
            $bytes = ob_get_clean();
            imagedestroy($image);
            return $bytes;
        };
        $urls = [];
        foreach (['one.png' => [40, 30], 'two.png' => [20, 50], 'three.png' => [10, 10]] as $name => [$width, $height]) {
            get_file_storage()->create_file_from_string([
                'contextid' => \context_user::instance($USER->id)->id,
                'component' => 'user',
                'filearea' => 'draft',
                'itemid' => $draftitemid,
                'filepath' => '/',
                'filename' => $name,
            ], $png($width, $height));
            $urls[$name] = \moodle_url::make_draftfile_url($draftitemid, '/', $name)->out(false);
        }
        $this->draft_file($draftitemid, 'unused.png');
        $json = json_encode(['type' => 'doc', 'content' => [
            ['type' => 'gallery', 'attrs' => ['caption' => 'Trip', 'images' => [
                ['src' => $urls['one.png'], 'alt' => 'One', 'caption' => '', 'width' => 1, 'height' => 1],
                ['src' => $urls['two.png'], 'alt' => 'Two', 'caption' => 'Second'],
                ['src' => $urls['three.png'], 'alt' => '', 'caption' => ''],
            ]]],
        ]], JSON_UNESCAPED_SLASHES);
        $form = new fbform(null, null, 'post', '', [], true, fbform::mock_ajax_submit(
            $this->posted($flexbook, $context, ['content' => $json, 'blocksdraftitemid' => $draftitemid])
        ));
        $saved = $form->process_dynamic_submission();

        $stored = document::decode($saved->content);
        $this->assertSame(['gallery'], array_column($stored['content'], 'type'));
        $this->assertSame([
            ['src' => '@@PLUGINFILE@@/one.png', 'alt' => 'One', 'caption' => '', 'width' => 40, 'height' => 30],
            ['src' => '@@PLUGINFILE@@/two.png', 'alt' => 'Two', 'caption' => 'Second', 'width' => 20, 'height' => 50],
            ['src' => '@@PLUGINFILE@@/three.png', 'alt' => '', 'caption' => '', 'width' => 10, 'height' => 10],
        ], $stored['content'][0]['attrs']['images']);
        $names = function () use ($context, $saved): array {
            $files = get_file_storage()->get_area_files(
                $context->id,
                document::COMPONENT,
                document::FILEAREA,
                $saved->id,
                'filename',
                false
            );
            return array_values(array_map(fn($f) => $f->get_filename(), $files));
        };
        $this->assertSame(['one.png', 'three.png', 'two.png'], $names());

        // The edit leg: the stored gallery goes back through a prepared draft area and is saved again unchanged.
        $editdraft = 0;
        $content = file_prepare_draft_area(
            $editdraft,
            $context->id,
            document::COMPONENT,
            document::FILEAREA,
            $saved->id,
            null,
            $saved->content
        );
        $form = new fbform(null, null, 'post', '', [], true, fbform::mock_ajax_submit(
            $this->posted($flexbook, $context, ['id' => $saved->id, 'content' => $content, 'blocksdraftitemid' => $editdraft])
        ));
        $again = $form->process_dynamic_submission();
        $this->assertSame($stored, document::decode($again->content));
        $this->assertSame(['one.png', 'three.png', 'two.png'], $names());
    }

    /**
     * A file card, an audio and a video saved through the form keep every file in the item's area, the video's poster
     * and subtitle tracks included: the save names them, so the prune that follows deletes only the unused draft file.
     * The file card's name and size are the stored file's, not the client's, and a second save of the stored document
     * keeps the same files.
     */
    public function test_media_files_survive_the_save(): void {
        global $USER;
        $this->resetAfterTest();
        [$flexbook, , $context] = $this->activity();
        $draftitemid = file_get_unused_draft_itemid();
        $urls = [];
        $files = ['notes.pdf' => 'pdf bytes', 'talk.mp3' => 'mp3', 'clip.mp4' => 'mp4', 'en.vtt' => "WEBVTT\n"];
        foreach ($files as $name => $bytes) {
            get_file_storage()->create_file_from_string([
                'contextid' => \context_user::instance($USER->id)->id,
                'component' => 'user',
                'filearea' => 'draft',
                'itemid' => $draftitemid,
                'filepath' => '/',
                'filename' => $name,
            ], $bytes);
            $urls[$name] = \moodle_url::make_draftfile_url($draftitemid, '/', $name)->out(false);
        }
        $image = imagecreatetruecolor(4, 3);
        ob_start();
        imagepng($image);
        $png = ob_get_clean();
        imagedestroy($image);
        get_file_storage()->create_file_from_string([
            'contextid' => \context_user::instance($USER->id)->id,
            'component' => 'user',
            'filearea' => 'draft',
            'itemid' => $draftitemid,
            'filepath' => '/',
            'filename' => 'cover.png',
        ], $png);
        $urls['cover.png'] = \moodle_url::make_draftfile_url($draftitemid, '/', 'cover.png')->out(false);
        $this->draft_file($draftitemid, 'unused.png');
        $json = json_encode(['type' => 'doc', 'content' => [
            ['type' => 'file', 'attrs' => ['src' => $urls['notes.pdf'], 'title' => 'Notes', 'caption' => '', 'name' => 'x.exe',
                'size' => 1]],
            ['type' => 'audio', 'attrs' => ['src' => $urls['talk.mp3'], 'title' => 'Talk']],
            ['type' => 'video', 'attrs' => ['src' => $urls['clip.mp4'], 'poster' => $urls['cover.png'], 'caption' => 'Clip',
                'loop' => true, 'tracks' => [['src' => $urls['en.vtt'], 'lang' => 'en', 'label' => 'English']]]],
        ]], JSON_UNESCAPED_SLASHES);
        $form = new fbform(null, null, 'post', '', [], true, fbform::mock_ajax_submit(
            $this->posted($flexbook, $context, ['content' => $json, 'blocksdraftitemid' => $draftitemid])
        ));
        $saved = $form->process_dynamic_submission();

        $stored = document::decode($saved->content);
        $this->assertSame(['file', 'audio', 'video'], array_column($stored['content'], 'type'));
        $this->assertSame(
            ['src' => '@@PLUGINFILE@@/notes.pdf', 'title' => 'Notes', 'caption' => '', 'name' => 'notes.pdf', 'size' => 9],
            $stored['content'][0]['attrs']
        );
        $this->assertSame(['src' => '@@PLUGINFILE@@/talk.mp3', 'title' => 'Talk'], $stored['content'][1]['attrs']);
        $this->assertSame([
            'src' => '@@PLUGINFILE@@/clip.mp4',
            'poster' => '@@PLUGINFILE@@/cover.png',
            'caption' => 'Clip',
            'loop' => true,
            'tracks' => [['src' => '@@PLUGINFILE@@/en.vtt', 'lang' => 'en', 'label' => 'English']],
        ], $stored['content'][2]['attrs']);
        $names = function () use ($context, $saved): array {
            $files = get_file_storage()->get_area_files(
                $context->id,
                document::COMPONENT,
                document::FILEAREA,
                $saved->id,
                'filename',
                false
            );
            return array_values(array_map(fn($f) => $f->get_filename(), $files));
        };
        $this->assertSame(['clip.mp4', 'cover.png', 'en.vtt', 'notes.pdf', 'talk.mp3'], $names());

        // The edit leg: the stored document goes back through a prepared draft area and is saved again unchanged.
        $editdraft = 0;
        $content = file_prepare_draft_area(
            $editdraft,
            $context->id,
            document::COMPONENT,
            document::FILEAREA,
            $saved->id,
            null,
            $saved->content
        );
        $form = new fbform(null, null, 'post', '', [], true, fbform::mock_ajax_submit(
            $this->posted($flexbook, $context, ['id' => $saved->id, 'content' => $content, 'blocksdraftitemid' => $editdraft])
        ));
        $again = $form->process_dynamic_submission();
        $this->assertSame($stored, document::decode($again->content));
        $this->assertSame(['clip.mp4', 'cover.png', 'en.vtt', 'notes.pdf', 'talk.mp3'], $names());
    }

    /**
     * An image whose file never reached this item's area is dropped at save, however its URL is spelt.
     */
    public function test_image_without_a_file_in_the_area_is_dropped(): void {
        $this->resetAfterTest();
        [$flexbook, , $context] = $this->activity();
        $json = json_encode(['blocks' => [
            ['type' => 'paragraph', 'data' => ['text' => 'Text']],
            ['type' => 'image', 'data' => ['file' => ['url' => '@@PLUGINFILE@@/never-uploaded.png']]],
        ]], JSON_UNESCAPED_SLASHES);

        $form = new fbform(null, null, 'post', '', [], true, fbform::mock_ajax_submit(
            $this->posted($flexbook, $context, ['content' => $json, 'blocksdraftitemid' => file_get_unused_draft_itemid()])
        ));
        $saved = $form->process_dynamic_submission();

        $this->assertSame(['paragraph'], array_column(document::decode($saved->content)['content'], 'type'));
    }

    /**
     * A save says how many files it did not keep, whatever node named them and however the document reached the form; one
     * that kept every file says nothing, and a place still waiting for its image is not a file.
     */
    public function test_files_not_kept_are_counted(): void {
        global $USER;
        $this->resetAfterTest();
        [$flexbook, , $context] = $this->activity();
        $draftitemid = file_get_unused_draft_itemid();
        $own = $this->draft_file($draftitemid, 'own.png');
        // Another user's draft area: core copies what the text names of the author's own other areas, and of nobody else's.
        $mine = \context_user::instance($USER->id)->id;
        $other = str_replace("/{$mine}/user/", '/' . ($mine + 1000) . '/user/', $own);
        $this->assertNotSame($own, $other);
        $image = fn(string $src): array => ['type' => 'image', 'attrs' => ['src' => $src]];
        $save = function (array $content) use ($flexbook, $context, $draftitemid): \stdClass {
            $form = new fbform(null, null, 'post', '', [], true, fbform::mock_ajax_submit($this->posted($flexbook, $context, [
                'content' => json_encode(['type' => 'doc', 'content' => $content], JSON_UNESCAPED_SLASHES),
                'blocksdraftitemid' => $draftitemid,
            ])));
            return $form->process_dynamic_submission();
        };

        // An image pasted from another form of the same author is copied into this one's area, and kept.
        $elsewhere = $this->draft_file(file_get_unused_draft_itemid(), 'elsewhere.png');
        $saved = $save([$image($own), $image(''), $image($elsewhere)]);
        $this->assertSame(
            ['@@PLUGINFILE@@/own.png', '@@PLUGINFILE@@/elsewhere.png'],
            document::image_sources(document::decode($saved->content))
        );
        $this->assertObjectNotHasProperty('filesnotkept', $saved);

        $saved = $save([
            $image($own),
            $image('https://site.example/a.png'),
            ['type' => 'callout', 'content' => [
                ['type' => 'ivTitle', 'content' => [['type' => 'text', 'text' => 'T']]],
                ['type' => 'ivBody', 'content' => [$image($other)]],
            ]],
            ['type' => 'gallery', 'attrs' => ['images' => [['src' => $own], ['src' => $other]]]],
            ['type' => 'bookmark', 'attrs' => ['url' => 'https://site.example/', 'title' => 'T', 'thumbnail' => $other]],
        ]);
        $this->assertSame(4, $saved->filesnotkept);
        $this->assertCount(2, document::image_sources(document::decode($saved->content)));

        // The posted tree is read before it is normalised: a malformed one is counted, never an error.
        $saved = $save([$image($own), ['type' => 'image', 'attrs' => ['src' => ['x']]], ['type' => 'callout', 'content' => 'x'],
            ['type' => 'callout', 'content' => ['x', 1]], 'x']);
        $this->assertObjectNotHasProperty('filesnotkept', $saved);
    }

    /**
     * A file pasted from another form of the author's is the one saved, also when this form, or a second form pasted from,
     * holds a different file of the same name, whatever node names it; a file this form already holds is not stored twice.
     */
    public function test_pasted_file_with_a_name_already_taken_is_kept(): void {
        $this->resetAfterTest();
        [$flexbook, , $context] = $this->activity();
        $draftitemid = file_get_unused_draft_itemid();
        [$first, $second, $third] = [
            file_get_unused_draft_itemid(),
            file_get_unused_draft_itemid(),
            file_get_unused_draft_itemid(),
        ];
        $own = $this->draft_file($draftitemid, 'image.png', 'picture held here');
        $pasted = $this->draft_file($first, 'image.png', 'picture of the first form');
        $again = $this->draft_file($second, 'image.png', 'picture of the second form');
        $same = $this->draft_file($third, 'image.png', 'picture held here');
        $notes = $this->draft_file($draftitemid, 'notes.pdf', 'own notes');
        $pastednotes = $this->draft_file($first, 'notes.pdf', 'first notes');
        // One name the start of another, and one that differs only in case.
        $longer = $this->draft_file($first, 'image.png.png', 'longer');
        $upper = $this->draft_file($first, 'IMAGE.png', 'upper');

        $json = json_encode(['type' => 'doc', 'content' => [
            ['type' => 'image', 'attrs' => ['src' => $own, 'alt' => 'Own']],
            ['type' => 'image', 'attrs' => ['src' => $pasted, 'alt' => 'First']],
            ['type' => 'gallery', 'attrs' => ['images' => [['src' => $again], ['src' => $pasted], ['src' => $same]]]],
            ['type' => 'file', 'attrs' => ['src' => $notes]],
            ['type' => 'file', 'attrs' => ['src' => $pastednotes]],
            ['type' => 'bookmark', 'attrs' => ['url' => 'https://site.example/', 'title' => 'T', 'thumbnail' => $again]],
            ['type' => 'image', 'attrs' => ['src' => $longer]],
            ['type' => 'image', 'attrs' => ['src' => $upper]],
        ]], JSON_UNESCAPED_SLASHES);
        $form = new fbform(null, null, 'post', '', [], true, fbform::mock_ajax_submit(
            $this->posted($flexbook, $context, ['content' => $json, 'blocksdraftitemid' => $draftitemid])
        ));
        $saved = $form->process_dynamic_submission();

        $fs = get_file_storage();
        $held = array_map(function (string $src) use ($fs, $context, $saved): string {
            $name = rawurldecode(substr($src, strlen('@@PLUGINFILE@@/')));
            $file = $fs->get_file($context->id, document::COMPONENT, document::FILEAREA, $saved->id, '/', $name);
            return $file ? $file->get_content() : "no file {$src}";
        }, document::image_sources(document::decode($saved->content)));
        $this->assertSame(
            [
                'picture held here',
                'picture of the first form',
                'picture of the second form',
                'picture of the first form',
                'picture held here',
                'own notes',
                'first notes',
                'picture of the second form',
                'longer',
                'upper',
            ],
            $held
        );
        $this->assertObjectNotHasProperty('filesnotkept', $saved);
        $this->assertCount(
            7,
            $fs->get_area_files($context->id, document::COMPONENT, document::FILEAREA, $saved->id, 'id', false),
            'One file per picture or document, however often it is named.'
        );
    }

    /**
     * A file pasted from a form whose draft area is gone (core deletes old ones) is left out and counted, never replaced
     * by this form's file of the same name, and does not stop the save.
     */
    public function test_pasted_file_that_is_gone_is_counted(): void {
        $this->resetAfterTest();
        [$flexbook, , $context] = $this->activity();
        $draftitemid = file_get_unused_draft_itemid();
        $own = $this->draft_file($draftitemid, 'image.png', 'own');
        $closed = file_get_unused_draft_itemid();
        $gone = \moodle_url::make_draftfile_url($closed, '/', 'image.png')->out(false);
        $absent = \moodle_url::make_draftfile_url($closed, '/', 'absent.png')->out(false);

        $json = json_encode(['type' => 'doc', 'content' => [
            ['type' => 'image', 'attrs' => ['src' => $gone, 'alt' => 'Gone']],
            ['type' => 'image', 'attrs' => ['src' => $absent, 'alt' => 'Absent']],
            ['type' => 'image', 'attrs' => ['src' => $own, 'alt' => 'Own']],
        ]], JSON_UNESCAPED_SLASHES);
        $form = new fbform(null, null, 'post', '', [], true, fbform::mock_ajax_submit(
            $this->posted($flexbook, $context, ['content' => $json, 'blocksdraftitemid' => $draftitemid])
        ));
        $saved = $form->process_dynamic_submission();

        $this->assertSame(['Own'], array_map(
            fn(array $node): string => $node['attrs']['alt'],
            document::decode($saved->content)['content']
        ));
        $this->assertSame(2, $saved->filesnotkept);
    }

    /**
     * A save whose every block is dropped is refused, and the rolled-back transaction leaves no row behind.
     */
    public function test_save_with_nothing_kept_is_refused(): void {
        global $DB;
        $this->resetAfterTest();
        $this->preventResetByRollback();
        [$flexbook, , $context] = $this->activity();
        $json = json_encode(['blocks' => [
            ['type' => 'image', 'data' => ['file' => ['url' => '@@PLUGINFILE@@/never-uploaded.png']]],
        ]], JSON_UNESCAPED_SLASHES);
        $form = new fbform(null, null, 'post', '', [], true, fbform::mock_ajax_submit(
            $this->posted($flexbook, $context, ['content' => $json, 'blocksdraftitemid' => file_get_unused_draft_itemid()])
        ));

        try {
            $form->process_dynamic_submission();
            $this->fail('A save that kept no block was accepted.');
        } catch (\moodle_exception $e) {
            $this->assertSame('nokeptblocks', $e->errorcode);
        }
        $this->assertSame(0, $DB->count_records('flexbook_items', ['annotationid' => $flexbook->id]));
    }

    /**
     * Opening an existing interaction prepares the document stored in its row, whatever content the
     * modal's arguments carry.
     */
    public function test_edit_reads_the_stored_document(): void {
        $this->resetAfterTest();
        [$flexbook, $cm, $context] = $this->activity();
        $item = $this->getDataGenerator()->get_plugin_generator('mod_flexbook')->create_interaction([
            'flexbookid' => $flexbook->id,
            'type' => 'blocks',
            'content' => json_encode(['blocks' => [['type' => 'paragraph', 'data' => ['text' => 'Stored text']]]]),
        ]);

        $form = new fbform(null, null, 'post', '', [], true, [
            'id' => $item->id,
            'contextid' => $context->id,
            'annotationid' => $flexbook->id,
            'cmid' => $cm->id,
            'type' => 'blocks',
            'content' => json_encode(['blocks' => [['type' => 'paragraph', 'data' => ['text' => 'Forged text']]]]),
        ]);
        $form->set_data_for_dynamic_submission();

        $property = new \ReflectionProperty($form, '_form');
        $property->setAccessible(true);
        $content = $property->getValue($form)->getElement('content')->getValue();
        $this->assertStringContainsString('Stored text', $content);
        $this->assertStringNotContainsString('Forged text', $content);
        $this->assertSame('doc', json_decode($content, true)['type'], 'The stored Editor.js row is handed over converted.');
    }

    /**
     * A row written without the form (mod_flexbook's services store `content` as sent) reaches the editor
     * normalised, in either shape: markup becomes text and marks, a script link loses its target, the highlight stays.
     */
    public function test_edit_cleans_a_row_written_without_the_form(): void {
        $this->resetAfterTest();
        [$flexbook, $cm, $context] = $this->activity();
        $generator = $this->getDataGenerator()->get_plugin_generator('mod_flexbook');
        $rows = [
            json_encode(['blocks' => [['type' => 'paragraph', 'data' => [
                'text' => 'Kept <mark class="cdx-marker">hl</mark><img src="x" onerror="alert(1)">',
            ]]]]),
            json_encode(['type' => 'doc', 'content' => [['type' => 'paragraph', 'content' => [
                ['type' => 'text', 'text' => 'Kept '],
                ['type' => 'text', 'text' => 'hl', 'marks' => [['type' => 'highlight'], ['type' => 'onerror']]],
                ['type' => 'text', 'text' => 'x', 'marks' => [['type' => 'link', 'attrs' => ['href' => 'javascript:alert(1)']]]],
            ]]]]),
        ];
        foreach ($rows as $row) {
            $item = $generator->create_interaction(['flexbookid' => $flexbook->id, 'type' => 'blocks', 'content' => $row]);
            $form = new fbform(null, null, 'post', '', [], true, [
                'id' => $item->id,
                'contextid' => $context->id,
                'annotationid' => $flexbook->id,
                'cmid' => $cm->id,
                'type' => 'blocks',
            ]);
            $form->set_data_for_dynamic_submission();

            $property = new \ReflectionProperty($form, '_form');
            $property->setAccessible(true);
            $content = json_decode($property->getValue($form)->getElement('content')->getValue(), true);
            $this->assertSame(
                ['type' => 'text', 'text' => 'hl', 'marks' => [['type' => 'highlight']]],
                $content['content'][0]['content'][1]
            );
            $this->assertStringNotContainsString('onerror', json_encode($content));
            $this->assertStringNotContainsString('javascript:', json_encode($content));
        }
    }

    /**
     * The file picker offers only copies of the image types the image block accepts, from repositories that
     * can return a copy, in the module's context, and carries its own templates (the copy initialise_filepicker()
     * queues on the page is lost in the modal, see fbform::filepicker_options()).
     */
    public function test_file_picker_options(): void {
        $this->resetAfterTest();
        [$flexbook, , $context] = $this->activity();
        $form = new fbform(null, null, 'post', '', [], true, fbform::mock_ajax_submit(
            $this->posted($flexbook, $context, ['content' => '', 'blocksdraftitemid' => file_get_unused_draft_itemid()])
        ));
        $method = new \ReflectionMethod($form, 'filepicker_options');
        $method->setAccessible(true);
        $options = $method->invoke($form);

        $this->assertSame(FILE_INTERNAL, $options['return_types'], 'Only a copy into the draft area: no reference, no link.');
        $types = $options['accepted_types'];
        $expected = array_merge(...array_values(document::image_types()));
        sort($types);
        sort($expected);
        $this->assertSame($expected, $types, 'The image types this site can store (no webp on Moodle 4.5).');
        $this->assertNotContains('.svg', $types);
        $this->assertSame(['id' => (int) $context->id], $options['context']);
        $this->assertSame('editor', $options['env']);
        $this->assertNotEmpty($options['client_id']);
        $this->assertArrayHasKey('generallayout', $options['templates']);
        $this->assertNotEmpty($options['repositories']);
        foreach ($options['repositories'] as $repository) {
            $this->assertNotSame(0, $repository->return_types & FILE_INTERNAL, $repository->type);
        }
    }

    /**
     * The editor is handed the image mimetypes this site can store, which its Image tool offers and checks
     * every upload against.
     */
    public function test_editor_gets_the_image_types(): void {
        $this->resetAfterTest();
        [$flexbook, , $context] = $this->activity();
        $form = new fbform(null, null, 'post', '', [], true, fbform::mock_ajax_submit(
            $this->posted($flexbook, $context, ['content' => '', 'blocksdraftitemid' => file_get_unused_draft_itemid()])
        ));
        $property = new \ReflectionProperty($form, '_form');
        $property->setAccessible(true);
        $html = $property->getValue($form)->getElement('blocksholder')->toHtml();

        $this->assertSame(1, preg_match('~data-imagetypes="([^"]*)"~', $html, $match));
        $this->assertSame(array_keys(document::image_types()), json_decode(html_entity_decode($match[1]), true));
    }

    /**
     * The holder hands the Tiptap client everything it reads besides the document: the texts of every part of the
     * editor, the highlight colours the server keeps, the file picker's options, the image types and the caps the
     * editor enforces, each the server's own constant, and nothing of the Editor.js line (its i18n dictionary is gone
     * with it).
     */
    public function test_editor_gets_what_the_client_needs(): void {
        $this->resetAfterTest();
        [$flexbook, , $context] = $this->activity();
        $form = new fbform(null, null, 'post', '', [], true, fbform::mock_ajax_submit(
            $this->posted($flexbook, $context, ['content' => '', 'blocksdraftitemid' => file_get_unused_draft_itemid()])
        ));
        $property = new \ReflectionProperty($form, '_form');
        $property->setAccessible(true);
        $html = $property->getValue($form)->getElement('blocksholder')->toHtml();
        $attribute = function (string $name) use ($html): ?array {
            if (!preg_match('~data-' . $name . '="([^"]*)"~', $html, $match)) {
                return null;
            }
            return json_decode(html_entity_decode($match[1], ENT_QUOTES, 'UTF-8'), true);
        };

        $this->assertStringContainsString('data-region="local_ivblocks-holder"', $html);
        $this->assertNull($attribute('messages'), 'No Editor.js dictionary.');

        $config = $attribute('toolconfig');
        $this->assertSame(
            ['label', 'placeholder', 'help', 'slash', 'selection', 'link', 'prompt', 'block', 'table', 'limits', 'full', 'nodes',
                'media', 'bookmark', 'image', 'markdown', 'paste', 'emoji', 'math', 'highlights', 'textColours',
                'callouttones', 'animations', 'frames'],
            array_keys($config)
        );
        // The formula flags are the activity's: its filters, and its filter settings for a user who may change them.
        $this->assertTrue($config['math']['filter']);
        $this->assertSame(
            (new \moodle_url('/filter/manage.php', ['contextid' => $context->id]))->out(false),
            $config['math']['filterSettings']
        );
        $this->assertSame(get_string('ed_toolbold', 'local_ivblocks'), $config['selection']['bold']);
        $this->assertSame(get_string('ed_slashlabel', 'local_ivblocks'), $config['slash']['label']);
        $this->assertSame(get_string('ed_accordionaddpanel', 'local_ivblocks'), $config['nodes']['addPanel']);
        $this->assertSame(get_string('revealdefaultlabel', 'local_ivblocks'), $config['nodes']['revealDefaultLabel']);
        $this->assertSame(get_string('ed_imagealt', 'local_ivblocks'), $config['image']['alt']);
        $this->assertSame(
            array_keys(document::HIGHLIGHT_COLOURS),
            array_column($config['highlights'], 'name'),
            'The editor offers exactly the colours the server keeps.'
        );
        $this->assertSame(array_values(document::HIGHLIGHT_COLOURS), array_column($config['highlights'], 'color'));

        $picker = $attribute('filepicker');
        $this->assertNotEmpty($picker['client_id']);
        $this->assertSame(['id' => (int) $context->id], $picker['context']);
        $this->assertSame(array_keys(document::image_types()), $attribute('imagetypes'));
        $this->assertSame(document::media_types(), $attribute('filetypes'));
        $limits = $attribute('limits');
        $this->assertSame(
            [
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
                'maxBytes' => document::upload_max_bytes((int) $context->id),
            ],
            $limits,
            'The editor stops where normalise() cuts.'
        );
        $this->assertSame(fbform::editor_limits() + ['maxBytes' => document::upload_max_bytes((int) $context->id)], $limits);
        $this->assertGreaterThan(0, $limits['maxBytes'], 'The draft upload\'s limit: never none.');
        // Every cap the block guard enforces has the text that names it, keyed alike (amd/src/editor/limits.js).
        $this->assertSame(
            ['maxBlocks', 'containerBlocks', 'accordionPanels', 'flipcardRun', 'toc', 'mathLength', 'gallery'],
            array_keys($config['limits'])
        );
        foreach ($config['limits'] as $cap => $text) {
            $this->assertArrayHasKey($cap, $limits);
            // The text of the table of contents' cap says "one", not the number.
            if ($cap !== 'toc') {
                $this->assertStringContainsString((string) $limits[$cap], $text, $cap);
            }
        }
    }

    /**
     * A document with no content, in either shape, is refused by validation; one with content passes.
     */
    public function test_empty_document_is_refused(): void {
        $this->resetAfterTest();
        [$flexbook, , $context] = $this->activity();
        $validated = function (string $content) use ($flexbook, $context): bool {
            $form = new fbform(null, null, 'post', '', [], true, fbform::mock_ajax_submit(
                $this->posted($flexbook, $context, [
                    'content' => $content,
                    'blocksdraftitemid' => file_get_unused_draft_itemid(),
                ])
            ));
            return $form->is_validated();
        };
        $this->assertFalse($validated('{"blocks":[]}'));
        $this->assertFalse($validated('{"type":"doc","content":[]}'));
        $this->assertFalse($validated('not json'));
        $this->assertTrue($validated('{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"x"}]}]}'));
    }
}
