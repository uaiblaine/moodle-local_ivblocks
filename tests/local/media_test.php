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

namespace local_ivblocks\local;

/**
 * Tests for the file, audio and video cards of the document model (PLAN-v5, D5 and D6): what normalise() keeps, which
 * files a save keeps and prunes, and what the learner render prints.
 *
 * The plugin supports Moodle 4.5, whose moodle-cs cannot read PHPUnit attributes, so the coverage stays in this
 * docblock.
 *
 * @package    local_ivblocks
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 * @covers     \local_ivblocks\local\document
 */
final class media_test extends \advanced_testcase {
    /** @var int The item every file of these tests belongs to. */
    private const ITEM = 7;

    /**
     * A document holding the given blocks.
     *
     * @param array ...$blocks The blocks.
     * @return array
     */
    private static function doc(array ...$blocks): array {
        return ['type' => 'doc', 'content' => $blocks];
    }

    /**
     * A file card.
     *
     * @param string $src Its file's URL.
     * @param array $attrs Further attributes.
     * @return array
     */
    private static function file(string $src, array $attrs = []): array {
        return ['type' => 'file', 'attrs' => ['src' => $src] + $attrs];
    }

    /**
     * An audio card.
     *
     * @param string $src Its file's URL.
     * @param array $attrs Further attributes.
     * @return array
     */
    private static function audio(string $src, array $attrs = []): array {
        return ['type' => 'audio', 'attrs' => ['src' => $src] + $attrs];
    }

    /**
     * A video card.
     *
     * @param string $src Its file's URL.
     * @param array $attrs Further attributes.
     * @return array
     */
    private static function video(string $src, array $attrs = []): array {
        return ['type' => 'video', 'attrs' => ['src' => $src] + $attrs];
    }

    /**
     * A subtitle track.
     *
     * @param string $name The file's name in the item's area.
     * @param string $lang Its language.
     * @param string $label Its label.
     * @return array
     */
    private static function track(string $name, string $lang = 'en', string $label = ''): array {
        return ['src' => '@@PLUGINFILE@@/' . $name, 'lang' => $lang, 'label' => $label];
    }

    /**
     * Store a file in an item's content area.
     *
     * @param int $contextid Context id.
     * @param string $filename File name.
     * @param int $bytes Its size.
     * @param string|null $mimetype The mimetype to record instead of the one core reads from the name.
     * @param int $itemid Item id.
     * @return \stored_file
     */
    private function store(
        int $contextid,
        string $filename,
        int $bytes = 10,
        ?string $mimetype = null,
        int $itemid = self::ITEM
    ): \stored_file {
        $record = [
            'contextid' => $contextid,
            'component' => document::COMPONENT,
            'filearea' => document::FILEAREA,
            'itemid' => $itemid,
            'filepath' => '/',
            'filename' => $filename,
        ];
        if ($mimetype !== null) {
            $record['mimetype'] = $mimetype;
        }
        return get_file_storage()->create_file_from_string($record, str_repeat('x', $bytes));
    }

    /**
     * A PNG of 2 by 2 pixels in an item's content area.
     *
     * @param int $contextid Context id.
     * @param string $filename File name.
     * @return void
     */
    private function store_png(int $contextid, string $filename): void {
        $image = imagecreatetruecolor(2, 2);
        ob_start();
        imagepng($image);
        $bytes = ob_get_clean();
        imagedestroy($image);
        get_file_storage()->create_file_from_string([
            'contextid' => $contextid,
            'component' => document::COMPONENT,
            'filearea' => document::FILEAREA,
            'itemid' => self::ITEM,
            'filepath' => '/',
            'filename' => $filename,
        ], $bytes);
    }

    /**
     * The types of a normalised document's top-level blocks.
     *
     * @param array $document The document.
     * @return string[]
     */
    private static function types(array $document): array {
        return array_column($document['content'], 'type');
    }

    /**
     * The learner render of a document, whitespace between tags removed.
     *
     * @param array $document The document.
     * @return string HTML.
     */
    private function render(array $document): string {
        global $OUTPUT;
        $html = $OUTPUT->render_from_template('local_ivblocks/content', document::export_for_template($document, 1, self::ITEM));
        return preg_replace('/>\s+</', '><', $html);
    }

    /**
     * Each card survives only when its file is in the item's own area, wherever it sits: a foreign URL, a draft URL,
     * another item's file, a missing one and a path that steps out are dropped. Without a context the check is
     * structural.
     */
    public function test_media_must_be_own_files(): void {
        $this->resetAfterTest();
        $contextid = (int) \context_system::instance()->id;
        $names = ['file' => 'notes.pdf', 'audio' => 'talk.mp3', 'video' => 'clip.mp4'];
        foreach ($names as $name) {
            $this->store($contextid, $name);
            $this->store($contextid, 'other-' . $name, 10, null, 8);
        }
        $placements = [
            fn(array $block): array => $block,
            fn(array $block): array => ['type' => 'callout', 'content' => [
                ['type' => 'ivTitle', 'content' => [['type' => 'text', 'text' => 't']]],
                ['type' => 'ivBody', 'content' => [$block]],
            ]],
            fn(array $block): array => ['type' => 'table', 'content' => [['type' => 'tableRow', 'content' => [
                ['type' => 'tableCell', 'content' => [$block]],
            ]]]],
        ];
        foreach ($names as $type => $name) {
            foreach ($placements as $index => $place) {
                $kept = fn(string $url): bool => document::referenced_files(
                    document::normalise(self::doc($place(self::$type($url))), $contextid, self::ITEM)
                ) !== [];
                $this->assertTrue($kept('@@PLUGINFILE@@/' . $name), "{$type} {$index}");
                $this->assertFalse($kept('https://example.com/' . $name), "{$type} {$index}: foreign");
                $this->assertFalse(
                    $kept('https://www.example.com/moodle/draftfile.php/5/user/draft/1/' . $name),
                    "{$type} {$index}: draft"
                );
                $this->assertFalse($kept('@@PLUGINFILE@@/other-' . $name), "{$type} {$index}: another item's");
                $this->assertFalse($kept('@@PLUGINFILE@@/missing-' . $name), "{$type} {$index}: missing");
                $this->assertFalse($kept('@@PLUGINFILE@@/../' . $name), "{$type} {$index}: out of the area");
            }
            $structural = fn(string $url): bool => !document::is_empty(document::normalise(self::doc(self::$type($url))));
            $this->assertTrue($structural('@@PLUGINFILE@@/missing-' . $name), "{$type}: structural");
            $this->assertFalse($structural('https://example.com/' . $name), "{$type}: structural");
            $this->assertFalse($structural('javascript:alert(1)'), "{$type}: structural");
        }
    }

    /**
     * The type is the stored mimetype as core recorded it, never the name: a file named .pdf recorded as an image is no
     * document, a .mp4 recorded as text is no video, a .vtt recorded as plain text is no subtitle track; and each card
     * keeps only its own kind.
     */
    public function test_types_are_the_stored_mimetype(): void {
        $this->resetAfterTest();
        $contextid = (int) \context_system::instance()->id;
        $documents = ['report.pdf', 'letter.docx', 'sheet.xlsx', 'deck.pptx', 'text.odt', 'notes.txt', 'data.csv', 'pack.zip'];
        foreach (array_merge($documents, ['talk.mp3', 'clip.mp4', 'clip.webm', 'en.vtt', 'pic.png', 'plain.txt']) as $name) {
            $this->store($contextid, $name);
        }
        $this->store($contextid, 'renamed.pdf', 10, 'image/png');
        $this->store($contextid, 'renamed.mp4', 10, 'text/plain');
        $this->store($contextid, 'renamed.mp3', 10, 'application/pdf');
        $this->store($contextid, 'renamed.vtt', 10, 'text/plain');
        $this->store_png($contextid, 'cover.png');
        $kept = fn(array $block): bool => !document::is_empty(document::normalise(self::doc($block), $contextid, self::ITEM));

        foreach ($documents as $name) {
            $this->assertTrue($kept(self::file('@@PLUGINFILE@@/' . $name)), $name);
        }
        $this->assertFalse($kept(self::file('@@PLUGINFILE@@/renamed.pdf')), 'Recorded as an image: no document.');
        $this->assertFalse($kept(self::file('@@PLUGINFILE@@/pic.png')), 'An image is no document.');
        $this->assertFalse($kept(self::file('@@PLUGINFILE@@/clip.mp4')), 'A video is no document.');

        $this->assertTrue($kept(self::audio('@@PLUGINFILE@@/talk.mp3')));
        $this->assertFalse($kept(self::audio('@@PLUGINFILE@@/renamed.mp3')), 'Recorded as a PDF: no audio.');
        $this->assertFalse($kept(self::audio('@@PLUGINFILE@@/clip.mp4')), 'A video is no audio.');

        $this->assertTrue($kept(self::video('@@PLUGINFILE@@/clip.mp4')));
        $this->assertTrue($kept(self::video('@@PLUGINFILE@@/clip.webm')));
        $this->assertFalse($kept(self::video('@@PLUGINFILE@@/renamed.mp4')), 'Recorded as text: no video.');
        $this->assertFalse($kept(self::video('@@PLUGINFILE@@/talk.mp3')), 'An audio is no video.');

        $tracks = document::normalise(self::doc(self::video('@@PLUGINFILE@@/clip.mp4', ['tracks' => [
            self::track('en.vtt'),
            self::track('renamed.vtt'),
            self::track('plain.txt'),
            self::track('cover.png'),
        ]])), $contextid, self::ITEM)['content'][0]['attrs']['tracks'];
        $this->assertSame(['@@PLUGINFILE@@/en.vtt'], array_column($tracks, 'src'), 'Only a file recorded as WebVTT.');
    }

    /**
     * The types the editor is told of are the extensions core maps to the mimetypes the server keeps: a document's,
     * html_audio's, html_video's and WebVTT's, and nothing of another card's.
     */
    public function test_media_types_for_the_editor(): void {
        $types = document::media_types();
        $this->assertSame(['file', 'audio', 'video', 'track'], array_keys($types));
        $documents = ['.pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx', '.odt', '.ods', '.odp', '.txt', '.csv', '.zip'];
        foreach ($documents as $ext) {
            $this->assertContains($ext, $types['file'], $ext);
        }
        foreach (['.mp3', '.ogg', '.wav', '.m4a'] as $ext) {
            $this->assertContains($ext, $types['audio'], $ext);
        }
        foreach (['.mp4', '.webm', '.ogv', '.mov'] as $ext) {
            $this->assertContains($ext, $types['video'], $ext);
        }
        $this->assertSame(['.vtt'], $types['track']);
        $this->assertSame([], array_values(array_intersect($types['file'], $types['audio'])));
        $this->assertSame([], array_values(array_intersect($types['file'], $types['video'])));
        $this->assertSame([], array_values(array_intersect($types['audio'], $types['video'])));
        $this->assertNotContains('.png', $types['file']);
        $this->assertNotContains('.svg', $types['file']);
        // Core's own mapping: the extension's mimetype is in the list the server checks.
        foreach ($types['file'] as $ext) {
            $this->assertContains(mimeinfo('type', 'x' . $ext), document::FILE_TYPES, $ext);
        }
        $this->assertSame('text/vtt', mimeinfo('type', 'x.vtt'), 'Core types .vtt as WebVTT on 4.5 to 5.3.');
    }

    /**
     * A file card's name and size are the stored file's at save, whatever the client sent; without the file the stored
     * values are kept only when the name is a non-empty string and the size a non-negative integer. Its title and
     * caption are plain text within their caps.
     */
    public function test_file_name_and_size_come_from_the_stored_file(): void {
        $this->resetAfterTest();
        $contextid = (int) \context_system::instance()->id;
        $this->store($contextid, 'report.pdf', 1234);
        $once = document::normalise(self::doc(self::file('@@PLUGINFILE@@/report.pdf', [
            'name' => 'evil.exe',
            'size' => 1,
            'title' => ' <b>Lesson</b> ' . str_repeat('t', 300),
            'caption' => str_repeat('c', 300) . "\u{0007}",
            'onclick' => 'x',
        ])), $contextid, self::ITEM);
        $attrs = $once['content'][0]['attrs'];
        $this->assertSame('report.pdf', $attrs['name']);
        $this->assertSame(1234, $attrs['size']);
        $this->assertSame(['src', 'title', 'caption', 'name', 'size'], array_keys($attrs));
        $this->assertSame(document::MEDIA_TITLE_MAX, \core_text::strlen($attrs['title']));
        $this->assertStringStartsWith('<b>Lesson</b> ttt', $attrs['title'], 'Text, never markup: the render escapes it.');
        $this->assertSame(document::FILE_CAPTION_MAX, \core_text::strlen($attrs['caption']));
        $this->assertSame($once, document::normalise($once, $contextid, self::ITEM));
        $this->assertSame($once, document::normalise($once));
        $this->assertSame($once, document::normalise(document::decode(document::encode($once)), 0, 0, false));

        $stored = function ($name, $size): array {
            $doc = document::normalise(self::doc(self::file('@@PLUGINFILE@@/a.pdf', ['name' => $name, 'size' => $size])));
            $attrs = $doc['content'][0]['attrs'];
            return [$attrs['name'] ?? null, $attrs['size'] ?? null];
        };
        $this->assertSame(['a.pdf', 0], $stored('a.pdf', 0));
        $this->assertSame(['a.pdf', 99], $stored('a.pdf', 99));
        $this->assertSame([null, null], $stored('', -1));
        $this->assertSame([null, null], $stored(['a'], '99'));
        $this->assertSame([null, null], $stored(5, 1.5));
        $this->assertSame([null, null], $stored(null, true));
    }

    /**
     * A file past the context's maxbytes is dropped, whichever card holds it, the smaller of the site's and the course's
     * limit counting; a video is also held to VIDEO_MAX_BYTES, which applies when no maxbytes is set.
     */
    public function test_size_caps(): void {
        global $DB;
        $this->resetAfterTest();
        $contextid = (int) \context_system::instance()->id;
        $kept = fn(array $block, int $context = 0): bool => !document::is_empty(
            document::normalise(self::doc($block), $context ?: $contextid, self::ITEM)
        );

        set_config('maxbytes', 1000);
        $this->assertSame(1000, document::max_bytes($contextid));
        $this->store($contextid, 'small.pdf', 1000);
        $this->store($contextid, 'large.pdf', 1001);
        $this->store($contextid, 'small.mp3', 1000);
        $this->store($contextid, 'large.mp3', 1001);
        $this->store($contextid, 'small.mp4', 1000);
        $this->store($contextid, 'large.mp4', 1001);
        $this->store($contextid, 'small.vtt', 1000);
        $this->store($contextid, 'large.vtt', 1001);
        $this->assertTrue($kept(self::file('@@PLUGINFILE@@/small.pdf')));
        $this->assertFalse($kept(self::file('@@PLUGINFILE@@/large.pdf')));
        $this->assertTrue($kept(self::audio('@@PLUGINFILE@@/small.mp3')));
        $this->assertFalse($kept(self::audio('@@PLUGINFILE@@/large.mp3')));
        $this->assertTrue($kept(self::video('@@PLUGINFILE@@/small.mp4')));
        $this->assertFalse($kept(self::video('@@PLUGINFILE@@/large.mp4')));
        $video = document::normalise(self::doc(self::video('@@PLUGINFILE@@/small.mp4', ['tracks' => [
            self::track('large.vtt', 'en'),
            self::track('small.vtt', 'pt-BR'),
        ]])), $contextid, self::ITEM);
        $this->assertSame(['@@PLUGINFILE@@/small.vtt'], array_column($video['content'][0]['attrs']['tracks'], 'src'));

        // The course's own limit, below the site's.
        $course = $this->getDataGenerator()->create_course(['maxbytes' => 500]);
        $coursecontext = (int) \context_course::instance($course->id)->id;
        $this->assertSame(500, document::max_bytes($coursecontext));
        $this->store($coursecontext, 'mid.pdf', 600);
        $this->store($coursecontext, 'low.pdf', 500);
        $this->assertFalse($kept(self::file('@@PLUGINFILE@@/mid.pdf'), $coursecontext));
        $this->assertTrue($kept(self::file('@@PLUGINFILE@@/low.pdf'), $coursecontext));

        // No maxbytes: the video cap alone. The stored size is the record's, set past the cap without writing 100 MB.
        set_config('maxbytes', 0);
        $this->assertSame(0, document::max_bytes($contextid));
        $this->assertSame(100 * 1024 * 1024, document::VIDEO_MAX_BYTES);
        $at = $this->store($contextid, 'at.mp4');
        $over = $this->store($contextid, 'over.mp4');
        $past = $this->store($contextid, 'past.pdf');
        $DB->set_field('files', 'filesize', document::VIDEO_MAX_BYTES, ['id' => $at->get_id()]);
        $DB->set_field('files', 'filesize', document::VIDEO_MAX_BYTES + 1, ['id' => $over->get_id()]);
        $DB->set_field('files', 'filesize', document::VIDEO_MAX_BYTES + 1, ['id' => $past->get_id()]);
        $this->assertTrue($kept(self::video('@@PLUGINFILE@@/at.mp4')));
        $this->assertFalse($kept(self::video('@@PLUGINFILE@@/over.mp4')), 'Past VIDEO_MAX_BYTES.');
        $this->assertTrue($kept(self::file('@@PLUGINFILE@@/past.pdf')), 'The video cap is the video\'s alone.');
    }

    /**
     * A video's tracks: a WebVTT file of the area, a language of the simple BCP 47 shape, a label as plain text within
     * TRACK_LABEL_MAX; a track that fails is dropped alone and takes no place, at most VIDEO_TRACKS_MAX are kept in order.
     */
    public function test_video_tracks(): void {
        $this->resetAfterTest();
        $contextid = (int) \context_system::instance()->id;
        $this->store($contextid, 'clip.mp4');
        for ($i = 1; $i <= 12; $i++) {
            $this->store($contextid, "t{$i}.vtt");
        }
        $langs = function (array $langs) use ($contextid): array {
            $tracks = array_map(fn(string $lang): array => self::track('t1.vtt', $lang), $langs);
            $doc = document::normalise(self::doc(self::video('@@PLUGINFILE@@/clip.mp4', ['tracks' => $tracks])), $contextid, 7);
            return array_column($doc['content'][0]['attrs']['tracks'], 'lang');
        };
        $this->assertSame(['en', 'pt-BR', 'zh-Hant', 'ast', 'es-419'], $langs(['en', 'pt-BR', 'zh-Hant', 'ast', 'es-419']));
        $this->assertSame([], $langs(['pt_br', 'EN', "en\n", '', 'e', 'english', 'en-', 'en-x', ' en', 'en-abcdefghi']));
        $this->assertSame(0, preg_match(document::TRACK_LANG_PATTERN, "en\n"), 'D keeps $ off a final newline.');

        $tracks = [['src' => 'https://example.com/a.vtt', 'lang' => 'en'], 'not a track'];
        for ($i = 1; $i <= 12; $i++) {
            $tracks[] = self::track("t{$i}.vtt", 'en', $i === 1 ? ' <i>English</i> ' . str_repeat('l', 60) : '');
        }
        $once = document::normalise(self::doc(self::video('@@PLUGINFILE@@/clip.mp4', ['tracks' => $tracks])), $contextid, 7);
        $kept = $once['content'][0]['attrs']['tracks'];
        $this->assertSame(10, document::VIDEO_TRACKS_MAX);
        $this->assertSame(
            array_map(fn(int $i): string => "@@PLUGINFILE@@/t{$i}.vtt", range(1, 10)),
            array_column($kept, 'src'),
            'The cut counts kept tracks.'
        );
        $this->assertSame(['src', 'lang', 'label'], array_keys($kept[0]));
        $this->assertSame(document::TRACK_LABEL_MAX, \core_text::strlen($kept[0]['label']));
        $this->assertStringStartsWith('<i>English</i> ', $kept[0]['label']);
        $this->assertSame($once, document::normalise($once, $contextid, 7));
        $this->assertSame($once, document::normalise($once));

        // Without a track left the video stays.
        $lost = self::video('@@PLUGINFILE@@/clip.mp4', ['tracks' => [self::track('gone.vtt')]]);
        $none = document::normalise(self::doc($lost), $contextid, 7);
        $this->assertSame(['video'], self::types($none));
        $this->assertSame([], $none['content'][0]['attrs']['tracks']);
    }

    /**
     * Each kept track counts as a node toward MAX_NODES besides the video's: the tracks that do not fit are cut, and the
     * result normalises to itself.
     */
    public function test_video_tracks_count_as_nodes(): void {
        $texts = [];
        for ($i = 0; $i < document::MAX_NODES - 4; $i++) {
            $texts[] = $i % 2 ? ['type' => 'text', 'text' => 't', 'marks' => [['type' => 'bold']]]
                : ['type' => 'text', 'text' => 't'];
        }
        $doc = document::normalise(self::doc(
            ['type' => 'paragraph', 'content' => $texts],
            self::video('@@PLUGINFILE@@/clip.mp4', ['tracks' => [self::track('a.vtt'), self::track('b.vtt'), self::track('c.vtt')]])
        ));
        $this->assertSame(['paragraph', 'video'], self::types($doc));
        $this->assertCount(2, $doc['content'][1]['attrs']['tracks']);
        $this->assertSame($doc, document::normalise($doc));
    }

    /**
     * A video's poster is optional and passes an image's own-file check: an image of the area is kept, anything else is
     * dropped alone and the video stays. Its caption is plain text, `loop` a strict boolean, and the attributes are the
     * allowed ones in one order.
     */
    public function test_video_poster_and_fields(): void {
        $this->resetAfterTest();
        $contextid = (int) \context_system::instance()->id;
        $this->store($contextid, 'clip.mp4');
        $this->store_png($contextid, 'cover.png');
        $this->store($contextid, 'icon.svg');
        $this->store($contextid, 'notes.pdf');
        $poster = function (string $url) use ($contextid): string {
            $doc = document::normalise(self::doc(self::video('@@PLUGINFILE@@/clip.mp4', ['poster' => $url])), $contextid, 7);
            $this->assertSame(['video'], self::types($doc), $url);
            return $doc['content'][0]['attrs']['poster'];
        };
        $this->assertSame('@@PLUGINFILE@@/cover.png', $poster('@@PLUGINFILE@@/cover.png'));
        $this->assertSame('', $poster('@@PLUGINFILE@@/icon.svg'));
        $this->assertSame('', $poster('@@PLUGINFILE@@/notes.pdf'));
        $this->assertSame('', $poster('@@PLUGINFILE@@/missing.png'));
        $this->assertSame('', $poster('https://example.com/cover.png'));

        $once = document::normalise(self::doc(self::video('@@PLUGINFILE@@/clip.mp4', [
            'caption' => " The <b>trial</b>\u{0001} ",
            'loop' => 'true',
            'width' => 640,
            'tracks' => 'en.vtt',
        ])));
        $this->assertSame([
            'src' => '@@PLUGINFILE@@/clip.mp4',
            'poster' => '',
            'caption' => 'The <b>trial</b>',
            'loop' => false,
            'tracks' => [],
        ], $once['content'][0]['attrs']);
        $looped = document::normalise(self::doc(self::video('@@PLUGINFILE@@/clip.mp4', ['loop' => true])));
        $this->assertTrue($looped['content'][0]['attrs']['loop']);
        $this->assertSame($once, document::normalise($once));
        $this->assertSame($once, document::normalise(document::decode(document::encode($once)), 0, 0, false));

        $audio = document::normalise(self::doc(self::audio('@@PLUGINFILE@@/a.mp3', ['title' => str_repeat('a', 300), 'x' => 1])));
        $this->assertSame(['src', 'title'], array_keys($audio['content'][0]['attrs']));
        $this->assertSame(document::MEDIA_TITLE_MAX, \core_text::strlen($audio['content'][0]['attrs']['title']));
        $this->assertSame($audio, document::normalise($audio));
    }

    /**
     * A file card renders as one download link holding core's icon for its extension, its title (else its name, else the
     * name in its URL), its caption and core's display of its size, every value escaped and no style attribute.
     */
    public function test_render_file(): void {
        $this->resetAfterTest();
        $url = 'https://www.example.com/moodle/pluginfile.php/1/mod_flexbook/content/7/';
        $html = $this->render(document::normalise(self::doc(self::file('@@PLUGINFILE@@/notes%20one.pdf', [
            'title' => 'Lesson "one" <b>',
            'caption' => 'Read & <i>bring</i>',
            'name' => 'notes one.pdf',
            'size' => 1536,
        ])), 0, 0, false));
        $this->assertStringContainsString('<a class="local-ivblocks-file" href="' . $url . 'notes%20one.pdf" download>', $html);
        $this->assertSame(1, preg_match('~<a class="local-ivblocks-file"[^>]*>(.*?)</a>~s', $html, $link));
        $this->assertStringContainsString(
            '<span class="local-ivblocks-file-title">Lesson &quot;one&quot; &lt;b&gt;</span>',
            $link[1]
        );
        $this->assertStringContainsString(
            '<span class="local-ivblocks-file-caption text-muted small">Read &amp; &lt;i&gt;bring&lt;/i&gt;</span>',
            $link[1]
        );
        $this->assertStringContainsString(
            '<span class="local-ivblocks-file-size text-muted small">' . display_size(1536) . '</span>',
            $link[1]
        );
        $this->assertStringContainsString('f/pdf', $link[1], 'Core\'s icon for the extension.');
        $this->assertStringNotContainsString('style=', $html);
        $this->assertStringNotContainsString('<b>', $html);

        // Without a title the name; without a name either, the name in the URL; without a size, none.
        $named = self::file('@@PLUGINFILE@@/a.zip', ['name' => 'Pack.zip']);
        $name = $this->render(document::normalise(self::doc($named), 0, 0, false));
        $this->assertStringContainsString('<span class="local-ivblocks-file-title">Pack.zip</span>', $name);
        $this->assertStringNotContainsString('local-ivblocks-file-size', $name);
        $this->assertStringNotContainsString('local-ivblocks-file-caption', $name);
        $bare = $this->render(self::doc(self::file('@@PLUGINFILE@@/data.csv', ['size' => '9" onclick="x', 'name' => ['x']])));
        $this->assertStringContainsString('<span class="local-ivblocks-file-title">data.csv</span>', $bare);
        $this->assertStringNotContainsString('onclick', $bare);
    }

    /**
     * An audio renders as a plain `audio` with the file's URL and its title as the caption; a video as a plain `video`
     * with its source and core's mimetype, its poster, `loop` and its subtitle tracks, a track without a label named by
     * its language; every value escaped and no style attribute.
     */
    public function test_render_audio_and_video(): void {
        $this->resetAfterTest();
        $url = 'https://www.example.com/moodle/pluginfile.php/1/mod_flexbook/content/7/';
        $html = $this->render(document::normalise(self::doc(
            self::audio('@@PLUGINFILE@@/talk.mp3', ['title' => 'The "talk" <b>']),
            self::video('@@PLUGINFILE@@/clip.mp4', [
                'poster' => '@@PLUGINFILE@@/cover.png',
                'caption' => 'Trial & <i>error</i>',
                'loop' => true,
                'tracks' => [self::track('en.vtt', 'en', 'English "UK"'), self::track('pt.vtt', 'pt-BR')],
            ]),
            self::video('@@PLUGINFILE@@/plain.webm')
        ), 0, 0, false));
        $this->assertStringContainsString(
            '<figure class="local-ivblocks-audio"><audio controls preload="metadata" src="' . $url . 'talk.mp3"></audio>'
                . '<figcaption class="text-muted small mt-1">The &quot;talk&quot; &lt;b&gt;</figcaption></figure>',
            $html
        );
        $this->assertStringContainsString(
            '<figure class="local-ivblocks-video"><video controls preload="metadata" poster="' . $url . 'cover.png" loop>'
                . '<source src="' . $url . 'clip.mp4" type="video/mp4">'
                . '<track kind="subtitles" src="' . $url . 'en.vtt" srclang="en" label="English &quot;UK&quot;">'
                . '<track kind="subtitles" src="' . $url . 'pt.vtt" srclang="pt-BR" label="pt-BR">'
                . '</video><figcaption class="text-muted small mt-1">Trial &amp; &lt;i&gt;error&lt;/i&gt;</figcaption></figure>',
            $html
        );
        $this->assertStringContainsString(
            '<figure class="local-ivblocks-video"><video controls preload="metadata"><source src="' . $url
                . 'plain.webm" type="video/webm"></video></figure>',
            $html
        );
        $this->assertStringNotContainsString('style=', $html);
        $this->assertStringNotContainsString('<b>', $html);
        $untitled = $this->render(document::normalise(self::doc(self::audio('@@PLUGINFILE@@/a.mp3'))));
        $this->assertStringNotContainsString('figcaption', $untitled);
    }

    /**
     * referenced_files() names every file of the cards, a video's poster and tracks included, nested ones too, so pruning
     * keeps them and deletes only the orphans.
     */
    public function test_prune_keeps_media_files(): void {
        $this->resetAfterTest();
        $contextid = (int) \context_system::instance()->id;
        foreach (['notes.pdf', 'talk.mp3', 'clip.mp4', 'en.vtt', 'pt.vtt', 'inner.mp4', 'orphan.pdf'] as $name) {
            $this->store($contextid, $name);
        }
        $this->store_png($contextid, 'cover.png');
        $doc = document::normalise(self::doc(
            self::file('@@PLUGINFILE@@/notes.pdf'),
            self::audio('@@PLUGINFILE@@/talk.mp3'),
            self::video('@@PLUGINFILE@@/clip.mp4', [
                'poster' => '@@PLUGINFILE@@/cover.png',
                'tracks' => [self::track('en.vtt'), self::track('pt.vtt', 'pt')],
            ]),
            ['type' => 'reveal', 'attrs' => ['label' => ''], 'content' => [
                ['type' => 'ivTitle', 'content' => [['type' => 'text', 'text' => 'q']]],
                ['type' => 'ivBody', 'content' => [self::video('@@PLUGINFILE@@/inner.mp4')]],
            ]]
        ), $contextid, self::ITEM);

        $this->assertSame(
            ['/notes.pdf', '/talk.mp3', '/clip.mp4', '/cover.png', '/en.vtt', '/pt.vtt', '/inner.mp4'],
            document::referenced_files($doc)
        );
        $this->assertSame(1, document::prune_files($doc, $contextid, self::ITEM));
        $fs = get_file_storage();
        foreach (['notes.pdf', 'talk.mp3', 'clip.mp4', 'cover.png', 'en.vtt', 'pt.vtt', 'inner.mp4'] as $name) {
            $this->assertTrue($fs->file_exists($contextid, document::COMPONENT, document::FILEAREA, self::ITEM, '/', $name), $name);
        }
        $this->assertFalse($fs->file_exists($contextid, document::COMPONENT, document::FILEAREA, self::ITEM, '/', 'orphan.pdf'));
    }
}
