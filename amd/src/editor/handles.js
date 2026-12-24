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
 * The block handles beside the block under the pointer (@tiptap/extension-drag-handle): "+" opens the "/" menu
 * on a new line below the block, and the grip drags the block or, clicked, opens the block's menu.
 *
 * The handles are for the mouse only and hidden from assistive technology. Everything they do has a keyboard
 * path: "/" inserts, Alt+Up and Alt+Down move the current block (commands.js MoveKeys), and Ctrl+/ (Cmd+/ on a Mac)
 * opens the grip's menu for the document's block holding the caret, its entrance animation included.
 *
 * @module     local_ivblocks/editor/handles
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import {DragHandle, Extension, Fragment, TextSelection} from 'local_ivblocks/libraries/tiptap';
import {
    TURN_INTO, canTurnInto, deleteNodeAt, duplicateNodeAt, moveNodeAt, selectBlock, turnInto,
} from 'local_ivblocks/editor/commands';
import {actionMenu, iconButton} from 'local_ivblocks/editor/ui';
import {allows} from 'local_ivblocks/editor/limits';
import {icon} from 'local_ivblocks/editor/icons';
import {animationAt, isTopLevel, playPreview, setAnimation} from 'local_ivblocks/editor/entrance';

/** @type {Object} The icon of each kind of "turn into", as the "/" menu shows it. */
const KIND_ICONS = {paragraph: 'text', heading2: 'heading2', heading3: 'heading3', heading4: 'heading4',
    bulletList: 'bulletList', orderedList: 'orderedList', quote: 'quote'};

/**
 * Which nodes the handles may pick, on top of the extension's own rules (a list item's first line is its item,
 * a list is its items, rows and cells are their table). Each rule takes 1000 from a node's score of 1000, which
 * leaves the node out:
 * - a container's title and body are part of their container, and a flip card's front image of its card;
 * - a cell's content is part of its table, which the grip moves whole.
 *
 * @type {Array}
 */
export const HANDLE_RULES = [
    {id: 'ivTitleAndBody', evaluate: ({node}) => (['ivTitle', 'ivBody'].includes(node.type.name) ? 1000 : 0)},
    {id: 'ivFrontImage', evaluate: ({node, parent}) => (node.type.name === 'image' && parent
        && parent.type.name === 'flipcard' ? 1000 : 0)},
    {id: 'ivCellContent', evaluate: ({parent}) => (parent && ['tableCell', 'tableHeader'].includes(parent.type.name)
        ? 1000 : 0)},
];

/**
 * Where a new line goes below a block: right after it, or after the first ancestor that accepts a paragraph
 * (after a list item's list, after an accordion panel's accordion).
 *
 * @param {Object} doc The document.
 * @param {number} pos The block's position.
 * @returns {number|null}
 */
export const lineBelow = (doc, pos) => {
    const node = doc.nodeAt(pos);
    if (!node) {
        return null;
    }
    const $pos = doc.resolve(pos);
    const line = Fragment.from(doc.type.schema.nodes.paragraph.create());
    for (let depth = $pos.depth; depth >= 0; depth--) {
        const parent = $pos.node(depth);
        const index = $pos.index(depth) + 1;
        if (parent.canReplace(index, index, line)) {
            return depth === $pos.depth ? pos + node.nodeSize : $pos.after(depth + 1);
        }
    }
    return null;
};

/**
 * "+": a new empty line below the block with "/" typed in it, which opens the "/" menu; an empty line is used as
 * it is.
 *
 * @param {Object} editor The editor.
 * @param {number} pos The block's position.
 */
export const insertBelow = (editor, pos) => {
    const {state, view} = editor;
    const node = state.doc.nodeAt(pos);
    if (!node) {
        return;
    }
    const tr = state.tr;
    let at;
    if (node.type.name === 'paragraph' && node.content.size === 0) {
        at = pos + 1;
    } else {
        const below = lineBelow(state.doc, pos);
        if (below === null) {
            return;
        }
        tr.insert(below, state.schema.nodes.paragraph.create());
        at = below + 1;
    }
    tr.setSelection(TextSelection.create(tr.doc, at)).insertText('/', at);
    view.dispatch(tr.scrollIntoView());
    view.focus();
};

/**
 * The handles and the grip's menu. On a block of the document's own the menu offers its entrance animation too, in a
 * menu of its own (editor/entrance.js), which marks the current choice and plays the one chosen.
 *
 * @param {HTMLElement} host The editor's holder, where the menu goes.
 * @param {Object} strings The tool config.
 * @returns {Object} {extension, keys: the extension of the menu's shortcut, bind: (editor) => void, element}.
 */
export const blockHandles = (host, strings) => {
    const s = strings.block || {};
    const kinds = strings.slash || {};
    let editor = null;
    let hovered = null;
    let menu = null;

    const element = document.createElement('div');
    element.className = 'local-ivblocks-ed-handles';
    element.setAttribute('aria-hidden', 'true');
    const plus = iconButton(s.insert, 'plus', () => {
        if (editor && hovered) {
            insertBelow(editor, hovered.pos);
        }
    }, 'local-ivblocks-ed-handle');
    plus.tabIndex = -1;
    const grip = document.createElement('div');
    grip.className = 'local-ivblocks-ed-handle local-ivblocks-ed-grip';
    grip.title = s.grip;
    grip.innerHTML = icon('grip');
    element.append(plus, grip);

    /**
     * An entry of the grip's menu that dispatches a transaction made for the block, if any. It is unavailable
     * where the schema refuses the change and where the block caps would (editor/limits.js): duplicating a panel
     * of a full accordion, a card of a full run, a block of a full body.
     *
     * @param {string} label Its name.
     * @param {string} name Its icon.
     * @param {Function} make (state, pos) => a transaction, or null when it cannot run.
     * @param {number} pos The block's position.
     * @returns {Object}
     */
    const blockAction = (label, name, make, pos) => ({
        label,
        icon: name,
        enabled: () => allows(editor.state, make(editor.state, pos)),
        run: () => {
            const tr = make(editor.state, pos);
            if (tr) {
                editor.view.dispatch(tr);
            }
            editor.view.focus();
        },
    });

    /**
     * The menu of a top-level block's entrance animations: None, then the server's list, the current one checked.
     *
     * @param {number} pos The block's position.
     * @param {Object} reference What it sits beside.
     * @param {Function} restore Puts the caret back where the shortcut found it.
     */
    const openAnimationMenu = (pos, reference, restore) => {
        if (!editor || menu || !isTopLevel(editor.state.doc, pos)) {
            return;
        }
        const current = animationAt(editor.state.doc, pos);
        const choices = [{name: null, label: s.animateNone}].concat(strings.animations || []);
        editor.commands.lockDragHandle();
        menu = actionMenu(host, reference, {
            label: s.animate,
            groups: [{
                items: choices.map((choice) => ({
                    label: choice.label,
                    active: () => current === choice.name,
                    run: () => {
                        const tr = setAnimation(editor.state, pos, choice.name);
                        if (tr) {
                            editor.view.dispatch(tr);
                            if (choice.name) {
                                playPreview(editor.view, pos, choice.name);
                            }
                        }
                    },
                })),
            }],
            onClose: () => {
                menu = null;
                editor.commands.unlockDragHandle();
                restore();
                editor.view.focus();
            },
        });
    };

    /**
     * The menu of a block.
     *
     * @param {number} pos The block's position.
     * @param {Object} reference What it sits beside.
     * @param {Function} restore Puts the caret back where the shortcut found it; the grip leaves it in the block.
     */
    const openMenu = (pos, reference, restore = () => null) => {
        if (!editor || menu || !editor.state.doc.nodeAt(pos)) {
            return;
        }
        editor.commands.lockDragHandle();
        // The caret goes into the block first, so "turn into" applies to it and Escape leaves the author there.
        selectBlock(editor, pos);
        menu = actionMenu(host, reference, {
            label: s.label,
            groups: [
                {
                    label: s.turnInto,
                    items: TURN_INTO.map((kind) => ({
                        label: kinds[kind],
                        icon: KIND_ICONS[kind],
                        enabled: () => canTurnInto(editor, kind),
                        run: () => turnInto(editor, kind),
                    })),
                },
                {
                    items: [
                        blockAction(s.duplicate, 'flipcard', duplicateNodeAt, pos),
                        blockAction(s.moveUp, 'rowAbove', (state, at) => moveNodeAt(state, at, -1), pos),
                        blockAction(s.moveDown, 'rowBelow', (state, at) => moveNodeAt(state, at, 1), pos),
                        blockAction(s.delete, 'trash', deleteNodeAt, pos),
                    ],
                },
            ].concat(isTopLevel(editor.state.doc, pos) ? [{
                items: [{label: s.animate, icon: 'animate', run: () => openAnimationMenu(pos, reference, restore)}],
            }] : []),
            onClose: (ran) => {
                menu = null;
                editor.commands.unlockDragHandle();
                if (!ran) {
                    restore();
                }
                editor.view.focus();
            },
        });
    };
    grip.addEventListener('click', () => {
        if (hovered) {
            openMenu(hovered.pos, grip);
        }
    });

    /**
     * The menu from the keyboard, for the block of the document's own that holds the caret: the grip is neither placed nor
     * shown without a pointer, so the menu opens at the block's top left corner.
     */
    const openAtCaret = () => {
        const {doc, selection} = editor.state;
        const pos = selection.$from.depth > 0 ? selection.$from.before(1) : selection.from;
        const dom = editor.view.nodeDOM(pos);
        if (!dom || !dom.getBoundingClientRect) {
            return;
        }
        const corner = () => {
            const {left, top} = dom.getBoundingClientRect();
            return {x: left, y: top, left, top, right: left, bottom: top, width: 0, height: 0};
        };
        openMenu(pos, {getBoundingClientRect: corner, contextElement: dom}, () => {
            if (editor.state.doc === doc) {
                editor.view.dispatch(editor.state.tr.setSelection(selection));
            }
        });
    };
    const keys = Extension.create({
        name: 'ivBlockMenuKey',
        addKeyboardShortcuts() {
            return {
                'Mod-/': () => {
                    openAtCaret();
                    return true;
                },
            };
        },
    });

    const extension = DragHandle.configure({
        render: () => element,
        // No edge detection: near a nested block's edge it would pick the container, and the way from a panel's
        // text to the handle crosses that edge. The deepest block under the pointer wins; a container is picked
        // from its own bar (nodes.js lets the pointer's moves through it).
        nested: {edgeDetection: 'none', rules: HANDLE_RULES},
        onNodeChange: ({node, pos}) => {
            if (!menu) {
                hovered = node && typeof pos === 'number' && pos >= 0 ? {node, pos} : null;
            }
        },
    });
    return {
        extension,
        keys,
        element,
        bind: (instance) => {
            editor = instance;
        },
    };
};
