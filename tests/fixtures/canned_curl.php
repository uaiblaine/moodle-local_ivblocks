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

namespace local_ivblocks;

/**
 * A \curl whose GET answers come from canned pages, so the link preview is tested without the network: it records what
 * was asked and with which options, and answers each URL with its page, or a 404 for one it does not know.
 *
 * Core's own test hook (\curl::mock_response()) answers before the security helper runs and sets no type, no final
 * address and no status but 200, which is what these tests need to vary; the security helper itself is tested with
 * core's \curl, whose blocked hosts answer before any connection.
 *
 * @package    local_ivblocks
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
class canned_curl extends \curl {
    /** @var array URL => {body, type, code (200 when absent), url (the final address, the URL when absent)}. */
    public array $pages = [];

    /** @var array Each request, in order: {url, options, sessionactive: whether the PHP session was still open}. */
    public array $asked = [];

    /**
     * Answer a GET from the canned pages.
     *
     * @param string $url The URL.
     * @param array $params Query parameters (none are used).
     * @param array $options The request's options, recorded.
     * @return string The page's body.
     */
    public function get($url, $params = [], $options = []) {
        $this->asked[] = [
            'url' => $url,
            'options' => $options,
            'sessionactive' => self::session_is_open(),
        ];
        $this->error = '';
        $this->errno = 0;
        $page = $this->pages[$url] ?? ['body' => 'Not found', 'type' => 'text/html', 'code' => 404];
        $this->info = [
            'http_code' => $page['code'] ?? 200,
            'content_type' => $page['type'],
            'url' => $page['url'] ?? $url,
        ];
        return $page['body'];
    }

    /**
     * Whether the session manager holds an open session.
     *
     * Read from its property: the method that answers this, is_session_active(), is of Moodle 5.3.
     *
     * @return bool
     */
    public static function session_is_open(): bool {
        return (bool) (new \ReflectionClass(\core\session\manager::class))->getStaticPropertyValue('sessionactive');
    }
}
