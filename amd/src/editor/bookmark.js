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
 * The bookmark card in the editor (PLAN-v5, D7): the card as the learner will see it, the popover that edits it, and the
 * fill of a new card from the link preview service.
 *
 * The service (local_ivblocks_link_preview) is called through the `fetch` option fbmain.js passes, so this module
 * imports no core module. Its answer is {ok, error, title, description, publisher, thumbnail}; a refusal (`ratelimit`,
 * `blocked`, any other) is said in the tool config's words and the fields stay editable by hand. A fetch counts as a
 * running upload (editor.js track()), so the held submit waits for it: the thumbnail is a file the service copies into
 * the form's draft area, which the save moves into the item's area and checks there (document::bookmark()).
 *
 * @module     local_ivblocks/editor/bookmark
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import {linkHref} from 'local_ivblocks/editor/commands';
import {removeNode} from 'local_ivblocks/editor/nodes';
import {button, errorLine, floatAt, labelled, setDisabled, stopKey, textInput} from 'local_ivblocks/editor/ui';

/** @type {string[]} The attributes the service fills. */
const FILLED = ['title', 'description', 'publisher', 'thumbnail'];

/**
 * A bookmark's link as the server keeps it, or null: the link rule (commands.js linkHref(), the server's link_href()),
 * narrowed to web addresses with a host (document::is_web_url()), since a card previews a page.
 *
 * @param {string} text What the author typed.
 * @returns {string|null}
 */
export const webUrl = (text) => {
    const href = linkHref(text);
    return href !== null && /^https?:\/\/[^/?#\s]+/i.test(href) ? href : null;
};

/**
 * The link a "/" query names for a bookmark: "bookmark <link>", the link a web address.
 *
 * @param {string} query What follows the "/".
 * @returns {string|null}
 */
export const bookmarkFromQuery = (query) => {
    const match = String(query).match(/^bookmark\s+(\S+)$/i);
    return match ? webUrl(match[1]) : null;
};

/**
 * A text cut to a cap of characters, trimmed before and after the cut, as the server stores it.
 *
 * @param {*} value The text.
 * @param {number} cap The cap, Infinity for none.
 * @returns {string}
 */
const clip = (value, cap) => Array.from(String(typeof value === 'string' ? value : '').trim())
    .slice(0, Number.isFinite(cap) ? cap : undefined).join('').trim();

/**
 * The attributes a preview gives a card, each text cut to the server's cap.
 *
 * @param {Object} result The service's answer.
 * @param {Object} caps limits.js capsOf().
 * @returns {Object} {title, description, publisher, thumbnail}.
 */
export const previewAttrs = (result, caps) => ({
    title: clip(result.title, caps.bookmarkTitle),
    description: clip(result.description, caps.bookmarkDescription),
    publisher: clip(result.publisher, caps.bookmarkPublisher),
    thumbnail: typeof result.thumbnail === 'string' ? result.thumbnail : '',
});

/**
 * What the author is told of a refusal.
 *
 * @param {string} error The service's reason.
 * @param {Object} strings The tool config's `bookmark` section.
 * @returns {string}
 */
export const errorText = (error, strings) => {
    if (error === 'ratelimit') {
        return strings.rateLimit || '';
    }
    if (error === 'blocked') {
        return strings.blocked || '';
    }
    return strings.failed || '';
};

/**
 * Ask the service for a preview, counted as running; a failure of the call is a refusal like any other.
 *
 * @param {Object} ctx The cards' context (bookmarkViews()).
 * @param {string} url The link.
 * @returns {Promise<Object>} The answer, {ok: false, error: 'fetch'} when the call failed.
 */
const ask = (ctx, url) => {
    const failed = {ok: false, error: 'fetch'};
    const call = ctx.fetch ? Promise.resolve().then(() => ctx.fetch(url)) : Promise.resolve(failed);
    return ctx.track(call.then((result) => (result && typeof result === 'object' ? result : failed), () => failed));
};

/**
 * Fill a card from the service: the fields still empty take what the page says, and a refusal is told with a note. The
 * card is followed through the edits made meanwhile; one deleted, or whose link changed, is left alone.
 *
 * @param {Object} editor The editor.
 * @param {number} pos The card's position.
 * @param {Object} ctx The cards' context.
 * @returns {Promise<null>}
 */
export const fillBookmark = (editor, pos, ctx) => {
    const node = editor.state.doc.nodeAt(pos);
    if (!node || node.type.name !== 'bookmark') {
        return Promise.resolve(null);
    }
    const url = node.attrs.url;
    let at = pos;
    const follow = ({transaction}) => {
        at = transaction.mapping.map(at);
    };
    editor.on('transaction', follow);
    return ask(ctx, url).then((result) => {
        editor.off('transaction', follow);
        const current = editor.isDestroyed ? null : editor.state.doc.nodeAt(at);
        if (!current || current.type.name !== 'bookmark' || current.attrs.url !== url) {
            return null;
        }
        if (!result.ok) {
            if (ctx.notify) {
                ctx.notify(errorText(result.error, ctx.strings));
            }
            return null;
        }
        const found = previewAttrs(result, ctx.caps);
        const attrs = {...current.attrs};
        FILLED.forEach((name) => {
            if (!attrs[name]) {
                attrs[name] = found[name];
            }
        });
        editor.view.dispatch(editor.state.tr.setNodeMarkup(at, undefined, attrs));
        return null;
    });
};

/** @type {Function} Closes the bookmark popover that is open, if any: one at a time. */
let closeBookmark = () => null;

/**
 * A field's cap from data-limits, when the form gave one.
 *
 * @param {HTMLInputElement} input The field.
 * @param {number} cap The cap.
 * @returns {HTMLInputElement}
 */
const capped = (input, cap) => {
    if (Number.isFinite(cap)) {
        input.maxLength = cap;
    }
    return input;
};

/**
 * The popover of a bookmark card: its link with "Fetch preview", its title, description and site, its image with
 * "Remove image", and OK, Cancel and Delete. A fetch fills the fields, which stay editable, but not one changed while
 * it ran; a refusal is said under them. Escape and Cancel close it without a change and never reach the modal; a card
 * still without a link when it closes, a new one, is removed.
 *
 * @param {Object} editor The editor.
 * @param {number} pos The card's position.
 * @param {Object} ctx The cards' context.
 * @returns {Object|null} {element, close, fetch}, or null when the position holds no bookmark card.
 */
export const openBookmark = (editor, pos, ctx) => {
    closeBookmark();
    const node = editor.state.doc.nodeAt(pos);
    if (!node || node.type.name !== 'bookmark') {
        return null;
    }
    const s = ctx.strings;
    const caps = ctx.caps || {};
    const dom = editor.view.nodeDOM(pos);
    const reference = dom && dom.querySelector ? dom.querySelector('button') || dom : editor.view.dom;
    const box = document.createElement('div');
    box.className = 'local-ivblocks-ed-popover local-ivblocks-ed-floating local-ivblocks-ed-bookmarkpopover';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', s.bookmark || '');
    // The fields the author changed since the last fetch began, which its answer leaves alone.
    const edited = new Set();
    const clear = () => {
        error.textContent = '';
        box.querySelectorAll('[aria-invalid]').forEach((field) => field.removeAttribute('aria-invalid'));
    };
    const url = textInput(node.attrs.url, 'https://', clear);
    const filled = (name, cap) => capped(textInput(node.attrs[name], '', () => {
        clear();
        edited.add(name);
    }), cap);
    const title = filled('title', caps.bookmarkTitle);
    const description = filled('description', caps.bookmarkDescription);
    const publisher = filled('publisher', caps.bookmarkPublisher);
    const error = errorLine([url]);
    let thumbnail = node.attrs.thumbnail || '';
    const image = document.createElement('img');
    image.className = 'local-ivblocks-ed-bookmarkthumb';
    image.alt = '';
    const removeImage = button(s.thumbRemove || '', () => {
        thumbnail = '';
        edited.add('thumbnail');
        showImage();
    }, 'btn btn-sm btn-link');
    const imageRow = document.createElement('div');
    imageRow.className = 'local-ivblocks-ed-bookmarkimage';
    imageRow.append(image, removeImage);
    const showImage = () => {
        imageRow.hidden = thumbnail === '';
        if (thumbnail === '') {
            image.removeAttribute('src');
        } else {
            image.src = thumbnail;
        }
    };
    showImage();

    let at = pos;
    let stop = () => null;
    let settled = false;
    let armed = false;
    const follow = ({transaction}) => {
        at = transaction.mapping.map(at);
    };
    editor.on('transaction', follow);
    const settle = (result) => {
        if (settled) {
            return;
        }
        settled = true;
        closeBookmark = () => null;
        stop();
        editor.off('transaction', follow);
        box.remove();
        const current = editor.state.doc.nodeAt(at);
        if (current && current.type.name === 'bookmark') {
            if (result && result.remove) {
                removeNode(editor, at);
            } else if (result) {
                editor.view.dispatch(editor.state.tr.setNodeMarkup(at, undefined, {...current.attrs, ...result}));
            } else if (current.attrs.url === '') {
                // A new card the author gave up on.
                removeNode(editor, at);
            }
        }
        editor.view.focus();
    };
    const invalid = (field, message) => {
        error.textContent = message;
        field.setAttribute('aria-invalid', 'true');
        field.focus();
    };
    const fetchButton = button(s.fetch || '', () => fetchPreview(), 'btn btn-sm btn-outline-secondary');
    let latest = 0;
    /**
     * Ask for the preview of the link in the field. A slow site does not hold a corrected link back: each fetch
     * replaces the one before it, whose answer or refusal is dropped when it comes, as is one for a link changed since.
     *
     * @returns {Promise<null>}
     */
    const fetchPreview = () => {
        const href = webUrl(url.value);
        if (href === null) {
            invalid(url, s.invalid || '');
            return Promise.resolve(null);
        }
        clear();
        const turn = ++latest;
        edited.clear();
        setDisabled(fetchButton, true);
        box.setAttribute('aria-busy', 'true');
        return ask(ctx, href).then((result) => {
            if (settled || turn !== latest) {
                return null;
            }
            setDisabled(fetchButton, false);
            box.removeAttribute('aria-busy');
            if (webUrl(url.value) !== href) {
                return null;
            }
            if (!result.ok) {
                error.textContent = errorText(result.error, s);
                return null;
            }
            const found = previewAttrs(result, caps);
            Object.entries({title, description, publisher}).forEach(([name, field]) => {
                if (!edited.has(name)) {
                    field.value = found[name];
                }
            });
            if (!edited.has('thumbnail')) {
                thumbnail = found.thumbnail;
                showImage();
            }
            return null;
        });
    };
    const apply = () => {
        const href = webUrl(url.value);
        if (href === null) {
            invalid(url, s.invalid || '');
            return;
        }
        settle({
            url: href,
            title: clip(title.value, caps.bookmarkTitle),
            description: clip(description.value, caps.bookmarkDescription),
            publisher: clip(publisher.value, caps.bookmarkPublisher),
            thumbnail,
        });
    };
    url.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            fetchPreview();
        }
    });
    [title, description, publisher].forEach((field) => field.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            apply();
        }
    }));
    box.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            stopKey(e);
            settle(null);
        }
    });
    box.addEventListener('focusout', (e) => {
        if (armed && !box.contains(e.relatedTarget)) {
            settle(null);
        }
    });
    const linkRow = document.createElement('div');
    linkRow.className = 'local-ivblocks-ed-bookmarklink';
    linkRow.append(labelled(s.url || '', url), fetchButton);
    const row = document.createElement('div');
    row.className = 'local-ivblocks-ed-popover-buttons';
    row.append(
        button(s.ok || '', apply, 'btn btn-sm btn-primary'),
        button(s.cancel || '', () => settle(null), 'btn btn-sm btn-secondary'),
        button(s.delete || '', () => settle({remove: true}), 'btn btn-sm btn-outline-danger')
    );
    box.append(linkRow, labelled(s.title || '', title), labelled(s.description || '', description),
        labelled(s.publisher || '', publisher), imageRow, error, row);
    ctx.host.append(box);
    stop = floatAt(box, reference);
    closeBookmark = () => settle(null);
    url.focus();
    // Tiptap's focus command, which the "/" menu runs before its entry, focuses the editor on the next frame: the
    // first field takes the focus back then, and only from then does the focus leaving close the popover.
    window.requestAnimationFrame(() => {
        if (!settled && !box.contains(document.activeElement)) {
            url.focus();
        }
        armed = true;
    });
    return {element: box, close: () => settle(null), fetch: fetchPreview};
};

/**
 * The host of a link, for a card that names no site.
 *
 * @param {string} url The link.
 * @returns {string}
 */
const hostOf = (url) => {
    const match = String(url || '').match(/^https?:\/\/([^/?#:\s]+)/i);
    return match ? match[1] : '';
};

/**
 * The node view of a bookmark card: the card as the learner will see it (its image, title, description and site), which
 * opens the popover on a click. A card without a title shows its link, and one without a link the node's name.
 *
 * @param {Object} node The node.
 * @param {Function} getPos The position getter.
 * @param {Object} editor The editor.
 * @param {Object} ctx The cards' context.
 * @returns {Object} The node view.
 */
const bookmarkView = (node, getPos, editor, ctx) => {
    const s = ctx.strings;
    const dom = document.createElement('div');
    dom.className = 'local-ivblocks-ed-node local-ivblocks-ed-bookmark';
    dom.contentEditable = 'false';
    const card = button('', () => {
        const pos = getPos();
        if (typeof pos === 'number') {
            openBookmark(editor, pos, ctx);
        }
    }, 'local-ivblocks-ed-bookmarkcard');
    card.setAttribute('aria-haspopup', 'dialog');
    const image = document.createElement('img');
    image.className = 'local-ivblocks-ed-bookmarkthumb';
    image.alt = '';
    const text = document.createElement('span');
    text.className = 'local-ivblocks-ed-bookmarktext';
    const title = document.createElement('span');
    title.className = 'local-ivblocks-ed-bookmarktitle';
    const description = document.createElement('span');
    description.className = 'local-ivblocks-ed-bookmarkdescription';
    const publisher = document.createElement('span');
    publisher.className = 'local-ivblocks-ed-bookmarkpublisher';
    text.append(title, description, publisher);
    card.append(image, text);
    dom.append(card);
    const refresh = (updated) => {
        const attrs = updated.attrs;
        title.textContent = attrs.title || attrs.url || s.bookmark || '';
        description.textContent = attrs.description || '';
        description.hidden = !attrs.description;
        publisher.textContent = attrs.publisher || hostOf(attrs.url);
        image.hidden = !attrs.thumbnail;
        if (attrs.thumbnail) {
            if (image.getAttribute('src') !== attrs.thumbnail) {
                image.setAttribute('src', attrs.thumbnail);
            }
        } else {
            image.removeAttribute('src');
        }
    };
    refresh(node);
    return {
        dom,
        update: (updated) => {
            if (updated.type !== node.type) {
                return false;
            }
            refresh(updated);
            return true;
        },
        stopEvent: (event) => event.type !== 'mousemove' && card.contains(event.target),
        ignoreMutation: () => true,
    };
};

/**
 * The bookmark card's node view.
 *
 * @param {Object} ctx {host: the editor's holder, strings: the tool config's `bookmark` section, caps: limits.js capsOf(),
 *     fetch: (url) => Promise of the service's answer (fbmain.js), or none; track: (promise) => promise, which counts it
 *     as running (editor.js); notify: (text) => void, a short note}.
 * @returns {Object} Node type => node view constructor.
 */
export const bookmarkViews = (ctx) => ({
    bookmark: ({node, getPos, editor}) => bookmarkView(node, getPos, editor, ctx),
});
