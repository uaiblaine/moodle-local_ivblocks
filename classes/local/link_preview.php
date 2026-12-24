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
 * The preview of a web page for a bookmark card (PLAN-v5, D7): its title, description, publisher and a thumbnail copied
 * into the user's draft area.
 *
 * Every request goes through Moodle's \curl with its security helper on (core's default: the site's blocked hosts and
 * allowed ports apply). \curl follows redirects itself, at the PHP level, and checks every hop with the helper before
 * it connects, pinning the addresses the helper resolved (CURLOPT_RESOLVE), so a redirect to a blocked host is refused
 * like a first request to it. A page is read only when it answers 200 with an HTML type, within PAGE_MAX_BYTES; a
 * thumbnail only when it answers 200 with an image type this site stores (document::image_types()) and its bytes are
 * an image of such a type, within IMAGE_MAX_BYTES. The page is parsed by DOMDocument without the network, and no
 * script of it runs: only meta elements and the title are read, as text.
 *
 * Residual risks: the rate limit is per minute, not per concurrent request, so each call can hold a worker for up to the
 * timeouts; and protection against internal hosts rests on the site's `curlsecurityblockedhosts` and allowed ports and on
 * its proxy settings, which \curl honours, not on this class.
 *
 * Who may call it, how often, and into which draft area it writes are the web service's to check
 * (\local_ivblocks\external\link_preview): this class writes into $USER's own draft area only.
 *
 * @package    local_ivblocks
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
class link_preview {
    /** @var int Characters a link may hold, the link rule's own (document::link_href()). */
    public const URL_MAX = 2048;

    /** @var int Bytes of a page read at most; a longer answer is a failure, not a part. */
    public const PAGE_MAX_BYTES = 1048576;

    /** @var int Bytes of a thumbnail read at most. */
    public const IMAGE_MAX_BYTES = 2097152;

    /** @var int Seconds a request may take, the connection included. */
    public const TIMEOUT = 5;

    /** @var int Redirects followed at most, each checked by the security helper. */
    public const MAX_REDIRECTS = 3;

    /** @var string[] The types a page must answer with to be read. */
    public const PAGE_TYPES = ['text/html', 'application/xhtml+xml'];

    /** @var string The name a thumbnail is stored under, before its extension; a taken name gets core's next unused one. */
    private const THUMBNAIL_NAME = 'bookmark';

    /** @var string[] The extension a thumbnail of each type is stored with, when core's file types list it. */
    private const PREFERRED_EXTENSIONS = ['image/png' => '.png', 'image/jpeg' => '.jpg', 'image/gif' => '.gif',
        'image/webp' => '.webp'];

    /** @var callable Returns a new \curl for each request. */
    private $curlfactory;

    /**
     * A previewer.
     *
     * @param callable|null $curlfactory Returns the \curl a request goes through; null for core's, with its security
     *     helper. Tests pass a \curl whose answers are canned.
     */
    public function __construct(?callable $curlfactory = null) {
        $this->curlfactory = $curlfactory ?? fn(): \curl => new \curl();
    }

    /**
     * Whether a link is one the service fetches: http or https, a host, no user name or password, at most URL_MAX
     * characters.
     *
     * @param string $url The link.
     * @return bool
     */
    public static function is_fetchable(string $url): bool {
        if ($url === '' || strlen($url) > self::URL_MAX || !document::is_web_url($url)) {
            return false;
        }
        $parts = parse_url($url);
        return is_array($parts) && !isset($parts['user']) && !isset($parts['pass']);
    }

    /**
     * The preview of a page.
     *
     * @param string $url A link is_fetchable() accepts.
     * @param int $draftitemid The item of $USER's draft area the thumbnail goes into.
     * @return array {ok: bool, error: 'url', 'blocked' or 'fetch' when not ok, title, description, publisher: plain text
     *     cut to the bookmark's caps, thumbnail: the stored copy's draft URL or ''}.
     */
    public function preview(string $url, int $draftitemid): array {
        $empty = ['title' => '', 'description' => '', 'publisher' => '', 'thumbnail' => ''];
        if (!self::is_fetchable($url)) {
            return ['ok' => false, 'error' => 'url'] + $empty;
        }
        $page = $this->fetch($url, self::PAGE_MAX_BYTES);
        if (isset($page['error'])) {
            return ['ok' => false, 'error' => $page['error']] + $empty;
        }
        if (!in_array($page['type'], self::PAGE_TYPES, true)) {
            return ['ok' => false, 'error' => 'fetch'] + $empty;
        }
        $meta = self::parse($page['body'], $page['charset'], $page['url']);
        $thumbnail = $meta['image'] !== '' ? $this->thumbnail($meta['image'], $draftitemid) : '';
        return [
            'ok' => true,
            'title' => $meta['title'],
            'description' => $meta['description'],
            'publisher' => $meta['publisher'],
            'thumbnail' => $thumbnail,
        ];
    }

    /**
     * Read the metadata of a page.
     *
     * Preferred in order: og:title, twitter:title, then the title element; og:description, twitter:description, then
     * meta description; og:site_name, then the host of the page's final address. The image is og:image made absolute
     * against that address, kept only when is_fetchable() accepts the result. Each text is the element's text with its
     * entities decoded and its tags gone, its runs of white space made one space, cut to the bookmark's cap
     * (document::BOOKMARK_*_MAX) and trimmed again.
     *
     * @param string $html The page.
     * @param string $charset The charset the answer named, or '' for none.
     * @param string $base The page's final address, after redirects.
     * @return array {title, description, publisher, image}, strings.
     */
    public static function parse(string $html, string $charset, string $base): array {
        // Every character past ASCII becomes a numeric reference, so the text reads the same whatever charset libxml
        // settles on (the XML declaration, or a meta element of the page naming the one it was in before to_utf8()).
        $html = mb_encode_numericentity(self::to_utf8($html, $charset), [0x80, 0x10FFFF, 0, 0x1FFFFF], 'UTF-8');
        $dom = new \DOMDocument();
        $errors = libxml_use_internal_errors(true);
        // LIBXML_NONET keeps libxml off the network, and an HTML parse loads no external entity and runs nothing.
        $dom->loadHTML('<?xml encoding="UTF-8">' . $html, LIBXML_NONET | LIBXML_NOERROR | LIBXML_NOWARNING);
        libxml_clear_errors();
        libxml_use_internal_errors($errors);

        $meta = [];
        foreach ($dom->getElementsByTagName('meta') as $element) {
            $key = strtolower(trim($element->getAttribute('property') ?: $element->getAttribute('name')));
            if ($key !== '' && !isset($meta[$key]) && $element->hasAttribute('content')) {
                $meta[$key] = $element->getAttribute('content');
            }
        }
        $titles = $dom->getElementsByTagName('title');
        $pick = function (array $keys, ?string $fallback) use ($meta): string {
            foreach ($keys as $key) {
                $text = self::plain($meta[$key] ?? '');
                if ($text !== '') {
                    return $text;
                }
            }
            return self::plain($fallback ?? '');
        };
        $host = parse_url($base, PHP_URL_HOST);
        $image = trim($meta['og:image'] ?? '');
        $image = $image !== '' ? self::absolute($image, $base) : '';
        $title = $pick(['og:title', 'twitter:title'], $titles->length ? $titles->item(0)->textContent : null);
        $description = $pick(['og:description', 'twitter:description', 'description'], null);
        $publisher = $pick(['og:site_name'], is_string($host) ? $host : '');
        return [
            'title' => self::cut($title, document::BOOKMARK_TITLE_MAX),
            'description' => self::cut($description, document::BOOKMARK_DESCRIPTION_MAX),
            'publisher' => self::cut($publisher, document::BOOKMARK_PUBLISHER_MAX),
            'image' => is_string($image) && self::is_fetchable($image) ? $image : '',
        ];
    }

    /**
     * GET a URL through \curl, within a size, with the security helper on.
     *
     * The size is held twice: CURLOPT_MAXFILESIZE refuses an answer whose announced length is larger, and the progress
     * function aborts a transfer that grows past it without announcing one. Each hop of a redirect is a transfer of
     * its own, so each is held to the size. Core's \curl asks for any encoding and libcurl inflates the answer, which
     * would let a small compressed answer grow far past the size in memory, so the request offers no encoding and
     * keeps content decoding off: the bytes counted are the bytes kept, and an answer that is compressed anyway is
     * refused.
     *
     * The server's certificate is verified on every hop, which core's \curl leaves off unless asked: whoever answers on
     * the way would otherwise choose the card's texts and the image kept in the course.
     *
     * @param string $url The URL.
     * @param int $max Bytes read at most.
     * @return array {body, type: the media type without parameters, lower case, charset, url: the final address}, or
     *     {error: 'blocked' when the security helper refused a hop, 'fetch' for any other failure}.
     */
    private function fetch(string $url, int $max): array {
        $curl = ($this->curlfactory)();
        $body = $curl->get($url, [], [
            'CURLOPT_TIMEOUT' => self::TIMEOUT,
            'CURLOPT_CONNECTTIMEOUT' => self::TIMEOUT,
            'CURLOPT_FOLLOWLOCATION' => 1,
            'CURLOPT_MAXREDIRS' => self::MAX_REDIRECTS,
            'CURLOPT_MAXFILESIZE' => $max,
            'CURLOPT_ENCODING' => 'identity',
            'CURLOPT_HTTP_CONTENT_DECODING' => 0,
            'CURLOPT_SSL_VERIFYPEER' => true,
            'CURLOPT_SSL_VERIFYHOST' => 2,
            'CURLOPT_NOPROGRESS' => 0,
            'CURLOPT_PROGRESSFUNCTION' => fn($handle, $dltotal, $dlnow): int => $dlnow > $max ? 1 : 0,
        ]);
        // A refused hop comes back as the helper's message, in place of the body: on the first request with the
        // message in $curl->error too, on a redirect with the request's state reset.
        $blocked = $curl->get_security()->get_blocked_url_string();
        if ($curl->error === $blocked || $body === $blocked) {
            return ['error' => 'blocked'];
        }
        $info = $curl->get_info();
        if (!is_string($body) || $curl->get_errno() || $curl->error || (int) ($info['http_code'] ?? 0) !== 200) {
            return ['error' => 'fetch'];
        }
        if (strlen($body) > $max) {
            return ['error' => 'fetch'];
        }
        // The request offers 'identity' and keeps content decoding off, so a gzip body comes from a server that ignored
        // the header. It is refused, never inflated here.
        if (strncmp($body, "\x1f\x8b", 2) === 0) {
            return ['error' => 'fetch'];
        }
        $contenttype = (string) ($info['content_type'] ?? '');
        $type = strtolower(trim(explode(';', $contenttype)[0]));
        $charset = preg_match('~;\s*charset\s*=\s*"?([A-Za-z0-9._:-]+)~i', $contenttype, $match) ? $match[1] : '';
        $final = (string) ($info['url'] ?? '');
        return ['body' => $body, 'type' => $type, 'charset' => $charset, 'url' => $final !== '' ? $final : $url];
    }

    /**
     * Fetch an image and store a copy in $USER's draft area.
     *
     * The answer's type and the type read from its bytes (getimagesizefromstring()) must be one and the same image type
     * this site stores (document::image_types()); the copy is named with the extension of the bytes' type, so core types the
     * stored file as what it is, and the save's own-file check reads that type again.
     *
     * @param string $url The image's address, which is_fetchable() accepted.
     * @param int $draftitemid The draft item.
     * @return string The copy's draft URL, or '' when there is none: the preview goes on without a thumbnail.
     */
    private function thumbnail(string $url, int $draftitemid): string {
        global $USER;
        $image = $this->fetch($url, self::IMAGE_MAX_BYTES);
        if (isset($image['error'])) {
            return '';
        }
        $types = document::image_types();
        $size = @getimagesizefromstring($image['body']);
        $mimetype = is_array($size) ? (string) ($size['mime'] ?? '') : '';
        if ($image['type'] !== $mimetype || !isset($types[$mimetype])) {
            return '';
        }
        $preferred = self::PREFERRED_EXTENSIONS[$mimetype] ?? '';
        $extension = in_array($preferred, $types[$mimetype], true) ? $preferred : $types[$mimetype][0];

        $fs = get_file_storage();
        $contextid = \context_user::instance((int) $USER->id)->id;
        $filename = self::THUMBNAIL_NAME . $extension;
        if ($fs->file_exists($contextid, 'user', 'draft', $draftitemid, '/', $filename)) {
            $filename = $fs->get_unused_filename($contextid, 'user', 'draft', $draftitemid, '/', $filename);
        }
        $fs->create_file_from_string([
            'contextid' => $contextid,
            'component' => 'user',
            'filearea' => 'draft',
            'itemid' => $draftitemid,
            'filepath' => '/',
            'filename' => $filename,
            'userid' => (int) $USER->id,
        ], $image['body']);
        return \moodle_url::make_draftfile_url($draftitemid, '/', $filename)->out(false);
    }

    /**
     * A page's bytes as UTF-8: from the charset the answer named, else the one the page declares in its first bytes,
     * else as UTF-8 with its invalid sequences removed.
     *
     * @param string $html The bytes.
     * @param string $charset The answer's charset, or ''.
     * @return string
     */
    private static function to_utf8(string $html, string $charset): string {
        $declared = '~<meta[^>]+charset\s*=\s*["\']?([A-Za-z0-9._:-]+)~i';
        if ($charset === '' && preg_match($declared, substr($html, 0, 4096), $match)) {
            $charset = $match[1];
        }
        $charset = strtolower($charset);
        if ($charset !== '' && $charset !== 'utf-8' && $charset !== 'utf8') {
            $converted = \core_text::convert($html, $charset, 'utf-8');
            if (is_string($converted) && $converted !== '') {
                return $converted;
            }
        }
        return fix_utf8($html);
    }

    /**
     * A text as plain text: entities decoded, tags removed, control characters gone (document::clean_stored()), each run
     * of white space one space, trimmed.
     *
     * @param string $text The text.
     * @return string
     */
    private static function plain(string $text): string {
        $text = strip_tags(html_entity_decode($text, ENT_QUOTES | ENT_HTML5, 'UTF-8'));
        return trim((string) preg_replace('~\s+~u', ' ', document::clean_stored($text)));
    }

    /**
     * A text cut to a number of characters and trimmed again, so a cut inside a run of spaces leaves none at the end.
     *
     * @param string $text The text.
     * @param int $max Characters kept.
     * @return string
     */
    private static function cut(string $text, int $max): string {
        return trim(\core_text::substr($text, 0, $max));
    }

    /**
     * A reference made absolute against a page's address: kept when it has a scheme, given the page's scheme when it
     * starts with `//`, its origin when it starts with `/`, and the page's directory otherwise. The query and fragment
     * of the page are never carried over; `.` and `..` segments are left to the server that answers.
     *
     * @param string $reference The reference, as the page wrote it.
     * @param string $base The page's address.
     * @return string|null The address, or null when the base has no scheme or host.
     */
    private static function absolute(string $reference, string $base): ?string {
        if (preg_match('~^[a-z][a-z0-9+.-]*:~i', $reference)) {
            return $reference;
        }
        $parts = parse_url($base);
        if (!is_array($parts) || empty($parts['scheme']) || empty($parts['host'])) {
            return null;
        }
        if (strpos($reference, '//') === 0) {
            return $parts['scheme'] . ':' . $reference;
        }
        $origin = $parts['scheme'] . '://' . $parts['host'] . (isset($parts['port']) ? ':' . $parts['port'] : '');
        if (strpos($reference, '/') === 0) {
            return $origin . $reference;
        }
        $path = $parts['path'] ?? '/';
        $directory = substr($path, 0, (int) strrpos($path, '/') + 1);
        return $origin . ($directory !== '' ? $directory : '/') . $reference;
    }
}
