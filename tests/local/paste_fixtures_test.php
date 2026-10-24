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
 * The server keeps what the paste converter produces.
 *
 * tests/fixtures/paste/expected/ holds the blocks amd/src/paste/convert.js makes of each Word and Excel
 * fixture (tests/behat/paste.feature checks the converter against them). Each set must come through
 * document::normalise() whole: same blocks, same text, same list nesting, numbering and counter type,
 * same table cells and heading row. A converter output the server would change or drop is a paste that
 * looks right in the editor and wrong after the save. Image blocks are left out: they are stored only
 * with a file in the item's own area, which document_test covers.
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
     * Inline HTML in one spelling: the purifier writes `&nbsp;` as the character and `<br>` as `<br />`,
     * which the editor reads the same, so entities are decoded and line breaks spelled one way.
     *
     * @param string $html Inline HTML.
     * @return string
     */
    private static function canonical(string $html): string {
        return preg_replace('~<br\s*/?>~i', '<br>', html_entity_decode($html, ENT_QUOTES | ENT_HTML5, 'UTF-8'));
    }

    /**
     * List items as the server stores them: content and children, the editor's per-item meta left out.
     *
     * @param array $items Items.
     * @return array
     */
    private static function items(array $items): array {
        return array_map(fn(array $item): array => [
            'content' => self::canonical($item['content']),
            'items' => self::items($item['items']),
        ], $items);
    }

    /**
     * A block's data in a form both sides share.
     *
     * @param string $type The block type.
     * @param array $data The block data.
     * @return array
     */
    private static function comparable(string $type, array $data): array {
        switch ($type) {
            case 'list':
                return ['style' => $data['style'], 'meta' => $data['meta'], 'items' => self::items($data['items'])];
            case 'table':
                $data['content'] = array_map(
                    fn(array $row): array => array_map([self::class, 'canonical'], $row),
                    $data['content']
                );
                return $data;
            default:
                return array_map(fn($value) => is_string($value) ? self::canonical($value) : $value, $data);
        }
    }

    /**
     * Every converter output survives normalise() unchanged.
     *
     * @dataProvider expected_provider
     * @param string $file The expected output file.
     */
    public function test_converter_output_survives_normalise(string $file): void {
        $expected = json_decode(file_get_contents($file), true);
        $blocks = [];
        foreach ($expected['blocks'] as $i => $block) {
            if ($block['type'] !== 'image') {
                $blocks[] = ['id' => 'p' . $i, 'type' => $block['type'], 'data' => $block['data']];
            }
        }
        $stored = document::normalise(['time' => 1, 'version' => '2.31.7', 'blocks' => $blocks])['blocks'];

        $this->assertSame(array_column($blocks, 'type'), array_column($stored, 'type'), $expected['fixture']);
        foreach ($blocks as $i => $block) {
            $this->assertSame(
                self::comparable($block['type'], $block['data']),
                self::comparable($block['type'], $stored[$i]['data']),
                $expected['fixture'] . ', block ' . $i
            );
        }
    }
}
