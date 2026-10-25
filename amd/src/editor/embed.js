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

/**
 * The video services an embed may name: the editor's half of \local_ivblocks\local\embed.
 *
 * Both halves must accept the same links and ids: a link the editor takes and the server refuses is an embed
 * every save drops. The server is the authority (it rebuilds the player URL from the service and the id on
 * every render); this copy only decides what the author may insert, and what the editor frames as a preview.
 *
 * @module     local_ivblocks/editor/embed
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

/**
 * Whether an id is the shape of a video id of an accepted service ({@see embed::is_video_id()}).
 *
 * @param {string} service The service name.
 * @param {string} id The id.
 * @returns {boolean}
 */
export const isVideoId = (service, id) => {
    if (service === 'youtube') {
        return /^[A-Za-z0-9_-]{11}$/.test(id);
    }
    return service === 'vimeo' && /^\d{1,12}$/.test(id);
};

/**
 * The service and id a link names ({@see embed::video_id()}), trying each service in turn.
 *
 * @param {string} link The link the author pasted.
 * @returns {Object|null} {service, id}, or null when the link is not a video of an accepted service.
 */
export const videoFromLink = (link) => {
    let url;
    try {
        url = new URL(String(link).trim());
    } catch (e) {
        return null;
    }
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
        return null;
    }
    const host = url.hostname.toLowerCase().replace(/^www\./, '');
    const path = url.pathname;
    let id = null;
    if (host === 'youtu.be') {
        id = path.replace(/^\/+|\/+$/g, '');
    } else if (['youtube.com', 'm.youtube.com', 'youtube-nocookie.com'].includes(host)) {
        const match = path.match(/^\/(?:embed|shorts|v)\/([^/]+)$/);
        if (path === '/watch') {
            id = url.searchParams.get('v');
        } else if (match) {
            id = match[1];
        }
    }
    if (id !== null && isVideoId('youtube', id)) {
        return {service: 'youtube', id};
    }
    let vimeo = null;
    if (host === 'vimeo.com') {
        vimeo = path.match(/^\/(\d{1,12})\/?$/);
    } else if (host === 'player.vimeo.com') {
        vimeo = path.match(/^\/video\/(\d{1,12})\/?$/);
    }
    return vimeo ? {service: 'vimeo', id: vimeo[1]} : null;
};

/**
 * The player URL for an accepted service and id ({@see embed::player_url()}).
 *
 * @param {string} service The service name.
 * @param {string} id An id isVideoId() accepts for that service.
 * @returns {string}
 */
export const playerUrl = (service, id) => (service === 'youtube'
    ? `https://www.youtube-nocookie.com/embed/${id}`
    : `https://player.vimeo.com/video/${id}?title=0&byline=0`);

/**
 * The human name of a service, as the frame's title says it.
 *
 * @param {string} service The service name.
 * @returns {string}
 */
export const serviceName = (service) => (service === 'youtube' ? 'YouTube' : 'Vimeo');
