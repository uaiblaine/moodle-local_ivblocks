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
 * The server keeps what the editor's paste makes of each Word, Excel and Google Docs fixture.
 *
 * tests/fixtures/paste/expected-pm/ holds the ProseMirror document the Tiptap editor builds from each clipboard
 * fixture (amd/src/editor/paste.js, generated and checked by the S5 jsdom harness). Each must come through
 * document::normalise() whole: the same blocks, text, marks, heading levels, list nesting and start numbers, table
 * cells, heading rows and spans. Images are left out: they are stored only with a file in the item's own area, which
 * document_test covers (two fixtures hold nothing but an image, so they store nothing). So is the editor's empty
 * last line, which normalise() drops as it drops any empty paragraph where blocks are counted.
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
    /** @var string[] Where an empty paragraph is dropped by normalise(): the places it counts blocks. */
    private const COUNTED = ['doc', 'ivBody', 'blockquote'];

    /**
     * The editor's trees, one case per fixture.
     *
     * @return array
     */
    public static function expected_provider(): array {
        $cases = [];
        foreach (glob(__DIR__ . '/../fixtures/paste/expected-pm/*.json') as $file) {
            $cases[basename($file, '.json')] = [$file];
        }
        return $cases;
    }

    /**
     * A tree as the test compares it: node types, the attributes the server keeps (heading level, list start, cell
     * spans), and text runs with their mark types and link targets.
     *
     * @param array $node A node.
     * @return array
     */
    private static function shape(array $node): array {
        if ($node['type'] === 'text') {
            $marks = array_map(
                fn(array $mark): string => $mark['type'] . ($mark['type'] === 'link' ? '=' . $mark['attrs']['href'] : ''),
                $node['marks'] ?? []
            );
            sort($marks);
            return ['text' => $node['text'], 'marks' => $marks];
        }
        $attrs = $node['attrs'] ?? [];
        $kept = [];
        if ($node['type'] === 'heading') {
            $kept['level'] = $attrs['level'];
        }
        if ($node['type'] === 'orderedList' && ($attrs['start'] ?? 1) > 1) {
            $kept['start'] = $attrs['start'];
        }
        foreach (['colspan', 'rowspan'] as $span) {
            if (($attrs[$span] ?? 1) > 1) {
                $kept[$span] = $attrs[$span];
            }
        }
        return ['type' => $node['type'], 'attrs' => $kept,
            'content' => array_map([self::class, 'shape'], $node['content'] ?? [])];
    }

    /**
     * The editor's tree without what the server does not keep from it: images (no file in an area here) and empty
     * paragraphs where blocks are counted.
     *
     * @param array $node A node.
     * @return array
     */
    private static function without_unkept(array $node): array {
        if (!isset($node['content'])) {
            return $node;
        }
        $content = [];
        foreach ($node['content'] as $child) {
            if ($child['type'] === 'image') {
                continue;
            }
            if (in_array($node['type'], self::COUNTED, true) && $child['type'] === 'paragraph' && empty($child['content'])) {
                continue;
            }
            $content[] = self::without_unkept($child);
        }
        $node['content'] = $content;
        return $node;
    }

    /**
     * Every pasted tree survives normalise() whole, and normalises to itself again.
     *
     * @dataProvider expected_provider
     * @param string $file The expected tree's file.
     */
    public function test_pasted_tree_survives_normalise(string $file): void {
        $this->resetAfterTest();
        $expected = json_decode(file_get_contents($file), true);
        $tree = self::without_unkept($expected['doc']);
        $stored = document::normalise($expected['doc']);
        $this->assertSame($stored, document::normalise($stored), $expected['fixture']);
        $this->assertSame(self::shape($tree), self::shape($stored), $expected['fixture']);
    }

    /**
     * The fixtures are all there: every clipboard capture has its tree, and nothing else does.
     */
    public function test_every_fixture_has_a_tree(): void {
        $root = __DIR__ . '/../fixtures/paste/';
        $names = [];
        foreach (['word' => 'html', 'excel' => 'json', 'gdocs' => 'html'] as $source => $extension) {
            foreach (glob("{$root}{$source}/*.{$extension}") as $file) {
                $names[] = $source . '-' . basename($file, '.' . $extension);
            }
        }
        $trees = array_map(fn(string $file): string => basename($file, '.json'), glob("{$root}expected-pm/*.json"));
        sort($names);
        sort($trees);
        $this->assertSame($names, $trees);
        $this->assertCount(44, $trees);
    }
}
