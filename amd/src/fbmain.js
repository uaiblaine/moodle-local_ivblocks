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
 * The block editor content type for mod_flexbook: mounts the Tiptap editor in the edit form, and runs the
 * filters over the server's render.
 *
 * @module     local_ivblocks/fbmain
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import Base from 'mod_flexbook/type/base';
import {notifyFilterContentUpdated as notifyFilter} from 'core_filters/events';
import {getString} from 'core/str';
import Ajax from 'core/ajax';
import Notification from 'core/notification';
import {add as addToast} from 'core/toast';
import {addFullscreenToggle} from 'local_ivblocks/fullscreen';

/**
 * The editor of each open modal form, so a re-render after a validation error replaces the editor
 * without registering a second submit handler.
 * @type {WeakMap<Object, Object>}
 */
const states = new WeakMap();

/** @type {Object} What an editor with no content saves: fbform::validation() refuses it with its message. */
const NOTHING = {type: 'doc', content: []};

/**
 * Parse the hidden field, which the form fills with the stored document converted and normalised
 * (fbform::set_data_for_dynamic_submission()), or leaves empty for a new item.
 *
 * @param {string} value The JSON in the hidden "content" field.
 * @returns {Object} {doc: a ProseMirror document, or null for an empty editor; broken: whether the field held
 *     something that is not a document, which must not open as an empty one}.
 */
const parseDocument = (value) => {
    if (!value || value.trim() === '') {
        return {doc: null, broken: false};
    }
    try {
        const parsed = JSON.parse(value);
        if (parsed && parsed.type === 'doc') {
            // A normalised document whose blocks were all dropped has no content, which the schema refuses.
            return {doc: Array.isArray(parsed.content) && parsed.content.length ? parsed : null, broken: false};
        }
    } catch (e) {
        // Not JSON: reported below as broken.
    }
    return {doc: null, broken: true};
};

/**
 * Parse a JSON data attribute, empty when it is missing or broken.
 *
 * @param {string|undefined} value The attribute value.
 * @returns {Object}
 */
const parseJson = (value) => {
    try {
        const parsed = JSON.parse(value || '{}');
        return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (e) {
        return {};
    }
};

/**
 * The short name of an image mimetype for a message: image/png is PNG.
 *
 * @param {string} mimetype The mimetype.
 * @returns {string}
 */
const typeName = (mimetype) => mimetype.replace(/^image\//, '').toUpperCase();

/**
 * Text made safe for a message rendered as HTML.
 *
 * @param {string} text Plain text, such as a file name.
 * @returns {string}
 */
const escapeHtml = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * The text of a value the link preview service returns: its PARAM_TEXT fields come through format_string() without
 * escaping, which still writes `<`, `>` and `&` as entities. A textarea's content is parsed as text, never as markup, so
 * reading it back decodes the entities and runs nothing.
 *
 * @param {*} value The value.
 * @returns {string}
 */
const decodeText = (value) => {
    const area = document.createElement('textarea');
    area.innerHTML = typeof value === 'string' ? value : '';
    return area.value;
};

/**
 * Show an error to the author over the modal form: the page's notification area sits behind the modal.
 *
 * @param {Promise<string>|string} message The message, as HTML.
 * @returns {Promise<void>}
 */
const showError = (message) => addToast(message, {type: 'danger', autohide: false, closeButton: true});

/**
 * Whether a save can keep the file a URL names: core's draftfile.php address of the form's own draft item, or, with slash
 * arguments, of any other, since the save copies what was pasted from another form of the author's under a name of its own
 * (fbform.php copy_pasted_files()). An address of another user's draft area, or of one core has deleted since, passes here
 * and is left out by the save, which says it.
 *
 * @param {string} src The URL.
 * @param {string} draftitemid The form's draft item id.
 * @returns {boolean}
 */
const isDraftFile = (src, draftitemid) => {
    const base = `${M.cfg.wwwroot}/draftfile.php`;
    if (!src.startsWith(`${base}/`) && !src.startsWith(`${base}?file=`)) {
        return false;
    }
    const path = src.slice(base.length).replace(/^\?file=/, '').replace(/%2F/gi, '/');
    const item = src.startsWith(`${base}/`) ? '\\d+' : Number(draftitemid);
    return new RegExp(`^/\\d+/user/draft/${item}/`).test(path);
};

/**
 * Show that Save is waiting for an upload: a status in a live region beside the button, and the button marked unavailable
 * but still focused, since a disabled one would drop the focus out of the modal. Cancel and the close button stay as they
 * are, and leave the item unsaved.
 *
 * @param {Object} form The core_form/modalform instance.
 * @returns {Function} Ends the wait.
 */
const showWaiting = (form) => {
    const save = form.modal.getRoot()[0].querySelector('.modal-footer [data-action="save"]');
    if (!save) {
        return () => null;
    }
    const mark = (waiting) => {
        save.setAttribute('aria-disabled', waiting ? 'true' : 'false');
        save.classList.toggle('disabled', waiting);
    };
    const status = document.createElement('div');
    status.className = 'local-ivblocks-savewaiting';
    status.setAttribute('role', 'status');
    save.parentNode.prepend(status);
    mark(true);
    // Filled once it is in the page, which is what a live region announces.
    getString('savewaiting', 'local_ivblocks').then((text) => {
        status.textContent = text;
        return null;
    }).catch(Notification.exception);
    return () => {
        status.remove();
        mark(false);
    };
};

/**
 * The form's editor holder, once it is one no editor has taken yet, marked as taken.
 *
 * After a server validation error mod_flexbook calls back before core's modal form has replaced the
 * body, so the holder found at once is the old one, already mounted; the new one arrives a few frames
 * later. A holder that never arrives (the modal closed) resolves null.
 *
 * @param {HTMLElement} body The modal body, which outlives its content.
 * @returns {Promise<HTMLElement|null>}
 */
const freshHolder = (body) => new Promise((resolve) => {
    let frames = 0;
    const look = () => {
        const holder = body.querySelector('[data-region="local_ivblocks-holder"]');
        if (holder && !holder.dataset.mounted) {
            holder.dataset.mounted = '1';
            resolve(holder);
        } else if (++frames > 600) {
            resolve(null);
        } else {
            window.requestAnimationFrame(look);
        }
    };
    look();
});

export default class Blocks extends Base {
    /**
     * Mount the editor when the modal form arrives, and again after a validation error re-renders it.
     *
     * @param {Object} form The core_form/modalform instance.
     * @param {Event} event The event that loaded the form.
     * @returns {jQuery} The modal body.
     */
    onEditFormLoaded(form, event) {
        const $body = super.onEditFormLoaded(form, event);
        this.mountEditor(form, $body[0]).catch(Notification.exception);
        return $body;
    }

    /**
     * Create the editor in the form's holder.
     *
     * @param {Object} form The core_form/modalform instance.
     * @param {HTMLElement} body The modal body.
     * @returns {Promise<void>}
     */
    async mountEditor(form, body) {
        const holder = await freshHolder(body);
        if (!holder) {
            return;
        }
        addFullscreenToggle(holder).catch(Notification.exception);
        const formElement = holder.closest('form');
        const contentInput = formElement.querySelector('input[name="content"]');
        const draftInput = formElement.querySelector('input[name="blocksdraftitemid"]');
        const contextInput = formElement.querySelector('input[name="contextid"]');
        const cmidInput = formElement.querySelector('input[name="cmid"]');

        // Loaded here, not at the top: the learner's page loads this module to render, and never needs the bundle.
        const [{mount}, {pickFromMoodle}] = await Promise.all([
            import('local_ivblocks/editor/editor'),
            import('local_ivblocks/editor/images'),
        ]);
        const toolConfig = parseJson(holder.dataset.toolconfig);
        const filePicker = parseJson(holder.dataset.filepicker);
        // The image types this site can store (document::image_types()): Moodle 4.5 has no webp type.
        const imageTypes = parseJson(holder.dataset.imagetypes);
        // The server's caps (fbform::editor_context()): the table's, and the blocks' of editor/limits.js.
        const limits = parseJson(holder.dataset.limits);
        const acceptedTypes = Array.isArray(imageTypes) ? imageTypes : [];
        // The extensions of the file, audio and video cards and of subtitles (document::media_types()).
        const fileTypes = parseJson(holder.dataset.filetypes);
        const parsed = parseDocument(contentInput.value);
        let blocked = parsed.broken;

        const {editor, settled, busy} = mount(holder, {
            content: parsed.doc,
            strings: toolConfig,
            imageTypes: acceptedTypes,
            fileTypes,
            limits,
            upload: (file, kind) => (kind
                ? this.uploadFile(file, draftInput.value, contextInput.value, [].concat(fileTypes[kind] || []))
                : this.uploadImage(file, draftInput.value, contextInput.value, acceptedTypes)),
            ownFile: (src) => isDraftFile(src, draftInput.value),
            pickMoodle: () => pickFromMoodle(filePicker, draftInput, holder),
            // A change refused at a cap: a short note over the modal, which closes by itself.
            notify: (text) => addToast(escapeHtml(text), {type: 'warning'}),
            // What a paste or an import left out: a note that stays until the author closes it.
            inform: (text) => addToast(escapeHtml(text), {type: 'info', autohide: false, closeButton: true}),
            // A formula's preview: the page's MathJax filter typesets the equation inside the container it is handed.
            typesetMath: (container) => notifyFilter([container]),
            // A bookmark card's preview (local_ivblocks_link_preview), its thumbnail copied into this form's draft area.
            fetchLinkPreview: (url) => this.fetchLinkPreview(url, cmidInput.value, draftInput.value),
            onContentError: (error, created) => {
                window.console.error(error);
                if (created) {
                    showError(getString('insertfailed', 'local_ivblocks'));
                } else {
                    blocked = true;
                }
            },
        });
        if (blocked) {
            // The stored document did not open: an editor showing less than it holds would save over it.
            editor.setEditable(false);
            holder.classList.add('local-ivblocks-ed-blocked');
            showError(getString('contenterror', 'local_ivblocks'));
        }

        const known = states.get(form);
        if (known) {
            known.editor.destroy();
        }
        states.set(form, {editor, settled, busy, contentInput, blocked});
        if (known) {
            return;
        }
        // The modal serialises the form synchronously when the button is pressed, but an image may still be
        // uploading: hold the submit, wait for the uploads, write the document into the hidden field, then
        // submit by hand.
        form.addEventListener(form.events.SUBMIT_BUTTON_PRESSED, (e) => {
            const state = states.get(form);
            if (!state) {
                return;
            }
            e.preventDefault();
            if (state.blocked) {
                showError(getString('contenterror', 'local_ivblocks'));
                return;
            }
            if (state.saving) {
                return;
            }
            state.saving = true;
            const waited = state.busy() ? showWaiting(form) : () => null;
            state.settled()
                .then(() => {
                    waited();
                    // Cancelled meanwhile: a closed modal leaves the page, but core's form object would still submit it.
                    if (!state.contentInput.isConnected) {
                        return null;
                    }
                    state.contentInput.value = JSON.stringify(state.editor.isEmpty ? NOTHING : state.editor.getJSON());
                    return form.submitFormAjax();
                })
                .catch(Notification.exception)
                .finally(() => {
                    state.saving = false;
                });
        });
        // Whatever route a file came by, the save counts those it did not keep (fbform.php). Captured, because
        // mod_flexbook's own listener stops the event; the count is not part of the interaction the page keeps.
        form.addEventListener(form.events.FORM_SUBMITTED, (e) => {
            const dropped = e.detail ? e.detail.filesnotkept : 0;
            if (dropped > 0) {
                delete e.detail.filesnotkept;
                addToast(getString('filesnotkept', 'local_ivblocks', dropped),
                    {type: 'warning', autohide: false, closeButton: true});
            }
        }, {capture: true});
    }

    /**
     * Store an image in the form's draft area through mod_flexbook's draft upload endpoint.
     *
     * @param {File} file The image.
     * @param {string} draftitemid The form's draft item id.
     * @param {string} contextid The module context id the form was opened in.
     * @param {string[]} acceptedTypes The image mimetypes this site can store.
     * @returns {Promise<string|null>} The file's draft URL, or null when the author was told why there is none.
     */
    async uploadImage(file, draftitemid, contextid, acceptedTypes) {
        // The dialogue offers only these types, but a paste or a drop brings any file: one the site cannot store
        // would be dropped from the document at save without a word.
        if (!acceptedTypes.includes(file.type)) {
            await showError(getString('imagetypeunsupported', 'local_ivblocks', {
                type: escapeHtml(file.type ? typeName(file.type) : file.name),
                allowed: acceptedTypes.map(typeName).join(', '),
            }));
            return null;
        }
        // A pasted image may have no name, so the fallback repeats: mod_flexbook's draft upload (2026102300,
        // the version.php dependency) stores a repeated name under an unused one.
        return this.storeDraft(file, file.name || 'image.png', draftitemid, contextid, 'imageuploadfailed');
    }

    /**
     * Store a file of a file, audio or video card, or a video's subtitles, in the form's draft area through
     * mod_flexbook's draft upload endpoint, which takes any type within the course's upload limit.
     *
     * The editor routes and checks the file before it gets here (editor/media.js); this repeats the type check, since
     * the save keeps a file only when core types it as the card accepts, and core types it from its extension.
     *
     * @param {File} file The file.
     * @param {string} draftitemid The form's draft item id.
     * @param {string} contextid The module context id the form was opened in.
     * @param {string[]} extensions The extensions the card accepts, with their dot (document::media_types()).
     * @returns {Promise<string|null>} The file's draft URL, or null when the author was told why there is none.
     */
    async uploadFile(file, draftitemid, contextid, extensions) {
        const name = file.name || '';
        const dot = name.lastIndexOf('.');
        if (dot < 0 || !extensions.includes(name.slice(dot).toLowerCase())) {
            await showError(getString('ed_filetype', 'local_ivblocks'));
            return null;
        }
        return this.storeDraft(file, name, draftitemid, contextid, 'fileuploadfailed');
    }

    /**
     * Ask the link preview service for a page's title, description, site and thumbnail.
     *
     * @param {string} url The page.
     * @param {string} cmid The flexbook's course module id.
     * @param {string} draftitemid The form's draft item id, where the service copies the thumbnail.
     * @returns {Promise<Object>} {ok, error, title, description, publisher, thumbnail}, the texts as plain text; a call
     *     that fails (a lost connection, a refused parameter) is {ok: false, error: 'fetch'}.
     */
    fetchLinkPreview(url, cmid, draftitemid) {
        return Ajax.call([{
            methodname: 'local_ivblocks_link_preview',
            args: {cmid: Number(cmid), url, draftitemid: Number(draftitemid)},
        }])[0].then((result) => ({
            ok: result.ok === true,
            error: result.error || '',
            title: decodeText(result.title),
            description: decodeText(result.description),
            publisher: decodeText(result.publisher),
            thumbnail: typeof result.thumbnail === 'string' ? result.thumbnail : '',
        })).catch(() => ({ok: false, error: 'fetch'}));
    }

    /**
     * Post a file to mod_flexbook's draft upload endpoint.
     *
     * @param {File} file The file.
     * @param {string} name The name to store it under.
     * @param {string} draftitemid The form's draft item id.
     * @param {string} contextid The module context id the form was opened in.
     * @param {string} failure The string id of the message shown when the upload fails, with the reason in {$a}.
     * @returns {Promise<string|null>} The file's draft URL, or null when the author was told why there is none.
     */
    async storeDraft(file, name, draftitemid, contextid, failure) {
        const body = new FormData();
        body.append('file', file, name);
        body.append('sesskey', M.cfg.sesskey);
        body.append('contextid', contextid);
        body.append('draftitemid', draftitemid);
        const response = await fetch(`${M.cfg.wwwroot}/mod/flexbook/draftupload.php`, {method: 'POST', body})
            .catch(() => null);
        // A server or proxy error page (a 413 for a large file, a login redirect) is not JSON.
        const result = response ? await response.json().catch(() => ({})) : {};
        if (!response || !response.ok || result.error || !result.url) {
            const reason = result.error || (response ? response.status : 0);
            await showError(getString(failure, 'local_ivblocks', escapeHtml(String(reason))));
            return null;
        }
        return result.url;
    }

    /**
     * Run the filters over the rendered document, and arm its entrance animations.
     *
     * mod_flexbook calls this on the learner's page, the report's view and the editor's preview, each time it puts the
     * server's render into the item's `.modal-body` ($message is the item's `#message` element). The animation module
     * is loaded only when the render holds an animated block (local_ivblocks/animate init() leaves a root it armed
     * alone, so a second call over the same content adds no observers).
     *
     * @param {Object} annotation The interaction.
     * @param {jQuery} $message The interaction's container.
     */
    postContentRender(annotation, $message) {
        if (!$message) {
            return;
        }
        notifyFilter($message.find('.modal-body'));
        const roots = [...$message.find('.local-ivblocks-content')]
            .filter((root) => root.querySelector('.local-ivblocks-anim'));
        if (roots.length) {
            import('local_ivblocks/animate')
                .then(({init}) => roots.forEach((root) => init(root)))
                .catch(Notification.exception);
        }
    }
}
