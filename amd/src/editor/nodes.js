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
 * How our nodes behave in the editor: their node views, the commands that insert and remove them, and the
 * keys that move the caret through a container.
 *
 * The nodes' schema is editor/schema.js's; withBehaviour() extends those extensions with a node view and
 * nothing else, so the schema the server is checked against (tests/fixtures/schema.json) is the one the
 * editor runs. The rules here follow the server's (document::normalise()):
 * - a container (callout, accordion, reveal, flip card) sits at the top level only, so every insert of one
 *   goes after the top-level block holding the caret;
 * - Enter in a container's title moves to its body, since a title is one line of text;
 * - Enter in an empty last paragraph of a body leaves the container, as in Notion, the only way out of a
 *   container at the end of the document by the keyboard;
 * - a flip card's front is its title and an optional image, its back a body of blocks; an image pasted or dropped
 *   on the front becomes its front image (frontCardAt());
 * - a button card is an atom drawn as the button it will be; a click on it, or a new one, opens a popover with its text,
 *   link and alignment (openButton()), whose link is checked with the link popover's rule before it is kept;
 * - the table of contents is an atom at the top level, one at most: its view lists the headings that show on load
 *   (tocEntries()), as the learner page does, and a click on an entry moves the selection there.
 *
 * @module     local_ivblocks/editor/nodes
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import {Extension, NodeSelection, TextSelection} from 'local_ivblocks/libraries/tiptap';
import {isVideoId, playerUrl, serviceName} from 'local_ivblocks/editor/embed';
import {
    button, checkbox, errorLine, floatAt, iconButton, labelled, menuButton, rovingToolbar, stopKey, textInput,
} from 'local_ivblocks/editor/ui';

/** @type {string} The tone of a callout that names none (the server's document::CALLOUT_DEFAULT_TONE). */
const DEFAULT_TONE = 'warning';

/** @type {Object} Tone => the Bootstrap alert class the callout's box carries, as the page draws it (document::CALLOUT_CLASSES). */
const TONE_CLASSES = {info: 'alert-info', success: 'alert-success', warning: 'alert-warning', danger: 'alert-danger',
    neutral: 'alert-secondary'};

/** @type {string[]} The containers: their content starts with an ivTitle and ends with an ivBody. */
export const CONTAINERS = ['callout', 'accordion', 'reveal', 'flipcard'];

/**
 * A node with a title and a body holding one empty paragraph, as JSON.
 *
 * @param {string} type callout, accordionPanel, reveal or flipcard.
 * @param {Object|undefined} attrs Its attributes.
 * @returns {Object}
 */
const titled = (type, attrs) => ({
    type,
    ...(attrs ? {attrs} : {}),
    content: [{type: 'ivTitle'}, {type: 'ivBody', content: [{type: 'paragraph'}]}],
});

/** @type {Object} The JSON of each new container, as the toolbar inserts it. */
export const NEW_CONTAINERS = {
    callout: () => titled('callout'),
    accordion: () => ({type: 'accordion', attrs: {exclusive: false}, content: [titled('accordionPanel', {open: false})]}),
    reveal: () => titled('reveal', {label: ''}),
    flipcard: () => titled('flipcard'),
};

/**
 * Text as a CSS string, for a custom property read by `content: var(...)`.
 *
 * @param {string} text Plain text.
 * @returns {string}
 */
const cssString = (text) => `"${String(text || '').replace(/[\\"]/g, '\\$&').replace(/[\n\r\f]/g, ' ')}"`;

/**
 * The position of the ivBody of the container whose title holds a position.
 *
 * @param {Object} $pos A resolved position inside an ivTitle.
 * @returns {number|null} The ivBody's position, or null when the position is not in a title.
 */
export const bodyAfterTitle = ($pos) => {
    if ($pos.parent.type.name !== 'ivTitle') {
        return null;
    }
    const depth = $pos.depth - 1;
    const start = $pos.start(depth);
    let found = null;
    $pos.node(depth).forEach((child, offset) => {
        if (child.type.name === 'ivBody') {
            found = start + offset;
        }
    });
    return found;
};

/**
 * Where a block goes when it is inserted at a position: a title holds text only, so a block meant for one goes to
 * the start of its container's body instead.
 *
 * @param {Object} doc The document.
 * @param {number} pos The position.
 * @returns {number}
 */
export const blockPosition = (doc, pos) => {
    const body = bodyAfterTitle(doc.resolve(pos));
    return body === null ? pos : body + 1;
};

/**
 * Move the caret out of a title into its container's body, so a block command applies there.
 *
 * @param {Object} editor The editor.
 */
export const leaveTitle = (editor) => {
    const {state, view} = editor;
    const body = bodyAfterTitle(state.selection.$from);
    if (body !== null) {
        view.dispatch(state.tr.setSelection(TextSelection.near(state.doc.resolve(body + 1))));
    }
};

/**
 * The transaction that puts a node at the document's top level: after the top-level block holding the caret, or in
 * its place when that is an empty paragraph. The selection is left to the caller.
 *
 * @param {Object} state The editor state.
 * @param {Object} node The node.
 * @returns {Object} {tr, at: the node's position}.
 */
const topLevelInsert = (state, node) => {
    const {$from, to} = state.selection;
    const tr = state.tr;
    let at;
    if ($from.depth === 0) {
        // A gap cursor or a selected top-level node: after it.
        at = to;
        tr.insert(at, node);
    } else {
        const top = $from.node(1);
        at = $from.before(1);
        if (top.type.name === 'paragraph' && top.content.size === 0) {
            tr.replaceWith(at, at + top.nodeSize, node);
        } else {
            at = $from.after(1);
            tr.insert(at, node);
        }
    }
    return {tr, at};
};

/**
 * The transaction that inserts a container after the top-level block holding the caret, or in its place when that
 * is an empty paragraph, and puts the caret in its title.
 *
 * @param {Object} state The editor state.
 * @param {Object} json The container, as JSON.
 * @returns {Object}
 */
export const containerTransaction = (state, json) => {
    const {tr, at} = topLevelInsert(state, state.schema.nodeFromJSON(json));
    tr.setSelection(TextSelection.near(tr.doc.resolve(at + 1)));
    return tr.scrollIntoView();
};

/**
 * The transaction that inserts a table of contents at the top level, as a container goes (a table of contents sits
 * there only). The caret goes to the line after it, which is made when the document ends there.
 *
 * @param {Object} state The editor state.
 * @returns {Object}
 */
export const tocTransaction = (state) => {
    const node = state.schema.nodes.tableOfContents.create();
    const {tr, at} = topLevelInsert(state, node);
    const end = at + node.nodeSize;
    const next = tr.doc.resolve(end).nodeAfter;
    if (next && next.isTextblock) {
        tr.setSelection(TextSelection.create(tr.doc, end + 1));
    } else if (next === null) {
        tr.insert(end, state.schema.nodes.paragraph.create());
        tr.setSelection(TextSelection.create(tr.doc, end + 1));
    } else {
        tr.setSelection(NodeSelection.create(tr.doc, at));
    }
    return tr.scrollIntoView();
};

/**
 * The flip card whose front holds a position: the position is in the card's title, or between its parts, where
 * the front image sits; null anywhere else, its back included.
 *
 * @param {Object} doc The document.
 * @param {number} pos The position.
 * @returns {number|null} The card's position.
 */
export const frontCardAt = (doc, pos) => {
    const $pos = doc.resolve(Math.max(0, Math.min(pos, doc.content.size)));
    for (let depth = $pos.depth; depth > 0; depth--) {
        const name = $pos.node(depth).type.name;
        if (name === 'ivBody') {
            return null;
        }
        if (name === 'flipcard') {
            return $pos.before(depth);
        }
    }
    return null;
};

/**
 * The transaction that puts an image on a flip card's front, between its title and its body, or replaces the one
 * there (its alternative text stays); null when the position holds no flip card.
 *
 * @param {Object} state The editor state.
 * @param {number} pos The flip card's position.
 * @param {string} src The image's URL.
 * @returns {Object|null}
 */
export const frontImageTransaction = (state, pos, src) => {
    const card = typeof pos === 'number' ? state.doc.nodeAt(pos) : null;
    if (!card || card.type.name !== 'flipcard') {
        return null;
    }
    const at = pos + 1 + card.child(0).nodeSize;
    const current = card.child(1);
    if (current.type.name === 'image') {
        return state.tr.setNodeMarkup(at, undefined, {...current.attrs, src}).scrollIntoView();
    }
    return state.tr.insert(at, state.schema.nodes.image.create({src, alt: '', caption: ''})).scrollIntoView();
};

/**
 * Remove a node. A panel alone in its accordion takes the accordion with it, and the last block of a
 * container that needs one becomes an empty paragraph.
 *
 * @param {Object} editor The editor.
 * @param {number} pos The node's position.
 */
export const removeNode = (editor, pos) => {
    const {state, view} = editor;
    const node = state.doc.nodeAt(pos);
    if (!node) {
        return;
    }
    let from = pos;
    let $from = state.doc.resolve(pos);
    if (node.type.name === 'accordionPanel' && $from.parent.childCount === 1) {
        from = $from.before();
        $from = state.doc.resolve(from);
    }
    const to = from + $from.nodeAfter.nodeSize;
    const tr = $from.parent.childCount === 1
        ? state.tr.replaceWith(from, to, state.schema.nodes.paragraph.create())
        : state.tr.delete(from, to);
    view.dispatch(tr.scrollIntoView());
    view.focus();
};

/**
 * Set one attribute of the node a view draws, when it changed.
 *
 * @param {Object} editor The editor.
 * @param {Function} getPos The view's position getter.
 * @param {string} name The attribute.
 * @param {*} value Its value.
 */
const setAttribute = (editor, getPos, name, value) => {
    const pos = getPos();
    const node = typeof pos === 'number' ? editor.state.doc.nodeAt(pos) : null;
    if (node && node.attrs[name] !== value) {
        editor.view.dispatch(editor.state.tr.setNodeMarkup(pos, undefined, {...node.attrs, [name]: value}));
    }
};

/**
 * A row of controls above or below a node's content: outside the editable text, and a named group, so the
 * controls of several containers are told apart by a screen reader.
 *
 * @param {string} name The node's name, shown and used as the group's name.
 * @returns {HTMLElement}
 */
const controlBar = (name) => {
    const bar = document.createElement('div');
    bar.className = 'local-ivblocks-ed-bar';
    bar.contentEditable = 'false';
    bar.setAttribute('role', 'group');
    if (name) {
        bar.setAttribute('aria-label', name);
        const label = document.createElement('span');
        label.className = 'local-ivblocks-ed-name';
        label.textContent = name;
        bar.append(label);
    }
    return bar;
};

/**
 * A node view for a node with editable content and controls around it.
 *
 * @param {string} type The node type, which names the view's class.
 * @param {Function} build Called with ({dom, contentDOM, getPos, editor, node}); it adds the controls and
 *     returns a function that brings them up to date with the node.
 * @returns {Function} The node view constructor Tiptap's addNodeView() returns.
 */
const contentView = (type, build) => ({node, getPos, editor}) => {
    const dom = document.createElement('div');
    dom.className = `local-ivblocks-ed-node local-ivblocks-ed-${type}`;
    const contentDOM = document.createElement('div');
    contentDOM.className = 'local-ivblocks-ed-inner';
    let current = node;
    const refresh = build({dom, contentDOM, getPos, editor, node});
    refresh(node);
    return {
        dom,
        contentDOM,
        update: (updated) => {
            if (updated.type !== current.type) {
                return false;
            }
            current = updated;
            refresh(updated);
            return true;
        },
        // The controls handle their own events; the editor handles only what happens in the content. The pointer's
        // moves still reach the block handles, so a container is picked from its bar (handles.js).
        stopEvent: (event) => event.type !== 'mousemove' && !contentDOM.contains(event.target),
        ignoreMutation: (mutation) => !contentDOM.contains(mutation.target),
    };
};

/**
 * Give a container the placeholders of its title and of its body's first line (styles.css reads them).
 *
 * @param {HTMLElement} dom The container's element.
 * @param {string} title The title's placeholder.
 * @param {string} body The body's placeholder.
 */
const placeholders = (dom, title, body) => {
    dom.style.setProperty('--local-ivblocks-ed-title', cssString(title));
    dom.style.setProperty('--local-ivblocks-ed-body', cssString(body));
};

/**
 * The delete button of a node view.
 *
 * @param {Object} editor The editor.
 * @param {Function} getPos The view's position getter.
 * @param {string} text The button's text.
 * @returns {HTMLButtonElement}
 */
const deleteButton = (editor, getPos, text) => button(text, () => {
    const pos = getPos();
    if (typeof pos === 'number') {
        removeNode(editor, pos);
    }
}, 'btn btn-sm btn-link local-ivblocks-ed-delete');

/** @type {string[]} The nodes whose headings a table of contents leaves out (the server's document::TOC_HIDDEN_IN). */
const TOC_HIDDEN_IN = ['accordion', 'reveal', 'flipcard'];

/**
 * The headings a table of contents lists, in document order: those that show on load, so none inside an
 * accordion, a reveal or a flip card, and none without text, as the learner page lists them (document::anchored()).
 *
 * @param {Object} doc The document.
 * @returns {Array} Entries {level, text, pos}: the heading's level, its plain text and its position.
 */
export const tocEntries = (doc) => {
    const entries = [];
    doc.descendants((node, pos) => {
        if (TOC_HIDDEN_IN.includes(node.type.name)) {
            return false;
        }
        if (node.type.name === 'heading') {
            const text = node.textContent.trim();
            if (text !== '') {
                entries.push({level: node.attrs.level, text, pos});
            }
        }
        return !node.isTextblock;
    });
    return entries;
};

/**
 * Entries nested by level: a heading goes under the nearest heading before it of a lower level, or at the top when
 * there is none (document::toc_tree()).
 *
 * @param {Array} entries What tocEntries() returns.
 * @returns {Array} Nodes {entry, index: its place in entries, children: nodes}.
 */
export const tocTree = (entries) => {
    const root = [];
    const open = [];
    entries.forEach((entry, index) => {
        while (open.length && open[open.length - 1].entry.level >= entry.level) {
            open.pop();
        }
        const item = {entry, index, children: []};
        (open.length ? open[open.length - 1].children : root).push(item);
        open.push(item);
    });
    return root;
};

/**
 * The node view of the table of contents: a box that is not editable and lists the document's headings, redrawn
 * on each update. An entry is a button that moves the selection to its heading and scrolls the editor to it.
 *
 * @param {Object} node The node.
 * @param {Function} getPos The position getter.
 * @param {Object} editor The editor.
 * @param {Object} s The strings.
 * @returns {Object} The node view.
 */
const tocView = (node, getPos, editor, s) => {
    const dom = document.createElement('div');
    dom.className = 'local-ivblocks-ed-node local-ivblocks-ed-toc';
    const bar = controlBar(s.toc);
    bar.append(deleteButton(editor, getPos, s.delete));
    const list = document.createElement('div');
    list.className = 'local-ivblocks-ed-toclist';
    list.contentEditable = 'false';
    dom.append(bar, list);
    const go = (index) => {
        const entry = tocEntries(editor.state.doc)[index];
        if (entry) {
            const {state, view} = editor;
            view.dispatch(state.tr.setSelection(TextSelection.near(state.doc.resolve(entry.pos + 1))).scrollIntoView());
            view.focus();
        }
    };
    const draw = (items) => {
        const ol = document.createElement('ol');
        items.forEach((item) => {
            const li = document.createElement('li');
            li.append(button(item.entry.text, () => go(item.index), 'btn btn-link local-ivblocks-ed-tocentry'));
            if (item.children.length) {
                li.append(draw(item.children));
            }
            ol.append(li);
        });
        return ol;
    };
    const refresh = () => {
        const entries = tocEntries(editor.state.doc);
        if (entries.length) {
            list.replaceChildren(draw(tocTree(entries)));
        } else {
            const empty = document.createElement('p');
            empty.className = 'local-ivblocks-ed-tocempty';
            empty.textContent = s.tocEmpty || '';
            list.replaceChildren(empty);
        }
    };
    refresh();
    editor.on('update', refresh);
    return {
        dom,
        update: (updated) => updated.type === node.type,
        stopEvent: (event) => event.type !== 'mousemove' && (bar.contains(event.target) || list.contains(event.target)),
        ignoreMutation: () => true,
        destroy: () => editor.off('update', refresh),
    };
};

/** @type {Function} Closes the button popover that is open, if any: one at a time. */
let closeButton = () => null;

/**
 * The popover of a button card: its text, its link and its alignment, with OK, Cancel and Delete. The link is
 * checked with the rule the link popover uses (commands.js linkHref(), the server's), and what it returns is stored.
 * Escape and Cancel close it without a change and never reach the modal; a card still empty when it closes, a new
 * one, is removed.
 *
 * @param {Object} editor The editor.
 * @param {number} pos The card's position.
 * @param {Object} ctx {host: the editor's holder, strings: the tool config's `nodes` section, caps: limits.js
 *     capsOf(), linkHref: commands.js linkHref}.
 * @returns {Object|null} {element, close}, or null when the position holds no button card.
 */
export const openButton = (editor, pos, ctx) => {
    closeButton();
    const node = editor.state.doc.nodeAt(pos);
    if (!node || node.type.name !== 'button') {
        return null;
    }
    const s = ctx.strings;
    const dom = editor.view.nodeDOM(pos);
    const reference = dom && dom.querySelector ? dom.querySelector('button') || dom : editor.view.dom;
    const box = document.createElement('div');
    box.className = 'local-ivblocks-ed-popover local-ivblocks-ed-floating local-ivblocks-ed-buttonpopover';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', s.button);
    const clear = () => {
        error.textContent = '';
        box.querySelectorAll('[aria-invalid]').forEach((field) => field.removeAttribute('aria-invalid'));
    };
    const label = textInput(node.attrs.text, '', clear);
    const max = ctx.caps.buttonText;
    if (Number.isFinite(max)) {
        label.maxLength = max;
    }
    const url = textInput(node.attrs.url, '', clear);
    const error = errorLine([label, url]);
    const align = document.createElement('select');
    align.className = 'form-control form-control-sm';
    [['left', s.buttonAlignLeft], ['center', s.buttonAlignCenter]].forEach(([value, name]) => {
        const option = document.createElement('option');
        option.value = value;
        option.textContent = name;
        align.append(option);
    });
    align.value = node.attrs.align === 'center' ? 'center' : 'left';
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
        closeButton = () => null;
        stop();
        editor.off('transaction', follow);
        box.remove();
        const current = editor.state.doc.nodeAt(at);
        if (current && current.type.name === 'button') {
            if (result && result.remove) {
                removeNode(editor, at);
            } else if (result) {
                editor.view.dispatch(editor.state.tr.setNodeMarkup(at, undefined, {...current.attrs, ...result}));
            } else if (current.attrs.text === '' && current.attrs.url === '') {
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
    const apply = () => {
        const text = Array.from(label.value.trim()).slice(0, Number.isFinite(max) ? max : undefined).join('');
        if (text === '') {
            invalid(label, s.buttonEmpty || '');
            return;
        }
        const href = ctx.linkHref(url.value);
        if (href === null) {
            invalid(url, s.buttonInvalid);
            return;
        }
        settle({text, url: href, align: align.value});
    };
    [label, url].forEach((field) => field.addEventListener('keydown', (e) => {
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
    const row = document.createElement('div');
    row.className = 'local-ivblocks-ed-popover-buttons';
    row.append(
        button(s.ok, apply, 'btn btn-sm btn-primary'),
        button(s.cancel, () => settle(null), 'btn btn-sm btn-secondary'),
        button(s.delete, () => settle({remove: true}), 'btn btn-sm btn-outline-danger')
    );
    box.append(labelled(s.buttonText, label), labelled(s.buttonUrl, url), labelled(s.buttonAlign, align), error, row);
    ctx.host.append(box);
    stop = floatAt(box, reference);
    closeButton = () => settle(null);
    label.focus();
    // Tiptap's focus command, which the "/" menu runs before its entry, focuses the editor on the next frame: the
    // first field takes the focus back then, and only from then does the focus leaving close the popover.
    window.requestAnimationFrame(() => {
        if (!settled && !box.contains(document.activeElement)) {
            label.focus();
        }
        armed = true;
    });
    return {element: box, close: () => settle(null)};
};

/**
 * The node view of a button card: the button as the learner will see it (the theme's primary button, its text, its
 * alignment), which opens the popover on a click. A card without a text shows the node's name.
 *
 * @param {Object} node The node.
 * @param {Function} getPos The position getter.
 * @param {Object} editor The editor.
 * @param {Object} ctx What openButton() takes.
 * @returns {Object} The node view.
 */
const buttonView = (node, getPos, editor, ctx) => {
    const dom = document.createElement('div');
    dom.className = 'local-ivblocks-ed-node local-ivblocks-ed-button';
    dom.contentEditable = 'false';
    const shown = button('', () => {
        const pos = getPos();
        if (typeof pos === 'number') {
            openButton(editor, pos, ctx);
        }
    }, 'btn btn-primary local-ivblocks-ed-buttoncard');
    shown.setAttribute('aria-haspopup', 'dialog');
    dom.append(shown);
    const refresh = (updated) => {
        shown.textContent = updated.attrs.text || ctx.strings.button;
        dom.classList.toggle('local-ivblocks-ed-button-center', updated.attrs.align === 'center');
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
        stopEvent: (event) => event.type !== 'mousemove' && shown.contains(event.target),
        ignoreMutation: () => true,
    };
};

/**
 * The node views, by node type.
 *
 * @param {Object} options {strings: the `nodes` and `image` sections of the tool config, chooseImage: (source)
 *     => Promise of an image URL or null, where source is "upload" or "moodle"; caps: limits.js capsOf();
 *     messages: cap name => the text that names it; refuse: (cap name) => void, which tells the author; math:
 *     editor/math.js mathSupport(); button: what openButton() takes, or none for no view of a button card;
 *     calloutTones: the tool config's `callouttones`, a list of {name, label};
 *     pickEmoji: (reference, onPick) => void, which opens the emoji grid and gives the chosen character to onPick;
 *     gallery: the gallery card's node view constructor (editor/gallery.js galleryView(), bound by editor.js), or none;
 *     media: the file, audio and video cards' views (editor/media.js mediaViews()); bookmark: the bookmark card's view
 *     (editor/bookmark.js bookmarkViews()), or none; frames: the tool config's `frames`, each embed service's frame
 *     permissions}.
 * @returns {Object} Node type => node view constructor.
 */
const views = (options) => {
    const s = options.strings || {};
    const caps = options.caps || {};
    const refuse = options.refuse || (() => null);
    return {
        callout: contentView('callout', ({dom, contentDOM, getPos, editor}) => {
            const bar = controlBar(s.callout);
            const tones = options.calloutTones || [];
            let tone = DEFAULT_TONE;
            const toneMenu = menuButton(s.calloutTone, tones.map((item) => ({
                label: item.label,
                active: () => tone === item.name,
                run: () => setAttribute(editor, getPos, 'tone', item.name),
            })), {className: 'btn btn-sm btn-outline-secondary'});
            const shown = document.createElement('span');
            shown.className = 'local-ivblocks-ed-calloutemoji';
            shown.setAttribute('aria-hidden', 'true');
            const pick = button(s.calloutEmoji, () => {
                if (options.pickEmoji) {
                    options.pickEmoji(pick, (char) => {
                        setAttribute(editor, getPos, 'emoji', char);
                        editor.view.focus();
                    });
                }
            }, 'btn btn-sm btn-outline-secondary');
            pick.setAttribute('aria-haspopup', 'true');
            const none = button(s.calloutEmojiNone, () => {
                setAttribute(editor, getPos, 'emoji', '');
                editor.view.focus();
            }, 'btn btn-sm btn-link');
            bar.append(shown, toneMenu.element, pick, none, deleteButton(editor, getPos, s.delete));
            dom.append(bar, contentDOM);
            placeholders(dom, s.calloutTitle, s.calloutBody);
            return (node) => {
                // A tone not in the list (a paste from elsewhere) draws as the default; the server does the same.
                tone = tones.some((item) => item.name === node.attrs.tone) ? node.attrs.tone : DEFAULT_TONE;
                [...dom.classList].filter((name) => name === 'alert' || name.startsWith('alert-'))
                    .forEach((name) => dom.classList.remove(name));
                dom.classList.add('alert', TONE_CLASSES[tone] || TONE_CLASSES[DEFAULT_TONE]);
                toneMenu.refresh();
                const emoji = node.attrs.emoji || '';
                shown.textContent = emoji;
                shown.hidden = emoji === '';
                none.hidden = emoji === '';
            };
        }),
        accordion: contentView('accordion', ({dom, contentDOM, getPos, editor}) => {
            const bar = controlBar(s.accordion);
            const exclusive = checkbox(false, (value) => setAttribute(editor, getPos, 'exclusive', value));
            bar.append(labelled(s.exclusive, exclusive), deleteButton(editor, getPos, s.delete));
            const foot = controlBar('');
            foot.setAttribute('aria-label', s.accordion);
            const add = button(s.addPanel, () => addPanel(editor, getPos()), 'btn btn-sm btn-outline-secondary');
            // A full accordion's button says why it does nothing (document::ACCORDION_MAX_PANELS): on a click, and in
            // its tooltip. Bootstrap's `disabled` class would take the pointer from it, and both with it.
            add.addEventListener('click', () => {
                if (add.getAttribute('aria-disabled') === 'true') {
                    refuse('accordionPanels');
                }
            });
            foot.append(add);
            dom.append(bar, contentDOM, foot);
            return (node) => {
                exclusive.checked = node.attrs.exclusive === true;
                const full = node.childCount >= caps.accordionPanels;
                add.setAttribute('aria-disabled', full ? 'true' : 'false');
                add.classList.toggle('local-ivblocks-ed-unavailable', full);
                add.title = full ? (options.messages || {}).accordionPanels || '' : '';
            };
        }),
        accordionPanel: contentView('panel', ({dom, contentDOM, getPos, editor}) => {
            const bar = controlBar(s.panel);
            const open = checkbox(false, (value) => setAttribute(editor, getPos, 'open', value));
            bar.append(labelled(s.panelOpen, open), deleteButton(editor, getPos, s.delete));
            dom.append(bar, contentDOM);
            placeholders(dom, s.panelTitle, s.panelBody);
            return (node) => {
                open.checked = node.attrs.open === true;
            };
        }),
        reveal: contentView('reveal', ({dom, contentDOM, getPos, editor}) => {
            const bar = controlBar(s.reveal);
            // The label is plain text the server caps at document::REVEAL_LABEL_MAX characters.
            const label = textInput('', s.revealDefaultLabel, (value) => setAttribute(editor, getPos, 'label', value));
            label.maxLength = 100;
            bar.append(labelled(s.revealLabel, label), deleteButton(editor, getPos, s.delete));
            dom.append(bar, contentDOM);
            placeholders(dom, s.revealPrompt, s.revealBody);
            return (node) => {
                if (label.value !== node.attrs.label) {
                    label.value = node.attrs.label || '';
                }
            };
        }),
        flipcard: contentView('flipcard', ({dom, contentDOM, getPos, editor}) => {
            const bar = controlBar(s.flipcard);
            const choose = (source) => options.chooseImage(source).then((src) => {
                const tr = src ? frontImageTransaction(editor.state, getPos(), src) : null;
                if (tr) {
                    editor.view.dispatch(tr);
                }
                return null;
            });
            const image = menuButton(s.flipcardImage, [
                {label: s.imageUpload, icon: 'image', run: () => choose('upload')},
                {label: s.moodleImage, icon: 'moodleImage', run: () => choose('moodle')},
            ], {className: 'btn btn-sm btn-outline-secondary'});
            bar.append(image.element, deleteButton(editor, getPos, s.delete));
            dom.append(bar, contentDOM);
            placeholders(dom, s.flipcardFront, s.flipcardBack);
            // The names of the two faces, shown over the front (its title and image) and over the back (its body).
            dom.style.setProperty('--local-ivblocks-ed-front', cssString(s.front));
            dom.style.setProperty('--local-ivblocks-ed-back', cssString(s.back));
            return (node) => {
                let hasImage = false;
                node.forEach((child) => {
                    hasImage = hasImage || child.type.name === 'image';
                });
                // The front holds one image at most (the schema's `image?`); it is removed with its own button.
                image.element.hidden = hasImage;
                // The front image's alternative text is the front text when there is one (PLAN-v3, owner answers):
                // its own field shows only on a card without front text (styles.css).
                dom.classList.toggle('local-ivblocks-ed-fronttext', node.child(0).textContent.trim() !== '');
            };
        }),
        image: ({node, getPos, editor}) => imageView(node, getPos, editor, s, options.chooseImage),
        embed: ({node, getPos, editor}) => embedView(node, getPos, editor, s, options.frames || {}),
        tableOfContents: ({node, getPos, editor}) => tocView(node, getPos, editor, s),
        ...(options.button ? {button: ({node, getPos, editor}) => buttonView(node, getPos, editor, options.button)} : {}),
        ...(options.gallery ? {gallery: options.gallery} : {}),
        // The file, audio and video cards' views come from editor/media.js.
        ...(options.media || {}),
        // The bookmark card's view comes from editor/bookmark.js, which shares one context with its popover.
        ...(options.bookmark || {}),
        // The formulas' views come from editor/math.js, which shares one context with their popover.
        ...(options.math ? options.math.views : {}),
    };
};

/**
 * Add a panel at the end of an accordion and put the caret in its title.
 *
 * @param {Object} editor The editor.
 * @param {number} pos The accordion's position.
 */
const addPanel = (editor, pos) => {
    const {state, view} = editor;
    const accordion = typeof pos === 'number' ? state.doc.nodeAt(pos) : null;
    if (!accordion) {
        return;
    }
    const at = pos + accordion.nodeSize - 1;
    const tr = state.tr.insert(at, state.schema.nodeFromJSON(titled('accordionPanel', {open: false})));
    tr.setSelection(TextSelection.near(tr.doc.resolve(at + 1)));
    view.dispatch(tr.scrollIntoView());
    view.focus();
};

/**
 * The node view of an image: the picture, a small toolbar (wide, replace, delete), and the alternative text and
 * caption fields under it, which stay on show because they are the image's text and the way a screen reader
 * user finds and edits it.
 *
 * A flip card's front image has neither caption nor wide switch: the card draws it at its own size, and its
 * alternative text is the card's front text, so its own field shows only on a card without one (styles.css).
 *
 * An image without a source is a place waiting for a file: where a Markdown image stood (editor/markdown.js). It
 * shows why, and the two ways to give it a file, Moodle files first; one left without a file is not saved.
 *
 * @param {Object} node The image node.
 * @param {Function} getPos The position getter.
 * @param {Object} editor The editor.
 * @param {Object} s The strings.
 * @param {Function} chooseImage (source) => Promise of an image URL or null, where source is "upload" or "moodle".
 * @returns {Object} The node view.
 */
const imageView = (node, getPos, editor, s, chooseImage) => {
    const pos = getPos();
    const front = typeof pos === 'number' && editor.state.doc.resolve(pos).parent.type.name === 'flipcard';
    const dom = document.createElement('figure');
    dom.className = 'local-ivblocks-ed-node local-ivblocks-ed-image';
    const img = document.createElement('img');
    const tools = document.createElement('div');
    tools.className = 'local-ivblocks-ed-imagebar local-ivblocks-ed-toolbar';
    tools.contentEditable = 'false';
    tools.setAttribute('role', 'toolbar');
    tools.setAttribute('aria-label', front ? s.flipcardImage : s.image);
    const set = (name) => (value) => setAttribute(editor, getPos, name, value);
    const wide = iconButton(s.wide, 'wide', () => {
        const at = getPos();
        const current = typeof at === 'number' ? editor.state.doc.nodeAt(at) : null;
        set('wide')(!(current && current.attrs.wide === true));
    });
    const swap = (source) => chooseImage(source).then((src) => {
        if (src) {
            set('src')(src);
        }
        return null;
    }).catch(() => null);
    const replace = menuButton(s.replace, [
        {label: s.imageUpload, icon: 'image', run: () => swap('upload')},
        {label: s.moodleImage, icon: 'moodleImage', run: () => swap('moodle')},
    ], {icon: 'replace'});
    const remove = iconButton(s.delete, 'trash', () => {
        const at = getPos();
        if (typeof at === 'number') {
            removeNode(editor, at);
        }
    });
    if (!front) {
        tools.append(wide);
    }
    tools.append(replace.element, remove);
    rovingToolbar(tools);
    const bar = controlBar('');
    bar.setAttribute('aria-label', front ? s.flipcardImage : s.image);
    const alt = textInput('', '', set('alt'));
    alt.maxLength = 250;
    const altLabel = labelled(s.alt, alt);
    altLabel.classList.add('local-ivblocks-ed-alt');
    const caption = textInput('', '', set('caption'));
    bar.append(altLabel);
    if (!front) {
        bar.append(labelled(s.caption, caption));
    }
    // The place of an image without a file, with the two ways to give it one.
    const pending = document.createElement('div');
    pending.className = 'local-ivblocks-ed-pendingimage';
    pending.contentEditable = 'false';
    const hint = document.createElement('p');
    hint.textContent = s.pending || '';
    const choices = document.createElement('div');
    choices.className = 'local-ivblocks-ed-popover-buttons';
    choices.append(button(s.moodleImage, () => swap('moodle'), 'btn btn-sm btn-primary'),
        button(s.imageUpload, () => swap('upload'), 'btn btn-sm btn-secondary'));
    pending.append(hint, choices);
    dom.append(tools, pending, img, bar);
    let current = node;
    const refresh = (updated) => {
        const waiting = !updated.attrs.src;
        dom.classList.toggle('local-ivblocks-ed-waiting', waiting);
        pending.hidden = !waiting;
        img.hidden = waiting;
        if (waiting) {
            img.removeAttribute('src');
        } else {
            img.src = updated.attrs.src;
        }
        img.alt = updated.attrs.alt || '';
        alt.value = alt.value === updated.attrs.alt ? alt.value : (updated.attrs.alt || '');
        caption.value = caption.value === updated.attrs.caption ? caption.value : (updated.attrs.caption || '');
        wide.setAttribute('aria-pressed', updated.attrs.wide === true ? 'true' : 'false');
        dom.classList.toggle('local-ivblocks-ed-wide', !front && updated.attrs.wide === true);
    };
    refresh(node);
    return {
        dom,
        update: (updated) => {
            if (updated.type !== current.type) {
                return false;
            }
            current = updated;
            refresh(updated);
            return true;
        },
        stopEvent: (event) => event.type !== 'mousemove'
            && (bar.contains(event.target) || tools.contains(event.target) || pending.contains(event.target)),
        ignoreMutation: () => true,
    };
};

/**
 * @type {Object} The permissions of a frame whose service the tool config does not name (an older form): what every
 * service of embed::frame() has, and nothing more. Without a sandbox a page could move the author's tab away.
 */
const STRICT_FRAME = {sandbox: 'allow-scripts allow-same-origin', allow: '', fullscreen: false};

/**
 * Give an iframe the permissions the learner page gives its service (templates/node.mustache). They apply to the next
 * page it loads, so this comes before its src.
 *
 * @param {HTMLIFrameElement} iframe The frame.
 * @param {Object|undefined} frame The service's {sandbox, allow, fullscreen}, embed::frame() on the server.
 */
const permit = (iframe, frame) => {
    const {sandbox, allow, fullscreen} = frame && typeof frame.sandbox === 'string' ? frame : STRICT_FRAME;
    iframe.setAttribute('sandbox', sandbox);
    iframe.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
    if (allow) {
        iframe.setAttribute('allow', allow);
    } else {
        iframe.removeAttribute('allow');
    }
    iframe.toggleAttribute('allowfullscreen', fullscreen === true);
};

/**
 * The node view of an embed: the service's player, framed as the learner page frames it, and its caption.
 *
 * @param {Object} node The embed node.
 * @param {Function} getPos The position getter.
 * @param {Object} editor The editor.
 * @param {Object} s The strings.
 * @param {Object} frames The tool config's `frames`: service => the frame's permissions.
 * @returns {Object} The node view.
 */
const embedView = (node, getPos, editor, s, frames) => {
    const dom = document.createElement('figure');
    dom.className = 'local-ivblocks-ed-node local-ivblocks-ed-embed';
    const bar = controlBar(s.embed);
    const service = document.createElement('span');
    service.className = 'local-ivblocks-ed-service';
    bar.append(service, deleteButton(editor, getPos, s.delete));
    const frame = document.createElement('div');
    frame.className = 'local-ivblocks-ed-frame';
    const iframe = document.createElement('iframe');
    iframe.setAttribute('loading', 'lazy');
    frame.append(iframe);
    const caption = textInput('', '', (value) => setAttribute(editor, getPos, 'caption', value));
    const captionRow = controlBar('');
    captionRow.setAttribute('aria-label', s.embed);
    captionRow.append(labelled(s.caption, caption));
    dom.append(bar, frame, captionRow);
    let current = node;
    const refresh = (updated) => {
        const {service: name, id} = updated.attrs;
        // The server keeps only these ids (embed::is_video_id()); anything else is never framed.
        const src = isVideoId(name, id) ? playerUrl(name, id) : 'about:blank';
        if (iframe.getAttribute('src') !== src) {
            permit(iframe, frames[name]);
            iframe.setAttribute('src', src);
        }
        iframe.title = `${serviceName(name)} (${id})`;
        service.textContent = serviceName(name);
        if (caption.value !== updated.attrs.caption) {
            caption.value = updated.attrs.caption || '';
        }
    };
    refresh(node);
    return {
        dom,
        update: (updated) => {
            if (updated.type !== current.type) {
                return false;
            }
            current = updated;
            refresh(updated);
            return true;
        },
        stopEvent: (event) => event.type !== 'mousemove' && (bar.contains(event.target) || captionRow.contains(event.target)),
        ignoreMutation: () => true,
    };
};

/**
 * Enter in a title: to the start of the container's body.
 *
 * @param {Object} editor The editor.
 * @returns {boolean} Whether the key was handled.
 */
const enterInTitle = (editor) => {
    const {state, view} = editor;
    const body = bodyAfterTitle(state.selection.$from);
    if (body === null) {
        return false;
    }
    view.dispatch(state.tr.setSelection(TextSelection.near(state.doc.resolve(body + 1))).scrollIntoView());
    return true;
};

/**
 * Enter in an empty last paragraph of a body: out of the container, into a new paragraph after it. The
 * empty paragraph goes, unless it is the body's only block, which a body needs.
 *
 * @param {Object} editor The editor.
 * @returns {boolean} Whether the key was handled.
 */
const leaveBody = (editor) => {
    const {state, view} = editor;
    const {selection} = state;
    const {$from} = selection;
    if (!selection.empty || $from.parent.type.name !== 'paragraph' || $from.parent.content.size !== 0 || $from.depth < 2) {
        return false;
    }
    const body = $from.node($from.depth - 1);
    if (body.type.name !== 'ivBody' || $from.index($from.depth - 1) !== body.childCount - 1) {
        return false;
    }
    const tr = state.tr;
    if (body.childCount > 1) {
        tr.delete($from.before(), $from.after());
    }
    // A container is a child of the document (the schema's `container` group), so the one to leave is at depth 1.
    const at = tr.mapping.map($from.after(1));
    tr.insert(at, state.schema.nodes.paragraph.create());
    tr.setSelection(TextSelection.create(tr.doc, at + 1));
    view.dispatch(tr.scrollIntoView());
    return true;
};

/**
 * The keys of the containers, ahead of StarterKit's (a higher priority), since its Enter would split the title.
 *
 * @type {Object}
 */
const ContainerKeys = Extension.create({
    name: 'ivContainerKeys',
    priority: 1000,
    addKeyboardShortcuts() {
        return {
            Enter: ({editor}) => enterInTitle(editor) || leaveBody(editor),
        };
    },
});

/**
 * The schema's extensions with our node views, and the containers' keys.
 *
 * @param {Array} extensions What editor/schema.js extensions() returns.
 * @param {Object} options See views().
 * @returns {Array} Tiptap extensions.
 */
export const withBehaviour = (extensions, options) => {
    const byType = views(options);
    return extensions.map((extension) => (byType[extension.name]
        ? extension.extend({addNodeView: () => byType[extension.name]})
        : extension)).concat([ContainerKeys]);
};
