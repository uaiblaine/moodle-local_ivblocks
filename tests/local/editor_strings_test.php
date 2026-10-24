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
 * Tests for the editor's interface strings: the dictionary's shape, the language packs, and that every
 * English source string still exists in the vendored builds.
 *
 * The plugin supports Moodle 4.5, whose moodle-cs cannot read PHPUnit attributes, so the coverage
 * stays in this docblock.
 *
 * @package    local_ivblocks
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 * @covers     \local_ivblocks\local\editor_strings
 */
final class editor_strings_test extends \advanced_testcase {
    /**
     * @var string[] Source strings the builds compose at run time, each with the literal stem they come from.
     */
    private const COMPOSED = [
        'Heading 2' => 'Heading ${',
        'Heading 3' => 'Heading ${',
        'Heading 4' => 'Heading ${',
        'Align Left' => 'Align ${',
        'Align Center' => 'Align ${',
    ];

    /**
     * The `$string` array a language file of this plugin defines.
     *
     * @param string $lang The language directory.
     * @return array
     */
    private function lang_file(string $lang): array {
        $string = [];
        include(dirname(__DIR__, 2) . "/lang/{$lang}/local_ivblocks.php");
        return $string;
    }

    /**
     * The dictionary nests as Editor.js expects and every leaf is a non-empty string.
     */
    public function test_messages_shape(): void {
        $messages = editor_strings::messages();
        $this->assertSame(['ui', 'toolNames', 'tools', 'blockTunes'], array_keys($messages));
        $this->assertSame(get_string('ed_tooltext', 'local_ivblocks'), $messages['toolNames']['Text']);
        $this->assertSame(get_string('ed_entercaption', 'local_ivblocks'), $messages['tools']['embed']['Enter a caption']);

        $leaves = 0;
        array_walk_recursive($messages, function ($value) use (&$leaves) {
            $this->assertIsString($value);
            $this->assertNotSame('', trim($value));
            $leaves++;
        });
        $this->assertSame(array_sum(array_map('count', editor_strings::MESSAGES)), $leaves);
        $config = editor_strings::tool_config();
        $this->assertSame(
            ['warning', 'moodleimage', 'accordion', 'reveal', 'imageAlt', 'flipcard', 'markdown'],
            array_keys($config)
        );
        array_walk_recursive($config, function ($value) {
            $this->assertNotSame('', trim($value));
        });
        $this->assertSame(get_string('revealdefaultlabel', 'local_ivblocks'), $config['reveal']['defaultLabel']);
    }

    /**
     * Every string id the dictionary names exists in both language packs, and the packs hold the same keys.
     */
    public function test_language_packs(): void {
        $en = $this->lang_file('en');
        $ptbr = $this->lang_file('pt_br');
        $this->assertSame(array_keys($en), array_keys($ptbr), 'lang/en and lang/pt_br stay in lockstep.');

        $ids = [
            'ed_warningtitle', 'ed_warningmessage', 'ed_toolmoodleimage', 'ed_moodleimagechoose', 'ed_toolaccordion',
            'ed_accordiontitle', 'ed_accordionbody', 'ed_accordionopen', 'ed_accordionexclusive', 'ed_toolreveal',
            'ed_revealprompt', 'ed_reveallabel', 'ed_revealbody', 'revealdefaultlabel', 'ed_toolflipcard',
            'ed_flipcardfront', 'ed_flipcardback', 'ed_imagealt', 'ed_imagealthelp', 'ed_toolmarkdown',
            'ed_markdownplaceholder', 'ed_markdownopen', 'ed_markdownconvert', 'markdowncut', 'markdownfileerror',
            'markdownimages',
        ];
        foreach (editor_strings::MESSAGES as $strings) {
            $ids = array_merge($ids, array_values($strings));
        }
        foreach (array_unique($ids) as $id) {
            $this->assertArrayHasKey($id, $en, $id);
            $this->assertNotSame('', trim($ptbr[$id]), $id);
        }
    }

    /**
     * Every English source string is still in the vendored builds, so a library upgrade that rewords one
     * fails here instead of showing English in the editor.
     */
    public function test_source_strings_exist_in_the_vendored_builds(): void {
        $builds = '';
        foreach (glob(dirname(__DIR__, 2) . '/amd/src/libraries/*.js') as $file) {
            $builds .= file_get_contents($file);
        }
        $this->assertNotSame('', $builds);
        foreach (editor_strings::MESSAGES as $path => $strings) {
            foreach (array_keys($strings) as $source) {
                $needle = self::COMPOSED[$source] ?? $source;
                $this->assertStringContainsString($needle, $builds, "{$path}: {$source}");
            }
        }
    }
}
