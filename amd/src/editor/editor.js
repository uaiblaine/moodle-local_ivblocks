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
 * image upload by paste, drop and dialogue, and the toolbar.
 *
 * Framework-free and without core imports: what needs Moodle (the upload endpoint, the toasts, the strings)
 * comes in as options from local_ivblocks/fbmain, which loads this module only when the edit form opens, so a
 * learner's page never loads the bundle.
 *
 * @module     local_ivblocks/editor/editor
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import {Editor, Placeholder, FileHandler} from 'local_ivblocks/libraries/tiptap';
import {extensions} from 'local_ivblocks/editor/schema';
import {blockPosition, leaveTitle, withBehaviour} from 'local_ivblocks/editor/nodes';
import {chooseFile, focusWhenFree} from 'local_ivblocks/editor/images';
import {createToolbar} from 'local_ivblocks/editor/toolbar';

/** @type {Object} The document of a new item: one empty paragraph, since a document holds one block at least. */
export const EMPTY_DOCUMENT = {type: 'doc', content: [{type: 'paragraph'}]};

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
 *     upload: (File) => Promise of the draft URL, or null when the upload failed and the author was told;
 *     pickMoodle: () => Promise of the draft URL of a file chosen in core's file picker, or null;
 *     notify: (text) => void, an error for the author;
 *     onContentError: (error, created) => void.
 * @returns {Object} {editor, settled: () => a promise that resolves when no upload is running}.
 */
export const mount = (holder, options) => {
    const strings = options.strings || {};
    holder.textContent = '';
    holder.classList.add('local-ivblocks-ed');
    const toolbar = document.createElement('div');
    toolbar.className = 'local-ivblocks-ed-toolbar';
    const prompts = document.createElement('div');
    const area = document.createElement('div');
    holder.append(toolbar, prompts, area);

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

    /**
     * Upload files one after the other and insert each image, the first at a position (a drop) or at the caret.
     *
     * @param {File[]} files The files.
     * @param {number|undefined} pos Where the first goes, or undefined for the caret.
     * @returns {Promise<void>}
     */
    const insertFiles = (files, pos) => {
        const run = files.reduce((previous, file, index) => previous.then(() => options.upload(file)).then((src) => {
            if (src) {
                const node = {type: 'image', attrs: {src, alt: '', caption: ''}};
                if (index === 0 && pos !== undefined) {
                    editor.chain().insertContentAt(blockPosition(editor.state.doc, pos), node).focus().run();
                } else {
                    leaveTitle(editor);
                    editor.chain().focus().insertContent(node).run();
                }
            }
            return null;
        }), Promise.resolve());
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
        return chooseFile(options.imageTypes || []).then((file) => track(options.upload(file)));
    };

    editor = new Editor({
        element: area,
        content: options.content || EMPTY_DOCUMENT,
        enableContentCheck: true,
        onContentError: ({error}) => options.onContentError(error, created),
        extensions: [
            ...withBehaviour(extensions(), {
                strings: {...(strings.nodes || {}), ...(strings.image || {})},
                chooseImage,
            }),
            // Every empty line carries the class; styles.css shows the general text on the document's empty line
            // with the caret, and a container's own texts on its title and its body's first line.
            Placeholder.configure({
                placeholder: strings.placeholder || '',
                showOnlyCurrent: false,
                includeChildren: true,
                emptyNodeClass: ({hasAnchor}) => (hasAnchor ? 'is-empty local-ivblocks-ed-caret' : 'is-empty'),
            }),
            // No allowedMimeTypes: an image of a type the site cannot store reaches upload(), which tells the author.
            FileHandler.configure({
                onPaste: (instance, files, html) => {
                    // Office puts a picture of the copied range beside its HTML: the HTML is the content.
                    if (!html) {
                        insertFiles(files);
                    }
                },
                onDrop: (instance, files, pos) => insertFiles(files, pos),
            }),
        ],
        editorProps: {
            attributes: {
                'class': 'local-ivblocks-ed-content',
                'role': 'textbox',
                'aria-multiline': 'true',
                'aria-label': strings.label || '',
            },
        },
    });
    created = true;

    createToolbar(editor, toolbar, prompts, {
        strings,
        highlights: strings.highlights || [],
        notify: options.notify,
        insertImage: (source) => chooseImage(source).then((src) => {
            if (src) {
                leaveTitle(editor);
                editor.chain().focus().insertContent({type: 'image', attrs: {src, alt: '', caption: ''}}).run();
            }
            return null;
        }),
    });

    return {
        editor,
        settled: () => Promise.all([...pending]),
    };
};
