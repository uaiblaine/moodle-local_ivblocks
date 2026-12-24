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

use local_ivblocks\canned_curl;

/**
 * Tests for the preview of a web page (PLAN-v5, D7): the links it fetches, what a fetch accepts, how a page is read, and
 * the thumbnail's copy in the user's draft area. Every request goes through a canned_curl: nothing reaches the network.
 *
 * The plugin supports Moodle 4.5, whose moodle-cs cannot read PHPUnit attributes, so the coverage stays in this
 * docblock.
 *
 * @package    local_ivblocks
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 * @covers     \local_ivblocks\local\link_preview
 */
final class link_preview_test extends \advanced_testcase {
    /** @var string The page every test previews. */
    private const PAGE = 'https://site.example/articles/one.html';

    /**
     * Load the canned \curl.
     */
    public static function setUpBeforeClass(): void {
        global $CFG;
        parent::setUpBeforeClass();
        require_once($CFG->libdir . '/filelib.php');
        require_once(__DIR__ . '/../fixtures/canned_curl.php');
    }

    /**
     * A canned \curl answering the given pages, and a previewer that asks it.
     *
     * @param array $pages URL => page, as canned_curl::$pages takes them.
     * @return array [link_preview, canned_curl]
     */
    private static function previewer(array $pages): array {
        $curl = new canned_curl();
        $curl->pages = $pages;
        return [new link_preview(fn(): \curl => $curl), $curl];
    }

    /**
     * An HTML page with the given head.
     *
     * @param string $head The head's markup.
     * @param string $type The answer's type.
     * @return array A page for canned_curl.
     */
    private static function html(string $head, string $type = 'text/html; charset=utf-8'): array {
        return ['body' => "<!doctype html><html><head>{$head}</head><body><p>Body</p></body></html>", 'type' => $type];
    }

    /**
     * The bytes of a PNG of 2 by 2 pixels.
     *
     * @return string
     */
    private static function png(): string {
        $image = imagecreatetruecolor(2, 2);
        ob_start();
        imagepng($image);
        $bytes = ob_get_clean();
        imagedestroy($image);
        return $bytes;
    }

    /**
     * The files of the current user's draft item, by name => mimetype.
     *
     * @param int $draftitemid The draft item.
     * @return array
     */
    private static function draft_files(int $draftitemid): array {
        global $USER;
        $files = get_file_storage()->get_area_files(
            \context_user::instance((int) $USER->id)->id,
            'user',
            'draft',
            $draftitemid,
            'filename',
            false
        );
        $out = [];
        foreach ($files as $file) {
            $out[$file->get_filename()] = $file->get_mimetype();
        }
        return $out;
    }

    /**
     * The service fetches web addresses only: http or https with a host, no user name or password, at most 2048
     * characters.
     */
    public function test_fetchable_links(): void {
        $this->assertTrue(link_preview::is_fetchable('https://a.example/page?x=1'));
        $this->assertTrue(link_preview::is_fetchable('HTTP://a.example:8080/'));
        $refusals = ['ftp://a.example/', 'mailto:a@b.example', '//a.example/x', '/relative', 'a.example/page', 'https://',
            'https://user:pass@a.example/', 'https://user@a.example/', 'javascript:alert(1)', 'file:///etc/passwd', ''];
        foreach ($refusals as $url) {
            $this->assertFalse(link_preview::is_fetchable($url), $url);
        }
        $this->assertTrue(link_preview::is_fetchable('https://a.example/' . str_repeat('a', 2048 - 18)));
        $this->assertFalse(link_preview::is_fetchable('https://a.example/' . str_repeat('a', 2048 - 17)));

        [$previewer, $curl] = self::previewer([]);
        $this->assertSame('url', $previewer->preview('ftp://a.example/', 1)['error']);
        $this->assertSame([], $curl->asked, 'A refused link is never asked for.');
    }

    /**
     * A fetch asks for a short, bounded answer: a 5-second timeout, at most three redirects, the page's size cap as the
     * announced-length limit, and a progress function that aborts a transfer past the cap.
     */
    public function test_fetch_options(): void {
        [$previewer, $curl] = self::previewer([self::PAGE => self::html('<title>T</title>')]);
        $this->assertTrue($previewer->preview(self::PAGE, 1)['ok']);
        $options = $curl->asked[0]['options'];
        $this->assertSame(link_preview::TIMEOUT, $options['CURLOPT_TIMEOUT']);
        $this->assertSame(5, $options['CURLOPT_TIMEOUT']);
        $this->assertSame(3, $options['CURLOPT_MAXREDIRS']);
        $this->assertSame(1, $options['CURLOPT_FOLLOWLOCATION']);
        $this->assertSame(1048576, $options['CURLOPT_MAXFILESIZE']);
        $this->assertSame(0, $options['CURLOPT_NOPROGRESS']);
        $this->assertSame(0, $options['CURLOPT_HTTP_CONTENT_DECODING'], 'The body is kept as sent, so the cap is the real cap.');
        $this->assertSame('identity', $options['CURLOPT_ENCODING']);
        $progress = $options['CURLOPT_PROGRESSFUNCTION'];
        $this->assertSame(0, $progress(null, 0, 1048576, 0, 0));
        $this->assertSame(1, $progress(null, 0, 1048577, 0, 0), 'Past the cap, the transfer is aborted.');
    }

    /**
     * The server at the other end is verified, for the page and for its image: core's \curl accepts any certificate
     * unless it is asked not to.
     */
    public function test_the_certificate_is_verified(): void {
        [$previewer, $curl] = self::previewer([
            self::PAGE => self::html('<title>T</title><meta property="og:image" content="https://a.example/t.png">'),
        ]);
        $this->assertTrue($previewer->preview(self::PAGE, 1)['ok']);
        $this->assertCount(2, $curl->asked, 'The page and its image.');
        foreach ($curl->asked as $request) {
            $this->assertTrue($request['options']['CURLOPT_SSL_VERIFYPEER'] ?? null, $request['url']);
            $this->assertSame(2, $request['options']['CURLOPT_SSL_VERIFYHOST'] ?? null, $request['url']);
        }
    }

    /**
     * An answer that is still compressed is refused, for a page and for a thumbnail: libcurl does not inflate it, so the
     * bytes are never read as a page or an image. The same page unencoded previews, which proves the refusal is the
     * encoding.
     */
    public function test_compressed_answer_is_refused(): void {
        $page = self::html('<title>Kept</title>');
        [$previewer] = self::previewer([self::PAGE => $page]);
        $this->assertSame('Kept', $previewer->preview(self::PAGE, 1)['title'], 'Control: the same page unencoded.');

        [$previewer] = self::previewer([self::PAGE => ['body' => gzencode($page['body'])] + $page]);
        $result = $previewer->preview(self::PAGE, 1);
        $this->assertFalse($result['ok']);
        $this->assertSame('fetch', $result['error']);
        $this->assertSame('', $result['title']);
    }

    /**
     * Only an HTML answer is read: text/html and application/xhtml+xml, whatever their parameters and case; JSON, plain
     * text, an image or no type at all is a failed fetch, as are a status other than 200 and an answer past the cap.
     */
    public function test_only_html_is_read(): void {
        foreach (['text/html', 'TEXT/HTML; charset=UTF-8', 'application/xhtml+xml'] as $type) {
            [$previewer] = self::previewer([self::PAGE => self::html('<title>Kept</title>', $type)]);
            $this->assertSame('Kept', $previewer->preview(self::PAGE, 1)['title'], $type);
        }
        foreach (['application/json', 'text/plain', 'image/png', '', 'text/htmlx'] as $type) {
            [$previewer] = self::previewer([self::PAGE => self::html('<title>Refused</title>', $type)]);
            $result = $previewer->preview(self::PAGE, 1);
            $this->assertFalse($result['ok'], $type);
            $this->assertSame('fetch', $result['error'], $type);
            $this->assertSame('', $result['title'], $type);
        }
        [$previewer] = self::previewer([self::PAGE => ['code' => 500] + self::html('<title>Error</title>')]);
        $this->assertSame('fetch', $previewer->preview(self::PAGE, 1)['error']);
        [$previewer] = self::previewer([self::PAGE => ['body' => str_repeat('a', link_preview::PAGE_MAX_BYTES + 1),
            'type' => 'text/html']]);
        $this->assertSame('fetch', $previewer->preview(self::PAGE, 1)['error'], 'An oversize answer.');
    }

    /**
     * Open Graph comes first, then the Twitter card, then the title element and the description meta; the publisher is
     * og:site_name, else the final address's host.
     */
    public function test_parse_preference(): void {
        $all = '<title>Plain title</title><meta name="description" content="Plain description">'
            . '<meta name="twitter:title" content="Twitter title"><meta name="twitter:description" content="Twitter description">'
            . '<meta property="og:title" content="OG title"><meta property="og:description" content="OG description">'
            . '<meta property="og:site_name" content="The Site">';
        $parsed = link_preview::parse(self::html($all)['body'], 'utf-8', self::PAGE);
        $this->assertSame(['OG title', 'OG description', 'The Site'], [$parsed['title'], $parsed['description'],
            $parsed['publisher']]);

        $twitter = '<title>Plain title</title><meta name="description" content="Plain description">'
            . '<meta name="twitter:title" content="Twitter title"><meta name="twitter:description" content="Twitter description">'
            . '<meta property="og:title" content="  ">';
        $parsed = link_preview::parse(self::html($twitter)['body'], '', 'https://final.example/x');
        $this->assertSame(['Twitter title', 'Twitter description', 'final.example'], [$parsed['title'], $parsed['description'],
            $parsed['publisher']], 'An empty og:title gives way; the host is the final address\'s.');

        $plain = link_preview::parse(self::html('<title> Plain
            title </title><meta name="Description" content="Plain description">')['body'], '', self::PAGE);
        $this->assertSame(['Plain title', 'Plain description', 'site.example'], [$plain['title'], $plain['description'],
            $plain['publisher']]);

        $none = link_preview::parse('<p>No head at all</p>', '', self::PAGE);
        $this->assertSame(['', '', 'site.example', ''], [$none['title'], $none['description'], $none['publisher'],
            $none['image']]);
    }

    /**
     * The texts are plain: entities decoded, tags gone, white space collapsed, a bare `<` kept as text, cut to the
     * bookmark's caps; a charset the answer or the page names is read.
     */
    public function test_parse_texts(): void {
        $head = '<meta property="og:title" content="Tom &amp; &quot;Jerry&quot; &lt;b&gt;bold&lt;/b&gt; &#8211; x &lt; y">'
            . '<meta property="og:description" content="' . str_repeat('word ', 100) . '">'
            . '<meta property="og:site_name" content="' . str_repeat('é', 150) . '">';
        $parsed = link_preview::parse(self::html($head)['body'], 'utf-8', self::PAGE);
        $this->assertSame('Tom & "Jerry" bold – x < y', $parsed['title']);
        $this->assertSame(trim(str_repeat('word ', 60)), $parsed['description'], 'Cut at 300 and trimmed.');
        $this->assertSame(str_repeat('é', document::BOOKMARK_PUBLISHER_MAX), $parsed['publisher']);

        $long = link_preview::parse(self::html('<title>' . str_repeat('t', 250) . '</title>')['body'], '', self::PAGE);
        $this->assertSame(str_repeat('t', document::BOOKMARK_TITLE_MAX), $long['title']);

        $latin = "<html><head><title>Ol\xE1 S\xE3o Paulo</title></head></html>";
        $this->assertSame('Olá São Paulo', link_preview::parse($latin, 'ISO-8859-1', self::PAGE)['title']);
        $declared = "<html><head><meta charset=\"iso-8859-1\"><title>Ol\xE1</title></head></html>";
        $this->assertSame('Olá', link_preview::parse($declared, '', self::PAGE)['title']);

        $scripted = self::html('<title>Safe</title><script>document.title = "Changed";</script>')['body'];
        $script = link_preview::parse($scripted, '', self::PAGE);
        $this->assertSame('Safe', $script['title'], 'No script of the page runs.');
    }

    /**
     * The thumbnail candidate is og:image made absolute against the final address, and only a web address.
     */
    public function test_parse_image(): void {
        $image = fn(string $src, string $base = self::PAGE): string => link_preview::parse(
            self::html('<meta property="og:image" content="' . $src . '">')['body'],
            '',
            $base
        )['image'];
        $this->assertSame('https://cdn.example/a.png', $image('https://cdn.example/a.png'));
        $this->assertSame('https://cdn.example/a.png', $image('//cdn.example/a.png'));
        $this->assertSame('https://site.example/img/a.png', $image('/img/a.png'));
        $this->assertSame('https://site.example/articles/a.png', $image('a.png'));
        $this->assertSame('http://other.example:8080/a.png', $image('/a.png', 'http://other.example:8080/x/'));
        foreach (['javascript:alert(1)', 'data:image/png;base64,AAAA', 'ftp://cdn.example/a.png', ''] as $refused) {
            $this->assertSame('', $image($refused), $refused);
        }
    }

    /**
     * A thumbnail is fetched from og:image and copied into the user's draft item under a name of its own, typed by its
     * bytes, and its draft URL returned; a taken name gets the next unused one.
     */
    public function test_thumbnail_is_copied_into_the_draft_area(): void {
        global $USER;
        $this->resetAfterTest();
        $this->setUser($this->getDataGenerator()->create_user());
        $draftitemid = file_get_unused_draft_itemid();
        $pages = [
            self::PAGE => self::html('<title>T</title><meta property="og:image" content="/img/cover.png">'),
            'https://site.example/img/cover.png' => ['body' => self::png(), 'type' => 'image/png'],
        ];
        [$previewer, $curl] = self::previewer($pages);
        $result = $previewer->preview(self::PAGE, $draftitemid);
        $usercontextid = \context_user::instance((int) $USER->id)->id;
        $this->assertTrue($result['ok']);
        $this->assertSame(
            "https://www.example.com/moodle/draftfile.php/{$usercontextid}/user/draft/{$draftitemid}/bookmark.png",
            $result['thumbnail']
        );
        $this->assertSame(['bookmark.png' => 'image/png'], self::draft_files($draftitemid));
        $this->assertSame(2097152, $curl->asked[1]['options']['CURLOPT_MAXFILESIZE'], 'The image\'s own cap.');

        [$previewer] = self::previewer($pages);
        $again = $previewer->preview(self::PAGE, $draftitemid);
        $this->assertStringContainsString("/user/draft/{$draftitemid}/bookmark", $again['thumbnail']);
        $this->assertNotSame($result['thumbnail'], $again['thumbnail']);
        $this->assertSame(['bookmark (1).png', 'bookmark.png'], array_keys(self::draft_files($draftitemid)));
    }

    /**
     * An image is kept only when the answer's type and the type of its bytes are one and the same image type the site
     * stores: bytes that are no image, an image answered with another type, a type the site does not store as an image,
     * a failed or oversize answer give no thumbnail and no file, and the preview still works.
     */
    public function test_thumbnail_must_be_an_image(): void {
        $this->resetAfterTest();
        $this->setUser($this->getDataGenerator()->create_user());
        $draftitemid = file_get_unused_draft_itemid();
        $cover = 'https://site.example/cover';
        $cases = [
            'bytes that are no image' => ['body' => 'not an image at all', 'type' => 'image/png'],
            'a GIF answered as a PNG' => ['body' => base64_decode('R0lGODlhAQABAAAAACw='), 'type' => 'image/png'],
            'an image answered as HTML' => ['body' => self::png(), 'type' => 'text/html'],
            'an SVG' => ['body' => '<svg xmlns="http://www.w3.org/2000/svg"></svg>', 'type' => 'image/svg+xml'],
            'a failed answer' => ['body' => self::png(), 'type' => 'image/png', 'code' => 404],
            'an oversize answer' => ['body' => str_repeat('a', link_preview::IMAGE_MAX_BYTES + 1), 'type' => 'image/png'],
        ];
        foreach ($cases as $label => $image) {
            [$previewer] = self::previewer([
                self::PAGE => self::html('<title>Still here</title><meta property="og:image" content="' . $cover . '">'),
                $cover => $image,
            ]);
            $result = $previewer->preview(self::PAGE, $draftitemid);
            $this->assertTrue($result['ok'], $label);
            $this->assertSame('Still here', $result['title'], $label);
            $this->assertSame('', $result['thumbnail'], $label);
            $this->assertSame([], self::draft_files($draftitemid), $label);
        }
    }

    /**
     * Core's \curl refuses a host the site blocks before it connects, and the previewer says so apart from a failed
     * fetch; the image of a page is held to the same rule.
     */
    public function test_blocked_host(): void {
        $this->resetAfterTest();
        set_config('curlsecurityblockedhosts', "blocked.example\nimages.blocked.example");
        set_config('curlsecurityallowedport', "443\n80");
        $result = (new link_preview())->preview('https://blocked.example/page', 1);
        // Core's url_blocked event says so to developers every time.
        $this->assertDebuggingCalled();
        $this->assertFalse($result['ok']);
        $this->assertSame('blocked', $result['error']);

        $this->setUser($this->getDataGenerator()->create_user());
        $draftitemid = file_get_unused_draft_itemid();
        $curl = new canned_curl();
        $curl->pages = [self::PAGE => self::html('<title>T</title>'
            . '<meta property="og:image" content="https://images.blocked.example/a.png">')];
        $real = new \curl();
        $factory = function () use (&$curl, $real): \curl {
            $next = $curl ?? $real;
            $curl = null;
            return $next;
        };
        $result = (new link_preview($factory))->preview(self::PAGE, $draftitemid);
        $this->assertTrue($result['ok']);
        $this->assertDebuggingCalled();
        $this->assertSame('', $result['thumbnail'], 'The image of a blocked host is not fetched.');
        $this->assertSame([], self::draft_files($draftitemid));
    }

    /**
     * Redirects are core's: the previewer asks \curl for at most three, sets no handle option of its own that would
     * follow them, and core's \curl performs them in PHP, each hop checked by the security helper
     * (check_securityhelper_blocklist() in filelib.php). A canned_curl never connects, so the per-hop check itself
     * rests on core; this pins what the plugin leaves to it.
     */
    public function test_redirects_are_left_to_core(): void {
        [$previewer, $curl] = self::previewer([self::PAGE => self::html('<title>T</title>')]);
        $previewer->preview(self::PAGE, 1);
        $options = $curl->asked[0]['options'];
        $this->assertSame(3, $options['CURLOPT_MAXREDIRS']);
        $this->assertSame(link_preview::MAX_REDIRECTS, $options['CURLOPT_MAXREDIRS']);
        $this->assertArrayNotHasKey('CURLOPT_REDIR_PROTOCOLS', $options);
        $this->assertArrayNotHasKey('CURLOPT_URL', $options);
        $this->assertTrue((new \curl())->emulateredirects, 'Core follows redirects in PHP and checks each hop.');
    }
}
