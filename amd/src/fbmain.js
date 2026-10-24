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
 * Editor.js content type for mod_flexbook.
 *
 * @module     local_ivblocks/fbmain
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import Base from 'mod_flexbook/type/base';
import {notifyFilterContentUpdated as notifyFilter} from 'core_filters/events';
import {getString} from 'core/str';
import Notification from 'core/notification';
import {add as addToast} from 'core/toast';
import {translatedToolbox} from 'local_ivblocks/tools/fields';
import {addFullscreenToggle} from 'local_ivblocks/fullscreen';
import {addBlockDragging} from 'local_ivblocks/dragdrop';
import {attachMarkdown} from 'local_ivblocks/markdown';
import {installPasteCleaner} from 'local_ivblocks/paste';

/**
 * The editor of each open modal form, so a re-render after a validation error replaces the editor
 * without registering a second submit handler.
 * @type {WeakMap<Object, Object>}
 */
const states = new WeakMap();

/**
 * Parse the hidden field into editor data.
 *
 * @param {string} value The JSON in the hidden "content" field.
 * @returns {Object|undefined} Editor data, or undefined for an empty editor.
 */
const parseDocument = (value) => {
    try {
        const parsed = JSON.parse(value);
        return parsed && Array.isArray(parsed.blocks) ? parsed : undefined;
    } catch (e) {
        return undefined;
    }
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
 * The class a vendored UMD library exports.
 *
 * Moodle's lazy AMD transform hands import() the factory's return value itself, not a namespace
 * object, so there is no "default" to read on that path.
 *
 * @param {Object|Function} module The imported module.
 * @returns {Function}
 */
const classOf = (module) => module.default || module;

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
 * Show an error to the author over the modal form: the page's notification area sits behind the modal.
 *
 * @param {Promise<string>} message The message.
 * @returns {Promise<void>}
 */
const showError = (message) => addToast(message, {type: 'danger', autohide: false, closeButton: true});

/**
 * Open core's file picker and resolve with the file it returns.
 *
 * As editor_tiny/utils displayFilepicker() does: the picker is a YUI module core declares on every page; its
 * templates come in the options, because the call that would register them runs before the module loads. The picker copies the
 * file into the draft item it is given, the form's own, so the file is saved like an uploaded one. A
 * picker closed without a choice never resolves; the launcher block then keeps its button.
 *
 * The picker is created once per client id and keeps the focus target of its first show; on close it
 * focuses that element. The launcher button focused then is replaced by the image, so the target given
 * is the editor's holder, which outlives every block; the launcher then moves the caret itself.
 *
 * @param {Object} options The options fbform::filepicker_options() built.
 * @param {HTMLInputElement} draftInput The form's draft item id field.
 * @param {HTMLElement} holder The editor's holder.
 * @returns {Promise<Object|null>} The picked file ({url, file, ...}), or null when there is no picker.
 */
const pickImage = (options, draftInput, holder) => new Promise((resolve) => {
    if (!window.Y || !window.M || !options.client_id) {
        resolve(null);
        return;
    }
    const {templates, ...pickeroptions} = options;
    window.Y.use('core_filepicker', () => {
        // Registered here, once the module exists; see fbform::filepicker_options().
        window.M.core_filepicker.set_templates(window.Y, templates || {});
        window.M.core_filepicker.show(window.Y, {
            ...pickeroptions,
            itemid: draftInput.value,
            formcallback: resolve,
            previousActiveElement: holder,
        });
    });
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
        const holder = body.querySelector('[data-region="local_ivblocks-holder"]');
        if (!holder || holder.dataset.mounted) {
            return;
        }
        holder.dataset.mounted = '1';
        addFullscreenToggle(holder).catch(Notification.exception);
        const formElement = holder.closest('form');
        const contentInput = formElement.querySelector('input[name="content"]');
        const draftInput = formElement.querySelector('input[name="blocksdraftitemid"]');
        const contextInput = formElement.querySelector('input[name="contextid"]');

        const [EditorJS, Header, List, ImageTool, Quote, Delimiter, Table, Warning, Embed, Marker, InlineCode, Underline,
            MoodleImage, Accordion, Reveal, FlipCard, ImageAlt, MarkdownImport, placeholder] = await Promise.all([
            import('local_ivblocks/libraries/editorjs'),
            import('local_ivblocks/libraries/header'),
            import('local_ivblocks/libraries/list'),
            import('local_ivblocks/libraries/image'),
            import('local_ivblocks/libraries/quote'),
            import('local_ivblocks/libraries/delimiter'),
            import('local_ivblocks/libraries/table'),
            import('local_ivblocks/libraries/warning'),
            import('local_ivblocks/libraries/embed'),
            import('local_ivblocks/libraries/marker'),
            import('local_ivblocks/libraries/inlinecode'),
            import('local_ivblocks/libraries/underline'),
            import('local_ivblocks/tools/moodleimage'),
            import('local_ivblocks/tools/accordion'),
            import('local_ivblocks/tools/reveal'),
            import('local_ivblocks/tools/flipcard'),
            import('local_ivblocks/tools/imagealt'),
            import('local_ivblocks/tools/markdownimport'),
            getString('placeholder', 'local_ivblocks'),
        ]);
        const ListTool = classOf(List);
        const messages = parseJson(holder.dataset.messages);
        const toolConfig = parseJson(holder.dataset.toolconfig);
        const filePicker = parseJson(holder.dataset.filepicker);
        // The image types this site can store (document::image_types()): Moodle 4.5 has no webp type.
        const imageTypes = parseJson(holder.dataset.imagetypes);
        const acceptedTypes = Array.isArray(imageTypes) ? imageTypes : [];
        const MoodleImageTool = classOf(MoodleImage);
        const moodleImageConfig = toolConfig.moodleimage || {};
        // This plugin's own tools take their text from their config, not from the i18n dictionary, whose
        // source strings must exist in the vendored builds (editor_strings_test).
        const ownTool = (name, Tool) => {
            const ToolClass = classOf(Tool);
            const config = toolConfig[name] || {};
            return {'class': ToolClass, toolbox: translatedToolbox(config, ToolClass.toolbox), config};
        };

        // The block types must match \local_ivblocks\local\document::normalise_data(): a tool registered here
        // without a case there offers a block that every save drops.
        const editor = new (classOf(EditorJS))({
            holder,
            placeholder,
            data: parseDocument(contentInput.value),
            minHeight: 120,
            inlineToolbar: ['bold', 'italic', 'underline', 'marker', 'inlineCode', 'link'],
            i18n: {messages},
            tools: {
                header: {
                    'class': classOf(Header),
                    config: {levels: [2, 3, 4], defaultLevel: 2},
                },
                list: {
                    'class': ListTool,
                    config: {defaultStyle: 'unordered', maxLevel: 3},
                    // A checklist is learner state the plugin does not store, so it is not offered.
                    toolbox: (Array.isArray(ListTool.toolbox) ? ListTool.toolbox : [ListTool.toolbox])
                        .filter((entry) => !entry.data || entry.data.style !== 'checklist'),
                },
                image: {
                    'class': classOf(ImageTool),
                    tunes: ['imageAlt'],
                    config: {
                        types: acceptedTypes.join(', '),
                        uploader: {
                            uploadByFile: (file) => this.uploadImage(file, draftInput.value, contextInput.value, acceptedTypes),
                            // Fetching a pasted URL is a server-side request that needs the SSRF rules: not offered.
                            uploadByUrl: () => Promise.resolve({success: 0}),
                        },
                    },
                },
                quote: {'class': classOf(Quote)},
                delimiter: {'class': classOf(Delimiter)},
                table: {
                    'class': classOf(Table),
                    config: {rows: 2, cols: 3, withHeadings: false},
                },
                warning: {
                    'class': classOf(Warning),
                    config: toolConfig.warning || {},
                },
                // Keep the services in step with \local_ivblocks\local\embed::SERVICES.
                embed: {
                    'class': classOf(Embed),
                    config: {services: {youtube: true, vimeo: true}},
                },
                marker: {'class': classOf(Marker)},
                inlineCode: {'class': classOf(InlineCode)},
                underline: {'class': classOf(Underline)},
                accordion: ownTool('accordion', Accordion),
                reveal: ownTool('reveal', Reveal),
                flipcard: ownTool('flipcard', FlipCard),
                imageAlt: {'class': classOf(ImageAlt), config: toolConfig.imageAlt || {}},
                // A launcher like moodleimage: it replaces itself with the blocks of its Markdown and is never saved.
                markdown: ownTool('markdown', MarkdownImport),
                // A launcher, not a block type: it replaces itself with an image block and is never saved.
                moodleimage: {
                    'class': MoodleImageTool,
                    toolbox: {
                        title: moodleImageConfig.title || MoodleImageTool.toolbox.title,
                        icon: MoodleImageTool.toolbox.icon,
                    },
                    config: {
                        choose: moodleImageConfig.choose,
                        pick: () => pickImage(filePicker, draftInput, holder),
                    },
                },
            },
        });
        addBlockDragging(editor, holder).catch(Notification.exception);

        // Word and Excel pastes become blocks (docs/PLAN-paste.md); their images upload like a dropped one.
        installPasteCleaner(holder, editor, {
            upload: (file) => this.uploadImage(file, draftInput.value, contextInput.value, acceptedTypes),
            onError: Notification.exception,
        });

        // Markdown shortcuts and paste (docs/PLAN-markdown.md).
        editor.isReady.then(() => attachMarkdown(editor, holder)).catch(Notification.exception);

        const known = states.get(form);
        states.set(form, {editor, contentInput});
        if (known) {
            return;
        }
        // The modal serialises the form synchronously, and editor.save() is a promise: hold the submit,
        // write the document into the hidden field, then submit by hand.
        form.addEventListener(form.events.SUBMIT_BUTTON_PRESSED, (e) => {
            const state = states.get(form);
            if (!state || state.saving) {
                return;
            }
            e.preventDefault();
            state.saving = true;
            state.editor.save()
                .then((output) => {
                    state.contentInput.value = JSON.stringify(output);
                    return form.submitFormAjax();
                })
                .catch(Notification.exception)
                .finally(() => {
                    state.saving = false;
                });
        });
    }

    /**
     * Store a file in the form's draft area through mod_flexbook's draft upload endpoint.
     *
     * @param {File} file The image.
     * @param {string} draftitemid The form's draft item id.
     * @param {string} contextid The module context id the form was opened in.
     * @param {string[]} acceptedTypes The image mimetypes this site can store.
     * @returns {Promise<Object>} The Image tool's upload response.
     */
    async uploadImage(file, draftitemid, contextid, acceptedTypes) {
        // The tool's file dialogue offers only these types, but a paste or a drop brings any image: one the
        // site cannot store would be dropped from the document at save without a word.
        if (!acceptedTypes.includes(file.type)) {
            await showError(getString('imagetypeunsupported', 'local_ivblocks', {
                type: escapeHtml(file.type ? typeName(file.type) : file.name),
                allowed: acceptedTypes.map(typeName).join(', '),
            }));
            return {success: 0};
        }
        const body = new FormData();
        // A pasted image may have no name, so the fallback repeats: mod_flexbook's draft upload (2026102300,
        // the version.php dependency) stores a repeated name under an unused one.
        body.append('file', file, file.name || 'image.png');
        body.append('sesskey', M.cfg.sesskey);
        body.append('contextid', contextid);
        body.append('draftitemid', draftitemid);
        const response = await fetch(`${M.cfg.wwwroot}/mod/flexbook/draftupload.php`, {method: 'POST', body});
        // A server or proxy error page (a 413 for a large file, a login redirect) is not JSON.
        const result = await response.json().catch(() => ({}));
        if (!response.ok || result.error || !result.url) {
            await showError(getString('imageuploadfailed', 'local_ivblocks', escapeHtml(String(result.error || response.status))));
            return {success: 0};
        }
        return {success: 1, file: {url: result.url}};
    }

    /**
     * Run the filters over the rendered document.
     *
     * @param {Object} annotation The interaction.
     * @param {jQuery} $message The interaction's container.
     */
    postContentRender(annotation, $message) {
        if ($message) {
            notifyFilter($message.find('.modal-body'));
        }
    }
}
