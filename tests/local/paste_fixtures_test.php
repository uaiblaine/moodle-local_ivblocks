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
 * The server keeps what the Editor.js line's paste converter produced, through the migration.
 *
 * tests/fixtures/paste/expected/ holds the blocks amd/src/paste/convert.js makes of each Word and Excel
 * fixture (tests/behat/paste.feature checks the converter against them). Until the Tiptap editor's paste
 * replaces it (PLAN-v3, S5), the client still posts these blocks, so each set must come through
 * document::decode() and normalise() whole: one node per block, the same text, the same list nesting and
 * numbering, the same table cells and heading row. Image blocks are left out: they are stored only with a
 * file in the item's own area, which document_test covers.
 *
 * The plugin supports Moodle 4.5, whose moodle-cs cannot read PHPUnit attributes, so the coverage
 * stays in this docblock.
 *
 * @package    local_ivblocks
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 * @covers     \local_ivblocks\local\document
 */
final class paste_fixtures_test extends \advanced_testcase {
    /**
     * The expected converter outputs, one case per fixture.
     *
     * @return array
     */
    public static function expected_provider(): array {
        $cases = [];
        foreach (glob(__DIR__ . '/../fixtures/paste/expected/*.json') as $file) {
            $cases[basename($file, '.json')] = [$file];
        }
        return $cases;
    }

    /**
     * Text in one spelling: tags gone, entities decoded, a line break and any run of HTML whitespace one space.
     *
     * @param string $html Inline HTML, or text.
     * @return string
     */
    private static function canonical(string $html): string {
        $text = html_entity_decode(strip_tags(preg_replace('~<br\s*/?>~i', ' ', $html)), ENT_QUOTES | ENT_HTML5, 'UTF-8');
        return trim(preg_replace('~[ \t\n\r\f]+~', ' ', $text));
    }

    /**
     * The text of a normalised textblock, a hard break as a space.
     *
     * @param array $node A paragraph or heading.
     * @return string
     */
    private static function text(array $node): string {
        return self::canonical(implode('', array_map(
            fn(array $child): string => $child['type'] === 'hardBreak' ? ' ' : htmlspecialchars($child['text']),
            $node['content'] ?? []
        )));
    }

    /**
     * Editor.js list items as a tree of texts.
     *
     * @param array $items Items.
     * @return array
     */
    private static function editorjs_items(array $items): array {
        return array_map(
            fn(array $item): array => [self::canonical($item['content']), self::editorjs_items($item['items'])],
            $items
        );
    }

    /**
     * ProseMirror list items as a tree of texts.
     *
     * @param array $list A normalised list.
     * @return array
     */
    private static function items(array $list): array {
        return array_map(function (array $item): array {
            $nested = $item['content'][1] ?? null;
            return [self::text($item['content'][0]), $nested === null ? [] : self::items($nested)];
        }, $list['content']);
    }

    /**
     * Every converter output survives the migration and normalise() with its blocks, text, lists and tables.
     *
     * @dataProvider expected_provider
     * @param string $file The expected output file.
     */
    public function test_converter_output_survives_normalise(string $file): void {
        $expected = json_decode(file_get_contents($file), true);
        $blocks = array_values(array_filter($expected['blocks'], fn(array $block): bool => $block['type'] !== 'image'));
        $stored = document::normalise(document::decode(json_encode(['time' => 1, 'version' => '2.31.7', 'blocks' => $blocks])));
        $this->assertSame($stored, document::normalise($stored), $expected['fixture']);

        $types = ['paragraph' => 'paragraph', 'header' => 'heading', 'table' => 'table', 'quote' => 'blockquote',
            'delimiter' => 'horizontalRule'];
        $this->assertCount(count($blocks), $stored['content'], $expected['fixture']);
        foreach ($blocks as $i => $block) {
            $node = $stored['content'][$i];
            $data = $block['data'];
            $label = $expected['fixture'] . ', block ' . $i;
            if ($block['type'] === 'list') {
                $ordered = $data['style'] === 'ordered';
                $this->assertSame($ordered ? 'orderedList' : 'bulletList', $node['type'], $label);
                $start = $ordered ? (int) ($data['meta']['start'] ?? 1) : 1;
                $this->assertSame($start > 1 ? ['start' => $start] : null, $node['attrs'] ?? null, $label);
                $this->assertSame(self::editorjs_items($data['items']), self::items($node), $label);
                continue;
            }
            $this->assertSame($types[$block['type']], $node['type'], $label);
            switch ($block['type']) {
                case 'paragraph':
                    $this->assertSame(self::canonical($data['text']), self::text($node), $label);
                    break;
                case 'header':
                    $this->assertSame(max(2, min(4, (int) $data['level'])), $node['attrs']['level'], $label);
                    $this->assertSame(self::canonical($data['text']), self::text($node), $label);
                    break;
                case 'quote':
                    $this->assertSame(self::canonical($data['text']), self::text($node['content'][0]), $label);
                    break;
                case 'table':
                    $cells = array_map(fn(array $row): array => array_map(
                        fn(array $cell): string => self::text($cell['content'][0]),
                        $row['content']
                    ), $node['content']);
                    $this->assertSame(
                        array_map(fn(array $row): array => array_map([self::class, 'canonical'], $row), $data['content']),
                        $cells,
                        $label
                    );
                    $header = $node['content'][0]['content'][0]['type'] === 'tableHeader';
                    $this->assertSame(!empty($data['withHeadings']), $header, $label);
                    break;
            }
        }
    }
}
