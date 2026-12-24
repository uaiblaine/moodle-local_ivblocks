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
 * The services an embed block may name, and the player URL and frame permissions for each.
 *
 * The player URL is always rebuilt here from the service and the id, the only two values a stored embed
 * node keeps, so a crafted row cannot frame another site. Keep SERVICES, the link patterns and the id
 * patterns in step with the editor's `editor/embed` module (tests/fixtures/embed-links.json pins both),
 * so an author cannot create an embed this class drops.
 *
 * @package    local_ivblocks
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
class embed {
    /** @var string[] Services accepted, as the editor's embed tool names them. */
    public const SERVICES = ['youtube', 'vimeo', 'googleslides', 'googledocs', 'h5p', 'geogebra'];

    /** @var string[] The services whose links are read over https only (YouTube and Vimeo keep http for old content). */
    private const HTTPS_ONLY = ['googleslides', 'googledocs', 'h5p', 'geogebra'];

    /** @var string[] The frame's accessible title per service. */
    private const NAMES = [
        'youtube' => 'YouTube',
        'vimeo' => 'Vimeo',
        'googleslides' => 'Google Slides',
        'googledocs' => 'Google Docs',
        'h5p' => 'H5P',
        'geogebra' => 'GeoGebra',
    ];

    /**
     * @var array The frame's `sandbox` and `allow` and whether it may go full screen, per service. No service gets
     * allow-top-navigation, so a frame can never move the page.
     */
    private const FRAMES = [
        'youtube' => [
            'sandbox' => 'allow-scripts allow-same-origin allow-presentation allow-popups',
            'allow' => 'fullscreen; picture-in-picture; encrypted-media',
            'fullscreen' => true,
        ],
        'vimeo' => [
            'sandbox' => 'allow-scripts allow-same-origin allow-presentation allow-popups',
            'allow' => 'fullscreen; picture-in-picture; encrypted-media',
            'fullscreen' => true,
        ],
        'googleslides' => [
            'sandbox' => 'allow-scripts allow-same-origin allow-popups',
            'allow' => 'fullscreen',
            'fullscreen' => true,
        ],
        'googledocs' => [
            'sandbox' => 'allow-scripts allow-same-origin allow-popups',
            'allow' => '',
            'fullscreen' => false,
        ],
        'h5p' => [
            'sandbox' => 'allow-scripts allow-same-origin',
            'allow' => 'fullscreen',
            'fullscreen' => true,
        ],
        'geogebra' => [
            'sandbox' => 'allow-scripts allow-same-origin allow-popups',
            'allow' => 'fullscreen',
            'fullscreen' => true,
        ],
    ];

    /** @var string An H5P.com tenant: one DNS label. */
    private const H5P_TENANT = '[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?';

    /**
     * The id a source link names, for an accepted service.
     *
     * @param string $service The service name.
     * @param string $source The link the author pasted.
     * @return string|null The id, or null when the service is not accepted or the link is not one of its items.
     */
    public static function video_id(string $service, string $source): ?string {
        $source = trim($source);
        // A control character or a space in a link is never an author's link; the editor's URL parser would drop it.
        if (!in_array($service, self::SERVICES, true) || preg_match('/[\x00-\x20\x7f]/', $source)) {
            return null;
        }
        $parts = parse_url($source);
        $scheme = is_array($parts) ? strtolower($parts['scheme'] ?? '') : '';
        $schemes = in_array($service, self::HTTPS_ONLY, true) ? ['https'] : ['http', 'https'];
        if (!in_array($scheme, $schemes, true)) {
            return null;
        }
        $rawhost = strtolower($parts['host'] ?? '');
        $host = preg_replace('/^www\./', '', $rawhost);
        $path = $parts['path'] ?? '';
        switch ($service) {
            case 'youtube':
                $id = null;
                if ($host === 'youtu.be') {
                    $id = trim($path, '/');
                } else if ($host === 'youtube.com' || $host === 'm.youtube.com' || $host === 'youtube-nocookie.com') {
                    if ($path === '/watch') {
                        parse_str($parts['query'] ?? '', $query);
                        $id = is_string($query['v'] ?? null) ? $query['v'] : null;
                    } else if (preg_match('#^/(?:embed|shorts|v)/([^/]+)$#', $path, $m)) {
                        $id = $m[1];
                    }
                }
                return ($id !== null && self::is_video_id('youtube', $id)) ? $id : null;
            case 'vimeo':
                if ($host === 'vimeo.com' && preg_match('#^/(\d{1,12})/?$#', $path, $m)) {
                    return $m[1];
                }
                if ($host === 'player.vimeo.com' && preg_match('#^/video/(\d{1,12})/?$#', $path, $m)) {
                    return $m[1];
                }
                return null;
            case 'googleslides':
                if (
                    $rawhost === 'docs.google.com'
                    && preg_match('#^/presentation/d/e/([A-Za-z0-9_-]{20,200})/(?:pub|embed)/?$#D', $path, $m)
                ) {
                    return $m[1];
                }
                return null;
            case 'googledocs':
                if (
                    $rawhost === 'docs.google.com'
                    && preg_match('#^/document/d/e/([A-Za-z0-9_-]{20,200})/pub/?$#D', $path, $m)
                ) {
                    return $m[1];
                }
                return null;
            case 'h5p':
                if (
                    preg_match('/^(' . self::H5P_TENANT . ')\.h5p\.com$/D', $rawhost, $h) && $h[1] !== 'www'
                    && preg_match('#^/content/(\d{1,30})(?:/embed)?/?$#D', $path, $m)
                ) {
                    return $h[1] . '/' . $m[1];
                }
                return null;
            case 'geogebra':
                if (
                    $host === 'geogebra.org'
                    && (preg_match('#^/m/([A-Za-z0-9]{4,16})/?$#D', $path, $m)
                        || preg_match('#^/material/show/id/([A-Za-z0-9]{4,16})/?$#D', $path, $m))
                ) {
                    return $m[1];
                }
                return null;
        }
        return null;
    }

    /**
     * Whether an id is the shape of an id of an accepted service.
     *
     * The stored embed node keeps only its service and this id, and the player URL is built from both on
     * every render, so this is the one check between a stored row and the frame's src.
     *
     * @param string $service The service name.
     * @param string $id The id.
     * @return bool
     */
    public static function is_video_id(string $service, string $id): bool {
        switch ($service) {
            case 'youtube':
                return (bool) preg_match('/^[A-Za-z0-9_-]{11}$/D', $id);
            case 'vimeo':
                return (bool) preg_match('/^\d{1,12}$/D', $id);
            case 'googleslides':
            case 'googledocs':
                return (bool) preg_match('/^[A-Za-z0-9_-]{20,200}$/D', $id);
            case 'h5p':
                return (bool) preg_match('#^' . self::H5P_TENANT . '/\d{1,30}$#D', $id);
            case 'geogebra':
                return (bool) preg_match('/^[A-Za-z0-9]{4,16}$/D', $id);
        }
        return false;
    }

    /**
     * The player URL for an accepted service and id.
     *
     * @param string $service The service name, one of SERVICES.
     * @param string $id An id video_id() returned for that service.
     * @return string The URL to frame.
     */
    public static function player_url(string $service, string $id): string {
        switch ($service) {
            case 'youtube':
                return 'https://www.youtube-nocookie.com/embed/' . $id;
            case 'googleslides':
                return 'https://docs.google.com/presentation/d/e/' . $id . '/embed?start=false&loop=false';
            case 'googledocs':
                return 'https://docs.google.com/document/d/e/' . $id . '/pub?embedded=true';
            case 'h5p':
                [$tenant, $content] = explode('/', $id, 2);
                return 'https://' . $tenant . '.h5p.com/content/' . $content . '/embed';
            case 'geogebra':
                return 'https://www.geogebra.org/material/iframe/id/' . $id;
        }
        return 'https://player.vimeo.com/video/' . $id . '?title=0&byline=0';
    }

    /**
     * The human name of a service, for the frame's accessible title.
     *
     * @param string $service The service name, one of SERVICES.
     * @return string
     */
    public static function service_name(string $service): string {
        return self::NAMES[$service] ?? self::NAMES['vimeo'];
    }

    /**
     * The frame permissions of a service, from this class's map and never from stored data: the learner's page writes them
     * (templates/node.mustache), and the editor's preview reads them in the tool config (editor_strings::tool_config()).
     *
     * @param string $service The service name, one of SERVICES.
     * @return array {sandbox: string, allow: string, fullscreen: bool}
     */
    public static function frame(string $service): array {
        return self::FRAMES[$service] ?? self::FRAMES['vimeo'];
    }
}
