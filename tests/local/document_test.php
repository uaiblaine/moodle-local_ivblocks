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
 * Tests for the ProseMirror document model: what normalise() keeps within its caps, which files a save
 * keeps and prunes, and what the learner render prints.
 *
 * The plugin supports Moodle 4.5, whose moodle-cs cannot read PHPUnit attributes, so the coverage and
 * the data provider stay in docblocks.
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
     * @param array ...$blocks The blocks.
     * @return array
     */
    private static function doc(array ...$blocks): array {
        return ['type' => 'doc', 'content' => $blocks];
    }

    /**
     * A paragraph of one text node.
     *
     * @param string $text The text.
     * @param array $marks The text's marks.
     * @param array|null $attrs The paragraph's attributes.
     * @return array
     */
    private static function p(string $text, array $marks = [], ?array $attrs = null): array {
        $node = ['type' => 'paragraph', 'content' => [self::t($text, $marks)]];
        if ($attrs !== null) {
            $node['attrs'] = $attrs;
        }
        return $node;
    }

    /**
     * A text node.
     *
     * @param string $text The text.
     * @param array $marks Its marks.
     * @return array
     */
    private static function t(string $text, array $marks = []): array {
        return $marks ? ['type' => 'text', 'text' => $text, 'marks' => $marks] : ['type' => 'text', 'text' => $text];
    }

    /**
     * A container node: a title, then a body of blocks.
     *
     * @param string $type callout, accordionPanel, reveal or flipcard.
     * @param string $title The title text.
     * @param array $blocks The body's blocks.
     * @param array|null $attrs The node's attributes.
     * @return array
     */
    private static function titled(string $type, string $title, array $blocks, ?array $attrs = null): array {
        $node = ['type' => $type, 'content' => [
            ['type' => 'ivTitle', 'content' => $title === '' ? [] : [self::t($title)]],
            ['type' => 'ivBody', 'content' => $blocks],
        ]];
        if ($attrs !== null) {
            $node['attrs'] = $attrs;
        }
        return $node;
    }

    /**
     * An image node.
     *
     * @param string $src Its src.
     * @param array $attrs Other attributes.
     * @return array
     */
    private static function image(string $src, array $attrs = []): array {
        return ['type' => 'image', 'attrs' => array_merge(['src' => $src], $attrs)];
    }

    /**
     * A list of single-paragraph items.
     *
     * @param string $type bulletList or orderedList.
     * @param array $items Item texts, or [text, nested list] pairs.
     * @param array|null $attrs The list's attributes.
     * @return array
     */
    private static function items(string $type, array $items, ?array $attrs = null): array {
        $node = ['type' => $type, 'content' => array_map(function ($item): array {
            if (is_array($item)) {
                return ['type' => 'listItem', 'content' => [self::p($item[0]), $item[1]]];
            }
            return ['type' => 'listItem', 'content' => [self::p($item)]];
        }, $items)];
        if ($attrs !== null) {
            $node['attrs'] = $attrs;
        }
        return $node;
    }

    /**
     * A table of rows of single-paragraph cells.
     *
     * @param array $rows Rows of cell texts.
     * @param bool $header Whether the first row holds header cells.
     * @return array
     */
    private static function table(array $rows, bool $header = false): array {
        $out = [];
        foreach ($rows as $index => $row) {
            $type = $header && $index === 0 ? 'tableHeader' : 'tableCell';
            $out[] = ['type' => 'tableRow', 'content' => array_map(
                fn(string $text): array => ['type' => $type, 'content' => [self::p($text)]],
                $row
            )];
        }
        return ['type' => 'table', 'content' => $out];
    }

    /**
     * A heading.
     *
     * @param int $level Its level.
     * @param string $text Its text.
     * @param array $marks The text's marks.
     * @return array
     */
    private static function h(int $level, string $text, array $marks = []): array {
        return ['type' => 'heading', 'attrs' => ['level' => $level], 'content' => [self::t($text, $marks)]];
    }

    /**
     * The table of contents node.
     *
     * @return array
     */
    private static function toc(): array {
        return ['type' => 'tableOfContents'];
    }

    /**
     * The nav of a rendered document, or '' when it has none.
     *
     * @param string $html The rendered page.
     * @return string
     */
    private static function nav(string $html): string {
        return preg_match('~<nav .*?</nav>~', $html, $match) ? $match[0] : '';
    }

    /**
     * A test fixture, decoded (an Editor.js one converted).
     *
     * @param string $name The file name under tests/fixtures.
     * @return array
     */
    private static function fixture(string $name): array {
        return document::decode(file_get_contents(dirname(__DIR__) . '/fixtures/' . $name));
    }

    /**
     * The types of a document's top-level nodes.
     *
     * @param array $document A document.
     * @return string[]
     */
    private static function types(array $document): array {
        return array_column($document['content'], 'type');
    }

    /**
     * Render a document through the learner template, with no whitespace between tags.
     *
     * @param array $document The document.
     * @param int $itemid The interaction id.
     * @return string HTML.
     */
    private function render(array $document, int $itemid = 7): string {
        global $OUTPUT;
        $html = $OUTPUT->render_from_template('local_ivblocks/content', document::export_for_template($document, 1, $itemid));
        return preg_replace('/>\s+</', '><', $html);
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
     * Assert that every node and mark of a tree carries only the attributes the allow-list names; the global ones
     * (document::GLOBAL_ATTRS) on the document's own blocks only.
     *
     * @param array $node A normalised node.
     * @param bool $top Whether it is one of the document's own blocks.
     * @return void
     */
    private function assert_allowed_attributes(array $node, bool $top = false): void {
        $this->assertArrayHasKey($node['type'], document::NODE_ATTRS);
        $allowed = array_merge(document::NODE_ATTRS[$node['type']], $top ? document::GLOBAL_ATTRS : []);
        $this->assertSame([], array_diff(array_keys($node['attrs'] ?? []), $allowed), $node['type']);
        foreach ($node['marks'] ?? [] as $mark) {
            $this->assertSame([], array_diff(array_keys($mark['attrs'] ?? []), document::MARK_ATTRS[$mark['type']]), $mark['type']);
        }
        foreach ($node['content'] ?? [] as $child) {
            $this->assert_allowed_attributes($child, $node['type'] === 'doc');
        }
    }

    /**
     * Stored JSON is read in both shapes: ProseMirror as it is, Editor.js converted; anything else is not a document.
     */
    public function test_decode_reads_both_shapes(): void {
        $this->assertNull(document::decode(null));
        $this->assertNull(document::decode('  '));
        $this->assertNull(document::decode('not json'));
        $this->assertNull(document::decode('["doc"]'));
        $this->assertNull(document::decode('{"type":"paragraph"}'));
        $this->assertSame(self::doc(), document::decode('{"blocks":[]}'));
        $stored = document::encode(self::doc(self::p('x')));
        $this->assertSame(['type' => 'doc', 'content' => [self::p('x')]], document::decode($stored));
        $this->assertSame('heading', document::decode('{"blocks":[{"type":"header","data":{"text":"h"}}]}')['content'][0]['type']);
    }

    /**
     * Stored JSON keeps its slashes unescaped, so the draft and pluginfile URL rewriting finds every URL.
     */
    public function test_encode_keeps_slashes(): void {
        $json = document::encode(self::doc(self::image('@@PLUGINFILE@@/a/b.png')));
        $this->assertStringContainsString('"@@PLUGINFILE@@/a/b.png"', $json);
        $this->assertStringNotContainsString('\/', $json);
    }

    /**
     * The hostile fixture (spike/hostile.json, extended to every attribute) comes out with every node, mark and
     * attribute the schema does not allow dropped, and the rest repaired.
     */
    public function test_hostile_input_is_normalised(): void {
        $doc = document::normalise(self::fixture('hostile.json'));
        $this->assertSame(
            ['paragraph', 'heading', 'heading', 'image', 'image', 'embed', 'accordion', 'orderedList', 'paragraph', 'table',
                'callout', 'flipcard'],
            self::types($doc)
        );
        [$text, $h1, $h3, $image, $wide, $embed, $accordion, $list, $marks, $table, $callout, $card] = $doc['content'];

        // Markup in text is text; a javascript link and an unknown mark leave their text, merged with its neighbour.
        $this->assertArrayNotHasKey('attrs', $text, 'An alignment with a CSS tail is no alignment.');
        $this->assertSame([
            self::t('<script>alert(1)</script> & <b>not bold</b>js link'),
            self::t('ok link', [['type' => 'link', 'attrs' => ['href' => 'https://moodle.org/?a=']]]),
            self::t('x'),
        ], $text['content']);

        $this->assertSame(['level' => 2, 'textAlign' => 'right'], $h1['attrs']);
        $this->assertSame(['level' => 2], $h3['attrs'], 'A level given as text is no level.');

        $this->assertSame(
            ['src' => '@@PLUGINFILE@@/a.png', 'alt' => '" onerror="alert(3)', 'caption' => '<i>cap</i>', 'wide' => false],
            $image['attrs'],
            'title, width and height drop; "yes" is not true.'
        );
        $this->assertTrue($wide['attrs']['wide']);
        $this->assertSame(['service' => 'vimeo', 'id' => '123456789', 'caption' => 'ok'], $embed['attrs']);

        // The panel without a title drops; the one left loses its title's marks and break, and the reveal in its body.
        $this->assertSame(['exclusive' => false], $accordion['attrs']);
        $this->assertCount(1, $accordion['content']);
        $this->assertSame(['open' => false], $accordion['content'][0]['attrs']);
        $this->assertSame([
            ['type' => 'ivTitle', 'content' => [self::t('Panel')]],
            ['type' => 'ivBody', 'content' => [self::p('body')]],
        ], $accordion['content'][0]['content']);

        // A list item starts with a paragraph; the callout in the nested item drops; the counter type is not kept.
        $this->assertSame(['start' => 3], $list['attrs']);
        $item = $list['content'][0]['content'];
        $this->assertSame(['type' => 'paragraph'], $item[0]);
        $this->assertSame([['type' => 'listItem', 'content' => [self::p('deep')]]], $item[1]['content']);

        // Marks: one of each type, in schema order; inline code alone; a colour off the palette leaves a plain
        // highlight; the private-use characters of the highlight tokens leave the text.
        $this->assertSame([
            self::t('marks', [['type' => 'bold'], ['type' => 'italic'], ['type' => 'highlight', 'attrs' => ['color' => '#fff3cd']],
                ['type' => 'subscript']]),
            self::t(' code', [['type' => 'code']]),
            self::t(' red', [['type' => 'highlight']]),
            self::t(' tokenmark-redforged/mark data'),
        ], $marks['content']);

        // The first cell's spans are clipped to the table, which leaves no room for the second; the empty row drops.
        $this->assertSame([['type' => 'tableRow', 'content' => [
            ['type' => 'tableHeader', 'attrs' => ['colspan' => 12, 'rowspan' => 50], 'content' => [['type' => 'paragraph']]],
        ]]], $table['content']);

        $this->assertSame([
            ['type' => 'ivTitle', 'content' => [self::t('Body before title')]],
            ['type' => 'ivBody', 'content' => [['type' => 'paragraph']]],
        ], $callout['content'], 'The parts are rebuilt in order, an empty body made of one empty paragraph.');

        $this->assertSame(['ivTitle', 'image', 'ivBody'], array_column($card['content'], 'type'));
        $this->assertSame('bulletList', $card['content'][2]['content'][0]['type']);
    }

    /**
     * Fixtures that normalise() must leave as it found them on a second pass.
     *
     * @return array
     */
    public static function fixtures_provider(): array {
        return [
            'hostile' => ['hostile.json'],
            'item 4 of m502, converted' => ['editorjs-item4.json'],
            'markdown conversion, converted' => ['markdown_conversion.json'],
        ];
    }

    /**
     * normalise() is idempotent on every fixture, and keeps only allowed attributes: export_for_template()
     * normalises the stored row again, so a rule that changed a normalised value would change the page.
     *
     * @dataProvider fixtures_provider
     * @param string $name The fixture.
     */
    public function test_normalise_is_idempotent(string $name): void {
        $once = document::normalise(self::fixture($name));
        $this->assertNotEmpty($once['content']);
        $this->assertSame($once, document::normalise($once));
        $this->assertSame($once, document::normalise(document::decode(document::encode($once))), 'Through storage too.');
        $this->assertSame($once, document::normalise($once, 0, 0, false), 'The render keeps a stored row as it is.');
        $this->assert_allowed_attributes($once);
    }

    /**
     * A heading keeps level 2 to 4; any other level, or none, is stored as 2.
     */
    public function test_heading_levels(): void {
        $level = function ($attrs): int {
            $heading = ['type' => 'heading', 'content' => [self::t('h')]];
            if ($attrs !== null) {
                $heading['attrs'] = $attrs;
            }
            return document::normalise(self::doc($heading))['content'][0]['attrs']['level'];
        };
        $this->assertSame(3, $level(['level' => 3]));
        $this->assertSame(4, $level(['level' => 4]));
        $this->assertSame(2, $level(['level' => 1]));
        $this->assertSame(2, $level(['level' => 5]));
        $this->assertSame(2, $level(['level' => '3']));
        $this->assertSame(2, $level(null));
    }

    /**
     * A paragraph or heading keeps one of the four alignments, and only those.
     */
    public function test_text_alignment(): void {
        foreach (document::TEXT_ALIGNMENTS as $align) {
            $doc = document::normalise(self::doc(
                self::p('p', [], ['textAlign' => $align]),
                ['type' => 'heading', 'attrs' => ['level' => 3, 'textAlign' => $align], 'content' => [self::t('h')]]
            ));
            $this->assertSame(['textAlign' => $align], $doc['content'][0]['attrs']);
            $this->assertSame(['level' => 3, 'textAlign' => $align], $doc['content'][1]['attrs']);
        }
        foreach (['start', 'CENTER', 'center;color:red', null, 1] as $align) {
            $doc = document::normalise(self::doc(self::p('p', [], ['textAlign' => $align])));
            $this->assertArrayNotHasKey('attrs', $doc['content'][0]);
        }
    }

    /**
     * A highlight keeps a colour of the palette (stored in lower case) and loses any other.
     */
    public function test_highlight_colours(): void {
        $mark = function ($color): array {
            $doc = document::normalise(self::doc(self::p('x', [['type' => 'highlight', 'attrs' => ['color' => $color]]])));
            return $doc['content'][0]['content'][0]['marks'][0];
        };
        foreach (document::HIGHLIGHT_COLOURS as $hex) {
            $this->assertSame(['type' => 'highlight', 'attrs' => ['color' => $hex]], $mark(strtoupper($hex)));
        }
        foreach (['#123456', 'yellow', 'var(--x)', '#fff3cd;x', ['#fff3cd'], null] as $color) {
            $this->assertSame(['type' => 'highlight'], $mark($color));
        }
    }

    /**
     * A text colour keeps a palette name (stored in lower case); any other name, or none, drops the mark; inline
     * code stands alone; normalising twice changes nothing.
     */
    public function test_text_colours(): void {
        $marks = function ($color, array $more = []): array {
            $mark = ['type' => 'textColor', 'attrs' => ['color' => $color]];
            $doc = document::normalise(self::doc(self::p('x', array_merge([$mark], $more))));
            return $doc['content'][0]['content'][0]['marks'] ?? [];
        };
        foreach (document::TEXT_COLOURS as $name) {
            $expected = [['type' => 'textColor', 'attrs' => ['color' => $name]]];
            $this->assertSame($expected, $marks($name));
            $this->assertSame($expected, $marks(strtoupper($name)));
        }
        foreach (['orange', '#ff0000', 'red;x', ['red'], '', null] as $color) {
            $this->assertSame([], $marks($color), 'An unlisted colour drops the mark.');
        }
        $bare = document::normalise(self::doc(self::p('x', [['type' => 'textColor']])));
        $this->assertSame([], $bare['content'][0]['content'][0]['marks'] ?? []);
        $this->assertSame([['type' => 'code']], $marks('red', [['type' => 'code']]));
        $this->assertSame(
            [['type' => 'highlight', 'attrs' => ['color' => '#fff3cd']], ['type' => 'textColor', 'attrs' => ['color' => 'blue']]],
            $marks('blue', [['type' => 'highlight', 'attrs' => ['color' => '#fff3cd']]])
        );
        $doc = self::doc(self::p('x', [['type' => 'textColor', 'attrs' => ['color' => 'Green']], ['type' => 'bold']]));
        $once = document::normalise($doc);
        $this->assertSame($once, document::normalise($once));
    }

    /**
     * Each palette name renders as a span of its class; nested in a highlight and a link, the markup stays balanced;
     * the private-use tokens in text render no span; an unlisted name in a token never reaches a class.
     */
    public function test_text_colours_render(): void {
        $this->resetAfterTest();
        foreach (document::TEXT_COLOURS as $name) {
            $mark = ['type' => 'textColor', 'attrs' => ['color' => $name]];
            $html = $this->render(self::doc(self::p('word', [$mark])));
            $this->assertStringContainsString(
                '<span class="local-ivblocks-color local-ivblocks-color-' . $name . '">word</span>',
                $html
            );
            $this->assertStringNotContainsString('style=', $html);
        }
        $marks = [
            ['type' => 'link', 'attrs' => ['href' => 'https://moodle.org/']],
            ['type' => 'highlight', 'attrs' => ['color' => '#f8d7da']],
            ['type' => 'textColor', 'attrs' => ['color' => 'red']],
        ];
        $html = $this->render(self::doc(self::p('both', $marks)));
        $this->assertStringContainsString(
            '<a rel="noopener" href="https://moodle.org/"><mark class="local-ivblocks-mark local-ivblocks-mark-red">'
                . '<span class="local-ivblocks-color local-ivblocks-color-red">both</span></mark></a>',
            $html
        );
        $forged = $this->render(self::doc(self::p("a\u{E000}color-red\u{E001}b\u{E000}/color\u{E001}c")));
        $this->assertStringNotContainsString('local-ivblocks-color', $forged);
        $this->assertStringNotContainsString('<span', $forged);
    }

    /**
     * An opening token with a name outside the palette gives the plain colour span: balanced, and no class from
     * the captured text.
     */
    public function test_clean_inline_builds_the_colour_class_from_the_list(): void {
        $html = document::clean_inline("\u{E000}color-evil\u{E001}x\u{E000}/color\u{E001}");
        $this->assertSame('<span class="local-ivblocks-color">x</span>', $html);
        $this->assertStringNotContainsString('evil', $html);
        $this->assertSame(
            '<span class="local-ivblocks-color local-ivblocks-color-blue">x</span>',
            document::clean_inline("\u{E000}color-blue\u{E001}x\u{E000}/color\u{E001}")
        );
    }

    /**
     * A link keeps a target the purifier keeps, in the purifier's spelling, and nothing but its href.
     */
    public function test_link_targets(): void {
        $href = function (string $href): ?string {
            $link = ['type' => 'link', 'attrs' => ['href' => $href, 'target' => '_blank', 'rel' => 'opener', 'class' => 'x']];
            $marks = document::normalise(self::doc(self::p('x', [$link])))['content'][0]['content'][0]['marks'] ?? [];
            if ($marks) {
                $this->assertSame(['href'], array_keys($marks[0]['attrs']));
            }
            return $marks[0]['attrs']['href'] ?? null;
        };
        $this->assertSame('https://moodle.org/x?a=1&b=2', $href('https://moodle.org/x?a=1&b=2'));
        $this->assertSame('mailto:a@example.com', $href('mailto:a@example.com'));
        $this->assertSame('/course/view.php?id=2', $href(' /course/view.php?id=2 '), 'A relative link is kept, as it was.');
        $this->assertSame('https://a.example/%20b', $href('https://a.example/ b'));
        $this->assertNull($href('javascript:alert(1)'));
        $this->assertNull($href('JaVaScRiPt:alert(1)'));
        $this->assertNull($href('data:text/html,<script>alert(1)</script>'));
        $this->assertNull($href(''));
        $this->assertNull($href('https://a.example/' . str_repeat('a', 2048)));
    }

    /**
     * The highlight tokens in a link target never expand into a `mark` inside the href: one well-formed anchor.
     */
    public function test_link_target_cannot_forge_a_highlight_token(): void {
        $this->resetAfterTest();
        $href = "https://a.example/?q=\u{E000}mark\u{E001}x\u{E000}/mark\u{E001}";
        $link = ['type' => 'link', 'attrs' => ['href' => $href]];
        $html = $this->render(self::doc(self::p('click', [$link])));
        $this->assertSame(1, substr_count($html, '<a '));
        $this->assertStringNotContainsString('<mark', $html);
        $this->assertMatchesRegularExpression(
            '~<a rel="noopener" href="https://a\.example/\?q=markx/mark">click</a>~',
            $html
        );
        $stored = document::normalise(self::doc(self::p('click', [$link])))['content'][0]['content'][0]['marks'][0];
        $this->assertSame('https://a.example/?q=markx/mark', $stored['attrs']['href']);
    }

    /**
     * Unknown marks drop, a mark type appears once, marks follow the schema's order, and inline code stands alone.
     */
    public function test_marks_are_ordered_and_unique(): void {
        $marks = function (array $marks): array {
            return document::normalise(self::doc(self::p('x', $marks)))['content'][0]['content'][0]['marks'] ?? [];
        };
        $this->assertSame(
            [['type' => 'bold'], ['type' => 'italic'], ['type' => 'strike'], ['type' => 'underline'], ['type' => 'superscript']],
            $marks([['type' => 'superscript'], ['type' => 'underline'], ['type' => 'italic'], ['type' => 'evil'],
                ['type' => 'bold'], ['type' => 'italic'], ['type' => 'strike'], 'bold'])
        );
        $this->assertSame([['type' => 'code']], $marks([['type' => 'bold'], ['type' => 'code'], ['type' => 'subscript']]));
    }

    /**
     * Text loses control characters, the highlight tokens' private-use characters and invalid UTF-8, in text nodes
     * and plain-text attributes alike; tabs and newlines stay.
     */
    public function test_text_is_cleaned_for_storage(): void {
        $this->assertSame("a\tb\nc", document::clean_stored("a\x00\tb\x1F\nc\x7F"));
        $this->assertSame('xmarky', document::clean_stored("x\u{E000}mark\u{E001}y"));
        $this->assertSame('xcolor-redy', document::clean_stored("x\u{E000}color-red\u{E001}y"));
        $this->assertSame('é', document::clean_stored('é'));
        $this->assertSame('ab', document::clean_stored("a\xC3b"));

        $doc = document::normalise(self::doc(
            self::p("one\x01\u{E000}"),
            self::image('@@PLUGINFILE@@/a.png', ['alt' => "alt\x02", 'caption' => "cap\u{E001}"]),
            self::titled('reveal', "prompt\x03", [self::p('answer')], ['label' => "label\x04"])
        ));
        $this->assertSame('one', $doc['content'][0]['content'][0]['text']);
        $this->assertSame('alt', $doc['content'][1]['attrs']['alt']);
        $this->assertSame('cap', $doc['content'][1]['attrs']['caption']);
        $this->assertSame('prompt', $doc['content'][2]['content'][0]['content'][0]['text']);
        $this->assertSame('label', $doc['content'][2]['attrs']['label']);
        $this->assertSame([self::p('empty')], document::normalise(self::doc(self::p("\x00"), self::p('empty')))['content']);
    }

    /**
     * The characters of the emoji picker's world: a ZWJ sequence (woman technologist, medium skin), a flag, a keycap
     * and a variation-selector character.
     *
     * @return string[]
     */
    private static function emoji(): array {
        return [
            "\u{1F469}\u{1F3FD}\u{200D}\u{1F4BB}",
            "\u{1F1E7}\u{1F1F7}",
            "1\u{FE0F}\u{20E3}",
            "\u{26A0}\u{FE0F}",
        ];
    }

    /**
     * Emoji are text: normalise() keeps every byte, in a paragraph and in a callout's title, is idempotent on them,
     * and the stored JSON holds the characters themselves.
     */
    public function test_emoji_survive_normalise_and_storage(): void {
        $text = 'a ' . implode(' ', self::emoji()) . ' z';
        $source = self::doc(self::p($text), self::titled('callout', $text, [self::p($text)]));
        $once = document::normalise($source);
        $this->assertSame($text, $once['content'][0]['content'][0]['text']);
        $this->assertSame($text, $once['content'][1]['content'][0]['content'][0]['text']);
        $this->assertSame($text, $once['content'][1]['content'][1]['content'][0]['content'][0]['text']);
        $this->assertSame($once, document::normalise($once));
        $json = document::encode($once);
        foreach (self::emoji() as $emoji) {
            $this->assertStringContainsString($emoji, $json, 'Stored as the characters, not as \\u escapes.');
        }
        $this->assertSame($once, document::normalise(document::decode($json)));
    }

    /**
     * The render carries the same bytes: in a paragraph and in a callout's title.
     */
    public function test_emoji_render_byte_identical(): void {
        $this->resetAfterTest();
        $text = 'a ' . implode(' ', self::emoji()) . ' z';
        $html = $this->render(document::normalise(self::doc(self::p($text), self::titled('callout', $text, [self::p('body')]))));
        $this->assertSame(2, substr_count($html, $text), 'Once in the paragraph and once in the title.');
        $this->assertStringContainsString('<p>' . $text . '</p>', $html);
    }

    /**
     * An image keeps src, alt (capped at IMAGE_ALT_MAX), caption and wide (a real true only), as text.
     */
    public function test_image_attributes(): void {
        $attrs = function (array $attrs): array {
            return document::normalise(self::doc(self::image('@@PLUGINFILE@@/a.png', $attrs)))['content'][0]['attrs'];
        };
        $this->assertSame(
            ['src' => '@@PLUGINFILE@@/a.png', 'alt' => '', 'caption' => '', 'wide' => false],
            $attrs(['title' => 't', 'width' => 10, 'height' => 10])
        );
        $this->assertSame(str_repeat('é', document::IMAGE_ALT_MAX), $attrs(['alt' => str_repeat('é', 300)])['alt']);
        $this->assertSame('<b>Logo</b> &amp;', $attrs(['alt' => ' <b>Logo</b> &amp; '])['alt'], 'Text, trimmed, never decoded.');
        $this->assertSame(str_repeat('c', 3000), $attrs(['caption' => str_repeat('c', 3000)])['caption']);
        $this->assertTrue($attrs(['wide' => true])['wide']);
        foreach (['true', 1, 'yes', [true]] as $wide) {
            $this->assertFalse($attrs(['wide' => $wide])['wide']);
        }
    }

    /**
     * An embed keeps an allowed service with an id of its shape, and nothing else.
     */
    public function test_embed_rules(): void {
        $embed = function (array $attrs): ?array {
            return document::normalise(self::doc(['type' => 'embed', 'attrs' => $attrs]))['content'][0]['attrs'] ?? null;
        };
        $this->assertSame(
            ['service' => 'youtube', 'id' => 'dQw4w9WgXcQ', 'caption' => 'A video'],
            $embed(['service' => 'youtube', 'id' => 'dQw4w9WgXcQ', 'caption' => ' A video ', 'src' => 'https://evil.example/',
                'width' => 9])
        );
        $this->assertSame('76979871', $embed(['service' => 'vimeo', 'id' => '76979871'])['id']);
        $this->assertNull($embed(['service' => 'youtube', 'id' => 'dQw4w9WgXc']));
        $this->assertNull($embed(['service' => 'youtube', 'id' => "dQw4w9WgXcQ\n"]));
        $this->assertNull($embed(['service' => 'vimeo', 'id' => '7697987a']));
        $this->assertNull($embed(['service' => 'facebook', 'id' => '76979871']));
        $pub = '2PACX-1vTxJhs1SMd4q3t78e-n8-cwAYEVgOrEHMDl';
        $this->assertSame($pub, $embed(['service' => 'googleslides', 'id' => $pub, 'src' => 'https://evil.example/'])['id']);
        $this->assertSame($pub, $embed(['service' => 'googledocs', 'id' => $pub])['id']);
        $this->assertSame('demo/12345', $embed(['service' => 'h5p', 'id' => 'demo/12345'])['id']);
        $this->assertSame('mcqjbpqy', $embed(['service' => 'geogebra', 'id' => 'mcqjbpqy'])['id']);
        // An id of another service's shape, a pasted link in place of the id, and a newline are all dropped.
        $link = 'https://docs.google.com/presentation/d/e/' . $pub . '/pub';
        $this->assertNull($embed(['service' => 'googleslides', 'id' => $link]));
        $this->assertNull($embed(['service' => 'googleslides', 'id' => $pub . "\n"]));
        $this->assertNull($embed(['service' => 'googledocs', 'id' => 'short']));
        $this->assertNull($embed(['service' => 'h5p', 'id' => '12345']));
        $this->assertNull($embed(['service' => 'h5p', 'id' => 'evil.org/12345']));
        $this->assertNull($embed(['service' => 'h5p', 'id' => "demo/12345\n"]));
        $this->assertNull($embed(['service' => 'geogebra', 'id' => 'mcq/../x']));
        $this->assertNull($embed(['service' => 'youtube', 'id' => 'demo/12345']));
    }

    /**
     * Each service renders its own player URL, title, frame class, sandbox and allow list, from the id alone.
     */
    public function test_render_embed_services(): void {
        $pub = '2PACX-1vTxJhs1SMd4q3t78e-n8-cwAYEVgOrEHMDl';
        $cases = [
            ['googleslides', $pub, 'https://docs.google.com/presentation/d/e/' . $pub . '/embed?start=false&amp;loop=false',
                'Google Slides', 'allow-scripts allow-same-origin allow-popups', 'fullscreen', true],
            ['googledocs', $pub, 'https://docs.google.com/document/d/e/' . $pub . '/pub?embedded=true',
                'Google Docs', 'allow-scripts allow-same-origin allow-popups', null, false],
            ['h5p', 'demo/12345', 'https://demo.h5p.com/content/12345/embed', 'H5P', 'allow-scripts allow-same-origin',
                'fullscreen', true],
            ['geogebra', 'mcqjbpqy', 'https://www.geogebra.org/material/iframe/id/mcqjbpqy', 'GeoGebra',
                'allow-scripts allow-same-origin allow-popups', 'fullscreen', true],
        ];
        foreach ($cases as [$service, $id, $src, $title, $sandbox, $allow, $fullscreen]) {
            $html = $this->render(self::doc(['type' => 'embed', 'attrs' => ['service' => $service, 'id' => $id]]));
            $this->assertStringContainsString('class="local-ivblocks-embed-frame local-ivblocks-embed-' . $service . '"', $html);
            $this->assertStringContainsString('src="' . $src . '" title="' . $title . '"', $html, $service);
            $this->assertStringContainsString('sandbox="' . $sandbox . '"', $html, $service);
            $this->assertStringNotContainsString('top-navigation', $html, $service);
            if ($allow === null) {
                $this->assertStringNotContainsString(' allow="', $html, $service);
            } else {
                $this->assertStringContainsString(' allow="' . $allow . '"', $html, $service);
            }
            if ($fullscreen) {
                $this->assertStringContainsString(' allowfullscreen', $html, $service);
            } else {
                $this->assertStringNotContainsString('allowfullscreen', $html, $service);
            }
        }
    }

    /**
     * Callouts, accordions, reveals and flip cards stay at the top of the document: inside an ivBody, a list item,
     * a quote or a table cell they drop, so the nesting is one level deep.
     */
    public function test_containers_stay_at_the_top(): void {
        $containers = [
            self::titled('callout', 'c', [self::p('c')]),
            ['type' => 'accordion', 'content' => [self::titled('accordionPanel', 'a', [self::p('a')])]],
            self::titled('reveal', 'r', [self::p('r')]),
            self::titled('flipcard', 'f', [self::p('f')]),
        ];
        $top = document::normalise(self::doc(...$containers));
        $this->assertSame(document::CONTAINER_TYPES, self::types($top));

        $hosts = [
            fn(array $node): array => self::titled('callout', 'host', [$node, self::p('kept')]),
            fn(array $node): array => ['type' => 'bulletList', 'content' => [
                ['type' => 'listItem', 'content' => [self::p('kept'), $node]],
            ]],
            fn(array $node): array => ['type' => 'blockquote', 'content' => [$node, self::p('kept')]],
            fn(array $node): array => ['type' => 'table', 'content' => [['type' => 'tableRow', 'content' => [
                ['type' => 'tableCell', 'content' => [$node, self::p('kept')]],
            ]]]],
        ];
        foreach ($hosts as $host) {
            // The host alone, with a paragraph where the container was: what must be left of each.
            $alone = document::normalise(self::doc($host(self::p('kept'))));
            foreach ($containers as $container) {
                $doc = document::normalise(self::doc($host($container)));
                $needle = '"type":"' . $container['type'] . '"';
                $this->assertSame(
                    substr_count(document::encode($alone), $needle),
                    substr_count(document::encode($doc), $needle),
                    $container['type'] . ' in ' . $alone['content'][0]['type']
                );
                $this->assertStringContainsString('"kept"', document::encode($doc));
            }
        }
    }

    /**
     * What each container needs: a panel its title, a reveal its answer, a callout a title or a body, a flip card a
     * front (text or image) and a back. A reveal's label is text, capped at REVEAL_LABEL_MAX.
     */
    public function test_container_rules(): void {
        $kept = fn(array $node): array => self::types(document::normalise(self::doc($node)));
        $accordion = fn(array ...$panels): array => ['type' => 'accordion', 'attrs' => ['exclusive' => true], 'content' => $panels];

        $doc = document::normalise(self::doc($accordion(
            self::titled('accordionPanel', '', [self::p('no title')]),
            self::titled('accordionPanel', 'Empty body', [], ['open' => true])
        )));
        $this->assertSame(['exclusive' => true], $doc['content'][0]['attrs']);
        $this->assertSame([
            ['type' => 'accordionPanel', 'attrs' => ['open' => true], 'content' => [
                ['type' => 'ivTitle', 'content' => [self::t('Empty body')]],
                ['type' => 'ivBody', 'content' => [['type' => 'paragraph']]],
            ]],
        ], $doc['content'][0]['content']);
        $this->assertSame([], $kept($accordion(self::titled('accordionPanel', ' ', [self::p('b')]))));
        $this->assertSame([], $kept(['type' => 'accordion', 'content' => [self::p('not a panel')]]));

        $this->assertSame(['reveal'], $kept(self::titled('reveal', '', [self::p('answer')])));
        $this->assertSame([], $kept(self::titled('reveal', 'prompt', [['type' => 'paragraph']])));
        $label = function ($label): string {
            $doc = document::normalise(self::doc(self::titled('reveal', '', [self::p('a')], ['label' => $label])));
            return $doc['content'][0]['attrs']['label'];
        };
        $this->assertSame(str_repeat('é', document::REVEAL_LABEL_MAX), $label('  ' . str_repeat('é', 150)));
        $this->assertSame('Check & <ok>', $label('Check & <ok>'));
        $this->assertSame('', $label(['x']));

        $this->assertSame(['callout'], $kept(self::titled('callout', '', [self::p('body')])));
        $this->assertSame(['callout'], $kept(self::titled('callout', 'title', [])));
        $this->assertSame([], $kept(self::titled('callout', '', [['type' => 'paragraph']])));

        $this->assertSame(['flipcard'], $kept(self::titled('flipcard', 'front', [self::p('back')])));
        $this->assertSame([], $kept(self::titled('flipcard', '', [self::p('back')])));
        $this->assertSame([], $kept(self::titled('flipcard', 'front', [])));
        $front = self::titled('flipcard', '', [self::p('back')]);
        array_splice($front['content'], 1, 0, [self::image('@@PLUGINFILE@@/f.png', ['alt' => 'F'])]);
        $this->assertSame(['flipcard'], $kept($front), 'An image is a front.');
        $front['content'][1]['attrs']['src'] = 'https://evil.example/f.png';
        $this->assertSame([], $kept($front), 'An image that is not the item\'s is no front.');
        $reveal = document::normalise(self::doc(self::titled('reveal', 'q', [self::image('@@PLUGINFILE@@/i.png'), self::p('a')])));
        $this->assertSame(
            ['ivTitle', 'ivBody'],
            array_column($reveal['content'][0]['content'], 'type'),
            'Only a flip card has an image between its title and body; in a body, an image is a block.'
        );
    }

    /**
     * Empty paragraphs and headings drop where blocks are counted (document, ivBody, quote), and stay where a list
     * item or a cell needs them.
     */
    public function test_blank_blocks(): void {
        $blank = [
            ['type' => 'paragraph'],
            self::p('   '),
            ['type' => 'paragraph', 'content' => [['type' => 'hardBreak']]],
            ['type' => 'heading', 'attrs' => ['level' => 2]],
        ];
        $this->assertSame(['paragraph'], self::types(document::normalise(self::doc(...array_merge($blank, [self::p('x')])))));
        $doc = document::normalise(self::doc(
            self::titled('callout', 't', array_merge($blank, [self::p('x')])),
            ['type' => 'blockquote', 'content' => array_merge($blank, [self::p('q')])],
            ['type' => 'blockquote', 'content' => $blank]
        ));
        $this->assertSame([self::p('x')], $doc['content'][0]['content'][1]['content']);
        $this->assertSame([['type' => 'blockquote', 'content' => [self::p('q')]]], array_slice($doc['content'], 1));

        $cell = document::normalise(self::doc(['type' => 'table', 'content' => [['type' => 'tableRow', 'content' => [
            ['type' => 'tableCell', 'content' => [['type' => 'paragraph'], self::p('c')]],
        ]]]]));
        $this->assertSame([['type' => 'paragraph'], self::p('c')], $cell['content'][0]['content'][0]['content'][0]['content']);
        $this->assertSame([], document::normalise(self::doc(...$blank))['content']);
        $this->assertTrue(document::is_empty(document::normalise(self::doc(...$blank))));
    }

    /**
     * A document keeps MAX_BLOCKS blocks, counting the blocks of an ivBody and of a quote; a table or a list counts once.
     */
    public function test_block_cap(): void {
        $paragraphs = array_fill(0, document::MAX_BLOCKS + 10, self::p('p'));
        $this->assertCount(document::MAX_BLOCKS, document::normalise(self::doc(...$paragraphs))['content']);

        $body = array_fill(0, document::CONTAINER_MAX_BLOCKS, self::p('b'));
        $doc = document::normalise(self::doc(self::titled('callout', 't', $body), ...$paragraphs));
        $this->assertCount(
            document::MAX_BLOCKS - document::CONTAINER_MAX_BLOCKS,
            $doc['content'],
            'The callout and its 50 blocks count 51.'
        );

        $quote = ['type' => 'blockquote', 'content' => $body];
        $this->assertCount(
            document::MAX_BLOCKS - document::CONTAINER_MAX_BLOCKS,
            document::normalise(self::doc($quote, ...$paragraphs))['content']
        );

        $table = self::table(array_fill(0, document::TABLE_MAX_ROWS, array_fill(0, document::TABLE_MAX_COLS, 'c')));
        $this->assertCount(document::MAX_BLOCKS, document::normalise(self::doc($table, ...$paragraphs))['content']);
        $list = self::items('bulletList', array_fill(0, 100, 'i'));
        $this->assertCount(document::MAX_BLOCKS, document::normalise(self::doc($list, ...$paragraphs))['content']);

        $frontless = self::titled('flipcard', '', $body);
        $this->assertCount(
            document::MAX_BLOCKS,
            document::normalise(self::doc($frontless, ...$paragraphs))['content'],
            'A container that drops gives back the blocks its body counted.'
        );
    }

    /**
     * An ivBody, a quote, a list item and a table cell keep CONTAINER_MAX_BLOCKS blocks each.
     */
    public function test_container_cap(): void {
        $many = array_fill(0, document::CONTAINER_MAX_BLOCKS + 10, self::p('x'));
        $doc = document::normalise(self::doc(
            self::titled('reveal', 'q', $many),
            ['type' => 'blockquote', 'content' => $many],
            ['type' => 'bulletList', 'content' => [['type' => 'listItem', 'content' => $many]]],
            ['type' => 'table', 'content' => [['type' => 'tableRow', 'content' => [['type' => 'tableCell', 'content' => $many]]]]]
        ));
        $this->assertCount(document::CONTAINER_MAX_BLOCKS, $doc['content'][0]['content'][1]['content']);
        $this->assertCount(document::CONTAINER_MAX_BLOCKS, $doc['content'][1]['content']);
        $this->assertCount(document::CONTAINER_MAX_BLOCKS, $doc['content'][2]['content'][0]['content']);
        $this->assertCount(document::CONTAINER_MAX_BLOCKS, $doc['content'][3]['content'][0]['content'][0]['content']);
    }

    /**
     * An accordion keeps ACCORDION_MAX_PANELS panels.
     */
    public function test_accordion_panel_cap(): void {
        $panels = array_fill(0, document::ACCORDION_MAX_PANELS + 5, self::titled('accordionPanel', 'p', [self::p('b')]));
        $doc = document::normalise(self::doc(['type' => 'accordion', 'content' => $panels]));
        $this->assertCount(document::ACCORDION_MAX_PANELS, $doc['content'][0]['content']);
    }

    /**
     * A run of flip cards keeps FLIPCARD_RUN_MAX cards; another block between two runs starts the count again, and a
     * card that drops does not count.
     */
    public function test_flipcard_run_cap(): void {
        $card = self::titled('flipcard', 'f', [self::p('b')]);
        $count = fn(array $blocks): array => array_count_values(self::types(document::normalise(self::doc(...$blocks))));
        $this->assertSame(['flipcard' => document::FLIPCARD_RUN_MAX], $count(array_fill(0, document::FLIPCARD_RUN_MAX + 5, $card)));

        $split = array_merge(array_fill(0, document::FLIPCARD_RUN_MAX, $card), [self::p('between')], array_fill(0, 5, $card));
        $this->assertSame(['flipcard' => document::FLIPCARD_RUN_MAX + 5, 'paragraph' => 1], $count($split));

        $dropped = array_merge([self::titled('flipcard', 'no back', [])], array_fill(0, document::FLIPCARD_RUN_MAX, $card));
        $this->assertSame(['flipcard' => document::FLIPCARD_RUN_MAX], $count($dropped));
    }

    /**
     * A table keeps TABLE_MAX_ROWS rows of TABLE_MAX_COLS columns, a cell counting its colspan; spans are clipped to
     * the room left, rows without cells drop, and so does a table without rows.
     */
    public function test_table_cap(): void {
        $doc = document::normalise(self::doc(self::table(array_fill(0, 60, array_fill(0, 20, 'c')), true)));
        $rows = $doc['content'][0]['content'];
        $this->assertCount(document::TABLE_MAX_ROWS, $rows);
        $this->assertCount(document::TABLE_MAX_COLS, $rows[0]['content']);
        $this->assertSame('tableHeader', $rows[0]['content'][0]['type']);

        $cell = fn(array $attrs): array => ['type' => 'tableCell', 'attrs' => $attrs, 'content' => [self::p('c')]];
        $doc = document::normalise(self::doc(['type' => 'table', 'content' => [
            ['type' => 'tableRow', 'content' => [
                $cell(['colspan' => 5]),
                $cell(['colspan' => 5]),
                $cell(['colspan' => 5]),
                $cell([]),
            ]],
            ['type' => 'tableRow', 'content' => []],
            ['type' => 'tableRow', 'content' => [$cell(['rowspan' => 80, 'colspan' => 0, 'colwidth' => [99], 'align' => 'left'])]],
            self::p('not a row'),
        ]]));
        $rows = $doc['content'][0]['content'];
        $this->assertCount(2, $rows);
        $this->assertSame([['colspan' => 5], ['colspan' => 5], ['colspan' => 2]], array_column($rows[0]['content'], 'attrs'));
        $this->assertSame(['rowspan' => document::TABLE_MAX_ROWS - 1], $rows[1]['content'][0]['attrs']);

        $empty = document::normalise(self::doc(['type' => 'table', 'content' => [['type' => 'tableRow']]]));
        $this->assertSame([], $empty['content']);
    }

    /**
     * Lists nest LIST_MAX_DEPTH deep, whatever their kinds, and keep LIST_MAX_ITEMS items a level; an item with
     * nothing in it drops, one that does not start with a paragraph gets an empty one.
     */
    public function test_list_caps(): void {
        $deep = self::items('bulletList', ['l4']);
        foreach (['l3' => 'orderedList', 'l2' => 'bulletList', 'l1' => 'orderedList'] as $text => $type) {
            $deep = self::items($type, [[$text, $deep]]);
        }
        $doc = document::normalise(self::doc($deep));
        $l3 = $doc['content'][0]['content'][0]['content'][1]['content'][0]['content'][1]['content'][0];
        $this->assertSame([self::p('l3')], $l3['content'], 'The fourth level drops.');

        $items = document::normalise(self::doc(self::items('orderedList', array_fill(0, document::LIST_MAX_ITEMS + 50, 'i'))));
        $this->assertCount(document::LIST_MAX_ITEMS, $items['content'][0]['content']);

        $this->assertSame([], document::normalise(self::doc(['type' => 'bulletList', 'content' => [
            ['type' => 'listItem', 'content' => [['type' => 'paragraph']]],
            ['type' => 'listItem'],
            self::p('not an item'),
        ]]))['content']);

        $doc = document::normalise(self::doc(['type' => 'bulletList', 'content' => [
            ['type' => 'listItem', 'content' => [self::items('bulletList', ['nested'])]],
        ]]));
        $this->assertSame(['paragraph', 'bulletList'], array_column($doc['content'][0]['content'][0]['content'], 'type'));
    }

    /**
     * A document keeps MAX_NODES nodes in all, whatever shape spends them, and normalises to itself at the cap.
     */
    public function test_node_cap(): void {
        $texts = [];
        for ($i = 0; $i < document::MAX_NODES + 10; $i++) {
            $texts[] = self::t('t', $i % 2 ? [['type' => 'bold']] : []);
        }
        $doc = document::normalise(self::doc(['type' => 'paragraph', 'content' => $texts]));
        $this->assertCount(document::MAX_NODES - 1, $doc['content'][0]['content'], 'The paragraph is one of the nodes.');
        $this->assertSame($doc, document::normalise($doc));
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
     * An image survives only when its file exists in the item's own area and is an image type, wherever it sits:
     * at the top, in an ivBody, a list item, a table cell or on a flip card's front.
     */
    public function test_image_must_be_an_own_image_file(): void {
        $this->resetAfterTest();
        $contextid = (int) \context_system::instance()->id;
        $this->store($contextid, 'a b.png');
        $this->store($contextid, 'v1..final.png');
        $this->store($contextid, 'icon.svg');
        $this->store($contextid, 'other.png', 8);

        $placements = [
            fn(array $image): array => $image,
            fn(array $image): array => self::titled('callout', 'c', [$image]),
            fn(array $image): array => ['type' => 'bulletList', 'content' => [
                ['type' => 'listItem', 'content' => [self::p('i'), $image]],
            ]],
            fn(array $image): array => ['type' => 'table', 'content' => [['type' => 'tableRow', 'content' => [
                ['type' => 'tableCell', 'content' => [$image]],
            ]]]],
            function (array $image): array {
                $card = self::titled('flipcard', 'front', [self::p('back')]);
                array_splice($card['content'], 1, 0, [$image]);
                return $card;
            },
        ];
        foreach ($placements as $place) {
            $kept = fn(string $url): bool => document::referenced_files(
                document::normalise(self::doc($place(self::image($url))), $contextid, 7)
            ) !== [];
            $this->assertTrue($kept('@@PLUGINFILE@@/a%20b.png'));
            $this->assertTrue($kept('@@PLUGINFILE@@/v1..final.png'), 'Dots inside a name are not a path segment.');
            $this->assertFalse($kept('@@PLUGINFILE@@/icon.svg'), 'An SVG is not an allowed image type.');
            $this->assertFalse($kept('@@PLUGINFILE@@/other.png'), 'A file of another item is not this item\'s.');
            $this->assertFalse($kept('@@PLUGINFILE@@/missing.png'));
            $this->assertFalse($kept('@@PLUGINFILE@@/../a b.png'));
        }
        $structural = fn(string $url): bool => !document::is_empty(document::normalise(self::doc(self::image($url))));
        $this->assertTrue($structural('@@PLUGINFILE@@/missing.png'), 'Without a context, the check is structural.');
        $this->assertFalse($structural('https://example.com/a.png'));
        $this->assertFalse($structural('javascript:alert(1)'));
        $this->assertFalse($structural('@@PLUGINFILE@@/'));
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

        $kept = fn(string $name): bool => !document::is_empty(
            document::normalise(self::doc(self::image('@@PLUGINFILE@@/' . $name)), $contextid, 7)
        );
        $this->assertTrue($kept('copied.png'), 'A copy of the same type is kept: the reference is what drops.');
        $this->assertFalse($kept('linked.png'));
    }

    /**
     * Pruning deletes the files of the item's area the document does not name, nested images included, and nothing
     * else.
     */
    public function test_prune_files(): void {
        $this->resetAfterTest();
        $contextid = (int) \context_system::instance()->id;
        foreach (['top.png', 'body.png', 'cell.png', 'front.png', 'orphan.png'] as $name) {
            $this->store($contextid, $name);
        }
        $this->store($contextid, 'orphan.png', 8);
        $card = self::titled('flipcard', '', [self::p('back')]);
        array_splice($card['content'], 1, 0, [self::image('@@PLUGINFILE@@/front.png')]);
        $doc = document::normalise(self::doc(
            self::image('@@PLUGINFILE@@/top.png'),
            self::titled('reveal', 'q', [self::image('@@PLUGINFILE@@/body.png')]),
            ['type' => 'table', 'content' => [['type' => 'tableRow', 'content' => [
                ['type' => 'tableCell', 'content' => [self::image('@@PLUGINFILE@@/cell.png')]],
            ]]]],
            $card
        ), $contextid, 7);

        $this->assertSame(['/top.png', '/body.png', '/cell.png', '/front.png'], document::referenced_files($doc));
        $this->assertSame(1, document::prune_files($doc, $contextid, 7));

        $fs = get_file_storage();
        foreach (['top.png', 'body.png', 'cell.png', 'front.png'] as $name) {
            $this->assertTrue($fs->file_exists($contextid, document::COMPONENT, document::FILEAREA, 7, '/', $name), $name);
        }
        $this->assertFalse($fs->file_exists($contextid, document::COMPONENT, document::FILEAREA, 7, '/', 'orphan.png'));
        $this->assertTrue(
            $fs->file_exists($contextid, document::COMPONENT, document::FILEAREA, 8, '/', 'orphan.png'),
            'Another item\'s area is never touched.'
        );
    }

    /**
     * Paragraphs and headings render their alignment as a class of their own, headings one size down as before, text
     * escaped and every mark as its element; a highlight is a `mark` with its colour's class.
     */
    public function test_render_text_blocks(): void {
        $html = $this->render(self::doc(
            self::p('Centred', [], ['textAlign' => 'center']),
            ['type' => 'heading', 'attrs' => ['level' => 3, 'textAlign' => 'justify'], 'content' => [self::t('Title')]],
            ['type' => 'heading', 'attrs' => ['level' => 2], 'content' => [self::t('Plain')]],
            ['type' => 'paragraph', 'content' => [
                self::t('<b>x</b> & "q" '),
                self::t('b', [['type' => 'bold']]),
                self::t('i', [['type' => 'italic']]),
                self::t('u', [['type' => 'underline']]),
                self::t('s', [['type' => 'strike']]),
                self::t('c', [['type' => 'code']]),
                self::t('2', [['type' => 'subscript']]),
                self::t('3', [['type' => 'superscript']]),
                ['type' => 'hardBreak'],
                self::t('hl', [['type' => 'highlight']]),
                self::t('green', [['type' => 'bold'], ['type' => 'highlight', 'attrs' => ['color' => '#d1e7dd']]]),
            ]]
        ));
        $this->assertStringContainsString('<p class="local-ivblocks-align-center">Centred</p>', $html);
        $this->assertStringContainsString('<h3 class="h5 local-ivblocks-align-justify">Title</h3>', $html);
        $this->assertStringContainsString('<h2 class="h4">Plain</h2>', $html);
        $this->assertStringContainsString(
            '<p>&lt;b&gt;x&lt;/b&gt; &amp; "q" <strong>b</strong><em>i</em><u>u</u><s>s</s><code>c</code><sub>2</sub>'
                . '<sup>3</sup><br />'
                . '<mark class="local-ivblocks-mark">hl</mark>'
                . '<strong><mark class="local-ivblocks-mark local-ivblocks-mark-green">green</mark></strong></p>',
            $html
        );
    }

    /**
     * The render cleans the inline markup again: a row written without the form, with a script link and forged
     * highlight tokens, reaches the page without either; a kept link carries rel="noopener" and no target.
     */
    public function test_render_is_cleaned(): void {
        $html = $this->render(self::doc(['type' => 'paragraph', 'content' => [
            self::t('bad', [['type' => 'link', 'attrs' => ['href' => 'javascript:alert(1)']]]),
            self::t('data', [['type' => 'link', 'attrs' => ['href' => 'data:text/html,x']]]),
            self::t("forged\u{E000}mark-red\u{E001}x\u{E000}/mark\u{E001}"),
            self::t('good', [['type' => 'link', 'attrs' => ['href' => 'https://moodle.org/', 'target' => '_blank']]]),
        ]]));
        $this->assertStringContainsString(
            '<p><a>bad</a><a>data</a>forgedmark-redx/mark<a rel="noopener" href="https://moodle.org/">good</a></p>',
            $html
        );
        foreach (['javascript:', 'data:', 'target=', 'local-ivblocks-mark-red'] as $needle) {
            $this->assertStringNotContainsString($needle, $html);
        }
    }

    /**
     * Lists render their items' blocks, an ordered list its start, and nested lists of either kind inside their item.
     */
    public function test_render_lists(): void {
        $nested = self::items('bulletList', ['nested']);
        $html = $this->render(self::doc(self::items('orderedList', [['one', $nested], 'two'], ['start' => 3])));
        $this->assertStringContainsString(
            '<ol class="local-ivblocks-list" start="3"><li><p>one</p><ul class="local-ivblocks-list"><li><p>nested</p></li></ul>'
                . '</li>'
                . '<li><p>two</p></li></ol>',
            $html
        );
    }

    /**
     * A first row of header cells becomes the table's head; other header cells head their row; spans and the blocks
     * of a cell render.
     */
    public function test_render_tables(): void {
        $table = self::table([['H1', 'H2'], ['a', 'b']], true);
        $table['content'][1]['content'][0]['type'] = 'tableHeader';
        $table['content'][1]['content'][1] = ['type' => 'tableCell', 'attrs' => ['colspan' => 2, 'rowspan' => 3],
            'content' => [self::items('bulletList', ['in a cell'])]];
        $html = $this->render(self::doc($table, self::table([['x']])));
        $this->assertStringContainsString(
            '<table class="table table-bordered table-sm"><thead><tr><th scope="col"><p>H1</p></th><th scope="col"><p>H2</p></th>'
                . '</tr>'
                . '</thead><tbody><tr><th scope="row"><p>a</p></th><td colspan="2" rowspan="3"><ul class="local-ivblocks-list">'
                . '<li><p>in a cell</p></li></ul></td></tr></tbody></table>',
            $html
        );
        $this->assertStringContainsString(
            '<table class="table table-bordered table-sm"><tbody><tr><td><p>x</p></td></tr></tbody>',
            $html
        );
    }

    /**
     * An image is served from the item's area, its alternative text falling back to its caption, the caption escaped
     * and a wide image marked; a quote holds its blocks and a rule is a delimiter.
     */
    public function test_render_images_quotes_and_rules(): void {
        $html = $this->render(self::doc(
            self::image('@@PLUGINFILE@@/a.png', ['alt' => 'Logo & "x"', 'caption' => 'Cap <i>it</i>', 'wide' => true]),
            self::image('@@PLUGINFILE@@/b.png', ['caption' => 'The caption']),
            ['type' => 'blockquote', 'content' => [self::p('Quoted'), self::p('— Someone')]],
            ['type' => 'horizontalRule']
        ));
        $this->assertMatchesRegularExpression(
            '~<figure class="local-ivblocks-figure local-ivblocks-stretched"><img src="[^"]*/pluginfile\.php/1/'
                . 'mod_flexbook/content/7/a\.png" alt="Logo &amp; &quot;x&quot;" class="img-fluid">'
                . '<figcaption class="text-muted small mt-1">Cap &lt;i&gt;it&lt;/i&gt;</figcaption></figure>~',
            $html
        );
        $this->assertStringContainsString('alt="The caption" class="img-fluid">', $html);
        $this->assertStringContainsString('<figure class="local-ivblocks-figure"><img', $html);
        $this->assertStringContainsString(
            '<blockquote class="local-ivblocks-quote blockquote"><p>Quoted</p><p>— Someone</p></blockquote>'
                . '<hr class="local-ivblocks-delimiter">',
            $html
        );
    }

    /**
     * The player URL is built from the stored service and id, and the frame is named by the caption or the service.
     */
    public function test_render_embeds(): void {
        $html = $this->render(self::doc(
            ['type' => 'embed', 'attrs' => ['service' => 'vimeo', 'id' => '76979871', 'src' => 'https://evil.example/frame']],
            ['type' => 'embed', 'attrs' => ['service' => 'youtube', 'id' => 'dQw4w9WgXcQ', 'caption' => 'A <b>video</b>']]
        ));
        $this->assertStringContainsString(
            'src="https://player.vimeo.com/video/76979871?title=0&amp;byline=0" title="Vimeo"',
            $html
        );
        $this->assertStringContainsString(
            'src="https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ" title="A &lt;b&gt;video&lt;/b&gt;"',
            $html
        );
        $this->assertStringContainsString(
            '<figcaption class="text-muted small mt-1">A &lt;b&gt;video&lt;/b&gt;</figcaption>',
            $html
        );
        $this->assertStringNotContainsString('evil.example', $html);
    }

    /**
     * A callout keeps the warning's markup, its title escaped and shown only with text, its body made of blocks.
     */
    public function test_render_callouts(): void {
        $html = $this->render(self::doc(
            self::titled('callout', 'Note <b>this</b>', [self::p('First'), self::items('bulletList', ['point'])]),
            self::titled('callout', '', [self::p('No title')])
        ));
        $this->assertStringContainsString(
            '<div class="local-ivblocks-warning alert alert-warning" role="note"><p class="local-ivblocks-warning-title mb-1">'
                . 'Note &lt;b&gt;this&lt;/b&gt;</p><div class="local-ivblocks-warning-body"><p>First</p>'
                . '<ul class="local-ivblocks-list"><li><p>point</p></li></ul></div></div>',
            $html
        );
        $this->assertStringContainsString(
            '<div class="local-ivblocks-warning alert alert-warning" role="note"><div class="local-ivblocks-warning-body">'
                . '<p>No title</p>',
            $html
        );
    }

    /**
     * The tones: each listed one is kept (the default is not stored), an unknown or non-string one is the default, the
     * case is folded, and the result is idempotent.
     */
    public function test_callout_tone_normalisation(): void {
        $tone = function ($value, ?array $extra = null): ?string {
            $attrs = $extra ?? ['tone' => $value];
            $out = document::normalise(self::doc(self::titled('callout', 't', [self::p('b')], $attrs)));
            $this->assertSame($out, document::normalise($out), 'Idempotent.');
            return $out['content'][0]['attrs']['tone'] ?? null;
        };
        $this->assertSame(['info', 'success', 'warning', 'danger', 'neutral'], document::CALLOUT_TONES);
        foreach (['info', 'success', 'danger', 'neutral'] as $name) {
            $this->assertSame($name, $tone($name), $name);
        }
        $this->assertNull($tone('warning'), 'The default is not stored.');
        $this->assertSame('info', $tone('  INFO '));
        foreach (['purple', '', 'alert-danger', 'danger"', 5, ['info'], null, true] as $bad) {
            $this->assertNull($tone($bad), 'An unknown tone is the default: ' . json_encode($bad));
        }
        $this->assertNull($tone(null, []), 'No attributes at all.');
    }

    /**
     * The emoji is cut to its first grapheme cluster and kept only when that is a picture, a flag or a keycap.
     */
    public function test_callout_emoji_normalisation(): void {
        $emoji = function ($value): string {
            $out = document::normalise(self::doc(self::titled('callout', 't', [self::p('b')], ['emoji' => $value])));
            $this->assertSame($out, document::normalise($out), 'Idempotent.');
            return $out['content'][0]['attrs']['emoji'] ?? '';
        };
        $family = "\u{1F469}\u{200D}\u{1F469}\u{200D}\u{1F467}\u{200D}\u{1F466}";
        $this->assertSame("\u{1F4A1}", $emoji("\u{1F4A1}"));
        $this->assertSame($family, $emoji($family), 'A ZWJ sequence stays whole.');
        $this->assertSame("\u{1F469}\u{1F3FD}\u{200D}\u{1F4BB}", $emoji("\u{1F469}\u{1F3FD}\u{200D}\u{1F4BB}"));
        $this->assertSame("\u{1F1E7}\u{1F1F7}", $emoji("\u{1F1E7}\u{1F1F7}"), 'A flag.');
        $this->assertSame("1\u{FE0F}\u{20E3}", $emoji("1\u{FE0F}\u{20E3}"), 'A keycap.');
        $this->assertSame("\u{26A0}\u{FE0F}", $emoji("\u{26A0}\u{FE0F}"));
        $this->assertSame("\u{1F4A1}", $emoji(" \u{1F4A1}x"), '"bulb then x" is the bulb.');
        $this->assertSame("\u{1F4A1}", $emoji("\u{1F4A1}\u{1F525}"), 'Two emoji: the first.');
        foreach (['ab', 'a', '1', '#', '?', ' ', '', "x\u{1F4A1}", "\u{1F1E7}", 5, null, ['a'], true] as $bad) {
            $this->assertSame('', $emoji($bad), 'Not an emoji: ' . json_encode($bad));
        }
        // 40 bytes of plain text, and a cluster that never ends: refused whole, not cut.
        $this->assertSame('', $emoji(str_repeat('a', 40)));
        $this->assertSame('', $emoji("\u{1F4A1}" . str_repeat("\u{0301}", 40)));
        $this->assertSame("\u{1F4A1}", $emoji("\u{1F4A1}\u{0}"), 'A control character is removed first.');
    }

    /**
     * Each tone draws with its alert class, and the warning with the class it always had.
     */
    public function test_render_callout_tones(): void {
        $expected = [
            'info' => 'local-ivblocks-callout local-ivblocks-callout-info alert alert-info',
            'success' => 'local-ivblocks-callout local-ivblocks-callout-success alert alert-success',
            'warning' => 'local-ivblocks-warning alert alert-warning',
            'danger' => 'local-ivblocks-callout local-ivblocks-callout-danger alert alert-danger',
            'neutral' => 'local-ivblocks-callout local-ivblocks-callout-neutral alert alert-secondary',
        ];
        foreach ($expected as $tone => $classes) {
            $html = $this->render(document::normalise(self::doc(
                self::titled('callout', 'T', [self::p('b')], ['tone' => $tone])
            )));
            $this->assertStringContainsString(
                '<div class="' . $classes . '" role="note"><p class="local-ivblocks-warning-title',
                $html
            );
        }
        $html = $this->render(self::doc(self::titled('callout', 'T', [self::p('b')], ['tone' => 'x" onclick="y'])));
        $this->assertStringContainsString('<div class="local-ivblocks-warning alert alert-warning" role="note">', $html);
        $this->assertStringNotContainsString('onclick', $html);
    }

    /**
     * The emoji is hidden from assistive technology, sits before the title, and is escaped; with no emoji there is
     * no span.
     */
    public function test_render_callout_emoji(): void {
        $with = $this->render(document::normalise(self::doc(
            self::titled('callout', 'Title', [self::p('b')], ['emoji' => "\u{1F4A1}", 'tone' => 'info'])
        )));
        $this->assertStringContainsString(
            '<div class="local-ivblocks-callout-head"><span class="local-ivblocks-callout-emoji" aria-hidden="true">'
                . "\u{1F4A1}" . '</span><p class="local-ivblocks-warning-title mb-1">Title</p></div>',
            $with
        );
        $untitled = $this->render(document::normalise(self::doc(
            self::titled('callout', '', [self::p('b')], ['emoji' => "\u{1F4A1}"])
        )));
        $this->assertStringContainsString('aria-hidden="true">' . "\u{1F4A1}" . '</span></div>', $untitled);
        // A row that bypassed normalise() still escapes what it draws: render() normalises, and so keeps no markup.
        $forged = $this->render(self::doc(self::titled('callout', 'T', [self::p('b')], ['emoji' => '<b>x</b>'])));
        $this->assertStringNotContainsString('callout-emoji', $forged);
        $this->assertStringNotContainsString('<b>x', $forged);
        $none = $this->render(self::doc(self::titled('callout', 'T', [self::p('b')])));
        $this->assertStringNotContainsString('callout-emoji', $none);
        $this->assertStringNotContainsString('callout-head', $none);
    }

    /**
     * A button card.
     *
     * @param array $attrs Its attributes.
     * @return array The block.
     */
    private static function button(array $attrs): array {
        return ['type' => 'button', 'attrs' => $attrs];
    }

    /**
     * The text of a button is cleaned, trimmed and cut to BUTTON_TEXT_MAX characters (a label can be cut), and the
     * result normalises to itself, also when the cut leaves a space at its end.
     */
    public function test_button_text_normalisation(): void {
        $text = function ($value): ?string {
            $out = document::normalise(self::doc(self::button(['text' => $value, 'url' => 'https://a.example/'])));
            $this->assertSame($out, document::normalise($out), 'Idempotent.');
            return $out['content'][0]['attrs']['text'] ?? null;
        };
        $this->assertSame(100, document::BUTTON_TEXT_MAX);
        $this->assertSame('Enroll now', $text('  Enroll now '));
        $this->assertSame(str_repeat('a', 100), $text(str_repeat('a', 100)), 'Exactly the cap stays whole.');
        $this->assertSame(str_repeat('a', 100), $text(str_repeat('a', 101)), 'Over the cap it is cut, not dropped.');
        $this->assertSame(str_repeat("\u{E9}", 100), $text(str_repeat("\u{E9}", 100) . 'x'), 'Characters, not bytes.');
        $this->assertSame(str_repeat('a', 99), $text(str_repeat('a', 99) . '   b'), 'A cut inside spaces leaves none at the end.');
        $this->assertSame('ab', $text("a\x01b\u{E000}"), 'Control characters and the highlight tokens go.');
        $this->assertSame('1', $text(1));
        foreach (['', '   ', "\x01", null, [], true, ['a']] as $empty) {
            $this->assertNull($text($empty), 'Nothing to show: ' . json_encode($empty));
        }
    }

    /**
     * A button without a text or without a usable target is dropped, and the target is a link mark's href exactly: the
     * purifier's schemes and spelling, relative links, at most 2048 characters.
     */
    public function test_button_url_is_the_link_rule(): void {
        $this->resetAfterTest();
        $mark = function (string $href): ?string {
            $link = ['type' => 'link', 'attrs' => ['href' => $href]];
            $marks = document::normalise(self::doc(self::p('x', [$link])))['content'][0]['content'][0]['marks'] ?? [];
            return $marks[0]['attrs']['href'] ?? null;
        };
        $url = function ($value, string $text = 'Go'): ?string {
            $out = document::normalise(self::doc(self::button(['text' => $text, 'url' => $value])));
            $this->assertSame($out, document::normalise($out), 'Idempotent.');
            return $out['content'][0]['attrs']['url'] ?? null;
        };
        $targets = [
            'https://moodle.org/x?a=1&b=2', 'mailto:a@example.com', ' /course/view.php?id=2 ', 'https://a.example/ b',
            'course/view.php', '#top', 'javascript:alert(1)', 'JaVaScRiPt:alert(1)', " java\tscript:alert(1)",
            'data:text/html,<script>alert(1)</script>', 'vbscript:x', '', '   ', 'https://a.example/' . str_repeat('a', 2048),
        ];
        foreach ($targets as $href) {
            $this->assertSame($mark($href), $url($href), 'Same as a link mark: ' . $href);
        }
        $this->assertSame('mailto:a@example.com', $url('mailto:a@example.com'));
        $this->assertSame('/course/view.php?id=2', $url('/course/view.php?id=2'));
        foreach (['javascript:alert(1)', 'data:text/html;base64,PHNjcmlwdD4=', '', null, ['https://a.example/']] as $bad) {
            $this->assertNull($url($bad), 'Dropped: ' . json_encode($bad));
        }
        $dropped = fn(array $attrs): array => document::normalise(self::doc(self::button($attrs)))['content'];
        $this->assertSame([], $dropped(['text' => '', 'url' => 'https://a.example/']));
        $this->assertSame([], $dropped(['text' => 'Go', 'url' => '']));
        $this->assertSame([], $dropped([]));
        $this->assertSame([], $dropped(['text' => 'Go']));
    }

    /**
     * A button keeps its three attributes and nothing else; the alignment is left or centre, and only the centre is stored.
     */
    public function test_button_alignment_and_attributes(): void {
        $attrs = function ($align, array $extra = []): array {
            $out = document::normalise(self::doc(self::button(
                ['text' => 'Go', 'url' => 'https://a.example/', 'align' => $align] + $extra
            )));
            $this->assertSame($out, document::normalise($out), 'Idempotent.');
            return $out['content'][0]['attrs'];
        };
        $this->assertSame(['left', 'center'], document::BUTTON_ALIGNMENTS);
        $this->assertSame(['text' => 'Go', 'url' => 'https://a.example/', 'align' => 'center'], $attrs('center'));
        $this->assertSame(['text' => 'Go', 'url' => 'https://a.example/'], $attrs('left'), 'The default is not stored.');
        foreach (['right', 'CENTER', '', 'justify', null, 1, ['center'], true] as $bad) {
            $this->assertSame(['text' => 'Go', 'url' => 'https://a.example/'], $attrs($bad), json_encode($bad));
        }
        $this->assertSame(
            ['text' => 'Go', 'url' => 'https://a.example/'],
            $attrs('left', ['class' => 'x', 'target' => '_blank', 'rel' => 'opener', 'onclick' => 'y']),
            'Only text, url and align are kept.'
        );
    }

    /**
     * A button sits where blocks sit (the document, a container's body, a quote, a list item's blocks and a cell), is
     * not blank, and counts as one block.
     */
    public function test_button_is_a_block(): void {
        $this->resetAfterTest();
        $button = self::button(['text' => 'Go', 'url' => 'https://a.example/']);
        $this->assertContains('button', document::BLOCK_TYPES);
        $doc = document::normalise(self::doc(
            $button,
            self::titled('callout', 't', [$button]),
            ['type' => 'blockquote', 'content' => [$button]],
            ['type' => 'table', 'content' => [['type' => 'tableRow', 'content' => [
                ['type' => 'tableCell', 'content' => [$button]],
            ]]]]
        ));
        $this->assertSame(['button', 'callout', 'blockquote', 'table'], array_column($doc['content'], 'type'));
        $this->assertSame('button', $doc['content'][1]['content'][1]['content'][0]['type']);
        $this->assertSame('button', $doc['content'][2]['content'][0]['type']);
        $this->assertSame('button', $doc['content'][3]['content'][0]['content'][0]['content'][0]['type']);
    }

    /**
     * The button renders as the theme's primary button in a paragraph, its text and target escaped, with no target
     * attribute and rel="noopener"; the alignment is a class.
     */
    public function test_render_button(): void {
        $this->resetAfterTest();
        $html = $this->render(document::normalise(self::doc(self::button(['text' => 'Enroll', 'url' => 'https://a.example/x']))));
        $this->assertStringContainsString(
            '<p class="local-ivblocks-button local-ivblocks-align-left"><a class="btn btn-primary" '
                . 'href="https://a.example/x" rel="noopener">Enroll</a></p>',
            $html
        );
        $centred = $this->render(document::normalise(self::doc(
            self::button(['text' => 'Enroll', 'url' => 'https://a.example/x', 'align' => 'center'])
        )));
        $this->assertStringContainsString('<p class="local-ivblocks-button local-ivblocks-align-center">', $centred);
        $this->assertStringNotContainsString('target', $html);
        $withquery = self::button(['text' => 'Go', 'url' => 'https://a.example/?a=1&b=2']);
        $query = $this->render(document::normalise(self::doc($withquery)));
        $this->assertStringContainsString(
            'href="https://a.example/?a=1&amp;b=2"',
            $query,
            'The target is escaped as an attribute.'
        );

        $text = 'Say "hi" <b>& <script>x</script>';
        $forged = $this->render(document::normalise(self::doc(self::button(
            ['text' => $text, 'url' => 'https://a.example/?q="><script>alert(1)</script>&r=<b>']
        ))));
        $this->assertStringContainsString('>Say &quot;hi&quot; &lt;b&gt;&amp; &lt;script&gt;x&lt;/script&gt;</a>', $forged);
        $this->assertStringNotContainsString('<script', $forged);
        $this->assertStringNotContainsString('"><script', $forged);
        $this->assertSame(1, substr_count($forged, '<a '));
        $this->assertSame(1, substr_count($forged, 'href='));

        // A row that never went through the form: the render purifies the target on its own and escapes the rest.
        $row = $this->render(self::doc(self::button(['text' => 'Go', 'url' => 'javascript:alert(1)'])));
        $this->assertStringNotContainsString('javascript', $row);
        $this->assertStringNotContainsString('<a ', $row);
        $odd = $this->render(self::doc(self::button(['text' => 'Go', 'url' => 'https://a.example/', 'align' => 'x" onclick="y'])));
        $this->assertStringNotContainsString('onclick', $odd);
        $this->assertStringContainsString('local-ivblocks-align-left', $odd);
    }

    /**
     * A callout stored by 0.5.0 (no attributes) normalises to itself and renders, byte for byte, as it did then
     * (tests/fixtures/callout-0.5.0.html, captured from that release's render).
     */
    public function test_callout_of_0_5_0_renders_unchanged(): void {
        global $OUTPUT;
        $stored = self::doc(
            self::titled('callout', 'Note <b>this</b>', [self::p('First')]),
            ['type' => 'callout', 'content' => [
                ['type' => 'ivTitle'],
                ['type' => 'ivBody', 'content' => [self::p('No title')]],
            ]]
        );
        $this->assertSame($stored, document::normalise($stored), 'No attribute is added to a stored callout.');
        $html = $OUTPUT->render_from_template('local_ivblocks/content', document::export_for_template($stored, 1, 7));
        $this->assertSame(file_get_contents(__DIR__ . '/../fixtures/callout-0.5.0.html'), $html);
    }

    /**
     * Each accordion's name, set only when it is exclusive, is shared by its panels and unique per accordion and
     * per item; `open` only where stored; panel bodies hold blocks.
     */
    public function test_render_accordions(): void {
        $accordion = fn(bool $exclusive, array ...$panels): array => [
            'type' => 'accordion',
            'attrs' => ['exclusive' => $exclusive],
            'content' => $panels,
        ];
        $panel = function (string $title, bool $open = false): array {
            return self::titled('accordionPanel', $title, [self::p("{$title} body")], ['open' => $open]);
        };
        $doc = self::doc(
            $accordion(true, $panel('A1', true), $panel('A2')),
            $accordion(false, $panel('B1')),
            $accordion(true, $panel('C <1>'))
        );
        $html = $this->render($doc);

        $this->assertSame(3, substr_count($html, '<div class="local-ivblocks-accordion">'));
        preg_match_all(
            '~<details class="local-ivblocks-panel"([^>]*)><summary class="local-ivblocks-panel-title">([^<]*)</summary>~',
            $html,
            $panels
        );
        $this->assertSame(['A1', 'A2', 'B1', 'C &lt;1&gt;'], $panels[2]);
        $this->assertSame(
            [' name="local-ivblocks-7-1" open', ' name="local-ivblocks-7-1"', '', ' name="local-ivblocks-7-3"'],
            $panels[1]
        );
        $this->assertStringContainsString('<div class="local-ivblocks-panel-body"><p>A1 body</p></div></details>', $html);

        $other = document::export_for_template($doc, 1, 8);
        $this->assertSame('local-ivblocks-8-1', $other['nodes'][0]['panels'][0]['name']);
    }

    /**
     * A reveal prints its label as escaped text or the default label; its prompt shows only with text, and its
     * answer is made of blocks.
     */
    public function test_render_reveals(): void {
        $html = $this->render(document::normalise(self::doc(
            self::titled('reveal', 'Why?', [self::p('Because'), self::items('bulletList', ['one'])], ['label' => 'Go & "see" <3']),
            self::titled('reveal', '', [self::p('Answer two')], ['label' => '   '])
        )));
        $this->assertStringContainsString(
            '<div class="local-ivblocks-reveal"><p class="local-ivblocks-reveal-prompt">Why?</p>'
                . '<details class="local-ivblocks-reveal-answer">'
                . '<summary class="local-ivblocks-reveal-button btn btn-secondary">Go &amp; &quot;see&quot; &lt;3</summary>'
                . '<div class="local-ivblocks-reveal-body"><p>Because</p><ul class="local-ivblocks-list"><li><p>one</p></li></ul>'
                . '</div>',
            $html
        );
        $this->assertSame(1, substr_count($html, 'local-ivblocks-reveal-prompt'));
        $this->assertStringContainsString(
            'btn btn-secondary">' . get_string('revealdefaultlabel', 'local_ivblocks') . '</summary>',
            $html
        );
    }

    /**
     * A flip card is a details element whose summary is the front (its text, its optional image) and whose body is
     * the back's blocks; consecutive cards share one grid. The front image is decorative beside front text, and named
     * by its own alternative text without it. An image on the back is an image block like any other.
     */
    public function test_render_flipcards(): void {
        $card = function (string $front): array {
            return self::titled('flipcard', $front, [self::p("Back of {$front}"), self::items('bulletList', ['x'])]);
        };
        $pictured = self::titled('flipcard', '', [self::p('Back')]);
        array_splice($pictured['content'], 1, 0, [self::image('@@PLUGINFILE@@/f.png', ['alt' => 'A heart'])]);
        $both = self::titled('flipcard', 'Heart', [self::p('Back'), self::image('@@PLUGINFILE@@/h.png', ['alt' => 'Valves'])]);
        array_splice($both['content'], 1, 0, [self::image('@@PLUGINFILE@@/g.png', ['alt' => 'Unused'])]);
        $html = $this->render(self::doc($card('One'), $card('Two'), self::p('p'), $pictured, $both));

        $front = '<span class="local-ivblocks-sr">' . get_string('ed_flipcardfront', 'local_ivblocks') . ': </span>';
        $back = '<p class="local-ivblocks-sr">' . get_string('ed_flipcardback', 'local_ivblocks') . '</p>';
        $this->assertSame(2, substr_count($html, '<div class="local-ivblocks-flipcards">'));
        $this->assertSame(4, substr_count($html, '<details class="local-ivblocks-flipcard">'));
        $this->assertStringContainsString(
            '<div class="local-ivblocks-flipcards"><details class="local-ivblocks-flipcard">'
                . '<summary class="local-ivblocks-flipcard-front">' . $front
                . '<span class="local-ivblocks-flipcard-text">One</span></summary><div class="local-ivblocks-flipcard-back">'
                . $back . '<p>Back of One</p><ul class="local-ivblocks-list"><li><p>x</p></li></ul></div></details>'
                . '<details class="local-ivblocks-flipcard">',
            $html
        );
        $this->assertMatchesRegularExpression(
            '~<summary class="local-ivblocks-flipcard-front">' . preg_quote($front, '~')
                . '<img src="[^"]*/f\.png" alt="A heart" class="local-ivblocks-flipcard-image"></summary>~',
            $html
        );
        $this->assertMatchesRegularExpression(
            '~<img src="[^"]*/g\.png" alt="" class="local-ivblocks-flipcard-image">'
                . '<span class="local-ivblocks-flipcard-text">Heart</span>~',
            $html
        );
        $this->assertMatchesRegularExpression(
            '~<div class="local-ivblocks-flipcard-back">' . preg_quote($back, '~') . '<p>Back</p>'
                . '<figure class="local-ivblocks-figure"><img src="[^"]*/h\.png" alt="Valves" class="img-fluid"></figure>'
                . '</div></details></div>~',
            $html,
            'The back image renders as an image block, last in the last card of the grid.'
        );
        // The back's image is not taken for a second front image.
        $this->assertSame(2, substr_count($html, 'class="local-ivblocks-flipcard-image"'));
    }

    /**
     * A node nested in another renders once: every node context names every flag, so a paragraph inside a quote
     * inside a callout does not pick up its ancestors' flags.
     */
    public function test_render_nested_nodes_once(): void {
        $html = $this->render(self::doc(self::titled('callout', 'c', [
            ['type' => 'blockquote', 'content' => [self::table([['cell']])]],
        ])));
        $this->assertSame(1, substr_count($html, '<blockquote'));
        $this->assertSame(1, substr_count($html, 'local-ivblocks-warning-body'));
        $this->assertSame(1, substr_count($html, '<table'));
        $this->assertSame(1, substr_count($html, '<p>cell</p>'));
    }

    /**
     * The table of contents is an atom at the top level: the first one is kept, any later one is dropped, with no
     * attribute, and a document made of it alone is not empty.
     */
    public function test_toc_first_is_kept(): void {
        $second = ['type' => 'tableOfContents', 'attrs' => ['x' => 1]];
        $doc = document::normalise(self::doc(self::p('a'), self::toc(), self::p('b'), $second));
        $this->assertSame(['paragraph', 'tableOfContents', 'paragraph'], self::types($doc));
        $this->assertSame(['type' => 'tableOfContents'], $doc['content'][1]);
        $this->assertSame(['tableOfContents'], self::types(document::normalise(self::doc(self::toc(), self::toc()))));
        $this->assertFalse(document::is_empty(document::normalise(self::doc(self::toc()))));
        $types = self::types(document::normalise(self::doc(self::toc(), self::p('a'), self::toc(), self::toc())));
        $this->assertSame(document::TOC_MAX, count(array_filter($types, fn(string $type): bool => $type === 'tableOfContents')));
    }

    /**
     * A table of contents in an ivBody, a list item, a quote or a table cell is dropped, and what surrounds it is
     * kept; at the top level it stays.
     */
    public function test_toc_stays_at_the_top(): void {
        $hosts = [
            fn(array $node): array => self::titled('callout', 'host', [$node, self::p('kept')]),
            fn(array $node): array => ['type' => 'bulletList', 'content' => [
                ['type' => 'listItem', 'content' => [self::p('kept'), $node]],
            ]],
            fn(array $node): array => ['type' => 'blockquote', 'content' => [$node, self::p('kept')]],
            fn(array $node): array => ['type' => 'table', 'content' => [['type' => 'tableRow', 'content' => [
                ['type' => 'tableCell', 'content' => [$node, self::p('kept')]],
            ]]]],
        ];
        foreach ($hosts as $host) {
            $doc = document::normalise(self::doc($host(self::toc())));
            $this->assertSame(0, substr_count(document::encode($doc), 'tableOfContents'), $doc['content'][0]['type']);
            $this->assertStringContainsString('"kept"', document::encode($doc));
            // A table of contents that is dropped from a host does not use the document's one.
            $both = document::normalise(self::doc($host(self::toc()), self::toc()));
            $this->assertSame(1, substr_count(document::encode($both), 'tableOfContents'));
        }
    }

    /**
     * Normalising twice changes nothing, with several tables of contents at several depths; the table counts as a
     * block of the document.
     */
    public function test_toc_normalise_is_idempotent_and_counts_as_a_block(): void {
        $doc = self::doc(
            self::toc(),
            self::titled('callout', 'c', [self::toc(), self::h(2, 'a')]),
            self::toc(),
            self::h(3, 'b')
        );
        $once = document::normalise($doc);
        $this->assertSame($once, document::normalise($once));
        $this->assertSame($once, document::normalise(document::decode(document::encode($once))));
        $this->assert_allowed_attributes($once);

        $paragraphs = array_fill(0, document::MAX_BLOCKS + 10, self::p('p'));
        $full = document::normalise(self::doc(self::toc(), ...$paragraphs));
        $this->assertCount(document::MAX_BLOCKS, $full['content']);
        $this->assertSame('tableOfContents', $full['content'][0]['type']);
        $late = document::normalise(self::doc(...$paragraphs, ...[self::toc()]));
        $this->assertNotContains('tableOfContents', self::types($late), 'No room is left for it after the cap.');
    }

    /**
     * Anchors and links agree: every heading of a document with a table of contents has `ivb-<item>-h<n>`, n counting
     * all the headings, and each listed one is linked by the same id.
     */
    public function test_toc_anchors_and_links_match(): void {
        $html = $this->render(
            self::doc(self::h(2, 'One'), self::toc(), self::h(3, 'Two'), self::p('text'), self::h(2, 'Three')),
            7
        );
        $this->assertStringContainsString('<h2 id="ivb-7-h1" class="h4">One</h2>', $html);
        $this->assertStringContainsString('<h3 id="ivb-7-h2" class="h5">Two</h3>', $html);
        $this->assertStringContainsString('<h2 id="ivb-7-h3" class="h4">Three</h2>', $html);
        $this->assertSame(
            '<nav class="local-ivblocks-toc" aria-labelledby="ivb-7-toc"><p class="local-ivblocks-toc-title" id="ivb-7-toc">'
                . get_string('toclabel', 'local_ivblocks') . '</p><ol>'
                . '<li><a href="#ivb-7-h1">One</a><ol><li><a href="#ivb-7-h2">Two</a></li></ol></li>'
                . '<li><a href="#ivb-7-h3">Three</a></li></ol></nav>',
            self::nav($html)
        );
        preg_match_all('~href="#([^"]+)"~', $html, $links);
        preg_match_all('~<h[234] id="([^"]+)"~', $html, $ids);
        $this->assertSame($links[1], $ids[1]);
    }

    /**
     * Nesting by level: an H3 under the H2 before it, an H4 under the H3 before it; a heading with no parent of the
     * level above goes to the deepest open level above it, or to the top.
     */
    public function test_toc_nests_by_level(): void {
        $html = $this->render(self::doc(
            self::toc(),
            self::h(3, 'Early'),
            self::h(2, 'A'),
            self::h(4, 'Skip'),
            self::h(3, 'B'),
            self::h(4, 'C'),
            self::h(2, 'D')
        ), 7);
        $link = fn(int $n, string $text): string => '<a href="#ivb-7-h' . $n . '">' . $text . '</a>';
        $this->assertStringContainsString(
            '<ol><li>' . $link(1, 'Early') . '</li>'
                . '<li>' . $link(2, 'A') . '<ol><li>' . $link(3, 'Skip') . '</li>'
                . '<li>' . $link(4, 'B') . '<ol><li>' . $link(5, 'C') . '</li></ol></li></ol></li>'
                . '<li>' . $link(6, 'D') . '</li></ol>',
            self::nav($html)
        );
    }

    /**
     * A heading in an accordion, a reveal or a flip card is not listed but takes its number, so the next listed one
     * skips it; a heading in a callout, a quote, a list item or a table cell is listed.
     */
    public function test_toc_lists_what_shows_on_load(): void {
        $html = $this->render(self::doc(
            self::toc(),
            self::h(2, 'Top'),
            ['type' => 'accordion', 'content' => [self::titled('accordionPanel', 'p', [self::h(2, 'InPanel')])]],
            self::titled('reveal', 'r', [self::h(2, 'InReveal')]),
            self::titled('flipcard', 'f', [self::h(2, 'InCard')]),
            self::titled('callout', 'c', [self::h(3, 'InCallout')]),
            ['type' => 'blockquote', 'content' => [self::h(3, 'InQuote')]],
            ['type' => 'bulletList', 'content' => [['type' => 'listItem', 'content' => [self::p('i'), self::h(3, 'InItem')]]]],
            self::h(2, 'Last')
        ), 5);
        $nav = self::nav($html);
        foreach (['InPanel', 'InReveal', 'InCard'] as $hidden) {
            $this->assertStringNotContainsString($hidden, $nav);
            $this->assertStringContainsString('>' . $hidden . '</h2>', $html, 'It is still drawn, and numbered.');
        }
        // Top 1, InPanel 2, InReveal 3, InCard 4, InCallout 5, InQuote 6, InItem 7, Last 8.
        $this->assertStringContainsString('<h2 id="ivb-5-h2" class="h4">InPanel</h2>', $html);
        $this->assertStringContainsString('<h2 id="ivb-5-h4" class="h4">InCard</h2>', $html);
        foreach ([[1, 'Top'], [5, 'InCallout'], [6, 'InQuote'], [7, 'InItem'], [8, 'Last']] as [$n, $text]) {
            $this->assertStringContainsString('<a href="#ivb-5-h' . $n . '">' . $text . '</a>', $nav);
        }
        $this->assertSame(5, substr_count($nav, '<a '));

        $cell = document::normalise(self::doc(self::toc(), self::table([['x']])));
        $cell['content'][1]['content'][0]['content'][0]['content'] = [self::p('c'), self::h(4, 'InCell')];
        $this->assertStringContainsString('<a href="#ivb-5-h1">InCell</a>', self::nav($this->render($cell, 5)));
    }

    /**
     * The entry is the heading's plain text, escaped, with no mark: a bold heading with markup in its text.
     */
    public function test_toc_entry_text_is_plain_and_escaped(): void {
        $html = $this->render(self::doc(
            self::toc(),
            ['type' => 'heading', 'attrs' => ['level' => 2], 'content' => [
                self::t('A <b>x</b>', [['type' => 'bold']]),
                self::t(' & c', [['type' => 'highlight']]),
            ]]
        ));
        $nav = self::nav($html);
        $this->assertStringContainsString('<strong>', $html, 'The heading itself keeps its marks.');
        $this->assertStringContainsString('<li><a href="#ivb-7-h1">A &lt;b&gt;x&lt;/b&gt; &amp; c</a></li>', $nav);
        $this->assertStringNotContainsString('<b>', $nav);
        $this->assertStringNotContainsString('<strong>', $nav);
        $this->assertStringNotContainsString('<mark', $nav);
    }

    /**
     * A document with no table of contents writes no id on any heading; a table with nothing to list renders no nav.
     */
    public function test_toc_absent_or_empty(): void {
        $plain = $this->render(self::doc(self::h(2, 'One'), self::h(3, 'Two'), self::p('x')));
        $this->assertStringNotContainsString(' id=', $plain);
        $this->assertStringContainsString('<h2 class="h4">One</h2>', $plain);

        $empty = $this->render(self::doc(self::toc(), self::p('x')));
        $this->assertStringNotContainsString('<nav', $empty);
        $this->assertStringContainsString('<p>x</p>', $empty);
        $hidden = $this->render(self::doc(
            self::toc(),
            self::titled('reveal', 'r', [self::h(2, 'Hidden')])
        ));
        $this->assertStringNotContainsString('<nav', $hidden);
        $this->assertStringContainsString('id="ivb-7-h1"', $hidden);
        $this->assertSame([], document::export_for_template(document::normalise(self::doc(self::toc())), 1, 7)['nodes']);
    }

    /**
     * The same document rendered as two items shares no anchor and no title id, since interactions share a page.
     */
    public function test_toc_ids_are_unique_per_item(): void {
        $doc = self::doc(self::toc(), self::h(2, 'One'), self::h(3, 'Two'));
        $ids = function (int $itemid) use ($doc): array {
            preg_match_all('~ id="([^"]+)"~', $this->render($doc, $itemid), $found);
            return $found[1];
        };
        $first = $ids(7);
        $second = $ids(8);
        $this->assertCount(3, $first);
        $this->assertSame([], array_intersect($first, $second));
    }

    /**
     * An inline formula.
     *
     * @param mixed $latex Its TeX.
     * @return array
     */
    private static function im($latex): array {
        return ['type' => 'inlineMath', 'attrs' => ['latex' => $latex]];
    }

    /**
     * A block formula.
     *
     * @param mixed $latex Its TeX.
     * @return array
     */
    private static function bm($latex): array {
        return ['type' => 'blockMath', 'attrs' => ['latex' => $latex]];
    }

    /**
     * The hostile TeX of the formula tests: submitted TeX => what normalise() stores, null when the formula is dropped.
     *
     * @return array
     */
    private static function hostile_tex(): array {
        return [
            '\\(x\\)' => 'x',
            '\\[x\\]' => 'x',
            'a\\)b\\]c' => 'abc',
            '$x$' => 'x',
            '$$x$$' => 'x',
            '$' => null,
            '$$' => null,
            '\\(\\)' => null,
            '\\href{javascript:alert(1)}{x}' => '{javascript:alert(1)}{x}',
            '\\htmlClass{x}{y}' => '{x}{y}',
            '\\require{xyz}' => '{xyz}',
            '\\url{http://x}\\class{a}{b}\\cssId{c}{d}\\style{e}{f}\\html{g}' => '{http://x}{a}{b}{c}{d}{e}{f}{g}',
            '\\htmlStyle{a}{b}\\htmlId{c}{d}\\htmlData{e}{f}\\data{g}{h}\\unicode{x41}' => '{a}{b}{c}{d}{e}{f}{g}{h}{x41}',
            // A \csname builds a control word out of letters at expansion: it goes, and the letters stay letters.
            '\\csname href\\endcsname{javascript:x}{y}' => 'href{javascript:x}{y}',
            // Other words, and other cases, are not the dropped ones.
            '\\hrefx{a}\\Href{b}\\alpha' => '\\hrefx{a}\\Href{b}\\alpha',
            // A dropped token between a control word and letters leaves a space, or the word would grow into \href.
            '\\h$ref{x}' => '\\h ref{x}',
            '<script>alert(1)</script>' => '<script>alert(1)</script>',
            'a < b & c' => 'a < b & c',
            str_repeat('x', 10240) => null,
            'x\\' => 'x',
            'x\\ $' => 'x',
            '\\ x' => '\\ x',
            'a\\\\(b' => 'a\\\\(b',
            '\\$5' => '\\$5',
            "  x^2 \n" => 'x^2',
            "x\x07y\u{E000}z\u{E001}" => 'xyz',
        ];
    }

    /**
     * A formula's TeX is read token by token: the delimiters, a bare `$`, a lone trailing backslash and the control words
     * that reach outside the formula go, `\\(` and `\$` stay, and markup is kept as text; empty TeX drops the formula.
     */
    public function test_math_tex_is_cleaned(): void {
        foreach (self::hostile_tex() as $submitted => $expected) {
            $out = document::normalise(self::doc(self::bm((string) $submitted)));
            $label = substr((string) $submitted, 0, 40);
            if ($expected === null) {
                $this->assertSame([], $out['content'], $label);
                continue;
            }
            $this->assertSame([self::bm($expected)], $out['content'], $label);
            $paragraph = ['type' => 'paragraph', 'content' => [self::t('a'), self::im((string) $submitted)]];
            $inline = document::normalise(self::doc($paragraph));
            $this->assertSame(self::im($expected), $inline['content'][0]['content'][1], $label);
        }
        $this->assertSame([], document::normalise(self::doc(self::bm(['x'])))['content'], 'Not a string.');
        $this->assertSame([self::bm('5')], document::normalise(self::doc(self::bm(5)))['content']);
        $this->assertSame([], document::normalise(self::doc(['type' => 'blockMath']))['content'], 'No TeX.');
    }

    /**
     * The cap counts characters of the cleaned TeX: MATH_MAX characters stay, one more drops the formula whole, never a
     * cut part of it, and dropped tokens do not count.
     */
    public function test_math_cap(): void {
        $kept = str_repeat('é', document::MATH_MAX);
        $this->assertSame([self::bm($kept)], document::normalise(self::doc(self::bm($kept)))['content']);
        $this->assertSame([], document::normalise(self::doc(self::bm($kept . 'x')))['content']);
        $paragraph = ['type' => 'paragraph', 'content' => [self::t('a'), self::im($kept . 'x')]];
        $this->assertSame([self::p('a')], document::normalise(self::doc($paragraph))['content']);
        $this->assertSame([self::bm($kept)], document::normalise(self::doc(self::bm('\\(' . $kept . '\\)')))['content']);
        $this->assertSame(2000, document::MATH_MAX);
    }

    /**
     * normalise() of a formula's normalised TeX finds nothing more to do, for every hostile fixture.
     */
    public function test_math_normalise_is_idempotent(): void {
        foreach (array_keys(self::hostile_tex()) as $submitted) {
            $doc = self::doc(
                self::bm((string) $submitted),
                ['type' => 'paragraph', 'content' => [self::t('a'), self::im((string) $submitted), self::t('b')]]
            );
            $once = document::normalise($doc);
            $this->assertSame($once, document::normalise($once), substr((string) $submitted, 0, 40));
        }
    }

    /**
     * Where formulas sit: an inline one in text, without marks and never in a title; a block one wherever a block may sit,
     * the document, a body, a quote, a list item and a cell. A paragraph holding only a formula is not blank, and a
     * formula keeps its TeX and nothing else.
     */
    public function test_math_nodes_where_they_may_sit(): void {
        $marked = ['type' => 'inlineMath', 'attrs' => ['latex' => 'x', 'evil' => 1], 'marks' => [['type' => 'bold']]];
        $out = document::normalise(self::doc(['type' => 'paragraph', 'content' => [$marked]]));
        $this->assertSame([['type' => 'paragraph', 'content' => [self::im('x')]]], $out['content']);
        $out = document::normalise(self::doc(['type' => 'heading', 'attrs' => ['level' => 2], 'content' => [self::im('y')]]));
        $this->assertSame([self::im('y')], $out['content'][0]['content'], 'A heading of a formula alone is kept.');

        $callout = self::titled('callout', 'T', [self::bm('a'), self::p('b')]);
        $callout['content'][0]['content'][] = self::im('t');
        $out = document::normalise(self::doc($callout));
        $this->assertSame([self::t('T')], $out['content'][0]['content'][0]['content'], 'No formula in a title.');
        $this->assertSame(self::bm('a'), $out['content'][0]['content'][1]['content'][0], 'A block formula in a body.');

        $quote = ['type' => 'blockquote', 'content' => [self::bm('q')]];
        $this->assertSame([$quote], document::normalise(self::doc($quote))['content']);
        $list = ['type' => 'bulletList', 'content' => [['type' => 'listItem', 'content' => [self::p('i'), self::bm('l')]]]];
        $this->assertSame([$list], document::normalise(self::doc($list))['content']);
        $table = ['type' => 'table', 'content' => [['type' => 'tableRow', 'content' => [
            ['type' => 'tableCell', 'content' => [self::bm('c')]],
        ]]]];
        $cell = document::normalise(self::doc($table))['content'][0]['content'][0]['content'][0];
        $this->assertSame([self::bm('c')], $cell['content'], 'A block formula in a cell.');
        $this->assert_allowed_attributes(document::normalise(self::doc($callout, $quote, $list, $table)));
    }

    /**
     * The render: an inline formula is its escaped TeX between `\(` and `\)` in a `nolink` span, a block one between `\[`
     * and `\]` in a `nolink` div; markup in the TeX never reaches the page as markup; a formula beside a coloured
     * highlight leaves the highlight's and the colour's markup as it was; forged tokens in text render no formula.
     */
    public function test_math_render(): void {
        $this->resetAfterTest();
        $paragraph = ['type' => 'paragraph', 'content' => [self::t('Area '), self::im('\\pi r^2 < 1 & <script>x</script>'),
            self::t(' here')]];
        $html = $this->render(self::doc($paragraph));
        $this->assertStringContainsString(
            '<p>Area <span class="local-ivblocks-math nolink">\\( \\pi r^2 &lt; 1 &amp; &lt;script&gt;x&lt;/script&gt; \\)</span>'
                . ' here</p>',
            $html
        );
        $this->assertStringNotContainsString('<script', $html);

        $html = $this->render(self::doc(self::bm("a < b & c\n\\\\ d")));
        $this->assertStringContainsString(
            "<div class=\"local-ivblocks-math-block nolink\">\\[ a &lt; b &amp; c\n\\\\ d \\]</div>",
            $html
        );

        $marks = [
            ['type' => 'highlight', 'attrs' => ['color' => '#f8d7da']],
            ['type' => 'textColor', 'attrs' => ['color' => 'red']],
        ];
        $beside = ['type' => 'paragraph', 'content' => [self::im('x'), self::t('red', $marks), self::im('y')]];
        $this->assertStringContainsString(
            '<p><span class="local-ivblocks-math nolink">\\( x \\)</span><mark class="local-ivblocks-mark local-ivblocks-mark-red">'
                . '<span class="local-ivblocks-color local-ivblocks-color-red">red</span></mark>'
                . '<span class="local-ivblocks-math nolink">\\( y \\)</span></p>',
            $this->render(self::doc($beside))
        );
        $forged = $this->render(self::doc(self::p("a\u{E000}math\u{E001}b\u{E000}/math\u{E001}c")));
        $this->assertStringNotContainsString('local-ivblocks-math', $forged);
        $this->assertSame(
            '<span class="local-ivblocks-math nolink">x</span>',
            document::clean_inline("\u{E000}math\u{E001}x\u{E000}/math\u{E001}")
        );
    }

    /**
     * A gallery block.
     *
     * @param array $images Its images: URLs, or arrays of attributes.
     * @param string $caption Its caption.
     * @return array
     */
    private static function gallery(array $images, string $caption = ''): array {
        return ['type' => 'gallery', 'attrs' => [
            'images' => array_map(fn($image): array => is_array($image) ? $image : ['src' => $image], $images),
            'caption' => $caption,
        ]];
    }

    /**
     * Store a PNG of a size in an item's content area.
     *
     * @param int $contextid Context id.
     * @param string $filename File name.
     * @param int $width Its width.
     * @param int $height Its height.
     * @param int $itemid Item id.
     * @return void
     */
    private function store_png(int $contextid, string $filename, int $width, int $height, int $itemid = 7): void {
        $image = imagecreatetruecolor($width, $height);
        ob_start();
        imagepng($image);
        $bytes = ob_get_clean();
        imagedestroy($image);
        get_file_storage()->create_file_from_string([
            'contextid' => $contextid,
            'component' => document::COMPONENT,
            'filearea' => document::FILEAREA,
            'itemid' => $itemid,
            'filepath' => '/',
            'filename' => $filename,
        ], $bytes);
    }

    /**
     * The sources of a normalised gallery, or of whatever replaced it.
     *
     * @param array $document A normalised document.
     * @return string[]
     */
    private static function gallery_sources(array $document): array {
        return document::image_sources($document);
    }

    /**
     * Each image of a gallery passes the own-file check of an image block, wherever the gallery sits: a foreign URL, a
     * draft URL, an SVG, another item's file and a missing one are dropped, and the rest keep their order.
     */
    public function test_gallery_images_must_be_own_image_files(): void {
        $this->resetAfterTest();
        $contextid = (int) \context_system::instance()->id;
        $this->store_png($contextid, 'a.png', 2, 2);
        $this->store_png($contextid, 'b.png', 2, 2);
        $this->store($contextid, 'icon.svg');
        $this->store($contextid, 'other.png', 8);
        $gallery = self::gallery([
            '@@PLUGINFILE@@/a.png',
            'https://example.com/a.png',
            'https://www.example.com/moodle/draftfile.php/5/user/draft/1/a.png',
            '@@PLUGINFILE@@/icon.svg',
            '@@PLUGINFILE@@/other.png',
            '@@PLUGINFILE@@/missing.png',
            '@@PLUGINFILE@@/../a.png',
            '@@PLUGINFILE@@/b.png',
        ], 'Trip');
        $placements = [
            fn(array $block): array => $block,
            fn(array $block): array => self::titled('callout', 'c', [$block]),
            fn(array $block): array => ['type' => 'bulletList', 'content' => [
                ['type' => 'listItem', 'content' => [self::p('i'), $block]],
            ]],
            fn(array $block): array => ['type' => 'table', 'content' => [['type' => 'tableRow', 'content' => [
                ['type' => 'tableCell', 'content' => [$block]],
            ]]]],
            fn(array $block): array => ['type' => 'blockquote', 'content' => [$block]],
        ];
        foreach ($placements as $index => $place) {
            $doc = document::normalise(self::doc($place($gallery)), $contextid, 7);
            $this->assertSame(['@@PLUGINFILE@@/a.png', '@@PLUGINFILE@@/b.png'], self::gallery_sources($doc), (string) $index);
            $this->assertStringContainsString('"type":"gallery"', document::encode($doc), (string) $index);
        }
        // Without a context the check is structural: a pluginfile URL passes, anything else does not.
        $structural = document::normalise(self::doc($gallery));
        $this->assertSame(
            ['@@PLUGINFILE@@/a.png', '@@PLUGINFILE@@/icon.svg', '@@PLUGINFILE@@/other.png', '@@PLUGINFILE@@/missing.png',
                '@@PLUGINFILE@@/b.png'],
            self::gallery_sources($structural)
        );
    }

    /**
     * A gallery keeps GALLERY_MAX images in order, the cut counting kept images; one left with a single image becomes an
     * image block carrying that image's text (the gallery's caption is dropped); one left with none goes.
     */
    public function test_gallery_count_rules(): void {
        $this->resetAfterTest();
        $contextid = (int) \context_system::instance()->id;
        $sources = [];
        for ($i = 1; $i <= 12; $i++) {
            $this->store_png($contextid, "i{$i}.png", 2, 2);
            $sources[] = "@@PLUGINFILE@@/i{$i}.png";
        }
        $this->assertSame(9, document::GALLERY_MAX);
        $this->assertSame(2, document::GALLERY_MIN);
        $kept = document::normalise(self::doc(self::gallery($sources)), $contextid, 7);
        $this->assertSame(array_slice($sources, 0, 9), self::gallery_sources($kept));
        // A dropped image does not take a place: the cut counts the images kept.
        $withforeign = array_merge(['https://example.com/x.png'], $sources);
        $kept = document::normalise(self::doc(self::gallery($withforeign)), $contextid, 7);
        $this->assertSame(array_slice($sources, 0, 9), self::gallery_sources($kept));

        $one = document::normalise(self::doc(self::gallery([
            ['src' => 'https://example.com/x.png', 'alt' => 'Foreign'],
            ['src' => '@@PLUGINFILE@@/i1.png', 'alt' => ' A river ', 'caption' => 'Its bank', 'width' => 4, 'height' => 3],
        ], 'The trip')), $contextid, 7);
        $this->assertSame(self::doc(['type' => 'image', 'attrs' => [
            'src' => '@@PLUGINFILE@@/i1.png',
            'alt' => 'A river',
            'caption' => 'Its bank',
            'wide' => false,
        ]]), $one);
        $this->assertSame($one, document::normalise($one, $contextid, 7));

        $none = document::normalise(self::doc(self::p('x'), self::gallery(['https://example.com/x.png'])), $contextid, 7);
        $this->assertSame(['paragraph'], self::types($none));
        $this->assertSame(['paragraph'], self::types(document::normalise(self::doc(self::p('x'), self::gallery([])))));
        $this->assertSame(
            ['paragraph'],
            self::types(document::normalise(self::doc(self::p('x'), ['type' => 'gallery', 'attrs' => ['images' => 'a.png']])))
        );
    }

    /**
     * An image's alternative text and caption follow an image block's rules, the gallery's caption is plain text, and
     * only the allowed attributes are kept, in one order, so the result normalises to itself through storage too.
     */
    public function test_gallery_text_rules_and_idempotence(): void {
        $hostile = self::gallery([
            ['src' => '@@PLUGINFILE@@/a.png', 'alt' => str_repeat('a', 300), 'caption' => "<b>x</b>\u{0007}\u{E000}",
                'onclick' => 'x', 'width' => 4, 'height' => 3],
            ['src' => '@@PLUGINFILE@@/b.png', 'alt' => ['not text'], 'caption' => 12],
            'not an image',
        ], " A <i>caption</i>\u{0001} ");
        $once = document::normalise(self::doc($hostile));
        $images = $once['content'][0]['attrs']['images'];
        $this->assertCount(2, $images);
        $this->assertSame(document::IMAGE_ALT_MAX, \core_text::strlen($images[0]['alt']));
        $this->assertSame('<b>x</b>', $images[0]['caption'], 'Text, never markup: the render escapes it.');
        $this->assertSame(['src', 'alt', 'caption', 'width', 'height'], array_keys($images[0]));
        $this->assertSame(['src' => '@@PLUGINFILE@@/b.png', 'alt' => '', 'caption' => '12'], $images[1]);
        $this->assertSame('A <i>caption</i>', $once['content'][0]['attrs']['caption']);
        $this->assertSame(['images', 'caption'], array_keys($once['content'][0]['attrs']));
        $this->assert_allowed_attributes($once);
        $this->assertSame($once, document::normalise($once));
        $this->assertSame($once, document::normalise(document::decode(document::encode($once))), 'Through storage too.');
        $this->assertSame($once, document::normalise($once, 0, 0, false), 'The render keeps a stored row as it is.');
    }

    /**
     * At save the size is the stored file's, whatever the client sent; a file whose size cannot be read stores none.
     * The result normalises to itself at save and on render.
     */
    public function test_gallery_sizes_come_from_the_stored_file(): void {
        $this->resetAfterTest();
        $contextid = (int) \context_system::instance()->id;
        $this->store_png($contextid, 'wide.png', 40, 30);
        $this->store_png($contextid, 'tall.png', 20, 50);
        get_file_storage()->create_file_from_string([
            'contextid' => $contextid,
            'component' => document::COMPONENT,
            'filearea' => document::FILEAREA,
            'itemid' => 7,
            'filepath' => '/',
            'filename' => 'broken.png',
        ], str_repeat('Not an image at all. ', 8));
        $doc = self::doc(self::gallery([
            ['src' => '@@PLUGINFILE@@/wide.png', 'width' => 1, 'height' => 1],
            ['src' => '@@PLUGINFILE@@/tall.png'],
            ['src' => '@@PLUGINFILE@@/broken.png', 'width' => 800, 'height' => 600],
        ]));
        $once = document::normalise($doc, $contextid, 7);
        $images = $once['content'][0]['attrs']['images'];
        $this->assertSame([40, 30], [$images[0]['width'], $images[0]['height']], 'The client\'s 1 by 1 is ignored.');
        $this->assertSame([20, 50], [$images[1]['width'], $images[1]['height']]);
        $this->assertArrayNotHasKey('width', $images[2], 'No size can be read from a file that is no image.');
        $this->assertArrayNotHasKey('height', $images[2]);
        $this->assertSame($once, document::normalise($once, $contextid, 7));
        $this->assertSame($once, document::normalise($once));
        $this->assertSame($once, document::normalise($once, 0, 0, false));
    }

    /**
     * Without the file (the render, the structural check), a stored size is kept only when both values are positive
     * integers; a document without sizes still renders, without the img's width and height.
     */
    public function test_gallery_sizes_kept_on_render(): void {
        $this->resetAfterTest();
        $size = function ($width, $height): ?array {
            $doc = document::normalise(self::doc(self::gallery([
                ['src' => '@@PLUGINFILE@@/a.png', 'width' => $width, 'height' => $height],
                '@@PLUGINFILE@@/b.png',
            ])), 0, 0, false);
            $image = $doc['content'][0]['attrs']['images'][0];
            return isset($image['width']) ? [$image['width'], $image['height']] : null;
        };
        $this->assertSame([800, 600], $size(800, 600));
        $this->assertNull($size('800', 600));
        $this->assertNull($size(800, 0));
        $this->assertNull($size(-1, 600));
        $this->assertNull($size(1.5, 600));
        $this->assertNull($size(800, null));
        $this->assertNull($size(true, 600));

        $html = $this->render(self::doc(self::gallery(['@@PLUGINFILE@@/a.png', '@@PLUGINFILE@@/b.png'])));
        $this->assertSame(2, substr_count($html, '<img '));
        $this->assertStringNotContainsString('width=', $html);
        $this->assertStringNotContainsString('height=', $html);
    }

    /**
     * A gallery is one block where blocks are counted, and each image one node besides the gallery's toward MAX_NODES:
     * the images that do not fit are cut, and the result normalises to itself.
     */
    public function test_gallery_counts(): void {
        $pair = self::gallery(['@@PLUGINFILE@@/a.png', '@@PLUGINFILE@@/b.png']);
        $blocks = array_fill(0, document::CONTAINER_MAX_BLOCKS + 1, $pair);
        $body = document::normalise(self::doc(self::titled('callout', 'c', $blocks)));
        $this->assertCount(document::CONTAINER_MAX_BLOCKS, $body['content'][0]['content'][1]['content']);

        // The paragraph and its texts leave room for the gallery and two of its three images.
        $texts = [];
        for ($i = 0; $i < document::MAX_NODES - 4; $i++) {
            $texts[] = self::t('t', $i % 2 ? [['type' => 'bold']] : []);
        }
        $doc = document::normalise(self::doc(
            ['type' => 'paragraph', 'content' => $texts],
            self::gallery(['@@PLUGINFILE@@/a.png', '@@PLUGINFILE@@/b.png', '@@PLUGINFILE@@/c.png'])
        ));
        $this->assertSame(['paragraph', 'gallery'], self::types($doc));
        $this->assertCount(2, $doc['content'][1]['attrs']['images']);
        $this->assertSame($doc, document::normalise($doc));
    }

    /**
     * The rows of a gallery follow Koenig's rule for every count from 2 to 9: rows of three in order, and two rows of two
     * at the end of a count that would leave one image alone.
     */
    public function test_render_gallery_rows(): void {
        $this->resetAfterTest();
        $expected = [2 => [2], 3 => [3], 4 => [2, 2], 5 => [3, 2], 6 => [3, 3], 7 => [3, 2, 2], 8 => [3, 3, 2], 9 => [3, 3, 3]];
        foreach ($expected as $count => $rows) {
            $sources = array_map(fn(int $i): string => "@@PLUGINFILE@@/i{$i}.png", range(1, $count));
            $html = $this->render(document::normalise(self::doc(self::gallery($sources))));
            preg_match_all('~<div class="local-ivblocks-gallery-row">(.*?)</div>~s', $html, $matches);
            $this->assertSame($rows, array_map(fn(string $row): int => substr_count($row, '<img '), $matches[1]), (string) $count);
            preg_match_all('~/i(\d+)\.png" alt~', $html, $order);
            $this->assertSame(range(1, $count), array_map('intval', $order[1]), "{$count}: in order");
        }
    }

    /**
     * Each image is a plain link to the image itself, with no target and no script; its alternative text and caption,
     * and the gallery's caption, are escaped; the size is the img's width and height, never a style attribute; an image
     * without an alternative text names its link by its caption, or by its number.
     */
    public function test_render_gallery(): void {
        $this->resetAfterTest();
        $html = $this->render(document::normalise(self::doc(self::gallery([
            ['src' => '@@PLUGINFILE@@/a.png', 'alt' => 'A "river" <b>', 'caption' => 'Bank & <i>shore</i>', 'width' => 800,
                'height' => 600],
            ['src' => '@@PLUGINFILE@@/b%20c.png', 'alt' => '', 'caption' => 'Second "one"'],
            ['src' => '@@PLUGINFILE@@/d.png'],
        ], 'Trip <script>x</script> "day"')), 0, 0, false));
        $url = fn(string $name): string => 'https://www.example.com/moodle/pluginfile.php/1/mod_flexbook/content/7/' . $name;
        $this->assertStringContainsString('<figure class="local-ivblocks-gallery">', $html);
        $this->assertStringContainsString(
            '<figure class="local-ivblocks-gallery-cell"><a href="' . $url('a.png') . '" class="local-ivblocks-gallery-item">'
                . '<img src="' . $url('a.png') . '" alt="A &quot;river&quot; &lt;b&gt;" width="800" height="600" loading="lazy">'
                . '</a><figcaption class="local-ivblocks-gallery-imagecaption text-muted small">Bank &amp; &lt;i&gt;shore&lt;/i&gt;'
                . '</figcaption></figure>',
            $html
        );
        $this->assertStringContainsString(
            '<a href="' . $url('b%20c.png') . '" class="local-ivblocks-gallery-item" aria-label="Second &quot;one&quot;">'
                . '<img src="' . $url('b%20c.png') . '" alt="" loading="lazy"></a>',
            $html
        );
        $this->assertStringContainsString(
            '<a href="' . $url('d.png') . '" class="local-ivblocks-gallery-item" aria-label="Open image 3 of 3">',
            $html
        );
        $this->assertStringContainsString(
            '<figcaption class="local-ivblocks-gallery-caption text-muted small mt-1">Trip &lt;script&gt;x&lt;/script&gt; '
                . '&quot;day&quot;</figcaption></figure>',
            $html
        );
        $this->assertStringNotContainsString('<script', $html);
        $this->assertStringNotContainsString('style=', $html);
        $this->assertStringNotContainsString('target', $html);
        $this->assertSame(3, substr_count($html, 'class="local-ivblocks-gallery-item"'));
        // An image with an alternative text needs no other name, and a gallery without a caption draws none.
        $plain = $this->render(document::normalise(self::doc(self::gallery([
            ['src' => '@@PLUGINFILE@@/a.png', 'alt' => 'One'],
            ['src' => '@@PLUGINFILE@@/b.png', 'alt' => 'Two'],
        ]))));
        $this->assertStringNotContainsString('aria-label', $plain);
        $this->assertStringNotContainsString('figcaption', $plain);
        // A row stored without the form renders as normalise() keeps it: a hostile size is not an attribute.
        $row = $this->render(self::doc(self::gallery([
            ['src' => '@@PLUGINFILE@@/a.png', 'width' => '1" onerror="x', 'height' => 2],
            ['src' => 'javascript:alert(1)'],
            ['src' => '@@PLUGINFILE@@/b.png'],
        ])));
        $this->assertStringNotContainsString('onerror', $row);
        $this->assertStringNotContainsString('javascript', $row);
        $this->assertSame(2, substr_count($row, '<img '));
    }

    /**
     * referenced_files() names every image of a gallery, nested ones included, so pruning keeps them and deletes only the
     * orphans; a gallery's images count in image_sources(), which cli/migrate.php counts by.
     */
    public function test_prune_files_keeps_gallery_images(): void {
        $this->resetAfterTest();
        $contextid = (int) \context_system::instance()->id;
        foreach (['g1.png', 'g2.png', 'g3.png', 'n1.png', 'n2.png', 'orphan.png'] as $name) {
            $this->store_png($contextid, $name, 2, 2);
        }
        $doc = document::normalise(self::doc(
            self::gallery(['@@PLUGINFILE@@/g1.png', '@@PLUGINFILE@@/g2.png', '@@PLUGINFILE@@/g3.png']),
            self::titled('reveal', 'q', [self::gallery(['@@PLUGINFILE@@/n1.png', '@@PLUGINFILE@@/n2.png'])])
        ), $contextid, 7);

        $this->assertSame(['/g1.png', '/g2.png', '/g3.png', '/n1.png', '/n2.png'], document::referenced_files($doc));
        $this->assertCount(1, document::orphan_files($doc, $contextid, 7));
        $this->assertSame(1, document::prune_files($doc, $contextid, 7));
        $fs = get_file_storage();
        foreach (['g1.png', 'g2.png', 'g3.png', 'n1.png', 'n2.png'] as $name) {
            $this->assertTrue($fs->file_exists($contextid, document::COMPONENT, document::FILEAREA, 7, '/', $name), $name);
        }
        $this->assertFalse($fs->file_exists($contextid, document::COMPONENT, document::FILEAREA, 7, '/', 'orphan.png'));
    }

    /**
     * The document of tests/fixtures/every-block.json: a block of every type that may sit at the top level, none
     * animated, its render before entrance animations existed in every-block-s6.html.
     *
     * @return array
     */
    private static function every_block(): array {
        return document::decode(file_get_contents(dirname(__DIR__) . '/fixtures/every-block.json'));
    }

    /**
     * A copy of a document with an animation on each of its own blocks.
     *
     * @param array $document A document.
     * @param mixed $animate The attribute's value.
     * @return array
     */
    private static function animate_all(array $document, $animate): array {
        foreach ($document['content'] as $i => $block) {
            $document['content'][$i]['attrs']['animate'] = $animate;
        }
        return $document;
    }

    /**
     * The animation each top-level block keeps.
     *
     * @param array $document A normalised document.
     * @return array
     */
    private static function animations(array $document): array {
        return array_map(fn(array $block) => $block['attrs']['animate'] ?? null, $document['content']);
    }

    /**
     * Every animation name is kept on a block of every type at the top level; the result normalises to itself, through
     * storage and the render's normalise() too, and every other attribute is the one stored without it.
     */
    public function test_animation_kept_at_the_top_level(): void {
        $plain = document::normalise(self::every_block());
        $this->assertCount(23, $plain['content'], 'No block of the fixture is dropped.');
        foreach (document::ANIMATIONS as $name) {
            $once = document::normalise(self::animate_all(self::every_block(), $name));
            $this->assertSame(array_fill(0, 23, $name), self::animations($once), $name);
            $this->assertSame($once, document::normalise($once), $name);
            $this->assertSame($once, document::normalise(document::decode(document::encode($once))), $name);
            $this->assertSame($once, document::normalise($once, 0, 0, false), $name);
            $this->assert_allowed_attributes($once);
            foreach ($once['content'] as $i => $block) {
                unset($block['attrs']['animate']);
                if (empty($block['attrs'])) {
                    unset($block['attrs']);
                }
                $this->assertSame($plain['content'][$i], $block, $block['type']);
            }
        }
    }

    /**
     * A block below the top level keeps no animation: in a container's body, a list item, a table cell, a quote, and a
     * flip card's front image; its container keeps its own.
     */
    public function test_animation_dropped_below_the_top_level(): void {
        $fade = ['animate' => 'fade'];
        $image = self::image('@@PLUGINFILE@@/a.png', $fade);
        $card = self::titled('flipcard', 'Front', [self::p('Back', [], $fade)], $fade);
        array_splice($card['content'], 1, 0, [$image]);
        $doc = self::doc(
            self::titled('callout', 'T', [self::p('In a body', [], $fade)], ['animate' => 'zoom']),
            ['type' => 'accordion', 'attrs' => ['exclusive' => false], 'content' => [
                self::titled('accordionPanel', 'P', [self::p('In a panel', [], $fade)], ['animate' => 'fade']),
            ]],
            ['type' => 'bulletList', 'content' => [
                ['type' => 'listItem', 'attrs' => $fade, 'content' => [self::p('Item', [], $fade)]],
            ]],
            ['type' => 'table', 'content' => [['type' => 'tableRow', 'attrs' => $fade, 'content' => [
                ['type' => 'tableCell', 'attrs' => $fade, 'content' => [self::p('Cell', [], $fade)]],
            ]]]],
            ['type' => 'blockquote', 'content' => [self::p('Quoted', [], $fade)]],
            $card
        );
        $once = document::normalise($doc);
        $this->assertSame(['zoom', null, null, null, null, 'fade'], self::animations($once));
        $this->assert_allowed_attributes($once);
        $this->assertStringNotContainsString('animate', document::encode(['type' => 'doc', 'content' => array_map(
            fn(array $block): array => ['type' => $block['type'], 'content' => $block['content'] ?? []],
            $once['content']
        )]), 'Nothing below the top level carries it.');
        $this->assertSame($once, document::normalise($once));
    }

    /**
     * A name outside the list, "none", a value of another type or a name in another case keeps no attribute; nothing is
     * stored for none, so a block keeps the attributes it had without one.
     */
    public function test_animation_unknown_names_dropped(): void {
        $values = ['none', '', 'bounce', 'Fade', 'fade ', 'slide', 'slide-up-x', 'fade" onclick="x', 1, true, ['fade'], null];
        foreach ($values as $value) {
            $once = document::normalise(self::animate_all(self::every_block(), $value));
            $this->assertSame(array_fill(0, 23, null), self::animations($once), json_encode($value));
            $this->assertSame(document::normalise(self::every_block()), $once, json_encode($value));
        }
    }

    /**
     * Each name renders its block inside a wrapper of the list's classes; the class names nothing else.
     */
    public function test_render_animation_classes(): void {
        foreach (document::ANIMATIONS as $name) {
            $html = $this->render(document::normalise(self::doc(self::p('Hello', [], ['animate' => $name]), self::p('Still'))));
            $this->assertSame(
                '<div class="local-ivblocks-content p-3"><div class="local-ivblocks-anim local-ivblocks-anim-' . $name . '">'
                    . '<p>Hello</p></div><p>Still</p></div>',
                $html,
                $name
            );
        }
        $html = $this->render(document::normalise(self::animate_all(self::every_block(), 'zoom')));
        $this->assertSame(
            21,
            substr_count($html, '<div class="local-ivblocks-anim local-ivblocks-anim-zoom">'),
            'Every block but the two flip cards is wrapped.'
        );
        $this->assertSame(2, substr_count($html, 'class="local-ivblocks-flipcard local-ivblocks-anim local-ivblocks-anim-zoom"'));
    }

    /**
     * A row that never went through the form, with a hostile or unknown name, renders no animation class and no
     * wrapper, and the name is nowhere in the page.
     */
    public function test_render_hostile_animation_gives_no_class(): void {
        foreach (['x" onmouseover="alert(1)', 'bounce', 'local-ivblocks-anim-fade', 'none'] as $value) {
            $row = self::doc(
                self::p('Hello', [], ['animate' => $value]),
                self::titled('flipcard', 'F', [self::p('B')], ['animate' => $value])
            );
            $html = $this->render($row);
            $this->assertStringNotContainsString('local-ivblocks-anim', $html, $value);
            $this->assertStringNotContainsString('onmouseover', $html, $value);
            $this->assertStringStartsWith('<div class="local-ivblocks-content p-3"><p>Hello</p>', $html, $value);
        }
    }

    /**
     * A document without animations renders byte for byte as it did before they existed
     * (tests/fixtures/every-block-s6.html, captured from stage S6's render), every top-level type included.
     */
    public function test_render_without_animations_unchanged(): void {
        global $OUTPUT;
        $stored = self::every_block();
        $this->assertSame([], array_filter(self::animations(document::normalise($stored))));
        $html = $OUTPUT->render_from_template('local_ivblocks/content', document::export_for_template($stored, 1, 7));
        $this->assertSame(file_get_contents(dirname(__DIR__) . '/fixtures/every-block-s6.html'), $html);
        $this->assertStringNotContainsString('local-ivblocks-anim', $html);
    }

    /**
     * Consecutive flip cards stay one grid when some are animated: each card carries its own classes, the grid none,
     * and no wrapper splits the run.
     */
    public function test_render_animated_flipcards_stay_one_grid(): void {
        $card = fn(string $front, ?string $animate): array => self::titled(
            'flipcard',
            $front,
            [self::p('Back')],
            $animate === null ? null : ['animate' => $animate]
        );
        $html = $this->render(document::normalise(self::doc(
            $card('A', 'fade'),
            $card('B', null),
            $card('C', 'slide-side')
        )));
        $this->assertSame(1, substr_count($html, '<div class="local-ivblocks-flipcards">'));
        $this->assertSame(3, substr_count($html, '<details class="local-ivblocks-flipcard'));
        $this->assertStringContainsString(
            '<div class="local-ivblocks-content p-3"><div class="local-ivblocks-flipcards">'
                . '<details class="local-ivblocks-flipcard local-ivblocks-anim local-ivblocks-anim-fade">',
            $html
        );
        $this->assertStringContainsString('</details><details class="local-ivblocks-flipcard"><summary', $html);
        $this->assertStringContainsString(
            '<details class="local-ivblocks-flipcard local-ivblocks-anim local-ivblocks-anim-slide-side">',
            $html
        );
        $this->assertStringNotContainsString('<div class="local-ivblocks-anim', $html);
    }

    /**
     * A bookmark card.
     *
     * @param array $attrs Its attributes.
     * @return array
     */
    private static function bookmark(array $attrs): array {
        return ['type' => 'bookmark', 'attrs' => $attrs];
    }

    /**
     * A bookmark's link takes a button's rule narrowed to web addresses with a host: http and https stay (the purifier's
     * spelling), a mailto:, a relative, a javascript: or a hostless link drops the card, and so does no link at all.
     */
    public function test_bookmark_url_is_a_web_address(): void {
        $url = function ($value): ?string {
            $out = document::normalise(self::doc(self::bookmark(['url' => $value, 'title' => 'A page'])));
            return $out['content'] ? $out['content'][0]['attrs']['url'] : null;
        };
        $this->assertSame('https://a.example/page?x=1&y=2', $url('https://a.example/page?x=1&y=2'));
        $this->assertSame('http://a.example/', $url('  http://a.example/  '));
        $this->assertNotNull($url('HTTPS://A.EXAMPLE/'), 'The scheme is read whatever its case.');
        $refusals = ['mailto:a@b.example', '/relative/page', 'page.html', 'javascript:alert(1)', 'data:text/html,x',
            'https://', 'ftp://a.example/', '', null, 12, ['https://a.example/']];
        foreach ($refusals as $refused) {
            $this->assertNull($url($refused), var_export($refused, true));
        }
        $this->assertNull($url('https://a.example/' . str_repeat('a', 2048)), 'Longer than a link may be.');
        $kept = document::normalise(self::doc(self::bookmark(['url' => 'https://a.example/'])));
        $this->assertSame(['bookmark'], self::types($kept));
    }

    /**
     * A bookmark's texts are plain fields cut to their caps and trimmed after the cut, its other attributes are dropped,
     * and normalise() is idempotent on it, through storage too.
     */
    public function test_bookmark_texts_and_idempotence(): void {
        $node = self::bookmark([
            'url' => 'https://a.example/',
            'title' => "  A  title\u{0007} ",
            'description' => str_repeat('d', document::BOOKMARK_DESCRIPTION_MAX - 1) . '  tail',
            'publisher' => str_repeat('é', document::BOOKMARK_PUBLISHER_MAX + 5),
            'thumbnail' => '',
            'html' => '<script>x</script>',
            'animate' => 'fade',
        ]);
        $once = document::normalise(self::doc($node));
        $attrs = $once['content'][0]['attrs'];
        $this->assertSame(['url', 'title', 'description', 'publisher', 'thumbnail', 'animate'], array_keys($attrs));
        $this->assertSame('A  title', $attrs['title']);
        $this->assertSame(str_repeat('d', document::BOOKMARK_DESCRIPTION_MAX - 1), $attrs['description'], 'Trimmed after the cut.');
        $this->assertSame(str_repeat('é', document::BOOKMARK_PUBLISHER_MAX), $attrs['publisher']);
        $this->assertSame(str_repeat('t', document::BOOKMARK_TITLE_MAX), document::normalise(self::doc(self::bookmark([
            'url' => 'https://a.example/', 'title' => str_repeat('t', document::BOOKMARK_TITLE_MAX + 1),
        ])))['content'][0]['attrs']['title']);
        $this->assertSame($once, document::normalise($once));
        $this->assertSame($once, document::normalise(document::decode(document::encode($once))));
        $this->assertSame($once, document::normalise($once, 0, 0, false));
        $this->assert_allowed_attributes($once);

        $nested = document::normalise(self::doc(self::titled('callout', 't', [$node])));
        $this->assertSame('bookmark', $nested['content'][0]['content'][1]['content'][0]['type'], 'A block, in a body too.');
        $this->assertArrayNotHasKey('animate', $nested['content'][0]['content'][1]['content'][0]['attrs']);
    }

    /**
     * A bookmark's thumbnail is a copy in the item's area: an own image file stays, and anything else (a hotlink, a draft
     * URL, another item's file, a file that is not an image, a missing one) is dropped alone, the card kept. Without a
     * context the check is structural.
     */
    public function test_bookmark_thumbnail_is_an_own_image(): void {
        $this->resetAfterTest();
        $contextid = (int) \context_system::instance()->id;
        $this->store($contextid, 'thumb.png');
        $this->store($contextid, 'notes.txt');
        $this->store($contextid, 'other.png', 8);
        $thumbnail = function (string $src) use ($contextid): ?string {
            $node = self::bookmark(['url' => 'https://a.example/', 'thumbnail' => $src]);
            $out = document::normalise(self::doc($node), $contextid, 7);
            return $out['content'] ? $out['content'][0]['attrs']['thumbnail'] : null;
        };
        $this->assertSame('@@PLUGINFILE@@/thumb.png', $thumbnail('@@PLUGINFILE@@/thumb.png'));
        $refusals = ['https://a.example/thumb.png', 'https://www.example.com/moodle/draftfile.php/5/user/draft/1/thumb.png',
            '@@PLUGINFILE@@/other.png', '@@PLUGINFILE@@/notes.txt', '@@PLUGINFILE@@/missing.png', '@@PLUGINFILE@@/../thumb.png'];
        foreach ($refusals as $refused) {
            $this->assertSame('', $thumbnail($refused), $refused);
        }
        $structural = document::normalise(self::doc(self::bookmark([
            'url' => 'https://a.example/', 'thumbnail' => '@@PLUGINFILE@@/missing.png',
        ])));
        $this->assertSame('@@PLUGINFILE@@/missing.png', $structural['content'][0]['attrs']['thumbnail']);
    }

    /**
     * A bookmark's thumbnail is a file the document names, so a save keeps it; the card removed, the file is pruned.
     */
    public function test_bookmark_thumbnail_is_kept_by_pruning(): void {
        $this->resetAfterTest();
        $contextid = (int) \context_system::instance()->id;
        $this->store($contextid, 'thumb.png');
        $this->store($contextid, 'orphan.png');
        $doc = document::normalise(self::doc(
            self::bookmark(['url' => 'https://a.example/', 'thumbnail' => '@@PLUGINFILE@@/thumb.png']),
            self::bookmark(['url' => 'https://b.example/'])
        ), $contextid, 7);
        $this->assertSame(['/thumb.png'], document::referenced_files($doc));
        $this->assertSame(1, document::prune_files($doc, $contextid, 7));
        $fs = get_file_storage();
        $this->assertTrue($fs->file_exists($contextid, document::COMPONENT, document::FILEAREA, 7, '/', 'thumb.png'));
        $this->assertFalse($fs->file_exists($contextid, document::COMPONENT, document::FILEAREA, 7, '/', 'orphan.png'));

        $this->assertSame(1, document::prune_files(document::normalise(self::doc(self::p('gone')), $contextid, 7), $contextid, 7));
        $this->assertFalse($fs->file_exists($contextid, document::COMPONENT, document::FILEAREA, 7, '/', 'thumb.png'));
    }

    /**
     * A bookmark renders as one link with no target, its thumbnail decorative and lazy, then its title, description and
     * site, every value escaped; a card without a title is named by its link, and the empty parts are left out.
     */
    public function test_render_bookmark(): void {
        $this->resetAfterTest();
        $html = $this->render(document::normalise(self::doc(self::bookmark([
            'url' => 'https://a.example/?a=1&b=2',
            'title' => 'Tom & <Jerry>',
            'description' => 'x < y',
            'publisher' => 'A "site"',
            'thumbnail' => '@@PLUGINFILE@@/thumb.png',
        ]))));
        $this->assertStringContainsString(
            '<a class="local-ivblocks-bookmark" href="https://a.example/?a=1&amp;b=2" rel="noopener">'
                . '<img class="local-ivblocks-bookmark-thumb" src="https://www.example.com/moodle/pluginfile.php/1/mod_flexbook/'
                . 'content/7/thumb.png" alt="" loading="lazy">'
                . '<span class="local-ivblocks-bookmark-text">'
                . '<span class="local-ivblocks-bookmark-title">Tom &amp; &lt;Jerry&gt;</span>'
                . '<span class="local-ivblocks-bookmark-description">x &lt; y</span>'
                . '<span class="local-ivblocks-bookmark-publisher">A &quot;site&quot;</span></span></a>',
            $html
        );
        $this->assertStringNotContainsString('target=', $html);

        $bare = $this->render(document::normalise(self::doc(self::bookmark(['url' => 'https://a.example/page']))));
        $this->assertStringContainsString(
            '<a class="local-ivblocks-bookmark" href="https://a.example/page" rel="noopener">'
                . '<span class="local-ivblocks-bookmark-text">'
                . '<span class="local-ivblocks-bookmark-title">https://a.example/page</span></span></a>',
            $bare
        );
        $this->assertStringNotContainsString('<img', $bare);

        $forged = $this->render(document::normalise(self::doc(self::bookmark([
            'url' => 'https://a.example/?q="><script>alert(1)</script>&r=<b>',
            'title' => '<script>x</script>',
        ]))));
        $this->assertStringNotContainsString('<script', $forged);
        $this->assertSame(1, substr_count($forged, '<a '));
        $this->assertSame(1, substr_count($forged, 'href='));
        // A row that never went through the form: the render applies the link rule on its own.
        $row = $this->render(self::doc(self::bookmark(['url' => 'javascript:alert(1)', 'title' => 'Go'])));
        $this->assertStringNotContainsString('javascript', $row);
        $this->assertStringNotContainsString('<a ', $row);
    }
}
