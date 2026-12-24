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
 * Entrance animations on the learner's page (PLAN-v5, D11): a block the server drew with `local-ivblocks-anim` plays its
 * animation once, when it first enters the viewport.
 *
 * The page hides nothing by itself. This module arms a content root (`local-ivblocks-anim-armed`), and only under that
 * class does styles.css hold an animated block in its start state, until the block gets `local-ivblocks-anim-in`. So
 * without JavaScript, with a module that fails to load, or for a reader who asked for reduced motion, every block is
 * simply there. It imports nothing: fbmain.js loads it only when the content holds an animated block.
 *
 * @module     local_ivblocks/animate
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

/** @type {string} The class of a block the server drew with an entrance animation. */
const ANIMATED = 'local-ivblocks-anim';

/** @type {string} The class of a content root whose animated blocks wait to enter the viewport. */
const ARMED = 'local-ivblocks-anim-armed';

/** @type {string} The class of a block that has entered the viewport: it plays its animation and stays shown. */
const SHOWN = 'local-ivblocks-anim-in';

/** @type {number} How much of a block shows before it plays (PLAN-v5, D11), of what can show of it at once. */
const THRESHOLD = 0.15;

/**
 * The elements a block scrolls or is clipped in, nearest first.
 *
 * @param {HTMLElement} block The block.
 * @returns {HTMLElement[]}
 */
const clippersOf = (block) => {
    const clippers = [];
    for (let element = block.parentElement; element; element = element.parentElement) {
        if (/auto|scroll|hidden|clip/.test(window.getComputedStyle(element).overflowY)) {
            clippers.push(element);
        }
    }
    return clippers;
};

/**
 * The share of a block that has to show before it plays: THRESHOLD of the block, or of the room it shows in when the
 * block is taller. The page's player scrolls its content in a box of its own, so a block several boxes tall never has
 * THRESHOLD of its own area in view, and would stay hidden for good.
 *
 * @param {HTMLElement} block The block.
 * @param {HTMLElement[]} clippers What clippersOf() returned.
 * @returns {number}
 */
const thresholdOf = (block, clippers) => {
    // A clipper not laid out yet has no height, and says nothing.
    const room = Math.min(...clippers.map((element) => element.clientHeight).filter((height) => height > 0),
        window.innerHeight);
    const height = block.offsetHeight;
    return height > room && room > 0 ? THRESHOLD * room / height : THRESHOLD;
};

/**
 * Show a block when it first enters the viewport. A threshold is fixed for the life of an observer, so the block is
 * watched again whenever its size or its room changes the share it needs: its images load, the screen turns.
 *
 * @param {HTMLElement} block The block.
 */
const showOnEntry = (block) => {
    const clippers = clippersOf(block);
    let observer = null;
    let threshold = null;
    const stop = () => {
        observer.disconnect();
        window.removeEventListener('resize', watch);
        if (sizes) {
            sizes.disconnect();
        }
    };
    const watch = () => {
        const needed = thresholdOf(block, clippers);
        if (needed === threshold) {
            return;
        }
        threshold = needed;
        if (observer) {
            observer.disconnect();
        }
        observer = new window.IntersectionObserver((entries) => {
            if (entries.some((entry) => entry.isIntersecting)) {
                block.classList.add(SHOWN);
                stop();
            }
        }, {threshold});
        observer.observe(block);
    };
    const sizes = typeof window.ResizeObserver === 'function' ? new window.ResizeObserver(watch) : null;
    watch();
    window.addEventListener('resize', watch);
    if (sizes) {
        [block, ...clippers].forEach((element) => sizes.observe(element));
    }
};

/**
 * Arm a content root: watch each animated block in it, and show it when it first enters the viewport.
 *
 * It does nothing under `prefers-reduced-motion: reduce` or without IntersectionObserver, and nothing on a root it armed
 * already (flexbook may run its post-render step again over the same content). A block already in view when the root is
 * armed plays at once, since an observer reports every target once when it starts watching it.
 *
 * @param {HTMLElement} root The `.local-ivblocks-content` element.
 * @returns {boolean} Whether the root was armed now.
 */
export const init = (root) => {
    if (!root || root.classList.contains(ARMED)) {
        return false;
    }
    // Checked before the root is armed: the armed class is what hides a block.
    const reduced = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced || typeof window.IntersectionObserver !== 'function') {
        return false;
    }
    const blocks = [...root.querySelectorAll(`.${ANIMATED}`)];
    if (!blocks.length) {
        return false;
    }
    root.classList.add(ARMED);
    blocks.forEach(showOnEntry);
    return true;
};
