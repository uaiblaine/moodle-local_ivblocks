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
 * Entrance animations in the editor (PLAN-v5, D11): the `animate` attribute of a block at the document's top level, the
 * marker an animated block shows, and the preview its choice plays.
 *
 * The attribute is a global one on every type that may sit at the top level (TOP_LEVEL_TYPES), stored as a name of
 * document::ANIMATIONS, or null for none. Only the top level keeps it: a block moved into a container loses it here at
 * once, as the server's normalise() would drop it at save (document::top_level_attrs()), and the grip's menu offers it
 * on top-level blocks only (editor/handles.js).
 *
 * @module     local_ivblocks/editor/entrance
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import {Extension, Plugin, PluginKey} from 'local_ivblocks/libraries/tiptap';
import {icon} from 'local_ivblocks/editor/icons';

/**
 * @type {string[]} The node types that may sit at the document's top level: document::BLOCK_TYPES, CONTAINER_TYPES and
 * TOC_TYPES. tests/local/schema_lockstep_test.php checks the schema puts the attribute on exactly these.
 */
export const TOP_LEVEL_TYPES = ['paragraph', 'heading', 'bulletList', 'orderedList', 'blockquote', 'horizontalRule', 'image',
    'embed', 'table', 'blockMath', 'button', 'gallery', 'file', 'audio', 'video', 'bookmark', 'callout', 'accordion', 'reveal',
    'flipcard', 'tableOfContents'];

/** @type {RegExp} The shape of an animation's name: lower-case words joined by hyphens. The server checks the list. */
const NAME = /^[a-z]+(-[a-z]+)*$/;

/** @type {number} The preview's length in milliseconds, the page's (styles.css, "Entrance animations"). */
const DURATION = 600;

/**
 * @type {Object} Animation => the keyframes of its preview: the start state styles.css holds an armed block in, then the
 * block as it rests.
 */
export const PREVIEW = {
    'fade': [{opacity: 0}, {opacity: 1}],
    'slide-up': [{opacity: 0, transform: 'translateY(24px)'}, {opacity: 1, transform: 'none'}],
    'slide-side': [{opacity: 0, transform: 'translateX(24px)'}, {opacity: 1, transform: 'none'}],
    'zoom': [{opacity: 0, transform: 'scale(0.96)'}, {opacity: 1, transform: 'none'}],
};

/**
 * An animation's name as the attribute keeps it: a name of the right shape, or null.
 *
 * @param {*} value A name, or anything else.
 * @returns {string|null}
 */
const nameOf = (value) => (typeof value === 'string' && NAME.test(value) ? value : null);

/**
 * The transaction that clears the attribute on every node below the top level, or null when none carries it.
 *
 * @param {Object} state The editor state.
 * @returns {Object|null}
 */
const nestedCleared = (state) => {
    let tr = null;
    state.doc.forEach((child, offset) => {
        child.descendants((node, pos) => {
            if (node.attrs.animate) {
                tr = tr || state.tr;
                tr.setNodeAttribute(offset + 1 + pos, 'animate', null);
            }
            // Text and inline nodes never carry it.
            return !node.isTextblock;
        });
    });
    return tr;
};

/**
 * The `animate` attribute, schema-bearing: editor/schema.js lists it, so the dump of tests/fixtures/schema.json carries it.
 * It travels as `data-iv-animate` in the editor's HTML (copy, paste, drag).
 *
 * @type {object}
 */
export const EntranceAttribute = Extension.create({
    name: 'ivEntrance',
    addGlobalAttributes() {
        return [{
            types: TOP_LEVEL_TYPES,
            attributes: {
                animate: {
                    'default': null,
                    parseHTML: (element) => nameOf(element.getAttribute('data-iv-animate')),
                    renderHTML: (attributes) => (nameOf(attributes.animate) ? {'data-iv-animate': attributes.animate} : {}),
                },
            },
        }];
    },
    addProseMirrorPlugins() {
        return [new Plugin({
            key: new PluginKey('ivEntranceTopLevel'),
            appendTransaction: (transactions, previous, state) => (transactions.some((tr) => tr.docChanged)
                ? nestedCleared(state) : null),
        })];
    },
});

/**
 * Whether the node at a position is a block of the document's own that takes an animation.
 *
 * @param {Object} doc The document.
 * @param {number} pos The block's position.
 * @returns {boolean}
 */
export const isTopLevel = (doc, pos) => {
    if (!Number.isInteger(pos) || pos < 0 || pos >= doc.content.size) {
        return false;
    }
    const node = doc.nodeAt(pos);
    return !!node && doc.resolve(pos).depth === 0 && TOP_LEVEL_TYPES.includes(node.type.name);
};

/**
 * The animation of the block at a position: its name, or null for none or for a block below the top level.
 *
 * @param {Object} doc The document.
 * @param {number} pos The block's position.
 * @returns {string|null}
 */
export const animationAt = (doc, pos) => (isTopLevel(doc, pos) ? nameOf(doc.nodeAt(pos).attrs.animate) : null);

/**
 * The transaction that sets a top-level block's animation, or clears it with null.
 *
 * @param {Object} state The editor state.
 * @param {number} pos The block's position.
 * @param {string|null} name A name, or null for none.
 * @returns {Object|null} The transaction, or null when the block is not at the top level or the name is not one.
 */
export const setAnimation = (state, pos, name) => {
    if (!isTopLevel(state.doc, pos) || (name !== null && nameOf(name) === null)) {
        return null;
    }
    return state.tr.setNodeAttribute(pos, 'animate', name);
};

/**
 * Whether the reader asked for reduced motion.
 *
 * @returns {boolean}
 */
const reducedMotion = () => typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Play a block's animation once, so the author sees the choice; nothing under reduced motion.
 *
 * It runs through the Web Animations API, which changes no attribute of the block's element: a class toggled on an
 * element ProseMirror renders itself (a paragraph, a heading) is a mutation its DOM observer reads back as an edit.
 *
 * @param {Object} view The editor view.
 * @param {number} pos The block's position.
 * @param {string} name The animation.
 * @returns {boolean} Whether it played.
 */
export const playPreview = (view, pos, name) => {
    const element = view.nodeDOM(pos);
    if (!PREVIEW[name] || reducedMotion() || !element || typeof element.animate !== 'function') {
        return false;
    }
    element.animate(PREVIEW[name], {duration: DURATION, easing: 'ease-out'});
    return true;
};

/**
 * The markers of the animated blocks: a badge at the top right corner of each top-level block that has an animation,
 * named by the animation. They sit in a layer beside the document, not in it, because most blocks are drawn by node views
 * that own their element; the layer is placed again after every change and when the document's size changes.
 *
 * @param {Object} strings The tool config: `animations`, the list of {name, label}.
 * @returns {object} A Tiptap extension.
 */
export const entranceMarks = (strings) => {
    const labels = {};
    (strings.animations || []).forEach((animation) => {
        labels[animation.name] = animation.label;
    });
    return Extension.create({
        name: 'ivEntranceMarks',
        addProseMirrorPlugins() {
            return [new Plugin({
                key: new PluginKey('ivEntranceMarks'),
                view: (view) => {
                    const layer = document.createElement('div');
                    layer.className = 'local-ivblocks-ed-animmarks';
                    let frame = 0;
                    const sync = () => {
                        frame = 0;
                        if (!layer.isConnected && view.dom.parentNode) {
                            view.dom.parentNode.append(layer);
                        }
                        const marks = [];
                        view.state.doc.forEach((node, offset) => {
                            const name = nameOf(node.attrs.animate);
                            if (name) {
                                marks.push({pos: offset, name});
                            }
                        });
                        while (layer.children.length > marks.length) {
                            layer.lastChild.remove();
                        }
                        const origin = layer.getBoundingClientRect().top;
                        marks.forEach(({pos, name}, index) => {
                            let badge = layer.children[index];
                            if (!badge) {
                                badge = document.createElement('span');
                                badge.className = 'local-ivblocks-ed-animmark';
                                badge.setAttribute('role', 'img');
                                badge.innerHTML = icon('animate');
                                layer.append(badge);
                            }
                            const label = labels[name] || name;
                            badge.setAttribute('aria-label', label);
                            badge.title = label;
                            badge.dataset.animate = name;
                            const element = view.nodeDOM(pos);
                            const top = element && element.getBoundingClientRect
                                ? element.getBoundingClientRect().top - origin : 0;
                            badge.style.top = `${Math.max(0, top)}px`;
                        });
                    };
                    const schedule = () => {
                        if (!frame) {
                            frame = window.requestAnimationFrame(sync);
                        }
                    };
                    const resize = typeof window.ResizeObserver === 'function' ? new window.ResizeObserver(schedule) : null;
                    if (resize) {
                        resize.observe(view.dom);
                    }
                    schedule();
                    return {
                        update: (updated, previous) => {
                            if (!updated.state.doc.eq(previous.doc)) {
                                schedule();
                            }
                        },
                        destroy: () => {
                            if (frame) {
                                window.cancelAnimationFrame(frame);
                            }
                            if (resize) {
                                resize.disconnect();
                            }
                            layer.remove();
                        },
                    };
                },
            })];
        },
    });
};
