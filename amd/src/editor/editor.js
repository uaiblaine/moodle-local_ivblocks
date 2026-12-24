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
 * The Tiptap editor of the flexbook modal: the schema of editor/schema.js, our node views, placeholders,
 * image upload by paste, drop and dialogue, and the interface of docs/PLAN-v3.md D6: the "/" menu, the
 * selection and table toolbars, the block handles, the keyboard move, and a small toolbar at full screen.
 *
 * The server's block caps are held by editor/limits.js, with the numbers the form passes. Pastes from Word, Excel and
 * Google Docs, Markdown pasted or imported, and every other paste go through editor/paste.js, fitted to those caps.
 *
 * Framework-free and without core imports: what needs Moodle (the upload endpoint, the toasts, the strings)
 * comes in as options from local_ivblocks/fbmain, which loads this module only when the edit form opens, so a
 * learner's page never loads the bundle.
 *
 * @module     local_ivblocks/editor/editor
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import {Editor, Placeholder, FileHandler, NodeSelection} from 'local_ivblocks/libraries/tiptap';
import {extensions} from 'local_ivblocks/editor/schema';
import {
    blockPosition, frontCardAt, frontImageTransaction, leaveTitle, openButton, withBehaviour,
} from 'local_ivblocks/editor/nodes';
import {capsOf, limitGuard} from 'local_ivblocks/editor/limits';
import {chooseFile, chooseFiles, focusWhenFree} from 'local_ivblocks/editor/images';
import {galleryView} from 'local_ivblocks/editor/gallery';
import {extensionsOf, fileRefusal, kindOf, mediaViews, newMedia, refusalText} from 'local_ivblocks/editor/media';
import {EscapeKeys, createFullToolbar, escapeGuard, toolbarKeys} from 'local_ivblocks/editor/toolbar';
import {MoveKeys, insertBookmark, linkHref} from 'local_ivblocks/editor/commands';
import {bookmarkViews, fillBookmark, openBookmark} from 'local_ivblocks/editor/bookmark';
import {slashMenu} from 'local_ivblocks/editor/slash';
import {linkKeys, rangeReference, selectionToolbar} from 'local_ivblocks/editor/bubble';
import {tableToolbar} from 'local_ivblocks/editor/tablebar';
import {blockHandles} from 'local_ivblocks/editor/handles';
import {videoFromLink} from 'local_ivblocks/editor/embed';
import {popover} from 'local_ivblocks/editor/ui';
import {pasteHandler} from 'local_ivblocks/editor/paste';
import {openEmojiPicker} from 'local_ivblocks/editor/emoji';
import {askMarkdown} from 'local_ivblocks/editor/markdown';
import {mathSupport} from 'local_ivblocks/editor/math';
import {entranceMarks} from 'local_ivblocks/editor/entrance';

/** @type {Object} The document of a new item: one empty paragraph, since a document holds one block at least. */
export const EMPTY_DOCUMENT = {type: 'doc', content: [{type: 'paragraph'}]};

/** @type {number} How long the same refusal is not repeated, in milliseconds: a key held down refuses on every repeat. */
const REFUSAL_QUIET = 2000;

/** @type {number} A counter for the ids of each editor's elements, unique in the page. */
let serial = 0;

/**
 * Create the editor in the holder.
 *
 * With enableContentCheck, a document that does not fit the schema raises onContentError instead of opening
 * empty without a word, which the spike measured (docs/SPIKE-tiptap.md, "Risks"). The handler is also told of
 * content refused after the editor exists (an insert that does not fit), with `created` true.
 *
 * @param {HTMLElement} holder The form's holder; its content is replaced.
 * @param {Object} options The editor's options:
 *     content: a ProseMirror document;
 *     strings: editor_strings::tool_config();
 *     imageTypes: the image mimetypes this site can store (document::image_types());
 *     fileTypes: the extensions of the file, audio and video cards and of a video's subtitles (document::media_types());
 *     limits: the server's caps (fbform::editor_context(); see limits.js capsOf());
 *     upload: (File, kind) => Promise of the draft URL, or null when the upload failed and the author was told; kind is
 *         undefined for an image, else file, audio, video or track, which the editor has checked (editor/media.js);
 *     ownFile: (src) => whether a save can keep the file a URL names, one of the author's draft areas (absent: pasted files
 *         are left to the save, editor/paste.js);
 *     pickMoodle: () => Promise of the draft URL of a file chosen in core's file picker, or null;
 *     notify: (text) => void, which shows a short message (a toast), for a change refused at a cap;
 *     inform: (text) => void, which shows a note that stays until closed, for what a paste or an import left out
 *         (notify when absent);
 *     typesetMath: (container) => void, which asks the page's MathJax filter to typeset a container holding a
 *         `.filter_mathjaxloader_equation` (absent: formulas are never previewed, editor/math.js);
 *     fetchLinkPreview: (url) => Promise of the link preview service's answer, {ok, error, title, description, publisher,
 *         thumbnail} (absent: a bookmark card is filled by hand, editor/bookmark.js);
 *     onContentError: (error, created) => void.
 * @returns {Object} {editor, settled: () => a promise that resolves when no upload is running, busy: () => whether one is}.
 */
export const mount = (holder, options) => {
    const strings = options.strings || {};
    const caps = capsOf(options.limits);
    // The tool config's `limits` section names each cap, its number from the server in the text.
    const messages = strings.limits || {};
    let lastRefusal = {text: null, at: 0};
    /**
     * Tell the author a change was refused at a cap, once while the same refusal repeats.
     *
     * @param {string} cap One of limits.js CAPS.
     */
    const refuse = (cap) => {
        const text = messages[cap];
        const now = Date.now();
        if (!text || !options.notify || (lastRefusal.text === text && now - lastRefusal.at < REFUSAL_QUIET)) {
            return;
        }
        lastRefusal = {text, at: now};
        options.notify(text);
    };
    holder.textContent = '';
    holder.classList.add('local-ivblocks-ed');
    const id = `local-ivblocks-ed-${++serial}`;
    const fullbar = document.createElement('div');
    const area = document.createElement('div');
    area.className = 'local-ivblocks-ed-area';
    // The keyboard help, read out as the editor's description.
    const help = document.createElement('div');
    help.id = `${id}-help`;
    help.className = 'local-ivblocks-ed-sr';
    help.textContent = strings.help || '';
    holder.append(fullbar, area, help);

    let editor = null;
    let created = false;
    const pending = new Set();

    /**
     * Count an upload as running until it settles: the submit waits for every one (settled()), so an image being
     * uploaded is not left out of the save.
     *
     * @param {Promise} promise The upload.
     * @returns {Promise} The same promise.
     */
    const track = (promise) => {
        const tracked = promise.catch(() => null).then(() => {
            pending.delete(tracked);
            return null;
        });
        pending.add(tracked);
        return promise;
    };

    // The `media` section and the file types may be absent (an older form): editor/media.js reads them defensively.
    const media = strings.media;
    const fileTypes = options.fileTypes;
    const imageTypes = options.imageTypes || [];

    /**
     * Upload a file into a file, audio or video card, or a video's subtitles, unless the card would not keep it: a file
     * of another type or past the upload limit is refused with a toast (editor/media.js fileRefusal()), as the save
     * would drop it. The upload counts as running, so the submit waits for it.
     *
     * @param {File} file The file.
     * @param {string} kind file, audio, video or track.
     * @returns {Promise<string|null>} The draft URL, or null when it was refused or failed (the author was told).
     */
    const uploadMedia = (file, kind) => {
        const refusal = fileRefusal(file, kind, fileTypes, caps);
        if (refusal) {
            if (options.notify) {
                options.notify(refusalText(refusal, kind, media));
            }
            return Promise.resolve(null);
        }
        return track(options.upload(file, kind));
    };

    /**
     * Put a block where a file went: the first at a position (a drop), the others at the caret, out of a title. An
     * inserted card ends selected as a node, which the next insert at the caret would replace: the next goes after it.
     *
     * @param {Object} node The block as JSON.
     * @param {number|undefined} pos Where it goes, or undefined for the caret.
     */
    const placeBlock = (node, pos) => {
        if (pos !== undefined) {
            editor.chain().insertContentAt(blockPosition(editor.state.doc, pos), node).focus().run();
            return;
        }
        leaveTitle(editor);
        const {selection} = editor.state;
        if (selection instanceof NodeSelection) {
            editor.chain().insertContentAt(selection.to, node).focus().run();
        } else {
            editor.chain().focus().insertContent(node).run();
        }
    };

    /**
     * Upload one dropped or pasted file and insert its image.
     *
     * The first one dropped or pasted on a flip card's front (its title, or its image) becomes or replaces the card's
     * front image, which holds one; the others are inserted as blocks, as anywhere else.
     *
     * @param {File} file The file.
     * @param {number|undefined} pos Where it goes, or undefined for the caret.
     * @param {boolean} first Whether it is the first file of the drop or the paste.
     * @returns {Promise<null>}
     */
    const insertImage = (file, pos, first) => options.upload(file).then((src) => {
        if (!src) {
            return null;
        }
        const card = first ? frontCardAt(editor.state.doc, pos === undefined ? editor.state.selection.from : pos) : null;
        if (card !== null) {
            editor.view.dispatch(frontImageTransaction(editor.state, card, src));
            editor.view.focus();
            return null;
        }
        placeBlock({type: 'image', attrs: {src, alt: '', caption: ''}}, first ? pos : undefined);
        return null;
    });

    /**
     * Upload one dropped or pasted file and insert it (insertFiles()).
     *
     * @param {File} file The file.
     * @param {number|undefined} pos Where the first file goes, or undefined for the caret.
     * @param {boolean} first Whether it is the first file.
     * @returns {Promise<null>}
     */
    const insertFile = (file, pos, first) => {
        const kind = imageTypes.includes(file.type) ? null : kindOf(file, fileTypes);
        if (kind === null && !String(file.type || '').startsWith('image/')) {
            if (options.notify) {
                options.notify(refusalText('type', 'file', media));
            }
            return Promise.resolve(null);
        }
        if (kind === null) {
            return insertImage(file, pos, first);
        }
        return uploadMedia(file, kind).then((src) => {
            if (src) {
                placeBlock(newMedia(kind, src, file), first ? pos : undefined);
            }
            return null;
        });
    };

    /**
     * Upload files one after the other and insert each, the first at a position (a drop) or at the caret: an image of a
     * type the site stores as an image, any other file in the card its extension names (editor/media.js kindOf()). A
     * file no card keeps is refused with a toast; an image of a type the site cannot store is refused by the upload,
     * which names the types it can.
     *
     * @param {File[]} files The files.
     * @param {number|undefined} pos Where the first goes, or undefined for the caret.
     * @returns {Promise<void>}
     */
    const insertFiles = (files, pos) => {
        const run = files.reduce((previous, file, index) => previous.then(() => insertFile(file, pos, index === 0)),
            Promise.resolve());
        return track(run).catch(() => null);
    };

    /**
     * An image's URL from the file dialogue (uploaded) or from core's file picker.
     *
     * @param {string} source "upload" or "moodle".
     * @returns {Promise<string|null>}
     */
    const chooseImage = (source) => {
        if (source === 'moodle') {
            return options.pickMoodle().then((src) => {
                focusWhenFree(editor.view);
                return src;
            });
        }
        return chooseFile(imageTypes).then((file) => track(options.upload(file)));
    };

    /**
     * A new file, audio or video card from the file dialogue, offered the card's extensions, once its file is in.
     *
     * @param {string} kind file, audio or video.
     * @returns {Promise<Object|null>} The card as JSON, or null when the file was refused or failed.
     */
    const chooseMedia = (kind) => {
        let chosen = null;
        return chooseFile(extensionsOf(fileTypes, kind))
            .then((file) => {
                chosen = file;
                return uploadMedia(file, kind);
            })
            .then((src) => (src ? newMedia(kind, src, chosen) : null));
    };

    /**
     * Upload files one after the other, as many as there is room for, the rest refused with the gallery's limits note.
     * The uploads count as running, so the submit waits for them.
     *
     * @param {File[]} files The files.
     * @param {number} room How many may be kept.
     * @returns {Promise<string[]>} The URLs of the files uploaded, in order; a failed upload is left out (the upload told
     *     the author).
     */
    const uploadImages = (files, room) => {
        if (files.length > room) {
            refuse('gallery');
        }
        const sources = [];
        const run = files.slice(0, Math.max(0, room)).reduce((previous, file) => previous
            .then(() => options.upload(file))
            .then((src) => {
                if (src) {
                    sources.push(src);
                }
                return sources;
            }), Promise.resolve(sources));
        return track(run).catch(() => sources);
    };

    /**
     * The images of a new gallery, from the file dialogue: several files, uploaded in order, at most the gallery's cap.
     *
     * @returns {Promise<string[]>}
     */
    const chooseImages = () => chooseFiles(imageTypes).then((files) => uploadImages(files, caps.gallery));

    /**
     * Ask for an embed's link in a popover at the caret.
     *
     * @returns {Promise<Object|null>} {service, id}, or null when the author cancels.
     */
    const askVideo = () => {
        const p = strings.prompt || {};
        const {from, to} = editor.state.selection;
        return popover(holder, rangeReference(editor.view, from, to), {
            title: p.embed,
            label: p.embed,
            ok: p.ok,
            cancel: p.cancel,
            help: p.embedHelp,
            validate: (value) => (videoFromLink(value) ? null : p.embedInvalid),
        }).then((result) => (result ? videoFromLink(result.value) : null));
    };

    const paste = pasteHandler({
        strings: strings.paste || {},
        upload: options.upload,
        track,
        inform: options.inform || options.notify,
        ownFile: options.ownFile,
        refuse,
        caps,
    });

    /**
     * Ask for Markdown in the import dialogue, under the caret or under the control that opened it, and insert it.
     *
     * @param {HTMLElement|undefined} control The button that opened it, or undefined for the caret (the "/" menu).
     * @returns {Promise<void>}
     */
    const importMarkdown = (control) => {
        const {from, to} = editor.state.selection;
        const reference = control || rangeReference(editor.view, from, to);
        return askMarkdown(holder, reference, strings.markdown || {}).then((text) => {
            if (text === null) {
                editor.commands.focus();
                return null;
            }
            return paste.insertMarkdown(text);
        }).catch(() => null);
    };

    /**
     * Open the emoji picker under the caret or under the control that opened it.
     *
     * @param {HTMLElement|undefined} control The button that opened it, or undefined for the caret (the "/" menu).
     */
    const pickEmoji = (control) => {
        const {from, to} = editor.state.selection;
        openEmojiPicker(holder, control || rangeReference(editor.view, from, to), editor, strings.emoji || {});
    };

    const math = mathSupport({
        host: holder,
        strings: strings.math || {},
        caps,
        tooLong: messages.mathLength,
        typesetMath: options.typesetMath,
        notify: options.notify,
    });
    // The button card's popover checks its link with the rule of the link popover (commands.js linkHref()).
    const buttonContext = {host: holder, strings: strings.nodes || {}, caps, linkHref};
    // The gallery card adds files through the same upload and the same count of running uploads as every image.
    const galleryContext = {
        strings: {...(strings.nodes || {}), ...(strings.image || {})},
        caps,
        refuse,
        full: messages.gallery,
        addFiles: uploadImages,
        chooseFiles: () => chooseFiles(imageTypes),
        pickMoodle: () => options.pickMoodle().then((src) => {
            focusWhenFree(editor.view);
            return src;
        }),
    };
    // The file, audio and video cards upload through the same checks and the same count of running uploads; a video's
    // cover image is an image upload.
    const mediaContext = {
        strings: media,
        nodes: strings.nodes,
        caps,
        chooseFile: (kind) => chooseFile(extensionsOf(fileTypes, kind)),
        uploadFile: uploadMedia,
        chooseImage: () => chooseImage('upload'),
    };
    // The bookmark card asks the link preview service through fbmain.js; a fetch counts as running, as an upload does.
    const bookmarkContext = {
        host: holder,
        strings: strings.bookmark || {},
        caps,
        fetch: options.fetchLinkPreview,
        track,
        notify: options.notify,
    };
    const selection = selectionToolbar(() => editor, holder, strings, caps);
    const table = tableToolbar(() => editor, strings.table, caps);
    const handles = blockHandles(holder, strings);

    editor = new Editor({
        element: area,
        content: options.content || EMPTY_DOCUMENT,
        enableContentCheck: true,
        onContentError: ({error}) => options.onContentError(error, created),
        extensions: [
            ...withBehaviour(extensions(), {
                strings: {...(strings.nodes || {}), ...(strings.image || {})},
                chooseImage,
                caps,
                messages,
                refuse,
                math,
                button: buttonContext,
                gallery: ({node, getPos, editor: view}) => galleryView(node, getPos, view, galleryContext),
                media: mediaViews(mediaContext),
                bookmark: bookmarkViews(bookmarkContext),
                frames: strings.frames,
                calloutTones: strings.callouttones || [],
                pickEmoji: (reference, onPick) => openEmojiPicker(holder, reference, editor, strings.emoji || {}, {onPick}),
            }),
            // Every empty line carries the class; styles.css shows the general text on the document's empty line
            // with the caret, and a container's own texts on its title and its body's first line.
            Placeholder.configure({
                placeholder: strings.placeholder || '',
                showOnlyCurrent: false,
                includeChildren: true,
                emptyNodeClass: ({hasAnchor}) => (hasAnchor ? 'is-empty local-ivblocks-ed-caret' : 'is-empty'),
            }),
            // No allowedMimeTypes: insertFiles() routes each file to an image or a card, and tells the author of a refusal.
            FileHandler.configure({
                onPaste: (instance, files, html) => {
                    // Office puts a picture of the copied range beside its HTML: the HTML is the content.
                    if (!html) {
                        insertFiles(files);
                    }
                },
                onDrop: (instance, files, pos) => insertFiles(files, pos),
            }),
            paste.extension,
            slashMenu({
                host: holder,
                strings: strings.slash || {},
                actions: {
                    chooseImage,
                    chooseImages,
                    chooseMedia,
                    galleryMin: caps.galleryMin,
                    askVideo,
                    importMarkdown,
                    pickEmoji,
                    editMath: (pos) => math.open(editor, pos),
                    editButton: (pos) => openButton(editor, pos, buttonContext),
                    insertBookmark: (url) => insertBookmark(editor, url, (pos) => (url
                        ? fillBookmark(editor, pos, bookmarkContext)
                        : openBookmark(editor, pos, bookmarkContext))),
                },
                refuse,
            }),
            selection.extension,
            table.extension,
            handles.extension,
            handles.keys,
            MoveKeys,
            math.extension,
            limitGuard(caps, refuse),
            entranceMarks(strings),
            linkKeys(holder, strings.link || {}),
            EscapeKeys,
        ],
        editorProps: {
            attributes: {
                'class': 'local-ivblocks-ed-content',
                'role': 'textbox',
                'aria-multiline': 'true',
                'aria-label': strings.label || '',
                'aria-describedby': help.id,
            },
        },
    });
    created = true;

    handles.bind(editor);
    // The menus set their own tabindex 0 on their element, a stop of no use beside the roving one.
    selection.element.tabIndex = -1;
    table.element.tabIndex = -1;
    const refresh = () => {
        selection.refresh();
        table.refresh();
    };
    editor.on('transaction', refresh);
    refresh();
    createFullToolbar(editor, fullbar, strings.full, importMarkdown, pickEmoji);
    escapeGuard(holder);
    toolbarKeys(holder, editor, () => [
        selection.element,
        table.element,
        area.querySelector('.ProseMirror-selectednode .local-ivblocks-ed-imagebar'),
        fullbar,
    ]);

    return {
        editor,
        settled: () => Promise.all([...pending]),
        busy: () => pending.size > 0,
    };
};
