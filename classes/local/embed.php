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
 * The video services an embed block may name, and the player URL for each.
 *
 * The player URL is always rebuilt here from the service and the id, the only two values a stored embed
 * node keeps, so a crafted row cannot frame another site. Keep SERVICES in step with the editor's embed
 * services, so an author cannot create an embed this class drops.
 *
 * @package    local_ivblocks
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
class embed {
    /** @var string[] Services accepted, as the editor's embed tool names them. */
    public const SERVICES = ['youtube', 'vimeo'];

    /**
     * The video id a source link names, for an accepted service.
     *
     * @param string $service The service name.
     * @param string $source The link the author pasted.
     * @return string|null The id, or null when the service is not accepted or the link is not one of its videos.
     */
    public static function video_id(string $service, string $source): ?string {
        $parts = parse_url(trim($source));
        if (!is_array($parts) || !in_array(strtolower($parts['scheme'] ?? ''), ['http', 'https'], true)) {
            return null;
        }
        $host = strtolower(preg_replace('/^www\./', '', $parts['host'] ?? ''));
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
        }
        return null;
    }

    /**
     * Whether an id is the shape of a video id of an accepted service.
     *
     * The stored embed node keeps only its service and this id, and the player URL is built from both on
     * every render, so this is the one check between a stored row and the frame's src.
     *
     * @param string $service The service name.
     * @param string $id The id.
     * @return bool
     */
    public static function is_video_id(string $service, string $id): bool {
        if ($service === 'youtube') {
            return (bool) preg_match('/^[A-Za-z0-9_-]{11}$/D', $id);
        }
        return $service === 'vimeo' && preg_match('/^\d{1,12}$/D', $id);
    }

    /**
     * The player URL for an accepted service and id.
     *
     * @param string $service The service name, one of SERVICES.
     * @param string $id An id video_id() returned for that service.
     * @return string The URL to frame.
     */
    public static function player_url(string $service, string $id): string {
        if ($service === 'youtube') {
            return 'https://www.youtube-nocookie.com/embed/' . $id;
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
        return $service === 'youtube' ? 'YouTube' : 'Vimeo';
    }
}
