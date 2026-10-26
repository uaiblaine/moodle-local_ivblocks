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
 * Tests for the migration read path (PLAN-v3, D3): every Editor.js shape of the v1 and v2 lines becomes the
 * ProseMirror tree the owner's answers describe, and renders.
 *
 * tests/fixtures/editorjs-item4.json is item 4 of the m502 stack, the document that holds every v2 block type,
 * copied as stored.
 *
 * The plugin supports Moodle 4.5, whose moodle-cs cannot read PHPUnit attributes, so the coverage stays in
 * this docblock.
 *
 * @package    local_ivblocks
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 * @covers     \local_ivblocks\local\document
 */
final class migration_test extends \advanced_testcase {
    /**
     * An Editor.js document of the given blocks, converted and normalised.
     *
     * @param array ...$blocks Blocks as [type, data] or [type, data, tunes].
     * @return array
     */
    private static function convert(array ...$blocks): array {
        $editorjs = ['time' => 1, 'version' => '2.31.7', 'blocks' => array_map(function (array $block): array {
            $out = ['id' => 'x', 'type' => $block[0], 'data' => $block[1]];
            if (isset($block[2])) {
                $out['tunes'] = $block[2];
            }
            return $out;
        }, $blocks)];
        return document::normalise(document::decode(json_encode($editorjs)));
    }

    /**
     * A text node.
     *
     * @param string $text The text.
     * @param array $marks Its marks, as type names or mark arrays.
     * @return array
     */
    private static function t(string $text, array $marks = []): array {
        $marks = array_map(fn($mark): array => is_string($mark) ? ['type' => $mark] : $mark, $marks);
        return $marks ? ['type' => 'text', 'text' => $text, 'marks' => $marks] : ['type' => 'text', 'text' => $text];
    }

    /**
     * A paragraph of the given inline nodes.
     *
     * @param array ...$inline The inline nodes.
     * @return array
     */
    private static function p(array ...$inline): array {
        return $inline ? ['type' => 'paragraph', 'content' => $inline] : ['type' => 'paragraph'];
    }

    /**
     * Item 4 of m502 becomes the tree of the owner's answers, node by node.
     */
    public function test_item4_converts(): void {
        $doc = document::normalise(document::decode(file_get_contents(dirname(__DIR__) . '/fixtures/editorjs-item4.json')));
        $this->assertSame(
            ['paragraph', 'heading', 'flipcard', 'image', 'orderedList', 'image', 'blockquote', 'horizontalRule', 'table',
                'callout', 'embed', 'accordion', 'reveal', 'flipcard', 'image'],
            array_column($doc['content'], 'type')
        );
        [$text, $heading, $card, $alt, $list, $caption, $quote, , $table, $callout, $embed, $accordion, $reveal, $card2, $last]
            = $doc['content'];

        $this->assertSame(self::p(
            self::t('Texto com '),
            self::t('negrito', ['bold']),
            self::t(', '),
            self::t('itálico', ['italic']),
            self::t(', '),
            self::t('sublinhado', ['underline']),
            self::t(', '),
            self::t('destaque', ['highlight']),
            self::t(' e '),
            self::t('código', ['code']),
            self::t(', e um '),
            self::t('link', [['type' => 'link', 'attrs' => ['href' => 'https://moodle.org']]]),
            self::t('.')
        ), $text);
        $this->assertSame(['type' => 'heading', 'attrs' => ['level' => 2], 'content' => [self::t('Todos os blocos')]], $heading);
        $this->assertSame([
            ['type' => 'ivTitle', 'content' => [self::t('asd')]],
            ['type' => 'ivBody', 'content' => [self::p(self::t('asd'))]],
        ], $card['content']);
        $this->assertSame([
            'src' => '@@PLUGINFILE@@/atendimento-pre-hospitalar.jpg',
            'alt' => 'Socorrista leva uma maca até a ambulância',
            'caption' => '',
            'wide' => false,
        ], $alt['attrs']);
        $this->assertSame(['type' => 'orderedList', 'content' => [
            ['type' => 'listItem', 'content' => [
                self::p(self::t('Primeiro item')),
                ['type' => 'orderedList', 'content' => [['type' => 'listItem', 'content' => [self::p(self::t('Subitem'))]]]],
            ]],
            ['type' => 'listItem', 'content' => [self::p(self::t('Segundo item'))]],
        ]], $list);
        $this->assertSame('Legenda <com> & símbolos', $caption['attrs']['caption'], 'An escaped caption becomes its text.');
        $this->assertSame([self::p(self::t('Uma citação curta.')), self::p(self::t("\u{2014} Autor"))], $quote['content']);
        $this->assertSame(['tableHeader', 'tableHeader'], array_column($table['content'][0]['content'], 'type'));
        $this->assertSame(['tableCell', 'tableCell'], array_column($table['content'][2]['content'], 'type'));
        $this->assertSame([self::p(self::t('4'))], $table['content'][2]['content'][1]['content']);
        $this->assertSame([
            ['type' => 'ivTitle', 'content' => [self::t('Atenção')]],
            ['type' => 'ivBody', 'content' => [self::p(self::t('Este é um aviso.'))]],
        ], $callout['content']);
        $this->assertSame(['service' => 'youtube', 'id' => 'dQw4w9WgXcQ', 'caption' => 'Um vídeo'], $embed['attrs']);

        $this->assertSame(['exclusive' => true], $accordion['attrs']);
        $this->assertSame([
            ['type' => 'accordionPanel', 'attrs' => ['open' => false], 'content' => [
                ['type' => 'ivTitle', 'content' => [self::t('Primeiro painel')]],
                ['type' => 'ivBody', 'content' => [self::p(self::t('Linha um'), ['type' => 'hardBreak'], self::t('Linha dois'))]],
            ]],
            ['type' => 'accordionPanel', 'attrs' => ['open' => false], 'content' => [
                ['type' => 'ivTitle', 'content' => [self::t('Segundo painel')]],
                ['type' => 'ivBody', 'content' => [self::p()]],
            ]],
        ], $accordion['content']);

        $this->assertSame(['label' => 'Ver & conferir <ok>'], $reveal['attrs'], 'The escaped label becomes its text.');
        $this->assertSame([
            ['type' => 'ivTitle', 'content' => [self::t('Quanto é 2 + 2?')]],
            ['type' => 'ivBody', 'content' => [self::p(self::t('Quatro'))]],
        ], $reveal['content']);
        $this->assertSame('Painéis que abrem e fecham', $card2['content'][1]['content'][0]['content'][0]['text']);
        $this->assertSame('Assinatura', $last['attrs']['caption']);
    }

    /**
     * Item 4 renders, converted, with the learner markup of every block it holds.
     */
    public function test_item4_renders(): void {
        global $OUTPUT;
        $doc = document::decode(file_get_contents(dirname(__DIR__) . '/fixtures/editorjs-item4.json'));
        $html = preg_replace('/>\s+</', '><', $OUTPUT->render_from_template(
            'local_ivblocks/content',
            document::export_for_template($doc, 1, 4)
        ));
        $this->assertStringContainsString(
            '<p>Texto com <strong>negrito</strong>, <em>itálico</em>, <u>sublinhado</u>, '
                . '<mark class="local-ivblocks-mark">destaque</mark> e <code>código</code>, e um '
                . '<a rel="noopener" href="https://moodle.org">link</a>.</p>',
            $html
        );
        $this->assertStringContainsString(
            '<figcaption class="text-muted small mt-1">Legenda &lt;com&gt; &amp; símbolos</figcaption>',
            $html
        );
        $this->assertStringContainsString('src="https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ" title="Um vídeo"', $html);
        $this->assertSame(2, substr_count($html, '<details class="local-ivblocks-panel" name="local-ivblocks-4-1">'));
        $this->assertStringContainsString('<div class="local-ivblocks-panel-body"><p>Linha um<br />Linha dois</p></div>', $html);
        $this->assertStringContainsString('btn btn-secondary">Ver &amp; conferir &lt;ok&gt;</summary>', $html);
        $this->assertSame(2, substr_count($html, '<div class="local-ivblocks-flipcards">'), 'The two cards are not adjacent.');
        $this->assertStringContainsString('<p class="local-ivblocks-warning-title mb-1">Atenção</p>', $html);
    }

    /**
     * Every inline element Editor.js wrote becomes its mark; a script's text, a style and unknown elements' tags go,
     * the text of the last stays, and whitespace collapses as the browser drew it.
     */
    public function test_inline_markup(): void {
        $doc = self::convert(['paragraph', ['text' => "<b>b</b><strong>s</strong> <i>i</i><em>e</em> <u>u</u> <s>x</s>"
            . "<del>d</del>\n" . ' <code class="inline-code">c</code> <mark class="cdx-marker">m</mark> <sub>2</sub><sup>3</sup>'
            . '<span style="color:red">span</span><script>alert(1)</script><style>p{}</style> <a href="https://a.example/">a</a>'
            . '<a href="javascript:alert(2)">j</a> &lt;ok&gt; &amp;&nbsp;x<br>y']]);
        $this->assertSame(self::p(
            self::t('bs', ['bold']),
            self::t(' '),
            self::t('ie', ['italic']),
            self::t(' '),
            self::t('u', ['underline']),
            self::t(' '),
            self::t('xd', ['strike']),
            self::t(' '),
            self::t('c', ['code']),
            self::t(' '),
            self::t('m', ['highlight']),
            self::t(' '),
            self::t('2', ['subscript']),
            self::t('3', ['superscript']),
            self::t('span '),
            self::t('a', [['type' => 'link', 'attrs' => ['href' => 'https://a.example/']]]),
            self::t("j <ok> &\u{00A0}x"),
            ['type' => 'hardBreak'],
            self::t('y')
        ), $doc['content'][0]);
    }

    /**
     * Lists: the nested items of list 2.x and the strings of 1.x; a checklist is a bulleted list; the start number
     * is kept and the counter type dropped; nested lists take their parent's style, LIST_MAX_DEPTH deep.
     */
    public function test_lists(): void {
        $deep = ['content' => 'l4', 'items' => []];
        foreach (['l3', 'l2', 'l1'] as $level) {
            $deep = ['content' => $level, 'items' => [$deep]];
        }
        $doc = self::convert(
            ['list', ['style' => 'ordered', 'meta' => ['start' => 3, 'counterType' => 'lower-roman'], 'items' => [$deep]]],
            ['list', ['style' => 'unordered', 'items' => ['legacy', 'strings']]],
            ['list', ['style' => 'checklist', 'items' => [['content' => 'done', 'meta' => ['checked' => true], 'items' => []]]]],
            ['list', ['style' => 'ordered', 'meta' => ['start' => -2], 'items' => [['content' => 'one']]]]
        );
        [$ordered, $legacy, $checklist, $negative] = $doc['content'];
        $this->assertSame(['start' => 3], $ordered['attrs']);
        $l2 = $ordered['content'][0]['content'][1];
        $this->assertSame('orderedList', $l2['type']);
        $l3 = $l2['content'][0]['content'][1];
        $this->assertSame([self::p(self::t('l3'))], $l3['content'][0]['content'], 'The fourth level drops.');
        $this->assertSame(['bulletList', 2], [$legacy['type'], count($legacy['content'])]);
        $this->assertSame([self::p(self::t('strings'))], $legacy['content'][1]['content']);
        $this->assertSame('bulletList', $checklist['type']);
        $this->assertArrayNotHasKey('attrs', $negative);
    }

    /**
     * Images keep src, alt from the tune and caption as text, and "stretched" as wide; border and background drop.
     * Quotes become blockquotes with the caption as a last paragraph, their alignment dropped.
     */
    public function test_images_and_quotes(): void {
        $doc = self::convert(
            ['image', ['file' => ['url' => '@@PLUGINFILE@@/a.png'], 'caption' => '<b>Cap</b> &amp; co', 'withBorder' => true,
                'withBackground' => true, 'stretched' => true], ['imageAlt' => ['text' => 'Alt &quot;x&quot;']]],
            ['image', ['file' => ['url' => 'https://evil.example/a.png']]],
            ['quote', ['text' => 'Quoted', 'caption' => '', 'alignment' => 'center']],
            ['quote', ['text' => '', 'caption' => '']]
        );
        $this->assertSame(['image', 'blockquote'], array_column($doc['content'], 'type'));
        $this->assertSame(
            ['src' => '@@PLUGINFILE@@/a.png', 'alt' => 'Alt "x"', 'caption' => 'Cap & co', 'wide' => true],
            $doc['content'][0]['attrs']
        );
        $this->assertSame(['type' => 'blockquote', 'content' => [self::p(self::t('Quoted'))]], $doc['content'][1]);
    }

    /**
     * Tables: rows of inline cells, the first row of header cells when flagged, "stretched" dropped, rows that are not
     * lists skipped; the server's caps then apply.
     */
    public function test_tables(): void {
        $content = array_fill(0, 60, array_fill(0, 20, 'c'));
        $content[0] = 'not a row';
        $doc = self::convert(
            ['table', ['withHeadings' => true, 'stretched' => true, 'content' => $content]],
            ['table', ['withHeadings' => false, 'content' => [['<b>a</b>', 7]]]],
            ['table', ['content' => 'x']]
        );
        $this->assertSame(['table', 'table'], array_column($doc['content'], 'type'));
        $rows = $doc['content'][0]['content'];
        $this->assertCount(document::TABLE_MAX_ROWS, $rows);
        $this->assertCount(document::TABLE_MAX_COLS, $rows[0]['content']);
        $this->assertSame('tableHeader', $rows[0]['content'][0]['type']);
        $this->assertSame('tableCell', $rows[1]['content'][0]['type']);
        $this->assertSame([
            ['type' => 'tableCell', 'content' => [self::p(self::t('a', ['bold']))]],
            ['type' => 'tableCell', 'content' => [self::p(self::t('7'))]],
        ], $doc['content'][1]['content'][0]['content']);
    }

    /**
     * A warning becomes a callout; an embed keeps its service and the id read from its source link, its caption as
     * text, and drops its size and stored player URL; an embed whose link names no video drops.
     */
    public function test_warnings_and_embeds(): void {
        $doc = self::convert(
            ['warning', ['title' => '', 'message' => 'Only a message']],
            ['warning', ['title' => '', 'message' => '']],
            ['embed', ['service' => 'vimeo', 'source' => 'https://vimeo.com/76979871', 'embed' => 'https://evil.example/',
                'width' => 580, 'height' => 320, 'caption' => 'V']],
            ['embed', ['service' => 'youtube', 'source' => 'https://evil.example/watch?v=dQw4w9WgXcQ']],
            ['embed', ['service' => 'facebook', 'source' => 'https://facebook.com/x']]
        );
        $this->assertSame(['callout', 'embed'], array_column($doc['content'], 'type'));
        $this->assertSame([
            ['type' => 'ivTitle'],
            ['type' => 'ivBody', 'content' => [self::p(self::t('Only a message'))]],
        ], $doc['content'][0]['content']);
        $this->assertSame(['service' => 'vimeo', 'id' => '76979871', 'caption' => 'V'], $doc['content'][1]['attrs']);
    }

    /**
     * Consecutive accordion blocks become one accordion, exclusive when its first panel was; any other block starts a
     * new one. Reveals and flip cards become their nodes; one with an empty answer, front or back drops.
     */
    public function test_accordions_reveals_and_flipcards(): void {
        $panel = fn(string $title, bool $exclusive, bool $open = false): array => ['accordion', [
            'title' => $title,
            'body' => "{$title} body",
            'open' => $open,
            'exclusive' => $exclusive,
        ]];
        $doc = self::convert(
            $panel('A1', true, true),
            $panel('A2', false),
            ['delimiter', []],
            $panel('B1', false),
            $panel('B2', true),
            ['reveal', ['prompt' => '<b>Why?</b>', 'label' => '<b>Go</b>', 'body' => 'Because']],
            ['reveal', ['prompt' => 'No answer', 'body' => ' ']],
            ['flipcard', ['front' => 'F', 'back' => 'B']],
            ['flipcard', ['front' => 'F', 'back' => '']],
            ['flipcard', ['front' => '', 'back' => 'B']]
        );
        $this->assertSame(
            ['accordion', 'horizontalRule', 'accordion', 'reveal', 'flipcard'],
            array_column($doc['content'], 'type')
        );
        [$first, , $second, $reveal, $card] = $doc['content'];
        $this->assertSame(['exclusive' => true], $first['attrs']);
        $this->assertSame([['open' => true], ['open' => false]], array_column($first['content'], 'attrs'));
        $this->assertSame(['exclusive' => false], $second['attrs']);
        $this->assertSame(
            [self::p(self::t('B2 body'))],
            $second['content'][1]['content'][1]['content']
        );
        $this->assertSame(['label' => 'Go'], $reveal['attrs']);
        $this->assertSame([self::t('Why?')], $reveal['content'][0]['content'], 'The title is text.');
        $this->assertSame([
            ['type' => 'ivTitle', 'content' => [self::t('F')]],
            ['type' => 'ivBody', 'content' => [self::p(self::t('B'))]],
        ], $card['content']);
    }

    /**
     * Malformed rows convert to what can be kept: unknown and raw blocks drop, data that is not an object is empty,
     * and a header keeps a level from 2 to 4 or becomes level 2.
     */
    public function test_malformed_blocks(): void {
        $doc = document::normalise(document::decode(json_encode(['blocks' => [
            'not a block',
            ['type' => 'raw', 'data' => ['html' => '<iframe src="https://evil.example"></iframe>']],
            ['type' => 'code', 'data' => ['code' => 'x']],
            ['type' => 'paragraph', 'data' => 'not data'],
            ['type' => 'paragraph'],
            ['type' => ['paragraph'], 'data' => ['text' => 'x']],
            ['type' => 'header', 'data' => ['text' => 'one', 'level' => 1]],
            ['type' => 'header', 'data' => ['text' => 'three', 'level' => '3']],
            ['type' => 'header', 'data' => ['text' => ['x'], 'level' => 9]],
            ['type' => 'paragraph', 'data' => ['text' => 'kept']],
        ]])));
        $this->assertSame(
            [
                ['type' => 'heading', 'attrs' => ['level' => 2], 'content' => [self::t('one')]],
                ['type' => 'heading', 'attrs' => ['level' => 3], 'content' => [self::t('three')]],
                self::p(self::t('kept')),
            ],
            $doc['content']
        );
    }

    /**
     * The blocks the Editor.js line's Markdown conversion made (tests/fixtures/markdown_conversion.json) convert with
     * their text and marks, while raw HTML and a script link stay text.
     */
    public function test_markdown_conversion(): void {
        global $OUTPUT;
        $doc = document::decode(file_get_contents(dirname(__DIR__) . '/fixtures/markdown_conversion.json'));
        $normalised = document::normalise($doc);
        $this->assertSame(
            ['heading', 'heading', 'paragraph', 'bulletList', 'orderedList', 'blockquote', 'horizontalRule', 'table', 'paragraph',
                'paragraph'],
            array_column($normalised['content'], 'type'),
            'The image launcher is not a block.'
        );
        $html = $OUTPUT->render_from_template('local_ivblocks/content', document::export_for_template($doc, 1, 7));
        $this->assertStringContainsString('<strong>bold</strong>', $html);
        $this->assertStringContainsString('<code>code &lt;tag&gt;</code>', $html);
        $this->assertStringContainsString('<a rel="noopener" href="https://moodle.org">a link</a>', $html);
        $this->assertStringNotContainsString('javascript:', $html);
        $this->assertStringContainsString('&lt;div onclick=', $html);
        $this->assertStringNotContainsString('<div onclick', $html);
    }
}
