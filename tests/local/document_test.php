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
     * Every block type of the vendored Editor.js tools survives normalisation; unknown and raw blocks do not.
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
     * The blocks the editor's Markdown conversion makes (amd/src/mdconvert.js) are stored as they are: every
     * field the converter writes survives normalise(), its markup changed only in the cleaner's spelling
     * (`<br />`, entities), and the render keeps it while raw HTML and a script link stay text.
     *
     * tests/fixtures/markdown_conversion.json holds a Markdown text and the blocks the converter made of it
     * with the vendored marked; the image launcher it holds is never saved by the editor.
     */
    public function test_markdown_conversion_is_kept(): void {
        $this->resetAfterTest();
        $fixture = json_decode(file_get_contents(dirname(__DIR__) . '/fixtures/markdown_conversion.json'), true);
        $converted = array_values(array_filter($fixture['blocks'], fn(array $b): bool => $b['type'] !== 'moodleimage'));
        $stored = document::normalise($this->doc(array_map(fn(array $b): array => [$b['type'], $b['data']], $converted)));

        // The list tool writes an empty `meta` on every item, which the stored document does not keep.
        $items = function (array $list) use (&$items): array {
            return array_map(fn(array $item): array => ['content' => $item['content'], 'items' => $items($item['items'])], $list);
        };
        // The cleaner writes `<br>` as `<br />` and may spell a character as an entity or not.
        $canonical = function (array $data): array {
            array_walk_recursive($data, function (&$value): void {
                if (is_string($value)) {
                    $value = html_entity_decode(str_replace('<br />', '<br>', $value), ENT_QUOTES | ENT_HTML5, 'UTF-8');
                }
            });
            return $data;
        };
        $this->assertSame(array_column($converted, 'type'), array_column($stored['blocks'], 'type'));
        foreach ($converted as $i => $block) {
            $expected = $block['data'];
            if ($block['type'] === 'list') {
                $expected['items'] = $items($expected['items']);
            }
            $actual = array_intersect_key($stored['blocks'][$i]['data'], $expected);
            $this->assertSame($canonical($expected), $canonical($actual), $block['type']);
        }

        $html = $this->render($stored);
        $this->assertStringContainsString('<b>bold</b>', $html);
        $this->assertStringContainsString('<code class="inline-code">code &lt;tag&gt;</code>', $html);
        $this->assertStringContainsString('<a href="https://moodle.org">a link</a>', $html);
        $this->assertStringNotContainsString('javascript:', $html);
        $this->assertStringContainsString('&lt;div onclick=', $html);
        $this->assertStringNotContainsString('<div onclick', $html);
    }

    /**
     * Inline markup is cleaned for storage: script, event handlers and javascript links go, while what the
     * editor writes (bold, italic, underline, inline code, links, line breaks and the Marker's highlight)
     * stays, and cleaning a stored document again changes nothing.
     */
    public function test_stored_markup_is_cleaned(): void {
        $hostile = '<b>b</b> <i>i</i> <u class="cdx-underline">u</u> <code class="inline-code">c</code>'
            . ' <mark class="cdx-marker">hl</mark> <a href="https://moodle.org/">l</a> a<br>b'
            . '<img src="x" onerror="alert(1)"><script>alert(2)</script><a href="javascript:alert(3)">j</a>';
        $doc = document::normalise($this->doc([
            ['paragraph', ['text' => $hostile]],
            ['accordion', ['title' => 'T<img src=x onerror=alert(4)>', 'body' => $hostile]],
            ['table', ['content' => [[$hostile]]]],
            ['list', ['style' => 'unordered', 'items' => [['content' => $hostile, 'items' => []]]]],
        ]));
        $json = document::encode($doc);
        foreach (['onerror', '<script', 'javascript:'] as $needle) {
            $this->assertStringNotContainsString($needle, $json);
        }
        $kept = ['<b>b</b>', '<i>i</i>', '<u class="cdx-underline">u</u>', '<code class="inline-code">c</code>',
            '<mark class="cdx-marker">hl</mark>', 'href="https://moodle.org/"', 'a<br />b'];
        foreach ($kept as $markup) {
            $this->assertStringContainsString($markup, $doc['blocks'][0]['data']['text']);
        }
        $this->assertSame($doc, document::normalise($doc), 'Cleaning a stored document again changes nothing.');
    }

    /**
     * An image keeps its alternative text from the tune as escaped plain text, capped, and only an image
     * keeps a tune; the page uses it as the alt and falls back to the caption without one.
     */
    public function test_image_alternative_text(): void {
        $image = fn(array $tunes, string $caption = ''): array => [
            'id' => 'i', 'type' => 'image', 'tunes' => $tunes,
            'data' => ['file' => ['url' => '@@PLUGINFILE@@/a.png'], 'caption' => $caption],
        ];
        $doc = document::normalise(['blocks' => [
            $image(['imageAlt' => ['text' => '<b>Logo</b> &amp; "x"']]),
            $image(['imageAlt' => ['text' => str_repeat('é', 300)]]),
            $image([], 'The caption'),
            ['type' => 'paragraph', 'tunes' => ['imageAlt' => ['text' => 'no']], 'data' => ['text' => 'p']],
        ]]);
        $this->assertSame(['imageAlt' => ['text' => 'Logo &amp; &quot;x&quot;']], $doc['blocks'][0]['tunes']);
        $this->assertSame(str_repeat('é', document::IMAGE_ALT_MAX), $doc['blocks'][1]['tunes']['imageAlt']['text']);
        $this->assertArrayNotHasKey('tunes', $doc['blocks'][2]);
        $this->assertArrayNotHasKey('tunes', $doc['blocks'][3]);
        $this->assertSame($doc, document::normalise($doc), 'Normalising a stored alternative text changes nothing.');

        $html = $this->render($doc);
        $this->assertStringContainsString('alt="Logo &amp; &quot;x&quot;"', $html);
        $this->assertStringContainsString('alt="The caption"', $html);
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
     * The image types are the IMAGE_MIMETYPES core's file types know, with every extension core maps to them,
     * and nothing else: no SVG, and no webp on a site whose file types lack it (Moodle 4.5).
     */
    public function test_image_types(): void {
        $filetypes = [
            'png' => ['type' => 'image/png'],
            'jpe' => ['type' => 'image/jpeg'],
            'jpg' => ['type' => 'image/jpeg'],
            'gif' => ['type' => 'image/gif'],
            'svg' => ['type' => 'image/svg+xml'],
            'txt' => ['type' => 'text/plain'],
            'xxx' => [],
        ];
        $this->assertSame(
            ['image/png' => ['.png'], 'image/jpeg' => ['.jpe', '.jpg'], 'image/gif' => ['.gif']],
            document::image_types($filetypes)
        );
        $filetypes['webp'] = ['type' => 'image/webp'];
        $this->assertSame(['.webp'], document::image_types($filetypes)['image/webp']);

        $site = document::image_types();
        $this->assertSame(['.png'], $site['image/png']);
        $this->assertArrayNotHasKey('image/svg+xml', $site);
        $this->assertSame(isset(\core_filetypes::get_types()['webp']), isset($site['image/webp']));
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
     * A reference to a repository file is refused even with an image name: the item keeps copies only.
     */
    public function test_image_reference_is_refused(): void {
        global $DB;
        $this->resetAfterTest();
        $user = $this->getDataGenerator()->create_user();
        $this->setUser($user);
        $contextid = (int) \context_system::instance()->id;
        // As core's file_storage_test does: the user repository is visible to the test's user through the guest role.
        $guestroleid = $DB->get_field('role', 'id', ['shortname' => 'guest']);
        assign_capability('repository/user:view', CAP_ALLOW, $guestroleid, $contextid, true);
        $repositories = \repository::get_instances(['type' => 'user']);
        $repository = reset($repositories);

        $fs = get_file_storage();
        $private = [
            'contextid' => \context_user::instance($user->id)->id,
            'component' => 'user',
            'filearea' => 'private',
            'itemid' => 0,
            'filepath' => '/',
            'filename' => 'private.png',
        ];
        $fs->create_file_from_string($private, 'png bytes');
        $fs->create_file_from_reference([
            'contextid' => $contextid,
            'component' => document::COMPONENT,
            'filearea' => document::FILEAREA,
            'itemid' => 7,
            'filepath' => '/',
            'filename' => 'linked.png',
        ], $repository->id, $fs->pack_reference($private));
        $this->store($contextid, 'copied.png');

        $kept = fn(string $name): bool => !empty(document::normalise(
            $this->doc([['image', ['file' => ['url' => '@@PLUGINFILE@@/' . $name]]]]),
            $contextid,
            7
        )['blocks']);
        $this->assertTrue($kept('copied.png'), 'A copy of the same type is kept: the reference is what drops.');
        $this->assertFalse($kept('linked.png'));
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
     * The accordion, reveal and flip card blocks keep their fields; an empty title, answer, front or back
     * drops the block, and the reveal label is text: its tags dropped, trimmed to REVEAL_LABEL_MAX characters
     * and stored escaped, so a second normalisation (the one export_for_template() runs) keeps it as it is.
     */
    public function test_v2_block_rules(): void {
        $panel = $this->one('accordion', ['title' => 'T', 'open' => 1, 'exclusive' => true, 'extra' => 'x']);
        $this->assertSame(['title' => 'T', 'body' => '', 'open' => true, 'exclusive' => true], $panel);
        $this->assertFalse($this->one('accordion', ['title' => 'T', 'body' => 'B'])['open']);
        $this->assertNull($this->one('accordion', ['title' => ' ', 'body' => 'B']));

        $reveal = $this->one('reveal', ['prompt' => 'Q', 'label' => '  ' . str_repeat('é', 150) . ' ', 'body' => 'A']);
        $this->assertSame(str_repeat('é', document::REVEAL_LABEL_MAX), $reveal['label']);
        $this->assertSame('Go', $this->one('reveal', ['label' => '<b>Go</b>', 'body' => 'A'])['label']);
        $escaped = $this->one('reveal', ['label' => 'Q&amp;A &quot;x&quot; &lt;ok&gt; &#039;', 'body' => 'A']);
        $this->assertSame('Q&amp;A &quot;x&quot; &lt;ok&gt; &#039;', $escaped['label'], 'The editor sends the label escaped.');
        $this->assertSame($escaped, $this->one('reveal', $escaped), 'Normalising a stored label changes nothing.');
        $this->assertSame('', $this->one('reveal', ['label' => ['x'], 'body' => 'A'])['label']);
        $this->assertNull($this->one('reveal', ['prompt' => 'Q', 'body' => ' ']));

        $this->assertSame(['front' => 'F', 'back' => 'B'], $this->one('flipcard', ['front' => 'F', 'back' => 'B']));
        $this->assertNull($this->one('flipcard', ['front' => 'F', 'back' => '']));
        $this->assertNull($this->one('flipcard', ['front' => '', 'back' => 'B']));
    }

    /**
     * A run of accordion panels or flip cards keeps GROUP_LIMITS blocks; another block between two runs
     * starts the count again.
     */
    public function test_group_limits(): void {
        $panel = ['accordion', ['title' => 'T', 'body' => 'B']];
        $card = ['flipcard', ['front' => 'F', 'back' => 'B']];
        $limit = document::GROUP_LIMITS;
        $types = function (array $blocks): array {
            return array_count_values(array_column(document::normalise($this->doc($blocks))['blocks'], 'type'));
        };

        $this->assertSame(['accordion' => $limit['accordion']], $types(array_fill(0, $limit['accordion'] + 5, $panel)));
        $this->assertSame(['flipcard' => $limit['flipcard']], $types(array_fill(0, $limit['flipcard'] + 5, $card)));

        $split = array_merge(array_fill(0, $limit['accordion'], $panel), [['delimiter', []]], array_fill(0, 5, $panel));
        $this->assertSame(['accordion' => $limit['accordion'] + 5, 'delimiter' => 1], $types($split));
        $mixed = array_merge(array_fill(0, $limit['flipcard'], $card), array_fill(0, 5, $panel), [$card]);
        $this->assertSame(['flipcard' => $limit['flipcard'] + 1, 'accordion' => 5], $types($mixed));
    }

    /**
     * Consecutive panels render as one accordion; the group's name, set only when its first panel is
     * exclusive, is shared by its panels and unique per group and per item; `open` only where stored.
     */
    public function test_render_accordions(): void {
        $panel = function (string $title, bool $exclusive = false, bool $open = false): array {
            $body = "<p>{$title} body</p><script>x()</script>";
            return ['accordion', ['title' => $title, 'body' => $body, 'open' => $open, 'exclusive' => $exclusive]];
        };
        $doc = $this->doc([
            $panel('A1', true, true),
            $panel('A2', false, true),
            ['delimiter', []],
            $panel('B1'),
            $panel('B2', true),
            ['paragraph', ['text' => 'between']],
            $panel('C1', true),
        ]);
        $html = $this->render($doc);

        $this->assertSame(3, substr_count($html, '<div class="local-ivblocks-accordion">'));
        preg_match_all('~<details class="local-ivblocks-panel"([^>]*)>\s*<summary[^>]*>([^<]*)</summary>~', $html, $panels);
        $this->assertSame(['A1', 'A2', 'B1', 'B2', 'C1'], $panels[2]);
        $this->assertSame(
            [' name="local-ivblocks-7-1" open', ' name="local-ivblocks-7-1" open', '', '', ' name="local-ivblocks-7-3"'],
            $panels[1]
        );
        $this->assertStringContainsString('<p>A1 body</p>', $html);
        $this->assertStringNotContainsString('<script', $html);

        $other = document::export_for_template($doc, 1, 8);
        $this->assertSame('local-ivblocks-8-1', $other['blocks'][0]['name']);
    }

    /**
     * A reveal prints its label as escaped text and falls back to the default label; its prompt shows only when
     * it has text, and its answer is cleaned. The document is rendered as it is stored, already normalised once,
     * because the label must survive the second normalisation export_for_template() runs.
     */
    public function test_render_reveals(): void {
        $html = $this->render(document::normalise($this->doc([
            ['reveal', [
                'prompt' => 'Why?',
                'label' => '<b>Go</b> &amp; "see" &lt;3',
                'body' => 'Because<img src=x onerror=alert(1)>',
            ]],
            ['reveal', ['prompt' => '<br>', 'label' => '   ', 'body' => 'Answer two']],
            ['reveal', ['label' => 'Check &lt;ok&gt;', 'body' => 'Answer three']],
        ])));
        $this->assertStringContainsString('<p class="local-ivblocks-reveal-prompt">Why?</p>', $html);
        $this->assertSame(1, substr_count($html, 'local-ivblocks-reveal-prompt'));
        $this->assertStringContainsString('btn btn-secondary">Go &amp; &quot;see&quot; &lt;3</summary>', $html);
        $this->assertStringContainsString(
            'btn btn-secondary">' . get_string('revealdefaultlabel', 'local_ivblocks') . '</summary>',
            $html
        );
        $this->assertStringContainsString('btn btn-secondary">Check &lt;ok&gt;</summary>', $html);
        $this->assertStringContainsString('Because', $html);
        $this->assertStringNotContainsString('onerror', $html);
    }

    /**
     * Consecutive flip cards render as one grid, any other block starts a new one, and both faces are cleaned.
     */
    public function test_render_flipcards(): void {
        $card = fn(string $front): array => ['flipcard', ['front' => $front, 'back' => "Back of {$front}<script>x()</script>"]];
        $html = $this->render($this->doc([$card('One'), $card('Two'), ['paragraph', ['text' => 'p']], $card('Three')]));
        $html = preg_replace('/>\s+</', '><', $html);

        // Each face names its side to a screen reader, since the button's name changes when the card turns.
        $front = '<span class="local-ivblocks-sr">' . get_string('ed_flipcardfront', 'local_ivblocks') . ': </span>';
        $back = '<span class="local-ivblocks-sr">' . get_string('ed_flipcardback', 'local_ivblocks') . ': </span>';
        $this->assertSame(2, substr_count($html, '<div class="local-ivblocks-flipcards">'));
        $this->assertStringContainsString(
            '<div class="local-ivblocks-flipcards"><details class="local-ivblocks-flipcard">'
                . '<summary class="local-ivblocks-flipcard-card">'
                . '<span class="local-ivblocks-flipcard-face local-ivblocks-flipcard-front"><span>' . $front . 'One</span></span>'
                . '<span class="local-ivblocks-flipcard-face local-ivblocks-flipcard-back"><span>' . $back
                . 'Back of One</span></span>'
                . '</summary></details><details class="local-ivblocks-flipcard">',
            $html
        );
        $this->assertSame(3, substr_count($html, '<details class="local-ivblocks-flipcard">'));
        $this->assertStringNotContainsString('<script', $html);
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
