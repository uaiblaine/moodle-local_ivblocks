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
 * The file, audio and video cards in the editor (PLAN-v5, D5 and D6): which card a file goes into, why one is refused,
 * the node a chosen file makes, and the cards' node views.
 *
 * Each card holds one file of the item's area, which the server checks at save by its stored mimetype, within the
 * context's maxbytes and, for a video, document::VIDEO_MAX_BYTES (document::file_card(), audio(), video()). Core types a
 * stored file from its extension, so the editor routes and refuses a file by its name's extension against the lists of
 * document::media_types() (`data-filetypes`), and by its size against `maxBytes` and `videoBytes` of data-limits: a file
 * the save would drop is refused before it uploads, with a toast. Uploads go through the editor's own upload
 * (fbmain.js uploadFile()), counted as running, so the held submit waits for them (editor.js settled()).
 *
 * @module     local_ivblocks/editor/media
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import {removeNode} from 'local_ivblocks/editor/nodes';
import {tracksOf} from 'local_ivblocks/editor/schema';
import {icon} from 'local_ivblocks/editor/icons';
import {button, checkbox, errorLine, iconButton, labelled, setDisabled, textInput} from 'local_ivblocks/editor/ui';

/** @type {string[]} The cards that hold a file other than an image, each a node type and a key of the file types. */
export const MEDIA_KINDS = ['file', 'audio', 'video'];

/**
 * @type {RegExp} A subtitle track's language, the server's document::TRACK_LANG_PATTERN: a field that fails it is marked
 * invalid, since the save drops the track.
 */
export const LANG_PATTERN = /^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/;

/**
 * A file name's extension, lower case with its dot, as document::media_types() lists them; empty without one.
 *
 * @param {string} name The name.
 * @returns {string}
 */
export const extensionOf = (name) => {
    const text = String(name || '');
    const dot = text.lastIndexOf('.');
    return dot < 0 ? '' : text.slice(dot).toLowerCase();
};

/**
 * The extensions one card accepts, none when the form gave no types.
 *
 * @param {Object} types The file types (document::media_types()).
 * @param {string} kind file, audio, video or track.
 * @returns {string[]}
 */
export const extensionsOf = (types, kind) => (types && Array.isArray(types[kind]) ? types[kind] : []);

/**
 * The card a file goes into by its extension: file, audio or video, or null for none.
 *
 * @param {File} file The file.
 * @param {Object} types The file types (document::media_types()).
 * @returns {string|null}
 */
export const kindOf = (file, types) => MEDIA_KINDS.find((kind) => extensionsOf(types, kind).includes(extensionOf(file.name)))
    || null;

/**
 * Why a file cannot go where it is headed: 'type' when its extension is not one the card keeps, 'size' when it is larger
 * than the context's upload limit, or for a video than the smaller of that limit and the video cap; null when it can.
 *
 * @param {File} file The file.
 * @param {string} kind file, audio, video or track.
 * @param {Object} types The file types (document::media_types()).
 * @param {Object} caps limits.js capsOf(): maxBytes and videoBytes, Infinity when the form gave none.
 * @returns {string|null}
 */
export const fileRefusal = (file, kind, types, caps) => {
    if (!extensionsOf(types, kind).includes(extensionOf(file.name))) {
        return 'type';
    }
    const max = Math.min(caps.maxBytes || Infinity, kind === 'video' ? caps.videoBytes || Infinity : Infinity);
    return file.size > max ? 'size' : null;
};

/**
 * What the author is told of a refusal, from the tool config's `media` section.
 *
 * @param {string} refusal What fileRefusal() returned.
 * @param {string} kind The card's kind.
 * @param {Object} strings The `media` section.
 * @returns {string}
 */
export const refusalText = (refusal, kind, strings) => {
    const s = strings || {};
    if (refusal === 'type') {
        return s.type || '';
    }
    return (kind === 'video' ? s.videoTooLarge : s.tooLarge) || '';
};

/**
 * The node a chosen file makes once uploaded, as JSON. A file card shows the name and size the browser reports until
 * the save stores the file's own.
 *
 * @param {string} kind file, audio or video.
 * @param {string} src The uploaded file's draft URL.
 * @param {File} file The file.
 * @returns {Object}
 */
export const newMedia = (kind, src, file) => {
    if (kind === 'file') {
        return {type: 'file', attrs: {src, title: '', caption: '', name: file.name || '',
            size: Number.isInteger(file.size) ? file.size : null}};
    }
    if (kind === 'audio') {
        return {type: 'audio', attrs: {src, title: ''}};
    }
    return {type: 'video', attrs: {src, poster: '', caption: '', loop: false, tracks: []}};
};

/**
 * The name of a file from its URL, for a card stored without one.
 *
 * @param {string} src The URL.
 * @returns {string}
 */
const nameOf = (src) => {
    const last = String(src || '').split(/[?#]/)[0].split('/').pop() || '';
    try {
        return decodeURIComponent(last);
    } catch (e) {
        return last;
    }
};

/**
 * A byte count as the browser writes it in the page's language (the page's own display_size() is the server's).
 *
 * @param {number} size Bytes.
 * @returns {string}
 */
export const formatSize = (size) => {
    const units = ['byte', 'kilobyte', 'megabyte', 'gigabyte'];
    let value = size;
    let unit = 0;
    while (value >= 1024 && unit < units.length - 1) {
        value /= 1024;
        unit++;
    }
    const lang = document.documentElement.getAttribute('lang') || undefined;
    try {
        return new Intl.NumberFormat(lang, {style: 'unit', unit: units[unit], unitDisplay: 'short',
            maximumFractionDigits: 1}).format(value);
    } catch (e) {
        return `${Math.round(value * 10) / 10} ${['B', 'KB', 'MB', 'GB'][unit]}`;
    }
};

/**
 * The language a new track starts with: the page's, when it passes LANG_PATTERN (Moodle writes "pt-br" for pt_br).
 *
 * @returns {string}
 */
const pageLanguage = () => {
    const lang = (document.documentElement.getAttribute('lang') || '').trim();
    return LANG_PATTERN.test(lang) ? lang : '';
};

/**
 * Set a field's text when it differs, so the caret of a field being typed in stays where it is.
 *
 * @param {HTMLInputElement} input The field.
 * @param {string} value The text.
 */
const sync = (input, value) => {
    if (input.value !== (value || '')) {
        input.value = value || '';
    }
};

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
 * The node view of a card: its bar with its name and Delete, its body built by `build`, and the bookkeeping every card
 * shares.
 *
 * @param {string} kind file, audio or video.
 * @param {Object} props Tiptap's node view props.
 * @param {Object} props.node The card's node.
 * @param {Function} props.getPos The position getter.
 * @param {Object} props.editor The editor.
 * @param {Object} ctx The cards' context (mediaViews()).
 * @param {Function} build Called with ({dom, update, current}); it adds the card's body and returns a function that
 *     brings it up to date with the node.
 * @returns {Object} The node view.
 */
const cardView = (kind, {node, getPos, editor}, ctx, build) => {
    const s = ctx.strings;
    const nodes = ctx.nodes || {};
    const dom = document.createElement('div');
    dom.className = `local-ivblocks-ed-node local-ivblocks-ed-media local-ivblocks-ed-${kind}card`;
    dom.contentEditable = 'false';

    /**
     * The card's node now, or null when the view no longer draws one.
     *
     * @returns {Object|null} {pos, node}.
     */
    const current = () => {
        const pos = getPos();
        const found = typeof pos === 'number' ? editor.state.doc.nodeAt(pos) : null;
        return found && found.type.name === kind ? {pos, node: found} : null;
    };

    /**
     * Change some of the card's attributes.
     *
     * @param {Object} attrs The attributes to change.
     */
    const update = (attrs) => {
        const at = current();
        if (at) {
            editor.view.dispatch(editor.state.tr.setNodeMarkup(at.pos, undefined, {...at.node.attrs, ...attrs}));
        }
    };

    const bar = document.createElement('div');
    bar.className = 'local-ivblocks-ed-bar';
    bar.setAttribute('role', 'group');
    bar.setAttribute('aria-label', s[kind] || '');
    const name = document.createElement('span');
    name.className = 'local-ivblocks-ed-name';
    name.textContent = s[kind] || '';
    const remove = button(nodes.delete || '', () => {
        const at = current();
        if (at) {
            removeNode(editor, at.pos);
        }
    }, 'btn btn-sm btn-link local-ivblocks-ed-delete');
    bar.append(name, remove);
    dom.append(bar);
    const refresh = build({dom, update, current});
    let shown = node;
    refresh(node);
    return {
        dom,
        update: (updated) => {
            if (updated.type !== shown.type) {
                return false;
            }
            shown = updated;
            refresh(updated);
            return true;
        },
        // The fields, the buttons and the player's own controls are the card's; the rest (a click that selects it, the
        // handles' pointer moves) is the editor's.
        stopEvent: (event) => {
            if (event.type === 'mousemove') {
                return false;
            }
            const target = event.target;
            return Boolean(target && target.closest && dom.contains(target)
                && target.closest('input, button, label, audio, video'));
        },
        ignoreMutation: () => true,
    };
};

/**
 * A file card: the file's icon, name and size, and its title and description.
 *
 * @param {Object} props Tiptap's node view props.
 * @param {Object} ctx The cards' context.
 * @returns {Object} The node view.
 */
const fileView = (props, ctx) => cardView('file', props, ctx, ({dom, update}) => {
    const s = ctx.strings;
    const info = document.createElement('div');
    info.className = 'local-ivblocks-ed-fileinfo';
    const glyph = document.createElement('span');
    glyph.className = 'local-ivblocks-ed-glyph';
    glyph.innerHTML = icon('file');
    const name = document.createElement('span');
    name.className = 'local-ivblocks-ed-filename';
    const size = document.createElement('span');
    size.className = 'local-ivblocks-ed-filesize';
    info.append(glyph, name, size);
    const title = capped(textInput('', '', (value) => update({title: value})), ctx.caps.mediaTitle);
    const caption = capped(textInput('', '', (value) => update({caption: value})), ctx.caps.fileCaption);
    const fields = document.createElement('div');
    fields.className = 'local-ivblocks-ed-bar';
    fields.setAttribute('role', 'group');
    fields.setAttribute('aria-label', s.file || '');
    fields.append(labelled(s.title, title), labelled(s.caption, caption));
    dom.append(info, fields);
    return (node) => {
        name.textContent = node.attrs.name || nameOf(node.attrs.src);
        size.textContent = Number.isInteger(node.attrs.size) ? formatSize(node.attrs.size) : '';
        sync(title, node.attrs.title);
        sync(caption, node.attrs.caption);
    };
});

/**
 * An audio card: the player and the title.
 *
 * @param {Object} props Tiptap's node view props.
 * @param {Object} ctx The cards' context.
 * @returns {Object} The node view.
 */
const audioView = (props, ctx) => cardView('audio', props, ctx, ({dom, update}) => {
    const s = ctx.strings;
    const player = document.createElement('audio');
    player.controls = true;
    player.preload = 'metadata';
    const title = capped(textInput('', '', (value) => update({title: value})), ctx.caps.mediaTitle);
    const fields = document.createElement('div');
    fields.className = 'local-ivblocks-ed-bar';
    fields.setAttribute('role', 'group');
    fields.setAttribute('aria-label', s.audio || '');
    fields.append(labelled(s.title, title));
    dom.append(player, fields);
    return (node) => {
        if (player.getAttribute('src') !== node.attrs.src) {
            player.setAttribute('src', node.attrs.src);
        }
        sync(title, node.attrs.title);
    };
});

/**
 * A video card: the player, its caption, loop, its cover image (add, replace, remove) and its subtitle tracks (add a
 * WebVTT file with its language and label, remove one).
 *
 * @param {Object} props Tiptap's node view props.
 * @param {Object} ctx The cards' context.
 * @returns {Object} The node view.
 */
const videoView = (props, ctx) => cardView('video', props, ctx, ({dom, update, current}) => {
    const s = ctx.strings;
    const cap = Number.isFinite(ctx.caps.videoTracks) ? ctx.caps.videoTracks : Infinity;
    const player = document.createElement('video');
    player.controls = true;
    player.preload = 'metadata';
    player.className = 'local-ivblocks-ed-player';

    /**
     * The video's tracks now.
     *
     * @returns {Object[]}
     */
    const tracks = () => {
        const at = current();
        return at ? tracksOf(at.node.attrs.tracks) : [];
    };

    const caption = textInput('', '', (value) => update({caption: value}));
    const loop = checkbox(false, (value) => update({loop: value}));
    const settings = document.createElement('div');
    settings.className = 'local-ivblocks-ed-bar';
    settings.setAttribute('role', 'group');
    settings.setAttribute('aria-label', s.video || '');
    const poster = button(s.poster || '', () => {
        ctx.chooseImage().then((src) => {
            if (src) {
                update({poster: src});
            }
            return null;
        }).catch(() => null);
    }, 'btn btn-sm btn-outline-secondary');
    const posterRemove = button(s.posterRemove || '', () => update({poster: ''}), 'btn btn-sm btn-link');
    settings.append(labelled(s.videoCaption, caption), labelled(s.loop, loop), poster, posterRemove);

    const trackBox = document.createElement('div');
    trackBox.className = 'local-ivblocks-ed-tracks';
    trackBox.setAttribute('role', 'group');
    trackBox.setAttribute('aria-label', s.tracks || '');
    const heading = document.createElement('span');
    heading.className = 'local-ivblocks-ed-name';
    heading.textContent = s.tracks || '';
    const list = document.createElement('div');
    list.className = 'local-ivblocks-ed-tracklist';
    const add = button(s.trackAdd || '', () => {
        if (tracks().length >= cap) {
            return;
        }
        ctx.chooseFile('track').then((file) => ctx.uploadFile(file, 'track')).then((src) => {
            if (src && tracks().length < cap) {
                update({tracks: tracks().concat([{src, lang: pageLanguage(), label: ''}])});
            }
            return null;
        }).catch(() => null);
    }, 'btn btn-sm btn-outline-secondary');
    trackBox.append(heading, list, add);
    dom.append(player, settings, trackBox);

    let drawn = null;
    let rows = [];

    /**
     * One track's row: its language, its label and its Remove.
     *
     * @param {Object} track The track.
     * @param {number} index Its place.
     * @returns {Object} {element, lang, label, error}, the error the line that says what a language code is.
     */
    const row = (track, index) => {
        const element = document.createElement('div');
        element.className = 'local-ivblocks-ed-track';
        const change = (field) => (value) => {
            const all = tracks();
            if (all[index]) {
                all[index] = {...all[index], [field]: value};
                update({tracks: all});
            }
        };
        const lang = textInput(track.lang, '', change('lang'));
        lang.size = 8;
        const label = capped(textInput(track.label, '', change('label')), ctx.caps.trackLabel);
        const drop = iconButton(s.trackRemove || '', 'trash', () => {
            const all = tracks();
            all.splice(index, 1);
            update({tracks: all});
        });
        const error = errorLine([lang]);
        element.append(labelled(s.trackLang, lang), labelled(s.trackLabel, label), drop, error);
        return {element, lang, label, error};
    };

    return (node) => {
        const attrs = node.attrs;
        if (player.getAttribute('src') !== attrs.src) {
            player.setAttribute('src', attrs.src);
        }
        if ((player.getAttribute('poster') || '') !== (attrs.poster || '')) {
            if (attrs.poster) {
                player.setAttribute('poster', attrs.poster);
            } else {
                player.removeAttribute('poster');
            }
        }
        player.loop = attrs.loop === true;
        sync(caption, attrs.caption);
        loop.checked = attrs.loop === true;
        posterRemove.hidden = !attrs.poster;
        const all = tracksOf(attrs.tracks);
        const key = all.map((track) => track.src).join('\n');
        if (key !== drawn) {
            drawn = key;
            list.textContent = '';
            rows = all.map((track, index) => row(track, index));
            rows.forEach((entry) => list.append(entry.element));
            [...player.querySelectorAll('track')].forEach((element) => element.remove());
            all.forEach((track) => {
                const element = document.createElement('track');
                element.kind = 'subtitles';
                element.src = track.src;
                player.append(element);
            });
        }
        all.forEach((track, index) => {
            sync(rows[index].lang, track.lang);
            sync(rows[index].label, track.label);
            const invalid = !LANG_PATTERN.test(track.lang);
            rows[index].lang.setAttribute('aria-invalid', invalid ? 'true' : 'false');
            rows[index].lang.classList.toggle('is-invalid', invalid);
            // Core's modal form will not submit while a field is invalid, and only focuses it: the reason is said here.
            const message = invalid ? s.trackLangInvalid || '' : '';
            if (rows[index].error.textContent !== message) {
                rows[index].error.textContent = message;
            }
        });
        setDisabled(add, all.length >= cap);
    };
});

/**
 * The node views of the three cards.
 *
 * @param {Object} ctx {strings: the `media` section; nodes: the `nodes` section, for Delete; caps: limits.js capsOf();
 *     chooseFile: (kind) => Promise of a File picked in the browser's dialogue among that kind's extensions;
 *     uploadFile: (file, kind) => Promise of its draft URL, or null when it was refused or failed (the author was told),
 *     counted as a running upload; chooseImage: () => Promise of an uploaded image's draft URL, or null}.
 * @returns {Object} Node type => node view constructor.
 */
export const mediaViews = (ctx) => {
    const context = {...ctx, strings: ctx.strings || {}};
    return {
        file: (props) => fileView(props, context),
        audio: (props) => audioView(props, context),
        video: (props) => videoView(props, context),
    };
};
