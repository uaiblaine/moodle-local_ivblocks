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
 * Tests for the Editor.js document normaliser and renderer.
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
     * A document with one block of each supported type, plus noise the normaliser must drop.
     *
     * @param string $imageurl The image block's URL.
     * @return array
     */
    private function sample(string $imageurl): array {
        return [
            'time' => 1,
            'version' => '2.31.7',
            'blocks' => [
                ['id' => 'h1', 'type' => 'header', 'data' => ['text' => 'Title', 'level' => 1]],
                ['id' => 'p1', 'type' => 'paragraph', 'data' => ['text' => 'Hi <b>there</b><script>alert(1)</script>']],
                ['id' => 'i1', 'type' => 'image', 'data' => ['file' => ['url' => $imageurl], 'caption' => 'Cap']],
                ['id' => 'r1', 'type' => 'raw', 'data' => ['html' => '<iframe src="https://evil.example"></iframe>']],
            ],
        ];
    }

    /**
     * Unknown block types go, heading levels are clamped and slashes survive encoding.
     */
    public function test_normalise_and_encode(): void {
        $doc = document::normalise($this->sample('@@PLUGINFILE@@/a.png'));
        $this->assertSame(['header', 'paragraph', 'image'], array_column($doc['blocks'], 'type'));
        $this->assertSame(2, $doc['blocks'][0]['data']['level']);
        $this->assertStringContainsString('@@PLUGINFILE@@/a.png', document::encode($doc));
    }

    /**
     * An image that does not name a file in the item's own area is dropped; one that does survives.
     */
    public function test_normalise_keeps_only_own_files(): void {
        $this->resetAfterTest();
        $context = \context_system::instance();
        get_file_storage()->create_file_from_string([
            'contextid' => $context->id,
            'component' => document::COMPONENT,
            'filearea' => document::FILEAREA,
            'itemid' => 7,
            'filepath' => '/',
            'filename' => 'a b.png',
        ], 'x');

        $kept = document::normalise($this->sample('@@PLUGINFILE@@/a%20b.png'), $context->id, 7);
        $this->assertContains('image', array_column($kept['blocks'], 'type'));

        foreach (['@@PLUGINFILE@@/missing.png', 'https://example.com/a.png', 'javascript:alert(1)'] as $url) {
            $dropped = document::normalise($this->sample($url), $context->id, 7);
            $this->assertNotContains('image', array_column($dropped['blocks'], 'type'), $url);
        }
    }

    /**
     * The rendered HTML carries the cleaned inline markup and a pluginfile URL, and no script.
     */
    public function test_render(): void {
        global $OUTPUT;
        $this->resetAfterTest();
        $context = \context_system::instance();
        $html = $OUTPUT->render_from_template(
            'local_ivblocks/content',
            document::export_for_template($this->sample('@@PLUGINFILE@@/a.png'), $context->id, 7)
        );
        $this->assertStringContainsString('<h2 class="h4">Title</h2>', $html);
        $this->assertStringContainsString('Hi <b>there</b>', $html);
        $this->assertStringNotContainsString('<script', $html);
        $this->assertStringNotContainsString('evil.example', $html);
        $this->assertStringContainsString('/pluginfile.php/' . $context->id . '/mod_flexbook/content/7/a.png', $html);
    }
}
