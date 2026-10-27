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
 * The editor's schema and the server's allow-list agree (PLAN-v3, D2).
 *
 * tests/fixtures/schema.json is what the editor's extensions (amd/src/editor/schema.js) build, dumped from
 * amd/build by vendor/tiptap/schema.mjs (docs/VENDOR.md, "The schema dump"). A node or mark added on one side
 * only fails here: one the editor offers and the server drops is content every save loses, one the server keeps
 * and the editor lacks is a document the editor refuses to open.
 *
 * The plugin supports Moodle 4.5, whose moodle-cs cannot read PHPUnit attributes, so the coverage stays in
 * this docblock.
 *
 * @package    local_ivblocks
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 * @covers     \local_ivblocks\local\document
 */
final class schema_lockstep_test extends \basic_testcase {
    /**
     * @var string[] Node types of the editor's schema that the server does not keep. None today: StarterKit's code
     * block is configured off in schema.js and its document replaced, and Details, which the bundle carries, is not
     * in the schema (the accordion and the reveal are our own nodes). A StarterKit part offered later but not stored
     * goes here, with the reason.
     */
    private const EDITOR_ONLY_NODES = [];

    /** @var string[] Mark types of the editor's schema that the server does not keep. None today, as above. */
    private const EDITOR_ONLY_MARKS = [];

    /**
     * @var array Attributes of the editor's schema that the server drops, by node type, each for a reason:
     * - image title, width and height: the learner page draws an image at its own size, its text is alt and caption;
     * - table cell colwidth and align: columns take their width from the page, and Excel's alignment is not kept;
     * - orderedList type: the counter type, dropped in the migration by the owner's answer; the theme numbers lists.
     */
    private const DROPPED_NODE_ATTRS = [
        'image' => ['height', 'title', 'width'],
        'tableCell' => ['align', 'colwidth'],
        'tableHeader' => ['align', 'colwidth'],
        'orderedList' => ['type'],
    ];

    /**
     * @var array Attributes of the editor's marks that the server drops: a link's class, rel, target and title are
     * the render's (rel="noopener", no target), never the author's.
     */
    private const DROPPED_MARK_ATTRS = [
        'link' => ['class', 'rel', 'target', 'title'],
    ];

    /**
     * The schema dump.
     *
     * @return array
     */
    private static function schema(): array {
        return json_decode(file_get_contents(dirname(__DIR__) . '/fixtures/schema.json'), true);
    }

    /**
     * Every node type of the editor is kept by the server, and the server keeps no other.
     */
    public function test_node_types_agree(): void {
        $editor = array_keys(self::schema()['nodes']);
        $server = array_keys(document::NODE_ATTRS);
        sort($editor);
        sort($server);
        $this->assertSame([], array_values(array_diff($editor, $server, self::EDITOR_ONLY_NODES)), 'Offered by the editor only.');
        $this->assertSame([], array_values(array_diff($server, $editor)), 'Kept by the server only.');
        $this->assertSame('doc', self::schema()['topNode']);
    }

    /**
     * Every mark of the editor is kept by the server in the editor's order, which is the order ProseMirror requires
     * of a text node's marks.
     */
    public function test_marks_agree_in_order(): void {
        $editor = array_values(array_diff(array_keys(self::schema()['marks']), self::EDITOR_ONLY_MARKS));
        $this->assertSame($editor, array_keys(document::MARK_ATTRS));
    }

    /**
     * Each node's and mark's attributes are the editor's, less the ones dropped on purpose and the global ones, which
     * test_global_attributes_sit_on_the_top_level_types() checks.
     */
    public function test_attributes_agree(): void {
        $schema = self::schema();
        foreach (document::NODE_ATTRS as $type => $kept) {
            $editor = array_keys($schema['nodes'][$type]['attrs']);
            $expected = array_values(array_diff($editor, self::DROPPED_NODE_ATTRS[$type] ?? [], document::GLOBAL_ATTRS));
            sort($kept);
            sort($expected);
            $this->assertSame($expected, $kept, $type);
        }
        foreach (document::MARK_ATTRS as $type => $kept) {
            $editor = array_keys($schema['marks'][$type]['attrs']);
            $expected = array_values(array_diff($editor, self::DROPPED_MARK_ATTRS[$type] ?? []));
            sort($kept);
            sort($expected);
            $this->assertSame($expected, $kept, $type);
        }
    }

    /**
     * The editor's global attributes (the entrance animation, PLAN-v5 D11) sit on exactly the types the server lets
     * stand at the document's top level, where document::normalise() keeps them, and on no other; none is also a type's
     * own attribute.
     */
    public function test_global_attributes_sit_on_the_top_level_types(): void {
        $nodes = self::schema()['nodes'];
        $top = array_merge(document::BLOCK_TYPES, document::CONTAINER_TYPES, document::TOC_TYPES);
        sort($top);
        $this->assertSame(['animate'], document::GLOBAL_ATTRS);
        foreach (document::GLOBAL_ATTRS as $name) {
            $carriers = array_keys(array_filter($nodes, fn(array $node): bool => array_key_exists($name, $node['attrs'])));
            sort($carriers);
            $this->assertSame($top, $carriers, $name);
            $this->assertSame(['default' => null], $nodes['paragraph']['attrs'][$name], 'Nothing stored for none.');
        }
        foreach (document::NODE_ATTRS as $type => $kept) {
            $this->assertSame([], array_intersect($kept, document::GLOBAL_ATTRS), $type);
        }
    }

    /**
     * The groups the server reads: the block nodes, the containers, the table of contents, and the document that admits
     * the three, with an
     * ivBody that admits blocks only (so a container never nests) and an ivTitle that holds unmarked text.
     */
    public function test_groups_and_content_agree(): void {
        $nodes = self::schema()['nodes'];
        $group = function (string $name) use ($nodes): array {
            $members = array_keys(array_filter(
                $nodes,
                fn(array $node): bool => in_array($name, explode(' ', $node['group'] ?? ''), true)
            ));
            sort($members);
            return $members;
        };
        $blocks = document::BLOCK_TYPES;
        $containers = document::CONTAINER_TYPES;
        sort($blocks);
        sort($containers);
        $this->assertSame($blocks, $group('block'));
        $this->assertSame($containers, $group('container'));
        $this->assertSame([], array_intersect($blocks, $containers));
        $toc = document::TOC_TYPES;
        sort($toc);
        $this->assertSame($toc, $group('toc'));
        $this->assertSame([], array_intersect($toc, $blocks, $containers));
        $this->assertTrue($nodes['tableOfContents']['atom'], 'The table of contents holds nothing.');

        $this->assertSame('(block | container | toc)+', $nodes['doc']['content']);
        $this->assertSame('block+', $nodes['ivBody']['content']);
        $this->assertSame('text*', $nodes['ivTitle']['content']);
        $this->assertSame('', $nodes['ivTitle']['marks']);
        $this->assertSame('ivTitle image? ivBody', $nodes['flipcard']['content']);
        foreach (['callout', 'reveal', 'accordionPanel'] as $type) {
            $this->assertSame('ivTitle ivBody', $nodes[$type]['content'], $type);
        }
        $this->assertSame('accordionPanel+', $nodes['accordion']['content']);
        $this->assertSame('paragraph block*', $nodes['listItem']['content'], 'A list item starts with a paragraph.');
        $this->assertSame('_', self::schema()['marks']['code']['excludes'], 'Inline code stands alone.');
    }
}
