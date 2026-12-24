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
 * Every paste into the editor, and the Markdown import (docs/PLAN-v3.md, D7).
 *
 * - **Office and Google Docs:** transformPastedHTML hands the payload to editor/officepaste.js, with the RTF the
 *   clipboard carries beside it (read when the paste event arrives), and Tiptap's parser reads the clean HTML
 *   into nodes; handlePaste then uploads the images it carried through the editor's own upload (fbmain's
 *   uploadImage(), as a dropped file is) and inserts the result once they are in.
 * - **Markdown:** a text/plain with Markdown structure, beside HTML that has none of its own (PLAN-markdown.md,
 *   decision D1), is lexed once the lazy bundle has loaded and inserted as editor/markdown.js maps it.
 * - **Anything else** keeps ProseMirror's own paste, unless it goes past a cap.
 *
 * A save keeps only files of the author's draft areas, so whatever a paste or a drop brings with a file from elsewhere (an
 * image of a web page or of a learner's page) has it taken out here, and the author is told (withoutForeign()). It runs on
 * the parsed slice, which a drop of HTML goes through too.
 *
 * Every paste and import is fitted to the server's caps (editor/fit.js): what goes past them is left out, and the
 * author is told what in one note. The images of an Office paste and the Markdown lexer arrive later than the
 * paste: the paste lands where the caret was, mapped through what happened meanwhile, and the form's submit waits
 * for it (`track`). A title takes text only, so a paste there is ProseMirror's.
 *
 * @module     local_ivblocks/editor/paste
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import {Extension, Fragment, Plugin, PluginKey, Slice} from 'local_ivblocks/libraries/tiptap';
import {PENDING, cleanForEditor, officeSource} from 'local_ivblocks/editor/officepaste';
import {blocksFirst, fitContent, fittedInsert, newNotices, sliceOf} from 'local_ivblocks/editor/fit';
import {isMarkdown, isPlainHtml, loadLexer, markdownNodes, mayBeMarkdown} from 'local_ivblocks/editor/markdown';
import {placeOf} from 'local_ivblocks/editor/commands';
import {countOf} from 'local_ivblocks/editor/limits';
import {leaveTitle} from 'local_ivblocks/editor/nodes';
import {imagesOf, tracksOf} from 'local_ivblocks/editor/schema';

/** @type {string[]} The counters a note reads, in its order; each is a key of the tool config's `paste` section. */
export const NOTICES = ['imagesSkipped', 'imagesPending', 'imagesForeign', 'filesForeign', 'blocksDropped',
    'columnsDropped', 'tablesSplit', 'listsSplit', 'listsFlattened'];

/**
 * The note for what a paste or an import left out or changed, or '' when there is nothing to say.
 *
 * @param {Object} counts Counter name => number.
 * @param {Object} strings The tool config's `paste` section, each text with `{count}` for its number.
 * @returns {string}
 */
export const noteOf = (counts, strings) => NOTICES.filter((key) => counts[key] > 0 && strings[key])
    .map((key) => strings[key].replace('{count}', String(counts[key]))).join(' ');

/**
 * How many lists enclose a position.
 *
 * @param {Object} $pos A resolved position.
 * @returns {number}
 */
const listsAround = ($pos) => {
    let lists = 0;
    for (let depth = $pos.depth; depth > 0; depth--) {
        const name = $pos.node(depth).type.name;
        lists += name === 'bulletList' || name === 'orderedList' ? 1 : 0;
    }
    return lists;
};

/**
 * Follow the selection through the transactions that happen before a late insert, so it lands where the caret was.
 *
 * @param {Object} editor The editor.
 * @returns {Function} Stops following and returns the selection now, or null once the editor is gone.
 */
const follow = (editor) => {
    let bookmark = editor.state.selection.getBookmark();
    const map = ({transaction, appendedTransactions}) => {
        [transaction, ...(appendedTransactions || [])].forEach((tr) => {
            bookmark = bookmark.map(tr.mapping);
        });
    };
    editor.on('transaction', map);
    return () => {
        editor.off('transaction', map);
        return editor.isDestroyed ? null : bookmark.resolve(editor.state.doc);
    };
};

/**
 * Nodes with each pending image given its uploaded source, or removed when it has none; a holder left empty gets
 * an empty paragraph.
 *
 * @param {Object[]} nodes JSON nodes.
 * @param {Array} sources The uploaded sources by pending number, null for one that failed.
 * @returns {Object[]}
 */
export const withSources = (nodes, sources) => nodes.flatMap((node) => {
    if (node.type === 'image' && node.attrs && String(node.attrs.src).startsWith(PENDING)) {
        const src = sources[Number(String(node.attrs.src).slice(PENDING.length))];
        return src ? [{...node, attrs: {...node.attrs, src}}] : [];
    }
    if (!Array.isArray(node.content)) {
        return [node];
    }
    const content = withSources(node.content, sources);
    const holder = ['listItem', 'tableCell', 'tableHeader', 'blockquote', 'ivBody'].includes(node.type);
    return [{...node, content: !content.length && holder ? [{type: 'paragraph'}] : content}];
});

/**
 * A slice without the files a save would not keep. An image keeps its place, its texts and its two ways to choose a
 * file, as an image of the Markdown import does; a gallery, a video and a link preview lose the files that are elsewhere;
 * a card or a gallery left with none becomes a paragraph, with the card's title if it had one. Every node is replaced by
 * one node, so the slice's open ends still hold and no list item or cell is left empty.
 *
 * @param {Object} slice What ProseMirror parsed.
 * @param {Function} ownFile (src) => whether a save can keep it.
 * @returns {Object} {slice, counts: {imagesForeign: images left without a file, filesForeign: files left out}}.
 */
export const withoutForeign = (slice, ownFile) => {
    const counts = {imagesForeign: 0, filesForeign: 0};
    // An empty source is a place still waiting for its file, and PENDING an image of an Office paste about to be uploaded.
    const foreign = (src) => typeof src === 'string' && src !== '' && !src.startsWith(PENDING) && !ownFile(src);
    const kept = (list) => {
        const own = list.filter((item) => !foreign(item.src));
        counts.filesForeign += list.length - own.length;
        return own;
    };
    const single = (src) => (kept([{src}]).length ? src : '');
    const line = (node) => {
        const {schema} = node.type;
        return schema.nodes.paragraph.create(null, node.attrs.title ? schema.text(node.attrs.title) : null);
    };
    const changed = (node, attrs) => node.type.create({...node.attrs, ...attrs}, node.content, node.marks);
    const clean = (node) => {
        const {attrs} = node;
        switch (node.type.name) {
            case 'image':
                if (!foreign(attrs.src)) {
                    return node;
                }
                counts.imagesForeign++;
                return changed(node, {src: ''});
            case 'gallery': {
                const all = imagesOf(attrs.images);
                const images = kept(all);
                if (images.length === all.length) {
                    return node;
                }
                return images.length ? changed(node, {images}) : line(node);
            }
            case 'file':
            case 'audio':
                return single(attrs.src) === attrs.src ? node : line(node);
            case 'video':
                return single(attrs.src) === attrs.src
                    ? changed(node, {poster: single(attrs.poster), tracks: kept(tracksOf(attrs.tracks))}) : line(node);
            case 'bookmark':
                return changed(node, {thumbnail: single(attrs.thumbnail)});
            default:
                return node.content.size ? node.copy(cleanAll(node.content)) : node;
        }
    };
    const cleanAll = (fragment) => {
        const nodes = [];
        fragment.forEach((node) => nodes.push(clean(node)));
        return Fragment.fromArray(nodes);
    };
    const content = cleanAll(slice.content);
    return {slice: counts.imagesForeign + counts.filesForeign > 0 ? new Slice(content, slice.openStart, slice.openEnd) : slice,
        counts};
};

/**
 * Upload the images an Office paste carried, one after the other.
 *
 * @param {string[]} sources Data URIs or blob URLs.
 * @param {Function} upload (File) => Promise of the draft URL, or null when the upload failed and the author was told.
 * @param {Object} counts Counters; imagesSkipped counts an image that could not even be read.
 * @returns {Promise<Array>} The uploaded sources, in order, null for each that failed.
 */
const uploadAll = async(sources, upload, counts) => {
    const out = [];
    for (let index = 0; index < sources.length; index++) {
        let file = null;
        try {
            const blob = await (await fetch(sources[index])).blob();
            const extension = (blob.type.split('/')[1] || 'png').replace('jpeg', 'jpg');
            file = new File([blob], `image-${index + 1}.${extension}`, {type: blob.type});
        } catch (e) {
            file = null;
        }
        if (!file) {
            counts.imagesSkipped++;
            out.push(null);
            continue;
        }
        out.push(await upload(file));
    }
    return out;
};

/**
 * The paste and import handling as an extension.
 *
 * @param {Object} options {strings: the tool config's `paste` section; upload: (File) => Promise of a draft URL or
 *     null; track: (Promise) => the same promise, counted until it settles so the submit waits; inform: (text) =>
 *     void, which shows a note; ownFile: (src) => whether a save can keep the file a URL names, absent to leave every
 *     file to the save; refuse: (cap) => void, as editor.js's, when nothing at all fits; caps: limits.js capsOf()}.
 * @returns {Object} {extension, insertMarkdown: (text) => Promise<void>, which converts and inserts at the caret}.
 */
export const pasteHandler = (options) => {
    let editor = null;
    const caps = options.caps;
    const strings = options.strings || {};

    /**
     * Say what a paste, a drop or an import left out, when it left something out.
     *
     * @param {Object} counts Counter name => number.
     */
    const tell = (counts) => {
        const note = noteOf(counts, strings);
        if (note && options.inform) {
            options.inform(note);
        }
    };

    /**
     * Content fitted to the caps at a selection (fit.js fitContent()); a table of contents or a formula it leaves out,
     * or a gallery it cuts, is reported with the limits note, as a refusal at that cap is.
     *
     * @param {Object[]} nodes The content's top-level blocks, as JSON.
     * @param {Object|null} selection Where it goes, or null for the caret.
     * @returns {Object} What fitContent() returns.
     */
    const fit = (nodes, selection) => {
        const state = editor.state;
        const fitted = fitContent(nodes, caps, listsAround((selection || state.selection).$from),
            countOf(state.doc, 'tableOfContents'));
        if (fitted.tocsDropped > 0 && options.refuse) {
            options.refuse('toc');
        }
        if (fitted.mathDropped > 0 && options.refuse) {
            options.refuse('mathLength');
        }
        if (fitted.galleriesCut > 0 && options.refuse) {
            options.refuse('gallery');
        }
        return fitted;
    };

    /**
     * Insert JSON blocks or a slice at a selection, fitted to the caps, and say what was left out.
     *
     * @param {Object} content {nodes} (JSON blocks, fitted here) or {slice} (fitted by the caller).
     * @param {Object} counts What the caller counted already.
     * @param {Object|null} selection Where, or null for the caret.
     * @param {boolean} paste Whether ProseMirror's paste rules may run over it, as over its own paste.
     */
    const place = (content, counts, selection, paste = false) => {
        const state = editor.state;
        let slice = content.slice;
        if (!slice) {
            const fitted = fit(content.nodes, selection);
            Object.keys(fitted.notices).forEach((key) => {
                counts[key] = (counts[key] || 0) + fitted.notices[key];
            });
            slice = sliceOf(state.schema, fitted.nodes);
        }
        if (slice.content.childCount) {
            const result = fittedInsert(state, selection, slice);
            counts.blocksDropped = (counts.blocksDropped || 0) + result.dropped;
            if (result.tr) {
                result.tr.scrollIntoView();
                if (paste) {
                    result.tr.setMeta('paste', true).setMeta('uiEvent', 'paste');
                }
                editor.view.dispatch(result.tr);
            } else if (result.cap && options.refuse) {
                options.refuse(result.cap);
            }
        }
        tell(counts);
    };

    /**
     * Markdown converted and inserted at a selection.
     *
     * @param {Array} tokens The lexer's tokens.
     * @param {Object|null} selection Where, or null for the caret.
     */
    const placeMarkdown = (tokens, selection) => {
        const result = markdownNodes(tokens);
        place({nodes: result.nodes}, {...newNotices(), imagesPending: result.images}, selection);
    };

    /**
     * A paste that is neither Office's nor Markdown: ProseMirror's own unless it goes past a cap.
     *
     * @param {Object} slice What ProseMirror parsed.
     * @param {Object|null} selection Where, or null for the caret (and ProseMirror's own paste when it fits).
     * @param {Object} foreign What withoutForeign() counted in it.
     * @returns {boolean} Whether it was handled here.
     */
    const pasteOther = (slice, selection, foreign) => {
        const state = editor.state;
        const fitted = fit(slice.content.toJSON(), selection);
        if (!fitted.changed) {
            const whole = fittedInsert(state, selection, slice);
            if (selection === null && whole.dropped === 0 && !blocksFirst(state.selection, slice)) {
                tell(foreign);
                return false;
            }
            place({slice}, {...newNotices(), ...foreign}, selection, true);
            return true;
        }
        place({slice: sliceOf(state.schema, fitted.nodes)}, {...fitted.notices, ...foreign}, selection, true);
        return true;
    };

    /**
     * An Office or Google Docs paste, once ProseMirror has parsed the clean HTML.
     *
     * @param {Object} slice What ProseMirror parsed.
     * @param {Object} cleaned What editor/officepaste.js cleanForEditor() returned.
     * @returns {boolean}
     */
    const pasteOffice = (slice, cleaned) => {
        const counts = {...newNotices(), ...cleaned.notices};
        const nodes = slice.content.toJSON() || [];
        if (!cleaned.images.length) {
            place({nodes}, counts, null);
            return true;
        }
        const later = follow(editor);
        options.track(uploadAll(cleaned.images, options.upload, counts).then((sources) => {
            const selection = later();
            if (selection) {
                place({nodes: withSources(nodes, sources)}, counts, selection);
            }
            return null;
        }).catch(() => later()));
        return true;
    };

    /**
     * A Markdown paste: the lexer loads, then the text converts, or goes in as ProseMirror parsed it when it turns out
     * to be no Markdown after all.
     *
     * @param {string} text The clipboard's text/plain.
     * @param {Object} slice What ProseMirror parsed.
     * @param {Object} foreign What withoutForeign() counted in it.
     * @returns {boolean}
     */
    const pasteMarkdown = (text, slice, foreign) => {
        const later = follow(editor);
        options.track(loadLexer().then((lexer) => {
            const selection = later();
            if (!selection) {
                return null;
            }
            const tokens = lexer(text);
            if (isMarkdown(tokens)) {
                placeMarkdown(tokens, selection);
            } else {
                pasteOther(slice, selection, foreign);
            }
            return null;
        }).catch(() => {
            const selection = later();
            if (selection) {
                pasteOther(slice, selection, foreign);
            }
        }));
        return true;
    };

    let pasting = null;
    // What withoutForeign() took out of the content on its way in, for the paste or the drop that brought it to say.
    let foreign = {};
    const takeForeign = () => {
        const counts = foreign;
        foreign = {};
        return counts;
    };
    const extension = Extension.create({
        name: 'ivPaste',
        onCreate() {
            editor = this.editor;
        },
        addProseMirrorPlugins() {
            editor = this.editor;
            return [new Plugin({
                key: new PluginKey('ivPaste'),
                props: {
                    handleDOMEvents: {
                        // The RTF is read here, since transformPastedHTML gets the HTML alone.
                        paste: (view, event) => {
                            foreign = {};
                            pasting = {rtf: event.clipboardData ? event.clipboardData.getData('text/rtf') : '', office: null};
                            return false;
                        },
                        drop: () => {
                            pasting = null;
                            foreign = {};
                            return false;
                        },
                    },
                    transformPastedHTML: (html) => {
                        if (!officeSource(html)) {
                            return html;
                        }
                        // A dropped payload has no upload step: its images are left out and counted.
                        const cleaned = cleanForEditor(html, {rtf: pasting ? pasting.rtf : '', uploads: Boolean(pasting)});
                        if (pasting) {
                            pasting.office = cleaned;
                        }
                        return cleaned.html;
                    },
                    transformPasted: (slice) => {
                        if (!options.ownFile) {
                            return slice;
                        }
                        const cleaned = withoutForeign(slice, options.ownFile);
                        foreign = cleaned.counts;
                        return cleaned.slice;
                    },
                    handleDrop: (view, event) => {
                        const counts = takeForeign();
                        // A picture dragged with its file is uploaded from the file (editor.js FileHandler), not from the HTML.
                        if (!event.dataTransfer || !event.dataTransfer.files || !event.dataTransfer.files.length) {
                            tell(counts);
                        }
                        return false;
                    },
                    handlePaste: (view, event, slice) => {
                        const current = pasting;
                        const counts = takeForeign();
                        pasting = null;
                        if (placeOf(view.state.selection.$from).inTitle) {
                            return false;
                        }
                        if (current && current.office) {
                            return pasteOffice(slice, current.office);
                        }
                        const data = event.clipboardData;
                        const text = data ? data.getData('text/plain') : '';
                        if (text.trim() !== '' && mayBeMarkdown(text) && isPlainHtml(data.getData('text/html'))) {
                            return pasteMarkdown(text, slice, counts);
                        }
                        return pasteOther(slice, null, counts);
                    },
                },
            })];
        },
    });

    /**
     * Convert a Markdown text and insert it at the caret (the import); from a title, at the start of its container's
     * body, since a title holds text only.
     *
     * @param {string} text The Markdown.
     * @returns {Promise<void>}
     */
    const insertMarkdown = (text) => {
        leaveTitle(editor);
        const later = follow(editor);
        return options.track(loadLexer().then((lexer) => {
            const selection = later();
            if (selection) {
                placeMarkdown(lexer(text), selection);
                editor.view.focus();
            }
            return null;
        }, (error) => {
            // The bundle did not load: stop following the caret, and let the caller see the failure.
            later();
            throw error;
        }));
    };

    return {extension, insertMarkdown};
};
