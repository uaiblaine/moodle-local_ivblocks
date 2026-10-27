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
 * The "/" menu: typing "/" at a line's start or after a space opens a list of every block the author may insert
 * there, filtered by what follows the "/" (@tiptap/suggestion).
 *
 * The list is a listbox whose active option the editor announces through aria-activedescendant, so the focus and
 * the caret stay in the text: arrows move, Enter picks, Escape closes the list and leaves the typed text as it is.
 * An entry the block caps would refuse there (a flip card next to a full run, any block in a full body) is listed
 * as unavailable, and picking it tells the author why and leaves the list and the text as they are.
 *
 * @module     local_ivblocks/editor/slash
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import {Extension, PluginKey, Suggestion as suggestion} from 'local_ivblocks/libraries/tiptap';
import {
    insertBlock, insertButton, insertMath, insertNewContainer, insertToc, newTable, placeOf, slashItems, slashRefusal, turnInto,
} from 'local_ivblocks/editor/commands';
import {bookmarkFromQuery} from 'local_ivblocks/editor/bookmark';
import {icon} from 'local_ivblocks/editor/icons';
import {newGallery} from 'local_ivblocks/editor/gallery';
import {embedFromQuery} from 'local_ivblocks/editor/embed';

/** @type {number} A counter for the list's id, unique in the page. */
let serial = 0;

/**
 * Run the entry the author picked, once its "/query" is deleted.
 *
 * @param {Object} editor The editor.
 * @param {Object} item The entry (commands.js SLASH_ITEMS).
 * @param {Object} actions {chooseImage: (source) => Promise of an image URL or null, askVideo: () => Promise of
 *     {service, id} or null, importMarkdown: () => void, which opens the Markdown import dialogue,
 *     pickEmoji: () => void, which opens the emoji picker at the caret, editMath: (pos) => void, which opens the formula
 *     popover on the formula at a position, editButton: (pos) => void, which opens the button popover on the card at one,
 *     chooseImages: () => Promise of the URLs of the images chosen and uploaded, in order, at most the gallery cap of them;
 *     chooseMedia: (kind) => Promise of a new file, audio or video card as JSON once its file is in, or null;
 *     insertBookmark: (url) => void, which inserts a bookmark card, fetching its preview at once when the url is given
 *     and opening its popover when it is '';
 *     galleryMin: the fewest images of a gallery (limits.js caps.galleryMin)}.
 */
export const runItem = (editor, item, actions) => {
    switch (item.kind) {
        case 'turn':
            turnInto(editor, item.id);
            break;
        case 'divider':
            insertBlock(editor, {type: 'horizontalRule'});
            break;
        case 'table':
            insertBlock(editor, newTable(3, 3));
            break;
        case 'image':
            actions.chooseImage(item.id === 'moodleImage' ? 'moodle' : 'upload').then((src) => {
                if (src) {
                    insertBlock(editor, {type: 'image', attrs: {src, alt: '', caption: '', wide: false}});
                }
                return null;
            }).catch(() => null);
            break;
        case 'gallery':
            // One file chosen makes an image block, as the server makes one of a gallery of one.
            actions.chooseImages().then((sources) => {
                const block = newGallery(sources || [], actions.galleryMin);
                if (block) {
                    insertBlock(editor, block);
                }
                return null;
            }).catch(() => null);
            break;
        case 'media':
            // The entry's id is the card's kind: file, audio or video.
            actions.chooseMedia(item.id).then((block) => {
                if (block) {
                    insertBlock(editor, block);
                }
                return null;
            }).catch(() => null);
            break;
        case 'embed':
            // "/embed <link>" and a link typed after the "/" name the embed already: no prompt.
            if (item.direct) {
                insertBlock(editor, {type: 'embed', attrs: {...item.direct, caption: ''}});
                break;
            }
            actions.askVideo().then((video) => {
                if (video) {
                    insertBlock(editor, {type: 'embed', attrs: {...video, caption: ''}});
                } else {
                    editor.commands.focus();
                }
                return null;
            }).catch(() => null);
            break;
        case 'bookmark':
            // "/bookmark <link>" names the page already: the card goes in and its preview is fetched at once.
            actions.insertBookmark(item.direct ? item.direct.url : '');
            break;
        case 'container':
            insertNewContainer(editor, item.id);
            break;
        case 'toc':
            insertToc(editor);
            break;
        case 'math':
            insertMath(editor, actions.editMath);
            break;
        case 'button':
            insertButton(editor, actions.editButton);
            break;
        case 'emoji':
            actions.pickEmoji();
            break;
        case 'markdown':
            actions.importMarkdown();
            break;
    }
};

/**
 * The list's renderer for Suggestion.
 *
 * @param {Object} strings The tool config's `slash` section.
 * @param {Function} refuse (cap name) => void: tells the author why an unavailable entry does nothing.
 * @returns {Object} The renderer's hooks.
 */
const renderer = (strings, refuse) => {
    const id = `local-ivblocks-ed-slash-${++serial}`;
    let list = null;
    let unmount = () => null;
    let active = 0;
    let current = null;

    /**
     * Run an entry, or say why it cannot run.
     *
     * @param {Object} item The entry.
     */
    const pick = (item) => {
        if (item.refused) {
            refuse(item.refused);
        } else {
            current.command(item);
        }
    };

    const draw = () => {
        const {items} = current;
        const dom = current.editor.view.dom;
        list.textContent = '';
        items.forEach((item, index) => {
            const option = document.createElement('div');
            option.id = `${id}-${index}`;
            option.className = 'local-ivblocks-ed-option';
            option.setAttribute('role', 'option');
            option.setAttribute('aria-selected', index === active ? 'true' : 'false');
            if (item.refused) {
                option.setAttribute('aria-disabled', 'true');
                option.classList.add('local-ivblocks-ed-refused');
            }
            const glyph = document.createElement('span');
            glyph.className = 'local-ivblocks-ed-glyph';
            glyph.innerHTML = icon(item.icon);
            const label = document.createElement('span');
            label.textContent = item.label;
            const text = document.createElement('span');
            text.className = 'local-ivblocks-ed-optiontext';
            text.append(label);
            if (item.description) {
                const description = document.createElement('span');
                description.className = 'local-ivblocks-ed-optiondesc';
                description.id = `${id}-${index}-desc`;
                description.textContent = item.description;
                option.setAttribute('aria-describedby', description.id);
                text.append(description);
            }
            option.append(glyph, text);
            // A press would take the focus, and the selection with it, from the editor.
            option.addEventListener('mousedown', (e) => {
                e.preventDefault();
                pick(item);
            });
            list.append(option);
        });
        if (items.length) {
            dom.setAttribute('aria-activedescendant', `${id}-${active}`);
            const option = list.children[active];
            if (option.scrollIntoView) {
                option.scrollIntoView({block: 'nearest'});
            }
        } else {
            dom.removeAttribute('aria-activedescendant');
            if (!current.loading) {
                const empty = document.createElement('div');
                empty.className = 'local-ivblocks-ed-option local-ivblocks-ed-empty';
                empty.setAttribute('role', 'option');
                empty.setAttribute('aria-disabled', 'true');
                empty.setAttribute('aria-selected', 'false');
                empty.textContent = strings.empty;
                list.append(empty);
            }
        }
    };

    return {
        onStart: (props) => {
            current = props;
            active = 0;
            list = document.createElement('div');
            list.id = id;
            list.className = 'local-ivblocks-ed-slash local-ivblocks-ed-floating';
            list.setAttribute('role', 'listbox');
            list.setAttribute('aria-label', strings.label);
            props.editor.view.dom.setAttribute('aria-controls', id);
            unmount = props.mount(list);
            draw();
        },
        onUpdate: (props) => {
            current = props;
            active = Math.min(active, Math.max(props.items.length - 1, 0));
            if (list) {
                draw();
            }
        },
        onKeyDown: ({event}) => {
            const count = current ? current.items.length : 0;
            if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && count) {
                active = (active + (event.key === 'ArrowDown' ? 1 : count - 1)) % count;
                draw();
                return true;
            }
            if (event.key === 'Enter' && count) {
                pick(current.items[active]);
                return true;
            }
            if (event.key === 'Escape') {
                // Suggestion closes the list and keeps the text; the modal must not see the key and close too.
                event.stopPropagation();
                return true;
            }
            return false;
        },
        onExit: (props) => {
            unmount();
            unmount = () => null;
            props.editor.view.dom.removeAttribute('aria-activedescendant');
            props.editor.view.dom.removeAttribute('aria-controls');
            list = null;
            current = null;
        },
    };
};

/**
 * Where a "/query" ends at the caret (Suggestion's findSuggestionMatch).
 *
 * Suggestion's own rule ends a query at the first space or slash, which is right for a block's name and wrong for
 * a link. Three more shapes keep a space or slashes in the query, and only these: "/embed" or "/bookmark" followed by
 * spaces and a link ("/embed https://...", "/bookmark https://..."), and a link typed right after the "/"
 * ("/https://..."). The "/" must start the line or follow a space, as it always had to. The text is read from the whole
 * block, so a link mark on a pasted address does not cut it in two, and an inline node (a line break, a formula) counts
 * as a line start, as before.
 *
 * @param {Object} props The match context.
 * @param {Object} props.$position The caret's resolved position.
 * @returns {Object|null} {range: {from, to}, query, text}, or null when the caret is not in a "/query".
 */
export const findSlashMatch = ({$position}) => {
    const text = $position.parent.textBetween(0, $position.parentOffset, undefined, '\n');
    const found = text.match(/(?:^|[ \n])(\/(?:(?:embed|bookmark) +\S*|https?:\/\/\S*|[^\s/]*))$/i);
    if (!found) {
        return null;
    }
    const to = $position.pos;
    return {range: {from: to - found[1].length, to}, query: found[1].slice(1), text: found[1]};
};

/**
 * The entries a "/query" offers: the block entries it filters, only the embed when the query names a link of an accepted
 * service, or only the bookmark after "/bookmark ".
 *
 * @param {Object} strings The tool config's `slash` section.
 * @param {string} query What follows the "/".
 * @param {Object} place Where the caret is (commands.js placeOf()).
 * @returns {Object[]} The entries; the embed's carries `direct`, {service, id}, when the link is one of an accepted
 *     service, and the bookmark's `direct`, {url}, when "/bookmark" is followed by a web address.
 */
export const queryItems = (strings, query, place) => {
    const direct = embedFromQuery(query);
    if (direct) {
        return slashItems(strings, 'embed', place).filter((item) => item.kind === 'embed').map((item) => ({...item, direct}));
    }
    const url = bookmarkFromQuery(query);
    if (url) {
        return slashItems(strings, 'bookmark', place).filter((item) => item.kind === 'bookmark')
            .map((item) => ({...item, direct: {url}}));
    }
    // "/bookmark" and something that is not a web address: the bookmark entry stays, and picking it opens the popover.
    if (/^bookmark\s/i.test(query)) {
        return slashItems(strings, 'bookmark', place).filter((item) => item.kind === 'bookmark');
    }
    // "/embed" and something that is not an accepted link: the embed entry stays, and picking it opens the prompt.
    return slashItems(strings, /^embed\s/i.test(query) ? 'embed' : query, place);
};

/**
 * The "/" menu as an extension.
 *
 * It does not open in a title, which holds plain text. A container is offered only where it can land next to the
 * caret's block (commands.js slashItems()).
 *
 * @param {Object} options {host: the editor's holder, where the list goes; strings: the tool config's `slash`
 *     section; actions: see runItem(); refuse: (cap name) => void, see renderer()}.
 * @returns {Object} A Tiptap extension.
 */
export const slashMenu = (options) => Extension.create({
    name: 'ivSlashMenu',
    addProseMirrorPlugins() {
        return [suggestion({
            editor: this.editor,
            'char': '/',
            pluginKey: new PluginKey('ivSlashMenu'),
            container: options.host,
            findSuggestionMatch: findSlashMatch,
            allow: ({state, range}) => !placeOf(state.doc.resolve(range.from)).inTitle,
            items: ({editor, query}) => {
                // The "/query" ends at the caret; the entry's insert runs once it is deleted.
                const to = editor.state.selection.from;
                const from = to - query.length - 1;
                const range = from >= 0 && editor.state.doc.textBetween(from, to).startsWith('/') ? {from, to} : null;
                return queryItems(options.strings, query, placeOf(editor.state.selection.$from))
                    .map((item) => ({...item, refused: slashRefusal(editor, item, range)}));
            },
            command: ({editor, range, props}) => {
                editor.chain().focus().deleteRange(range).run();
                runItem(editor, props, options.actions);
            },
            render: () => renderer(options.strings, options.refuse || (() => null)),
        })];
    },
});
