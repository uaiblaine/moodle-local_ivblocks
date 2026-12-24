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
     * The list is tests/fixtures/embed-links.json, the one the editor's jsdom harness reads too, so the two
     * halves of the allow-list cannot drift apart.
     *
     * @return array
     */
    public static function links_provider(): array {
        $fixture = json_decode(file_get_contents(__DIR__ . '/../fixtures/embed-links.json'), true, 512, JSON_THROW_ON_ERROR);
        $cases = [];
        foreach ($fixture as $case) {
            $cases[$case['label']] = [$case['service'], $case['url'], $case['id']];
        }
        return $cases;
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
        if ($expected !== null) {
            $this->assertTrue(embed::is_video_id($service, $expected));
        }
    }

    /**
     * The fixture covers every service and refuses something for each.
     */
    public function test_fixture_covers_every_service(): void {
        $fixture = json_decode(file_get_contents(__DIR__ . '/../fixtures/embed-links.json'), true);
        foreach (embed::SERVICES as $service) {
            $mine = array_filter($fixture, fn($case) => $case['service'] === $service);
            $this->assertNotEmpty(array_filter($mine, fn($case) => $case['id'] !== null), $service);
            $this->assertNotEmpty(array_filter($mine, fn($case) => $case['id'] === null), $service);
        }
    }

    /**
     * Ids that are not of a service's shape, newline included, are refused.
     */
    public function test_is_video_id_refuses_other_shapes(): void {
        $pub = '2PACX-1vTxJhs1SMd4q3t78e-n8-cwAYEVgOrEHMDl';
        $this->assertFalse(embed::is_video_id('googleslides', $pub . "\n"));
        $this->assertFalse(embed::is_video_id('googledocs', str_repeat('a', 201)));
        $this->assertFalse(embed::is_video_id('googleslides', 'short'));
        $this->assertFalse(embed::is_video_id('h5p', "demo/12345\n"));
        $this->assertFalse(embed::is_video_id('h5p', 'a.b/12345'));
        $this->assertFalse(embed::is_video_id('h5p', 'demo/' . str_repeat('1', 31)));
        $this->assertFalse(embed::is_video_id('h5p', '12345'));
        $this->assertFalse(embed::is_video_id('geogebra', "mcqjbpqy\n"));
        $this->assertFalse(embed::is_video_id('geogebra', 'abc'));
        $this->assertFalse(embed::is_video_id('instagram', 'abcdefghij'));
    }

    /**
     * The player URL is built from the id on the service's own host.
     */
    public function test_player_url(): void {
        $pub = '2PACX-1vTxJhs1SMd4q3t78e-n8-cwAYEVgOrEHMDl';
        $this->assertSame('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ', embed::player_url('youtube', 'dQw4w9WgXcQ'));
        $this->assertSame('https://player.vimeo.com/video/76979871?title=0&byline=0', embed::player_url('vimeo', '76979871'));
        $this->assertSame(
            'https://docs.google.com/presentation/d/e/' . $pub . '/embed?start=false&loop=false',
            embed::player_url('googleslides', $pub)
        );
        $this->assertSame(
            'https://docs.google.com/document/d/e/' . $pub . '/pub?embedded=true',
            embed::player_url('googledocs', $pub)
        );
        $this->assertSame('https://demo.h5p.com/content/12345/embed', embed::player_url('h5p', 'demo/12345'));
        $this->assertSame('https://www.geogebra.org/material/iframe/id/mcqjbpqy', embed::player_url('geogebra', 'mcqjbpqy'));
    }

    /**
     * The player URL comes from the id the link yielded, never from the link itself.
     */
    public function test_player_url_ignores_the_link_it_came_from(): void {
        $link = 'https://demo.h5p.com/content/12345/embed?redirect=https://evil.example/&x=1#frag';
        $id = embed::video_id('h5p', $link);
        $this->assertSame('https://demo.h5p.com/content/12345/embed', embed::player_url('h5p', $id));
        $link = 'https://docs.google.com/presentation/d/e/2PACX-1vTxJhs1SMd4q3t78e-n8/pub?next=https://evil.example/';
        $this->assertSame(
            'https://docs.google.com/presentation/d/e/2PACX-1vTxJhs1SMd4q3t78e-n8/embed?start=false&loop=false',
            embed::player_url('googleslides', embed::video_id('googleslides', $link))
        );
    }

    /**
     * Every service has a name, and a frame that is sandboxed, never allowed to navigate the page.
     */
    public function test_frames(): void {
        foreach (embed::SERVICES as $service) {
            $frame = embed::frame($service);
            $this->assertNotSame('', embed::service_name($service));
            $this->assertStringContainsString('allow-scripts', $frame['sandbox'], $service);
            $this->assertStringNotContainsString('top-navigation', $frame['sandbox'], $service);
        }
        $this->assertSame('Google Slides', embed::service_name('googleslides'));
        $this->assertSame('allow-scripts allow-same-origin', embed::frame('h5p')['sandbox']);
        $this->assertFalse(embed::frame('googledocs')['fullscreen']);
    }

    /**
     * The frames are those of tests/fixtures/embed-frames.json, which the editor's jsdom harness checks its preview
     * against, so the author's frame has the learner's permissions.
     */
    public function test_frames_are_the_editors(): void {
        $fixture = json_decode(file_get_contents(__DIR__ . '/../fixtures/embed-frames.json'), true, 512, JSON_THROW_ON_ERROR);
        $this->assertSame(embed::SERVICES, array_keys($fixture));
        foreach (embed::SERVICES as $service) {
            $this->assertSame($fixture[$service], embed::frame($service), $service);
        }
    }

    /**
     * The README's "Data stored" section names every service an embed loads from, with its host: administrators read
     * there which sites receive a learner's address.
     */
    public function test_readme_names_every_service_that_sees_the_learner(): void {
        $readme = file_get_contents(dirname(__DIR__, 2) . '/README.md');
        $this->assertSame(1, preg_match('~\nData stored\n-+\n(.*?)\n[^\n]+\n-{3,}\n~s', $readme, $match));
        $ids = ['h5p' => 'tenant/1'];
        foreach (embed::SERVICES as $service) {
            $host = parse_url(embed::player_url($service, $ids[$service] ?? 'x'), PHP_URL_HOST);
            $this->assertStringContainsString(embed::service_name($service), $match[1], $service);
            $this->assertStringContainsString(preg_replace('~^tenant\.~', '', $host), $match[1], $service);
        }
    }
}
