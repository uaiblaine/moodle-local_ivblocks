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
 * The services an embed may name: the editor's half of \local_ivblocks\local\embed.
 *
 * Both halves must accept the same links and ids: a link the editor takes and the server refuses is an embed
 * every save drops. The server is the authority (it rebuilds the player URL from the service and the id on
 * every render); this copy only decides what the author may insert, and what the editor frames as a preview.
 * tests/fixtures/embed-links.json lists good and bad links, and both PHPUnit and the jsdom harness read it.
 *
 * @module     local_ivblocks/editor/embed
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

/** @type {string[]} The services, in the order a link is tried. */
export const SERVICES = ['youtube', 'vimeo', 'googleslides', 'googledocs', 'h5p', 'geogebra'];

const NAMES = {
    youtube: 'YouTube', vimeo: 'Vimeo', googleslides: 'Google Slides', googledocs: 'Google Docs', h5p: 'H5P',
    geogebra: 'GeoGebra',
};

const PUBID = '[A-Za-z0-9_-]{20,200}';
const H5P_TENANT = '[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?';

/**
 * Whether an id is the shape of an id of an accepted service ({@see embed::is_video_id()}).
 *
 * @param {string} service The service name.
 * @param {string} id The id.
 * @returns {boolean}
 */
export const isVideoId = (service, id) => {
    switch (service) {
        case 'youtube':
            return /^[A-Za-z0-9_-]{11}$/.test(id);
        case 'vimeo':
            return /^\d{1,12}$/.test(id);
        case 'googleslides':
        case 'googledocs':
            return new RegExp(`^${PUBID}$`).test(id);
        case 'h5p':
            return new RegExp(`^${H5P_TENANT}/\\d{1,30}$`).test(id);
        case 'geogebra':
            return /^[A-Za-z0-9]{4,16}$/.test(id);
        default:
            return false;
    }
};

/**
 * The first group of a pattern matched against a path, or null.
 *
 * @param {string} path The URL's path.
 * @param {RegExp[]} patterns The patterns, tried in turn.
 * @returns {string|null}
 */
const firstGroup = (path, ...patterns) => {
    for (const pattern of patterns) {
        const match = path.match(pattern);
        if (match) {
            return match[1];
        }
    }
    return null;
};

/** @type {Object} Per service, a reader of (url, rawHost, host without "www.", path) => id or null. */
const READERS = {
    youtube: (url, rawHost, host, path) => {
        let id = null;
        if (host === 'youtu.be') {
            id = path.replace(/^\/+|\/+$/g, '');
        } else if (['youtube.com', 'm.youtube.com', 'youtube-nocookie.com'].includes(host)) {
            id = path === '/watch' ? url.searchParams.get('v') : firstGroup(path, /^\/(?:embed|shorts|v)\/([^/]+)$/);
        }
        return id !== null && isVideoId('youtube', id) ? id : null;
    },
    vimeo: (url, rawHost, host, path) => {
        if (host === 'vimeo.com') {
            return firstGroup(path, /^\/(\d{1,12})\/?$/);
        }
        return host === 'player.vimeo.com' ? firstGroup(path, /^\/video\/(\d{1,12})\/?$/) : null;
    },
    googleslides: (url, rawHost, host, path) => (rawHost === 'docs.google.com'
        ? firstGroup(path, new RegExp(`^/presentation/d/e/(${PUBID})/(?:pub|embed)/?$`)) : null),
    googledocs: (url, rawHost, host, path) => (rawHost === 'docs.google.com'
        ? firstGroup(path, new RegExp(`^/document/d/e/(${PUBID})/pub/?$`)) : null),
    h5p: (url, rawHost, host, path) => {
        const tenant = rawHost.match(new RegExp(`^(${H5P_TENANT})\\.h5p\\.com$`));
        const content = tenant && tenant[1] !== 'www' ? firstGroup(path, /^\/content\/(\d{1,30})(?:\/embed)?\/?$/) : null;
        return content ? `${tenant[1]}/${content}` : null;
    },
    geogebra: (url, rawHost, host, path) => (host === 'geogebra.org'
        ? firstGroup(path, /^\/m\/([A-Za-z0-9]{4,16})\/?$/, /^\/material\/show\/id\/([A-Za-z0-9]{4,16})\/?$/) : null),
};

/**
 * The id a link names for one service ({@see embed::video_id()}).
 *
 * @param {string} service The service name.
 * @param {string} link The link the author pasted.
 * @returns {string|null} The id, or null when the link is not one of that service's items.
 */
export const idFromLink = (service, link) => {
    const source = String(link).trim();
    // A control character or a space is never an author's link; URL() would silently drop a newline.
    if (!SERVICES.includes(service) || [...source].some((ch) => ch.charCodeAt(0) <= 0x20 || ch.charCodeAt(0) === 0x7f)) {
        return null;
    }
    let url;
    try {
        url = new URL(source);
    } catch (e) {
        return null;
    }
    // YouTube and Vimeo keep http for old content; the newer services are https only.
    const legacy = service === 'youtube' || service === 'vimeo';
    if (url.protocol !== 'https:' && !(legacy && url.protocol === 'http:')) {
        return null;
    }
    const rawHost = url.hostname.toLowerCase();
    return READERS[service](url, rawHost, rawHost.replace(/^www\./, ''), url.pathname);
};

/**
 * The service and id a link names ({@see embed::video_id()}), trying each service in turn.
 *
 * @param {string} link The link the author pasted.
 * @returns {Object|null} {service, id}, or null when the link is not an item of an accepted service.
 */
export const videoFromLink = (link) => {
    for (const service of SERVICES) {
        const id = idFromLink(service, link);
        if (id !== null) {
            return {service, id};
        }
    }
    return null;
};

/**
 * The player URL for an accepted service and id ({@see embed::player_url()}).
 *
 * @param {string} service The service name.
 * @param {string} id An id isVideoId() accepts for that service.
 * @returns {string}
 */
export const playerUrl = (service, id) => {
    switch (service) {
        case 'youtube':
            return `https://www.youtube-nocookie.com/embed/${id}`;
        case 'googleslides':
            return `https://docs.google.com/presentation/d/e/${id}/embed?start=false&loop=false`;
        case 'googledocs':
            return `https://docs.google.com/document/d/e/${id}/pub?embedded=true`;
        case 'h5p': {
            const [tenant, content] = id.split('/');
            return `https://${tenant}.h5p.com/content/${content}/embed`;
        }
        case 'geogebra':
            return `https://www.geogebra.org/material/iframe/id/${id}`;
        default:
            return `https://player.vimeo.com/video/${id}?title=0&byline=0`;
    }
};

/**
 * The human name of a service, as the frame's title says it.
 *
 * @param {string} service The service name.
 * @returns {string}
 */
export const serviceName = (service) => NAMES[service] || NAMES.vimeo;

/**
 * The embed a "/" query names when it is a link: "embed <link>", or a link alone.
 *
 * @param {string} query What follows the "/".
 * @returns {Object|null} {service, id}, or null when the query is not such a link.
 */
export const embedFromQuery = (query) => {
    const match = String(query).match(/^(?:embed\s+)?(\S+)$/i);
    return match ? videoFromLink(match[1]) : null;
};
