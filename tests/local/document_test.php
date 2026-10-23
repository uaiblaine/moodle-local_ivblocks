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
 * Tests for the Editor.js document model: what normalise() keeps, what the learner render prints,
 * and which files a save prunes.
 *
 * The plugin supports Moodle 4.5, whose moodle-cs cannot read PHPUnit attributes, so the coverage
 * stays in this docblock.
 *
 * @package    local_ivblocks
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 * @covers     \local_ivblocks\local\document
 */
final class document_test extends \advanced_testcase {
    /**
     * A document holding the given blocks.
     *
     * @param array $blocks Blocks as [type, data].
     * @return array
     */
    private function doc(array $blocks): array {
        return [
            'time' => 1,
            'version' => '2.31.7',
            'blocks' => array_map(fn(array $b): array => ['id' => 'b' . $b[0], 'type' => $b[0], 'data' => $b[1]], $blocks),
        ];
    }

    /**
     * The one block normalise() keeps from a single-block document, or null when it drops it.
     *
     * @param string $type The block type.
     * @param array $data The block data.
     * @return array|null The stored data.
     */
    private function one(string $type, array $data): ?array {
        $blocks = document::normalise($this->doc([[$type, $data]]))['blocks'];
        return $blocks ? $blocks[0]['data'] : null;
    }

    /**
     * Render a document through the learner template.
     *
     * @param array $document The document.
     * @param int $contextid Module context id for pluginfile URLs.
     * @return string HTML.
     */
    private function render(array $document, int $contextid = 1): string {
        global $OUTPUT;
        return $OUTPUT->render_from_template('local_ivblocks/content', document::export_for_template($document, $contextid, 7));
    }

    /**
     * Store a file in an item's content area.
     *
     * @param int $contextid Context id.
     * @param string $filename File name.
     * @param int $itemid Item id.
     * @return void
     */
    private function store(int $contextid, string $filename, int $itemid = 7): void {
        get_file_storage()->create_file_from_string([
            'contextid' => $contextid,
            'component' => document::COMPONENT,
            'filearea' => document::FILEAREA,
            'itemid' => $itemid,
            'filepath' => '/',
            'filename' => $filename,
        ], 'x');
    }

    /**
     * Every v1 block type survives normalisation; unknown and raw blocks do not.
     */
    public function test_known_blocks_survive_and_others_drop(): void {
        $doc = document::normalise($this->doc([
            ['paragraph', ['text' => 'p']],
            ['header', ['text' => 'h', 'level' => 3]],
            ['list', ['style' => 'unordered', 'items' => [['content' => 'i', 'items' => []]]]],
            ['image', ['file' => ['url' => '@@PLUGINFILE@@/a.png'], 'caption' => '']],
            ['quote', ['text' => 'q', 'caption' => '', 'alignment' => 'left']],
            ['delimiter', []],
            ['table', ['withHeadings' => false, 'content' => [['a', 'b']]]],
            ['warning', ['title' => 't', 'message' => 'm']],
            ['embed', ['service' => 'youtube', 'source' => 'https://youtu.be/dQw4w9WgXcQ', 'caption' => '']],
            ['raw', ['html' => '<iframe src="https://evil.example"></iframe>']],
            ['code', ['code' => 'x']],
            ['checklist', ['items' => []]],
        ]));
        $this->assertSame(
            ['paragraph', 'header', 'list', 'image', 'quote', 'delimiter', 'table', 'warning', 'embed'],
            array_column($doc['blocks'], 'type')
        );
        $this->assertStringContainsString('@@PLUGINFILE@@/a.png', document::encode($doc));
    }

    /**
     * Heading levels are clamped into the offered range.
     */
    public function test_header_level_is_clamped(): void {
        $this->assertSame(2, $this->one('header', ['text' => 'x', 'level' => 1])['level']);
        $this->assertSame(4, $this->one('header', ['text' => 'x', 'level' => 9])['level']);
        $this->assertSame(3, $this->one('header', ['text' => 'x', 'level' => 3])['level']);
    }

    /**
     * A checklist becomes a plain list, an ordered list keeps only valid meta, legacy string items are read,
     * and nesting stops at LIST_MAX_DEPTH.
     */
    public function test_list_rules(): void {
        $this->assertSame('unordered', $this->one('list', ['style' => 'checklist', 'items' => [['content' => 'a']]])['style']);

        $ordered = $this->one('list', [
            'style' => 'ordered',
            'meta' => ['start' => -5, 'counterType' => 'disc; color:red'],
            'items' => ['legacy string item'],
        ]);
        $this->assertSame(['start' => 1, 'counterType' => 'numeric'], $ordered['meta']);
        $this->assertSame('legacy string item', $ordered['items'][0]['content']);

        $deep = ['content' => 'l4', 'items' => []];
        foreach (['l3', 'l2', 'l1'] as $level) {
            $deep = ['content' => $level, 'items' => [$deep]];
        }
        $items = $this->one('list', ['style' => 'unordered', 'items' => [$deep]])['items'];
        $this->assertSame('l3', $items[0]['items'][0]['items'][0]['content']);
        $this->assertSame([], $items[0]['items'][0]['items'][0]['items']);

        $this->assertNull($this->one('list', ['style' => 'unordered', 'items' => [['content' => ' ']]]));
    }

    /**
     * A document keeps at most MAX_BLOCKS blocks, and a list level at most LIST_MAX_ITEMS items.
     */
    public function test_block_and_list_item_caps(): void {
        $blocks = array_fill(0, document::MAX_BLOCKS + 10, ['paragraph', ['text' => 'p']]);
        $this->assertCount(document::MAX_BLOCKS, document::normalise($this->doc($blocks))['blocks']);

        $items = array_fill(0, document::LIST_MAX_ITEMS + 50, ['content' => 'i', 'items' => []]);
        $this->assertCount(document::LIST_MAX_ITEMS, $this->one('list', ['style' => 'unordered', 'items' => $items])['items']);
    }

    /**
     * A table is capped at TABLE_MAX_ROWS by TABLE_MAX_COLS, and rows that are not lists are skipped.
     */
    public function test_table_is_capped(): void {
        $content = array_fill(0, 60, array_fill(0, 20, 'c'));
        $content[0] = 'not a row';
        $table = $this->one('table', ['withHeadings' => true, 'content' => $content]);
        $this->assertCount(document::TABLE_MAX_ROWS - 1, $table['content']);
        $this->assertCount(document::TABLE_MAX_COLS, $table['content'][0]);
        $this->assertTrue($table['withHeadings']);
        $this->assertNull($this->one('table', ['content' => 'x']));
    }

    /**
     * Empty quotes and warnings drop; a quote's alignment is one of two values.
     */
    public function test_quote_and_warning_rules(): void {
        $this->assertNull($this->one('quote', ['text' => '', 'caption' => 'c']));
        $this->assertSame('left', $this->one('quote', ['text' => 'q', 'alignment' => 'justify'])['alignment']);
        $this->assertSame('center', $this->one('quote', ['text' => 'q', 'alignment' => 'center'])['alignment']);
        $this->assertNull($this->one('warning', ['title' => ' ', 'message' => '']));
    }

    /**
     * An embed keeps only an allowed service whose link names a video, and its stored `embed` URL is
     * rebuilt rather than taken from the editor.
     */
    public function test_embed_rules(): void {
        $kept = $this->one('embed', [
            'service' => 'youtube',
            'source' => 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
            'embed' => 'https://evil.example/frame',
            'width' => 99999,
        ]);
        $this->assertSame('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ', $kept['embed']);
        $this->assertSame(4096, $kept['width']);
        $this->assertNull($this->one('embed', ['service' => 'facebook', 'source' => 'https://facebook.com/x']));
        $this->assertNull($this->one('embed', ['service' => 'youtube', 'source' => 'https://evil.example/watch?v=dQw4w9WgXcQ']));
    }

    /**
     * An image survives only when its file exists in the item's own area and is an image type.
     */
    public function test_image_must_be_an_own_image_file(): void {
        $this->resetAfterTest();
        $contextid = (int) \context_system::instance()->id;
        $this->store($contextid, 'a b.png');
        $this->store($contextid, 'v1..final.png');
        $this->store($contextid, 'icon.svg');
        $this->store($contextid, 'other.png', 8);

        $image = fn(string $url): array => $this->doc([['image', ['file' => ['url' => $url]]]]);
        $kept = fn(string $url): bool => !empty(document::normalise($image($url), $contextid, 7)['blocks']);

        $this->assertTrue($kept('@@PLUGINFILE@@/a%20b.png'));
        $this->assertTrue($kept('@@PLUGINFILE@@/v1..final.png'), 'Dots inside a name are not a path segment.');
        $this->assertFalse($kept('@@PLUGINFILE@@/icon.svg'), 'An SVG is not an allowed image type.');
        $this->assertFalse($kept('@@PLUGINFILE@@/other.png'), 'A file of another item is not this item\'s.');
        $this->assertFalse($kept('@@PLUGINFILE@@/missing.png'));
        $this->assertFalse($kept('@@PLUGINFILE@@/../a b.png'));
        $this->assertFalse($kept('https://example.com/a.png'));
        $this->assertFalse($kept('javascript:alert(1)'));
    }

    /**
     * The render prints each block with its cleaned markup and never the scripts, handlers or links the
     * purifier refuses; a highlight survives as a span.
     */
    public function test_render_is_cleaned(): void {
        $this->resetAfterTest();
        $html = $this->render($this->doc([
            ['header', ['text' => 'Title', 'level' => 1]],
            ['paragraph', ['text' => 'Hi <b>there</b><script>alert(1)</script> <mark class="cdx-marker">hl</mark>'
                . ' <a href="javascript:alert(2)">bad</a> <span onclick="x()">s</span>']],
            ['image', ['file' => ['url' => '@@PLUGINFILE@@/a.png'], 'caption' => 'Cap <i>it</i> & "q"']],
            ['warning', ['title' => 'Note', 'message' => '<img src=x onerror=alert(3)>m']],
        ]));
        $this->assertStringContainsString('<h2 class="h4">Title</h2>', $html);
        $this->assertStringContainsString('Hi <b>there</b>', $html);
        $this->assertStringContainsString('<span class="local-ivblocks-mark">hl</span>', $html);
        $this->assertStringContainsString('/pluginfile.php/1/mod_flexbook/content/7/a.png', $html);
        $this->assertStringContainsString('alt="Cap it &amp; &quot;q&quot;"', $html);
        foreach (['<script', 'javascript:', 'onclick', 'onerror'] as $needle) {
            $this->assertStringNotContainsString($needle, $html);
        }
    }

    /**
     * Nested lists render inside their item, an ordered list carries its start and type only at the top,
     * and a table's first row becomes its head when flagged.
     */
    public function test_render_lists_and_tables(): void {
        $html = $this->render($this->doc([
            ['list', [
                'style' => 'ordered',
                'meta' => ['start' => 3, 'counterType' => 'lower-roman'],
                'items' => [['content' => 'one', 'items' => [['content' => 'nested', 'items' => []]]]],
            ]],
            ['table', ['withHeadings' => true, 'content' => [['H1', 'H2'], ['a', 'b']]]],
        ]));
        $html = preg_replace('/>\s+</', '><', $html);
        $this->assertStringContainsString(
            '<ol class="local-ivblocks-list" start="3" type="i"><li>one<ol class="local-ivblocks-list" type="i">'
                . '<li>nested</li></ol></li></ol>',
            $html
        );
        $this->assertStringContainsString('<thead><tr><th scope="col">H1</th><th scope="col">H2</th></tr></thead>', $html);
        $this->assertStringContainsString('<td>a</td><td>b</td>', $html);
    }

    /**
     * The player URL is rebuilt at render from the source link, whatever `embed` the row carries.
     */
    public function test_render_rebuilds_the_embed(): void {
        $html = $this->render(['blocks' => [[
            'type' => 'embed',
            'data' => [
                'service' => 'vimeo',
                'source' => 'https://vimeo.com/76979871',
                'embed' => 'https://evil.example/frame',
                'caption' => '',
            ],
        ]]]);
        $this->assertStringContainsString('src="https://player.vimeo.com/video/76979871?title=0&amp;byline=0"', $html);
        $this->assertStringContainsString('title="Vimeo"', $html);
        $this->assertStringNotContainsString('evil.example', $html);
    }

    /**
     * Pruning deletes the files of the item's area the document does not name, and nothing else.
     */
    public function test_prune_files(): void {
        $this->resetAfterTest();
        $contextid = (int) \context_system::instance()->id;
        $this->store($contextid, 'kept.png');
        $this->store($contextid, 'orphan.png');
        $this->store($contextid, 'orphan.png', 8);
        $doc = document::normalise($this->doc([['image', ['file' => ['url' => '@@PLUGINFILE@@/kept.png']]]]), $contextid, 7);

        $this->assertSame(['/kept.png'], document::referenced_files($doc));
        $this->assertSame(1, document::prune_files($doc, $contextid, 7));

        $fs = get_file_storage();
        $this->assertTrue($fs->file_exists($contextid, document::COMPONENT, document::FILEAREA, 7, '/', 'kept.png'));
        $this->assertFalse($fs->file_exists($contextid, document::COMPONENT, document::FILEAREA, 7, '/', 'orphan.png'));
        $this->assertTrue(
            $fs->file_exists($contextid, document::COMPONENT, document::FILEAREA, 8, '/', 'orphan.png'),
            'Another item\'s area is never touched.'
        );
    }
}
