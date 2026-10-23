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
 * Tests for the embed allow-list: which links name a video, and the player URL built for them.
 *
 * The plugin supports Moodle 4.5, whose moodle-cs cannot read PHPUnit attributes, so the coverage and
 * the data provider stay in docblocks.
 *
 * @package    local_ivblocks
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 * @covers     \local_ivblocks\local\embed
 */
final class embed_test extends \basic_testcase {
    /**
     * Links and the id each must yield, or null when the link must be refused.
     *
     * @return array
     */
    public static function links_provider(): array {
        return [
            'youtube watch' => ['youtube', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', 'dQw4w9WgXcQ'],
            'youtube watch with time' => ['youtube', 'https://youtube.com/watch?v=dQw4w9WgXcQ&t=42', 'dQw4w9WgXcQ'],
            'youtube short link' => ['youtube', 'https://youtu.be/dQw4w9WgXcQ', 'dQw4w9WgXcQ'],
            'youtube shorts' => ['youtube', 'https://www.youtube.com/shorts/dQw4w9WgXcQ', 'dQw4w9WgXcQ'],
            'youtube embed' => ['youtube', 'https://www.youtube.com/embed/dQw4w9WgXcQ', 'dQw4w9WgXcQ'],
            'youtube id too short' => ['youtube', 'https://www.youtube.com/watch?v=abc', null],
            'youtube id with quote' => ['youtube', 'https://www.youtube.com/watch?v=dQw4w9WgX"Q', null],
            'youtube id with trailing newline' => ['youtube', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ%0A', null],
            'youtube lookalike host' => ['youtube', 'https://youtube.com.evil.example/watch?v=dQw4w9WgXcQ', null],
            'youtube javascript scheme' => ['youtube', 'javascript://youtube.com/watch?v=dQw4w9WgXcQ', null],
            'youtube id from another service host' => ['youtube', 'https://vimeo.com/dQw4w9WgXcQ', null],
            'vimeo page' => ['vimeo', 'https://vimeo.com/76979871', '76979871'],
            'vimeo player' => ['vimeo', 'https://player.vimeo.com/video/76979871', '76979871'],
            'vimeo non numeric' => ['vimeo', 'https://vimeo.com/channels/staffpicks', null],
            'vimeo other host' => ['vimeo', 'https://evil.example/76979871', null],
            'service not allowed' => ['instagram', 'https://www.instagram.com/p/abc/', null],
        ];
    }

    /**
     * Each link yields its id, and a refused link yields none.
     *
     * @dataProvider links_provider
     * @param string $service The service the editor named.
     * @param string $source The pasted link.
     * @param string|null $expected The id, or null.
     */
    public function test_video_id(string $service, string $source, ?string $expected): void {
        $this->assertSame($expected, embed::video_id($service, $source));
    }

    /**
     * The player URL is built from the id on the service's own host.
     */
    public function test_player_url(): void {
        $this->assertSame('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ', embed::player_url('youtube', 'dQw4w9WgXcQ'));
        $this->assertSame('https://player.vimeo.com/video/76979871?title=0&byline=0', embed::player_url('vimeo', '76979871'));
    }
}
