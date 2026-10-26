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
 * Tests for the optional migration of stored Editor.js documents (cli/migrate.php, docs/PLAN-v3.md D3): a dry run
 * changes nothing, a run converts as a save would and prunes the area, a second run converts nothing, the filters
 * select, and a row that fails is reported and skipped while the others go on.
 *
 * The plugin supports Moodle 4.5, whose moodle-cs cannot read PHPUnit attributes, so the coverage stays in
 * this docblock.
 *
 * @package    local_ivblocks
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 * @covers     \local_ivblocks\local\migration
 */
final class migration_run_test extends \advanced_testcase {
    /**
     * A flexbook activity in a new course.
     *
     * @return array [flexbook record, course module]
     */
    private function activity(): array {
        $course = $this->getDataGenerator()->create_course();
        $flexbook = $this->getDataGenerator()->create_module('flexbook', ['course' => $course->id]);
        return [$flexbook, get_coursemodule_from_instance('flexbook', $flexbook->id, 0, false, MUST_EXIST)];
    }

    /**
     * An interaction row with stored content.
     *
     * @param \stdClass $flexbook The activity.
     * @param string $content The stored content.
     * @param string $type The content type.
     * @return \stdClass The row.
     */
    private function item(\stdClass $flexbook, string $content, string $type = migration::TYPE): \stdClass {
        return $this->getDataGenerator()->get_plugin_generator('mod_flexbook')->create_interaction([
            'flexbookid' => $flexbook->id,
            'type' => $type,
            'content' => $content,
        ]);
    }

    /**
     * An Editor.js document of a paragraph and the images named.
     *
     * @param string $text The paragraph.
     * @param string[] $images The images' file names, as @@PLUGINFILE@@ URLs.
     * @return string JSON.
     */
    private static function editorjs(string $text, array $images = []): string {
        $blocks = [['id' => 'p', 'type' => 'paragraph', 'data' => ['text' => $text]]];
        foreach ($images as $i => $name) {
            $blocks[] = ['id' => "i{$i}", 'type' => 'image', 'data' => ['file' => ['url' => '@@PLUGINFILE@@/' . $name]]];
        }
        return json_encode(['time' => 1, 'version' => '2.31.7', 'blocks' => $blocks], JSON_UNESCAPED_SLASHES);
    }

    /**
     * Put a file in an interaction's own area.
     *
     * @param \stdClass $item The interaction.
     * @param string $name The file name.
     */
    private function store(\stdClass $item, string $name): void {
        get_file_storage()->create_file_from_string([
            'contextid' => $item->contextid,
            'component' => document::COMPONENT,
            'filearea' => document::FILEAREA,
            'itemid' => $item->id,
            'filepath' => '/',
            'filename' => $name,
        ], 'png bytes');
    }

    /**
     * The file names of an interaction's own area.
     *
     * @param \stdClass $item The interaction.
     * @return string[]
     */
    private function area(\stdClass $item): array {
        $names = [];
        $files = get_file_storage()->get_area_files(
            $item->contextid,
            document::COMPONENT,
            document::FILEAREA,
            $item->id,
            'filename',
            false
        );
        foreach ($files as $file) {
            $names[] = $file->get_filename();
        }
        return $names;
    }

    /**
     * The stored content of a row.
     *
     * @param \stdClass $item The interaction.
     * @return string
     */
    private function content(\stdClass $item): string {
        global $DB;
        return (string) $DB->get_field('flexbook_items', 'content', ['id' => $item->id]);
    }

    /**
     * The rows of a flexbook in both shapes, another content type, and the files of one row.
     *
     * @return array [flexbook, Editor.js row with images, second Editor.js row, ProseMirror row, rich text row]
     */
    private function rows(): array {
        [$flexbook] = $this->activity();
        $images = $this->item($flexbook, self::editorjs('With images', ['kept.png', 'missing.png']));
        $this->store($images, 'kept.png');
        $this->store($images, 'orphan.png');
        $plain = $this->item($flexbook, self::editorjs('Plain <b>bold</b>'));
        $converted = $this->item($flexbook, document::encode(['type' => 'doc', 'content' => [
            ['type' => 'paragraph', 'content' => [['type' => 'text', 'text' => 'Already converted']]],
        ]]));
        $richtext = $this->item($flexbook, self::editorjs('Another content type'), 'richtext');
        return [$flexbook, $images, $plain, $converted, $richtext];
    }

    /**
     * A dry run reads and counts every row of this content type, and changes no row and no file.
     */
    public function test_dry_run_changes_nothing(): void {
        $this->resetAfterTest();
        [, $images, $plain, $converted, $richtext] = $this->rows();
        $all = [$images, $plain, $converted, $richtext];
        $before = array_map(fn(\stdClass $item): string => $this->content($item), $all);
        $lines = [];
        $log = function (string $line) use (&$lines): void {
            $lines[] = $line;
        };
        $counts = (new migration(false, 0, 0, $log))->run();

        $expected = ['rows' => 3, 'converted' => 2, 'skipped' => 1, 'empty' => 0, 'unreadable' => 0, 'failed' => 0,
            'pruned' => 1, 'imageskept' => 1, 'imagesdropped' => 1];
        $this->assertSame($expected, $counts);
        $this->assertSame($before, array_map(fn(\stdClass $item): string => $this->content($item), $all));
        $this->assertSame(['kept.png', 'orphan.png'], $this->area($images), 'A dry run deletes no file.');
        $this->assertCount(2, $lines);
        $a = (object) ['id' => (int) $images->id, 'cmid' => (int) $images->cmid, 'before' => 3, 'after' => 2, 'kept' => 1,
            'dropped' => 1, 'pruned' => 1];
        $this->assertSame(get_string('cli_migraterow', 'local_ivblocks', $a), $lines[0]);
    }

    /**
     * A run stores what a save would, the read path's conversion with the file check, and prunes the area against it;
     * a row of another content type is never read.
     */
    public function test_execute_converts(): void {
        $this->resetAfterTest();
        [, $images, $plain, $converted, $richtext] = $this->rows();
        $decoded = document::decode($this->content($images));
        $expected = document::encode(document::normalise($decoded, (int) $images->contextid, (int) $images->id));
        $richbefore = $this->content($richtext);
        $convertedbefore = $this->content($converted);
        $counts = (new migration(true))->run();

        $this->assertSame(2, $counts['converted']);
        $this->assertSame(1, $counts['pruned']);
        $this->assertSame($expected, $this->content($images));
        $stored = document::decode($this->content($images));
        $this->assertSame(['paragraph', 'image'], array_column($stored['content'], 'type'));
        $this->assertSame('@@PLUGINFILE@@/kept.png', $stored['content'][1]['attrs']['src']);
        $this->assertSame(['kept.png'], $this->area($images), 'The orphan is pruned; the kept image\'s file stays.');
        $plaindoc = json_decode($this->content($plain), true);
        $this->assertSame('doc', $plaindoc['type']);
        $bold = ['type' => 'text', 'text' => 'bold', 'marks' => [['type' => 'bold']]];
        $this->assertSame([['type' => 'text', 'text' => 'Plain '], $bold], $plaindoc['content'][0]['content']);
        $this->assertSame($convertedbefore, $this->content($converted), 'A converted row is not written again.');
        $this->assertSame($richbefore, $this->content($richtext), 'Another content type is never touched.');
    }

    /**
     * A second run finds every row converted and changes nothing.
     */
    public function test_second_run_changes_nothing(): void {
        $this->resetAfterTest();
        [, $images, $plain] = $this->rows();
        (new migration(true))->run();
        $after = [$this->content($images), $this->content($plain)];
        $counts = (new migration(true))->run();

        $this->assertSame(0, $counts['converted']);
        $this->assertSame(3, $counts['skipped']);
        $this->assertSame(0, $counts['pruned']);
        $this->assertSame($after, [$this->content($images), $this->content($plain)]);
        $this->assertSame(['kept.png'], $this->area($images));
    }

    /**
     * The course module and course filters select only their rows, alone or together.
     */
    public function test_filters(): void {
        $this->resetAfterTest();
        [$first, $firstcm] = $this->activity();
        [$second, $secondcm] = $this->activity();
        $a = $this->item($first, self::editorjs('a'));
        $b = $this->item($second, self::editorjs('b'));

        $counts = (new migration(true, (int) $firstcm->id))->run();
        $this->assertSame(1, $counts['rows']);
        $this->assertSame('doc', json_decode($this->content($a), true)['type'] ?? null);
        $this->assertArrayHasKey('blocks', json_decode($this->content($b), true));

        $counts = (new migration(false, (int) $firstcm->id, (int) $secondcm->course))->run();
        $this->assertSame(0, $counts['rows'], 'Both filters apply together.');

        $counts = (new migration(true, 0, (int) $secondcm->course))->run();
        $this->assertSame(1, $counts['rows']);
        $this->assertSame(1, $counts['converted']);
        $this->assertSame('doc', json_decode($this->content($b), true)['type'] ?? null);
    }

    /**
     * A row whose conversion fails is rolled back and reported, and the rows after it are still converted.
     */
    public function test_broken_row_is_reported_and_skipped(): void {
        $this->resetAfterTest();
        $this->preventResetByRollback();
        [$flexbook] = $this->activity();
        $first = $this->item($flexbook, self::editorjs('first'));
        $broken = $this->item($flexbook, self::editorjs('broken'));
        $last = $this->item($flexbook, self::editorjs('last'));
        $before = $this->content($broken);
        $lines = [];
        $log = function (string $line) use (&$lines): void {
            $lines[] = $line;
        };
        $migration = new class (true, 0, 0, $log, (int) $broken->id) extends migration {
            /** @var int The row that fails. */
            private int $broken;

            /**
             * Constructor.
             *
             * @param bool $execute Whether rows are written.
             * @param int $cmid The course module filter.
             * @param int $courseid The course filter.
             * @param callable $log The report.
             * @param int $broken The row that fails.
             */
            public function __construct(bool $execute, int $cmid, int $courseid, callable $log, int $broken) {
                parent::__construct($execute, $cmid, $courseid, $log);
                $this->broken = $broken;
            }

            /**
             * The parent's conversion, which fails for one row after it has written to the database.
             *
             * @param \stdClass $row The row.
             * @param array $editorjs Its Editor.js document.
             * @return array
             * @throws \coding_exception For the broken row.
             */
            protected function convert_row(\stdClass $row, array $editorjs): array {
                global $DB;
                if ((int) $row->id === $this->broken) {
                    // A write before the failure, which the row's own rollback must undo.
                    $DB->set_field('flexbook_items', 'content', 'half-written', ['id' => $row->id]);
                    throw new \coding_exception('Broken row');
                }
                return parent::convert_row($row, $editorjs);
            }
        };
        $counts = $migration->run();

        $this->assertSame(1, $counts['failed']);
        $this->assertSame(2, $counts['converted']);
        $this->assertSame($before, $this->content($broken), 'The failed row is rolled back to what it held.');
        $this->assertSame('doc', json_decode($this->content($first), true)['type']);
        $this->assertSame('doc', json_decode($this->content($last), true)['type'], 'The run goes on after the failure.');
        $failed = array_values(array_filter($lines, fn(string $line): bool => strpos($line, 'Broken row') !== false));
        $this->assertCount(1, $failed);
        $this->assertStringContainsString((string) $broken->id, $failed[0]);
    }

    /**
     * An image the conversion drops (here an SVG, refused by type) keeps its file: the migration never deletes a
     * file the stored document named, while a file nothing names is still pruned.
     */
    public function test_dropped_image_keeps_its_file(): void {
        $this->resetAfterTest();
        [$flexbook] = $this->activity();
        $item = $this->item($flexbook, self::editorjs('With a vector', ['icon.svg']));
        $this->store($item, 'icon.svg');
        $this->store($item, 'orphan.png');

        $dry = (new migration(false))->run();
        $this->assertSame(1, $dry['pruned'], 'A dry run counts only the file nothing names.');
        $counts = (new migration(true))->run();

        $this->assertSame(1, $counts['converted']);
        $this->assertSame(1, $counts['imagesdropped']);
        $this->assertSame(1, $counts['pruned']);
        $this->assertSame(['icon.svg'], $this->area($item));
    }

    /**
     * The context is the row's course module's, never the row's own contextid column: a column naming another
     * module's context neither redirects the file check nor the prune.
     */
    public function test_context_comes_from_the_course_module(): void {
        global $DB;
        $this->resetAfterTest();
        [$flexbook] = $this->activity();
        [$other] = $this->activity();
        $item = $this->item($flexbook, self::editorjs('Own area', ['own.png']));
        $this->store($item, 'own.png');
        $this->store($item, 'orphan.png');
        $foreign = $this->item($other, self::editorjs('Other'));
        // The same item id in the other module's area, as a stale column would point at.
        get_file_storage()->create_file_from_string([
            'contextid' => $foreign->contextid,
            'component' => document::COMPONENT,
            'filearea' => document::FILEAREA,
            'itemid' => $item->id,
            'filepath' => '/',
            'filename' => 'foreign.png',
        ], 'png bytes');
        $DB->set_field('flexbook_items', 'contextid', $foreign->contextid, ['id' => $item->id]);
        $counts = (new migration(true, 0, 0))->run();

        $this->assertSame(0, $counts['failed']);
        $this->assertSame(1, $counts['imageskept'], 'The image is checked against its own cm area.');
        $this->assertSame(['own.png'], $this->area($item), 'Its own area is converted against and pruned.');
        $foreignarea = get_file_storage()->get_area_files(
            $foreign->contextid,
            document::COMPONENT,
            document::FILEAREA,
            $item->id,
            'filename',
            false
        );
        $this->assertCount(1, $foreignarea, 'The other module\'s area is untouched.');
    }

    /**
     * A row with no context to check its images against fails instead of keeping every image unchecked.
     */
    public function test_row_without_context_fails(): void {
        global $DB;
        $this->resetAfterTest();
        $this->preventResetByRollback();
        [$flexbook] = $this->activity();
        $item = $this->item($flexbook, self::editorjs('text', ['elsewhere.png']));
        $before = $this->content($item);
        $DB->set_field('flexbook_items', 'contextid', 0, ['id' => $item->id]);
        $DB->set_field('flexbook_items', 'cmid', -1, ['id' => $item->id]);
        $counts = (new migration(true))->run();

        $this->assertSame(1, $counts['failed']);
        $this->assertSame(0, $counts['converted']);
        $this->assertSame($before, $this->content($item));
    }

    /**
     * A row nothing survives in is left as it is, as a save would refuse it; a row that is no document is reported.
     */
    public function test_empty_and_unreadable_rows_are_left_alone(): void {
        $this->resetAfterTest();
        [$flexbook] = $this->activity();
        $image = ['type' => 'image', 'data' => ['file' => ['url' => '@@PLUGINFILE@@/missing.png']]];
        $empty = $this->item($flexbook, json_encode(['blocks' => [$image]], JSON_UNESCAPED_SLASHES));
        $unreadable = $this->item($flexbook, 'not a document');
        $before = [$this->content($empty), $this->content($unreadable)];
        $lines = [];
        $log = function (string $line) use (&$lines): void {
            $lines[] = $line;
        };
        $counts = (new migration(true, 0, 0, $log))->run();

        $this->assertSame(1, $counts['empty']);
        $this->assertSame(1, $counts['unreadable']);
        $this->assertSame(0, $counts['converted']);
        $this->assertSame($before, [$this->content($empty), $this->content($unreadable)]);
        $this->assertCount(2, $lines);
    }
}
