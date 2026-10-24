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
 * Move a block of the editor by dragging its toolbar handle, the "⋮⋮" that opens the block's tunes.
 *
 * Editor.js 2.31 has no block dragging (codex-team/editor.js#838). This works on pointer events, not on
 * the browser's drag-and-drop, so Editor.js's own drop handling, which turns dropped files and text into
 * blocks, never sees a block being moved, and a finger drags as a mouse does. A press that moves less
 * than THRESHOLD is left alone, so a click on the handle still opens the tunes. The "Move up" and
 * "Move down" tunes stay the keyboard's way to move a block.
 *
 * Only the blocks of the editor whose handle was pressed take part: an editor nested inside one of its
 * blocks counts as part of that block, so a block never moves from one editor into another.
 *
 * @module     local_ivblocks/dragdrop
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

/** @type {number} How far, in pixels, the pointer moves before a press on the handle becomes a drag. */
const THRESHOLD = 5;

/** @type {number} The band, in pixels, at the scrolling area's top and bottom edges that scrolls it. */
const EDGE = 48;

/** @type {number} The most the scrolling area moves in one frame, in pixels, with the pointer at its edge. */
const STEP = 16;

/** @type {Object} The classes of styles.css. */
const CSS = {
    dragging: 'local-ivblocks-dragging',
    source: 'local-ivblocks-drag-source',
    before: 'local-ivblocks-drop-before',
    after: 'local-ivblocks-drop-after',
};

/**
 * The nearest ancestor that scrolls its content: the modal's body, or the page.
 *
 * @param {HTMLElement} element The editor's holder.
 * @returns {HTMLElement}
 */
const scrollingAncestor = (element) => {
    for (let node = element.parentElement; node; node = node.parentElement) {
        const overflow = window.getComputedStyle(node).overflowY;
        if ((overflow === 'auto' || overflow === 'scroll') && node.scrollHeight > node.clientHeight) {
            return node;
        }
    }
    return document.scrollingElement || document.documentElement;
};

/**
 * Let the author move the blocks of an editor by dragging their handle.
 *
 * @param {Object} editor The Editor.js instance.
 * @param {HTMLElement} holder The editor's holder.
 * @returns {Promise<void>}
 */
export const addBlockDragging = async(editor, holder) => {
    await editor.isReady;
    const wrapper = holder.querySelector(':scope > .codex-editor');
    if (!wrapper) {
        return;
    }
    const blocks = editor.blocks;
    // The press being watched, then the drag: {pointerid, from, x, startY, y, started, gap, marked,
    // scroller, frame}.
    let drag = null;

    /**
     * This editor's own handle under the pointer; a nested editor's handle belongs to that editor.
     *
     * @param {EventTarget} target The pressed element.
     * @returns {HTMLElement|null}
     */
    const ownHandle = (target) => {
        const handle = target instanceof Element ? target.closest('.ce-toolbar__settings-btn') : null;
        return handle && handle.closest('.codex-editor') === wrapper ? handle : null;
    };

    /**
     * The block the handle stands beside. The toolbar is aligned with its block, while the editor's current
     * block changes only on the mousedown that follows the press, and a touch sends none before it ends.
     *
     * @param {HTMLElement} handle The handle.
     * @returns {number} The block's index, or -1.
     */
    const blockBeside = (handle) => {
        const rect = handle.getBoundingClientRect();
        const middle = rect.top + rect.height / 2;
        for (let i = 0; i < blocks.getBlocksCount(); i++) {
            const box = blocks.getBlockByIndex(i).holder.getBoundingClientRect();
            if (middle >= box.top && middle <= box.bottom) {
                return i;
            }
        }
        return blocks.getCurrentBlockIndex();
    };

    /**
     * The gap the pointer is over: n is before block n, and the block count is after the last block.
     *
     * @param {number} y The pointer's vertical position in the viewport.
     * @returns {number}
     */
    const gapAt = (y) => {
        const count = blocks.getBlocksCount();
        for (let i = 0; i < count; i++) {
            const box = blocks.getBlockByIndex(i).holder.getBoundingClientRect();
            if (y < box.top + box.height / 2) {
                return i;
            }
        }
        return count;
    };

    /**
     * Remove the drop line.
     */
    const unmark = () => {
        if (drag.marked) {
            drag.marked.classList.remove(CSS.before, CSS.after);
            drag.marked = null;
        }
    };

    /**
     * Find the gap under the pointer and draw the drop line there. The two gaps beside the dragged block
     * would leave it where it is, so they get no line.
     */
    const track = () => {
        drag.gap = gapAt(drag.y);
        unmark();
        if (drag.gap === drag.from || drag.gap === drag.from + 1) {
            return;
        }
        const count = blocks.getBlocksCount();
        const before = drag.gap < count;
        drag.marked = blocks.getBlockByIndex(before ? drag.gap : count - 1).holder;
        drag.marked.classList.add(before ? CSS.before : CSS.after);
    };

    /**
     * Scroll while the pointer stays in the band at the scrolling area's edge, once per frame.
     */
    const scroll = () => {
        const box = drag.scroller === document.scrollingElement || drag.scroller === document.documentElement
            ? {top: 0, bottom: window.innerHeight}
            : drag.scroller.getBoundingClientRect();
        let delta = 0;
        if (drag.y < box.top + EDGE) {
            delta = -Math.ceil(STEP * Math.min(1, (box.top + EDGE - drag.y) / EDGE));
        } else if (drag.y > box.bottom - EDGE) {
            delta = Math.ceil(STEP * Math.min(1, (drag.y - box.bottom + EDGE) / EDGE));
        }
        if (delta) {
            const top = drag.scroller.scrollTop;
            drag.scroller.scrollTop = top + delta;
            if (drag.scroller.scrollTop !== top) {
                track();
            }
        }
        drag.frame = window.requestAnimationFrame(scroll);
    };

    /**
     * The press has moved far enough: close the tunes the press opened and start showing the drag.
     */
    const start = () => {
        drag.started = true;
        // The handle's mousedown opened the tunes of this block; they would stay open over the drag.
        if (blocks.getCurrentBlockIndex() !== -1) {
            editor.toolbar.toggleBlockSettings(false);
        }
        window.getSelection().removeAllRanges();
        holder.classList.add(CSS.dragging);
        blocks.getBlockByIndex(drag.from).holder.classList.add(CSS.source);
        drag.scroller = scrollingAncestor(holder);
        drag.frame = window.requestAnimationFrame(scroll);
    };

    /**
     * End the press or the drag, moving the block when asked to and when the drop changes its place.
     *
     * @param {boolean} drop Whether to move the block.
     */
    const finish = (drop) => {
        document.removeEventListener('pointermove', onMove);
        document.removeEventListener('pointerup', onUp);
        document.removeEventListener('pointercancel', onCancel);
        window.removeEventListener('keydown', onKey, true);
        const ended = drag;
        if (ended.started) {
            window.cancelAnimationFrame(ended.frame);
            unmark();
            holder.classList.remove(CSS.dragging);
            const source = blocks.getBlockByIndex(ended.from);
            if (source) {
                source.holder.classList.remove(CSS.source);
            }
        }
        drag = null;
        if (drop && ended.started && ended.gap !== ended.from && ended.gap !== ended.from + 1) {
            blocks.move(ended.gap > ended.from ? ended.gap - 1 : ended.gap, ended.from);
        }
    };

    /**
     * Follow the pointer.
     *
     * @param {PointerEvent} e The event.
     */
    const onMove = (e) => {
        if (e.pointerId !== drag.pointerid) {
            return;
        }
        drag.y = e.clientY;
        if (!drag.started) {
            if (Math.abs(e.clientX - drag.x) < THRESHOLD && Math.abs(e.clientY - drag.startY) < THRESHOLD) {
                return;
            }
            start();
        }
        track();
    };

    /**
     * Drop.
     *
     * @param {PointerEvent} e The event.
     */
    const onUp = (e) => {
        if (e.pointerId === drag.pointerid) {
            drag.y = e.clientY;
            if (drag.started) {
                track();
            }
            finish(true);
        }
    };

    /**
     * The browser took the pointer over, for a scroll or a gesture.
     *
     * @param {PointerEvent} e The event.
     */
    const onCancel = (e) => {
        if (e.pointerId === drag.pointerid) {
            finish(false);
        }
    };

    /**
     * Escape cancels the drag. It is kept from the modal, which Escape would close.
     *
     * @param {KeyboardEvent} e The event.
     */
    const onKey = (e) => {
        if (e.key === 'Escape' && drag.started) {
            e.preventDefault();
            e.stopPropagation();
            finish(false);
        }
    };

    holder.addEventListener('pointerdown', (e) => {
        if (drag || !e.isPrimary || e.button !== 0 || blocks.getBlocksCount() < 2) {
            return;
        }
        const handle = ownHandle(e.target);
        const from = handle ? blockBeside(handle) : -1;
        if (from < 0) {
            return;
        }
        drag = {pointerid: e.pointerId, from, x: e.clientX, startY: e.clientY, y: e.clientY, started: false, gap: from,
            marked: null, scroller: null, frame: 0};
        document.addEventListener('pointermove', onMove);
        document.addEventListener('pointerup', onUp);
        document.addEventListener('pointercancel', onCancel);
        window.addEventListener('keydown', onKey, true);
    });
};
