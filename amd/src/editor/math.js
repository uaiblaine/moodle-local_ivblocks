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
 * Formulas in the editor (docs/PLAN-v4.md, D5): the views of `inlineMath` and `blockMath`, the popover that edits
 * their TeX, the typing rules, and what the teacher is told about the learner's page.
 *
 * The document stores TeX only; the learner's page draws it with Moodle's MathJax filter, and no library comes with
 * the editor. The preview asks the page's own MathJax through the `typesetMath(container)` option of
 * local_ivblocks/fbmain (core_filters/events), and waits up to WATCH milliseconds for MathJax's output to appear: on
 * 4.5 before MathJax is on the page, or where nothing answers, the TeX stays on show as a source chip whose title
 * says it is not previewed. With the filter off in the activity (the tool config's `math.filter`, read when the form
 * opens) nothing is typeset, every formula carries a warning outline and the warning as its title, the popover says
 * so, and the first formula inserted while the editor is open raises one toast.
 *
 * Framework-free and without core imports, like every editor module: the strings, the flag, the typesetting and the
 * toast come in as options.
 *
 * @module     local_ivblocks/editor/math
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import {Extension, Fragment, InputRule, NodeSelection, TextSelection} from 'local_ivblocks/libraries/tiptap';
import {button, floatAt, labelled, stopKey} from 'local_ivblocks/editor/ui';

/** @type {string[]} The formula nodes. */
export const MATH_NODES = ['inlineMath', 'blockMath'];

/** @type {number} How long a preview waits for MathJax's output before it shows the source, in milliseconds. */
export const WATCH = 2000;

/** @type {number} How long the popover waits after a keystroke before it previews again, in milliseconds. */
const DEBOUNCE = 300;

/** @type {string} What MathJax leaves once it has typeset: mjx-container (3 and 4), .MathJax and .MathJax_CHTML (2). */
const RENDERED = 'mjx-container, .MathJax, .MathJax_CHTML';

/**
 * @type {RegExp} `$…$` and a space, by Pandoc's rule so prices stay text: the opening `$` is not after a backslash or
 *     another `$`, the TeX neither starts nor ends with whitespace, and the closing `$` is followed by the space (so
 *     by no digit). "costs $5 and $10 " never matches: the TeX would end with a space.
 */
export const INLINE_RULE = /(^|[^\\$])\$((?:\\[^\n]|[^\\$\s￼])(?:(?:\\[^\n]|[^\\$￼])*?(?:\\[^\n]|[^\\$\s￼]))?)\$ $/;

/** @type {number} A counter for the ids of the popover's elements, unique in the page. */
let serial = 0;

/** @type {Function|null} Closes the popover on show, so a second one replaces it. */
let closeOpen = null;

/**
 * TeX between the delimiters the learner's page writes (document::inline_html(), node.mustache).
 *
 * @param {string} latex The TeX.
 * @param {boolean} block Whether it is a block formula.
 * @returns {string}
 */
export const delimited = (latex, block) => (block ? `\\[ ${latex} \\]` : `\\( ${latex} \\)`);

/**
 * Typeset TeX into a target through the page's MathJax filter, and say whether its output appeared.
 *
 * The TeX goes into a `.filter_mathjaxloader_equation` inside a container, and the container is what typesetMath()
 * hands to core_filters/events: the filter's handler looks for the equation inside the nodes it is given. done(true)
 * runs when MathJax's output appears, done(false) when it has not after WATCH milliseconds; output arriving later
 * still calls done(true), until the returned function stops the watch. A target not yet in the page is typeset on
 * the next frame.
 *
 * @param {HTMLElement} target Where the container goes; its content is replaced.
 * @param {string} latex The TeX.
 * @param {boolean} block Whether it is a block formula.
 * @param {Function} typesetMath (container) => void, the fbmain option.
 * @param {Function} done (rendered) => void.
 * @returns {Function} Stops watching.
 */
export const typeset = (target, latex, block, typesetMath, done) => {
    const container = document.createElement(block ? 'div' : 'span');
    container.className = 'local-ivblocks-ed-mathout';
    const equation = document.createElement('span');
    equation.className = 'filter_mathjaxloader_equation';
    equation.textContent = delimited(latex, block);
    container.append(equation);
    target.replaceChildren(container);
    let stopped = false;
    let shown = false;
    const found = () => container.querySelector(RENDERED) !== null;
    const report = (rendered) => {
        if (!stopped && rendered !== shown) {
            shown = rendered;
            done(rendered);
        }
    };
    const observer = typeof MutationObserver === 'undefined' ? null : new MutationObserver(() => {
        if (found()) {
            report(true);
        }
    });
    if (observer) {
        observer.observe(container, {childList: true, subtree: true});
    }
    const timer = setTimeout(() => {
        if (!found()) {
            done(false);
        }
    }, WATCH);
    const start = () => {
        if (stopped) {
            return;
        }
        try {
            typesetMath(container);
        } catch (e) {
            // A filter that fails leaves the source on show, as one that never answers does.
        }
        report(found());
    };
    // A node view is made before ProseMirror puts it in the page, and MathJax typesets what is in the page.
    if (container.isConnected) {
        start();
    } else {
        window.requestAnimationFrame(start);
    }
    return () => {
        stopped = true;
        clearTimeout(timer);
        if (observer) {
            observer.disconnect();
        }
    };
};

/**
 * Show a formula's TeX in a view: the source, and the typeset output once it appears.
 *
 * A node view says why there is no preview in its title; the popover says it in a note.
 *
 * @param {Object} ctx The formula context (mathSupport()).
 * @param {Object} parts {dom: the node view's element, whose title says why, or null; source: the TeX source, or
 *     null; output: where the typeset output goes; note: the element that shows the "not previewed" text, or null}.
 * @param {string} latex The TeX.
 * @param {boolean} block Whether it is a block formula.
 * @returns {Function} Stops the preview's watch.
 */
const preview = (ctx, parts, latex, block) => {
    const s = ctx.strings;
    const {dom, source, output, note} = parts;
    const show = (rendered, why) => {
        if (source) {
            source.hidden = rendered;
        }
        output.classList.toggle('local-ivblocks-ed-pending', !rendered);
        output.setAttribute('aria-hidden', rendered ? 'false' : 'true');
        if (dom) {
            dom.title = why;
        }
        if (note) {
            note.hidden = rendered || why === '';
        }
    };
    output.replaceChildren();
    if (!ctx.filter) {
        // The page will not draw it: never typeset, and say why instead.
        show(false, s.filterOff || '');
        return () => null;
    }
    if (!ctx.typesetMath || latex === '') {
        show(false, latex === '' ? '' : s.noPreview || '');
        return () => null;
    }
    show(false, '');
    return typeset(output, latex, block, ctx.typesetMath, (rendered) => show(rendered, rendered ? '' : s.noPreview || ''));
};

/**
 * The node view of a formula: a chip that is not editable, its TeX in a monospace source until MathJax's output
 * replaces it. A click, or Enter on the selected node, opens the popover.
 *
 * @param {boolean} block Whether it is the block formula.
 * @param {Object} ctx The formula context (mathSupport()).
 * @returns {Function} The node view constructor Tiptap's addNodeView() returns.
 */
const mathView = (block, ctx) => ({node, getPos, editor}) => {
    const tag = block ? 'div' : 'span';
    const dom = document.createElement(tag);
    dom.className = `local-ivblocks-ed-math local-ivblocks-ed-math${block ? 'block' : 'inline'}`;
    dom.classList.toggle('local-ivblocks-ed-mathoff', !ctx.filter);
    dom.contentEditable = 'false';
    const source = document.createElement(tag);
    source.className = 'local-ivblocks-ed-mathsource';
    const output = document.createElement(tag);
    output.className = 'local-ivblocks-ed-mathrender';
    dom.append(source, output);
    let stop = () => null;
    let latex = null;
    const draw = (value) => {
        if (value === latex) {
            return;
        }
        latex = value;
        stop();
        source.textContent = value || (block ? ctx.strings.block : ctx.strings.inline) || '';
        source.classList.toggle('local-ivblocks-ed-mathempty', !value);
        stop = preview(ctx, {dom, source, output}, value, block);
    };
    draw(node.attrs.latex || '');
    dom.addEventListener('click', (e) => {
        if (editor.isEditable) {
            e.preventDefault();
            ctx.open(editor, getPos());
        }
    });
    return {
        dom,
        update: (updated) => {
            if (updated.type !== node.type) {
                return false;
            }
            draw(updated.attrs.latex || '');
            return true;
        },
        ignoreMutation: () => true,
        destroy: () => stop(),
    };
};

/**
 * Remove a formula. A block formula that is its holder's only block becomes an empty paragraph, which the holder needs.
 *
 * @param {Object} editor The editor.
 * @param {number} pos The formula's position.
 */
const removeMath = (editor, pos) => {
    const {state, view} = editor;
    const node = state.doc.nodeAt(pos);
    if (!node || !MATH_NODES.includes(node.type.name)) {
        return;
    }
    const $pos = state.doc.resolve(pos);
    const tr = node.isBlock && $pos.parent.childCount === 1
        ? state.tr.replaceWith(pos, pos + node.nodeSize, state.schema.nodes.paragraph.create())
        : state.tr.delete(pos, pos + node.nodeSize);
    tr.setSelection(TextSelection.near(tr.doc.resolve(Math.min(pos, tr.doc.content.size))));
    view.dispatch(tr.scrollIntoView());
    view.focus();
};

/**
 * What a floating part sits beside: the formula's element, or the position's rectangle when it has none.
 *
 * @param {Object} view The editor view.
 * @param {number} pos The formula's position.
 * @returns {Object} An element or a Floating UI virtual element.
 */
const referenceAt = (view, pos) => view.nodeDOM(pos) || {
    getBoundingClientRect: () => {
        const box = view.coordsAtPos(pos);
        return {x: box.left, y: box.top, left: box.left, top: box.top, right: box.right, bottom: box.bottom,
            width: box.right - box.left, height: box.bottom - box.top};
    },
    contextElement: view.dom,
};

/**
 * The popover's notes about the learner's page: the warning with the filter off (and the link to the filter settings
 * for a teacher who may change them), or the preview with it on.
 *
 * @param {Object} ctx The formula context.
 * @returns {Object} {warning: the element or null, previewBox: the element or null, output, note}.
 */
const popoverNotes = (ctx) => {
    const s = ctx.strings;
    if (!ctx.filter) {
        const warning = document.createElement('div');
        warning.className = 'local-ivblocks-ed-mathwarning';
        const text = document.createElement('p');
        text.textContent = s.filterOff || '';
        warning.append(text);
        if (ctx.filterSettings) {
            // A new tab: following the link in the modal's page would leave the form and its unsaved edits.
            const link = document.createElement('a');
            link.href = ctx.filterSettings;
            link.target = '_blank';
            link.rel = 'noopener';
            link.textContent = s.settings || '';
            warning.append(link);
        }
        return {warning, previewBox: null, output: null, note: null};
    }
    const previewBox = document.createElement('div');
    previewBox.className = 'local-ivblocks-ed-mathpreview';
    const name = document.createElement('div');
    name.className = 'local-ivblocks-ed-mathpreviewname';
    name.textContent = s.preview || '';
    const output = document.createElement('div');
    output.className = 'local-ivblocks-ed-mathrender';
    const note = document.createElement('div');
    note.className = 'local-ivblocks-ed-mathnote';
    note.textContent = s.noPreview || '';
    previewBox.append(name, output, note);
    return {warning: null, previewBox, output, note};
};

/**
 * Open the formula popover on a formula: its TeX in a text area, the help line under it, the filter's warning or the
 * live preview, OK and Cancel. OK stores the TeX, or removes the formula when it is empty; Cancel, Escape (which never
 * reaches the modal) or the focus leaving keep the TeX, and remove a formula that has none yet (one just inserted).
 *
 * @param {Object} editor The editor.
 * @param {number} pos The formula's position.
 * @param {Object} ctx The formula context (mathSupport()).
 * @returns {Object|null} {element, close}, or null when no formula is there.
 */
export const openMath = (editor, pos, ctx) => {
    const node = typeof pos === 'number' ? editor.state.doc.nodeAt(pos) : null;
    if (!node || !MATH_NODES.includes(node.type.name) || !editor.isEditable) {
        return null;
    }
    if (closeOpen) {
        closeOpen();
    }
    const s = ctx.strings;
    const block = node.type.name === 'blockMath';
    let at = pos;
    const follow = ({transaction}) => {
        at = transaction.mapping.map(at);
    };
    editor.on('transaction', follow);

    const box = document.createElement('div');
    box.className = 'local-ivblocks-ed-popover local-ivblocks-ed-mathdialog local-ivblocks-ed-floating';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', block ? s.block : s.inline);
    const title = document.createElement('div');
    title.className = 'local-ivblocks-ed-dialogtitle';
    title.textContent = block ? s.block : s.inline;
    const area = document.createElement('textarea');
    area.className = 'form-control form-control-sm local-ivblocks-ed-mathtex';
    area.rows = block ? 4 : 2;
    area.spellcheck = false;
    area.setAttribute('autocapitalize', 'off');
    area.value = node.attrs.latex || '';
    // The server's cap (document::MATH_MAX), never a number of its own.
    if (Number.isFinite(ctx.caps.mathLength)) {
        area.maxLength = ctx.caps.mathLength;
    }
    const help = document.createElement('div');
    help.className = 'local-ivblocks-ed-mathhelp';
    help.id = `local-ivblocks-ed-mathhelp-${++serial}`;
    help.textContent = s.help || '';
    const error = document.createElement('div');
    error.className = 'local-ivblocks-ed-error';
    error.id = `local-ivblocks-ed-matherror-${serial}`;
    error.setAttribute('aria-live', 'polite');
    area.setAttribute('aria-describedby', `${help.id} ${error.id}`);
    const notes = popoverNotes(ctx);

    let stopPreview = () => null;
    let stopFloating = () => null;
    let timer = null;
    const refresh = () => {
        stopPreview();
        if (notes.previewBox) {
            stopPreview = preview(ctx, {dom: null, source: null, output: notes.output, note: notes.note}, area.value.trim(),
                block);
        }
    };
    const measure = () => {
        // The text area stops at the cap; at the cap, the author is told why.
        error.textContent = area.value.length >= ctx.caps.mathLength ? ctx.tooLong || '' : '';
    };

    let settled = false;
    let armed = false;
    const settle = (keep) => {
        if (settled) {
            return;
        }
        settled = true;
        closeOpen = null;
        clearTimeout(timer);
        stopPreview();
        stopFloating();
        editor.off('transaction', follow);
        document.removeEventListener('mousedown', outside, true);
        box.remove();
        const current = editor.state.doc.nodeAt(at);
        if (!current || !MATH_NODES.includes(current.type.name)) {
            return;
        }
        const latex = keep === null ? current.attrs.latex : keep;
        if (!latex) {
            removeMath(editor, at);
            return;
        }
        const tr = editor.state.tr;
        if (latex !== current.attrs.latex) {
            tr.setNodeMarkup(at, undefined, {...current.attrs, latex});
        }
        editor.view.dispatch(tr.setSelection(NodeSelection.create(tr.doc, at)));
        editor.view.focus();
    };
    const apply = () => {
        const value = area.value.trim();
        if (value.length > ctx.caps.mathLength) {
            measure();
            area.focus();
            return;
        }
        settle(value);
    };
    const outside = (e) => {
        if (!box.contains(e.target)) {
            settle(null);
        }
    };
    closeOpen = () => settle(null);

    area.addEventListener('input', () => {
        measure();
        clearTimeout(timer);
        timer = setTimeout(refresh, DEBOUNCE);
    });
    area.addEventListener('keydown', (e) => {
        // Enter applies an inline formula, which is one line; a block formula takes Ctrl+Enter (Cmd+Enter).
        if (e.key === 'Enter' && (!block || e.ctrlKey || e.metaKey)) {
            stopKey(e);
            apply();
        }
    });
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
    row.append(button(s.ok, apply, 'btn btn-sm btn-primary'), button(s.cancel, () => settle(null), 'btn btn-sm btn-secondary'));
    const areaLabel = labelled(s.tex, area);
    areaLabel.classList.add('local-ivblocks-ed-stacked');
    box.append(title, areaLabel, help, error, ...[notes.warning, notes.previewBox].filter(Boolean), row);
    ctx.host.append(box);
    document.addEventListener('mousedown', outside, true);
    stopFloating = floatAt(box, referenceAt(editor.view, pos));
    measure();
    refresh();
    area.focus();
    // Tiptap's focus command, which the "/" menu runs before its entry, focuses the editor on the next frame: the
    // text area takes the focus back then, and only from then does the focus leaving close the popover.
    window.requestAnimationFrame(() => {
        if (!settled && !box.contains(document.activeElement)) {
            area.focus();
        }
        armed = true;
    });
    return {element: box, close: () => settle(null)};
};

/**
 * How many formulas a document holds.
 *
 * @param {Object} doc The document.
 * @returns {number}
 */
export const countMath = (doc) => {
    let found = 0;
    doc.descendants((node) => {
        found += MATH_NODES.includes(node.type.name) ? 1 : 0;
        return true;
    });
    return found;
};

/**
 * The transaction that turns the selected text into an inline formula whose TeX is that text, the formula then
 * selected; null when the selection is empty, spans more than one textblock, holds anything but text, sits where a
 * formula cannot (a title), or is longer than the cap.
 *
 * @param {Object} state The editor state.
 * @param {number} cap The longest TeX (limits.js capsOf() mathLength).
 * @returns {Object|null}
 */
export const formulaTransaction = (state, cap) => {
    const {selection} = state;
    if (selection.empty || !(selection instanceof TextSelection) || !selection.$from.sameParent(selection.$to)) {
        return null;
    }
    const parent = selection.$from.parent;
    const type = state.schema.nodes.inlineMath;
    if (!parent.isTextblock || !parent.type.contentMatch.matchType(type)) {
        return null;
    }
    let other = false;
    parent.nodesBetween(selection.$from.parentOffset, selection.$to.parentOffset, (node) => {
        other = other || !node.isText;
    });
    const latex = state.doc.textBetween(selection.from, selection.to).trim();
    if (other || latex === '' || latex.length > cap) {
        return null;
    }
    const tr = state.tr.replaceWith(selection.from, selection.to, type.create({latex}));
    return tr.setSelection(NodeSelection.create(tr.doc, selection.from));
};

/**
 * The typing rules: `$…$` and a space make an inline formula; `$$` typed on an empty paragraph makes a block formula
 * and opens its popover. Backspace straight after either gives the typed text back (Tiptap's undoInputRule, which
 * its keymap runs first on Backspace).
 *
 * @param {Object} editor The editor.
 * @param {Object} ctx The formula context.
 * @returns {Array} Input rules.
 */
const inputRules = (editor, ctx) => [
    new InputRule({
        find: INLINE_RULE,
        handler: ({state, range, match}) => {
            const latex = match[2];
            const start = range.from + match[1].length;
            const type = state.schema.nodes.inlineMath;
            if (latex.length > ctx.caps.mathLength || !state.doc.resolve(start).parent.type.contentMatch.matchType(type)) {
                return null;
            }
            state.tr.replaceWith(start, range.to, [type.create({latex}), state.schema.text(' ')]);
            return undefined;
        },
    }),
    new InputRule({
        find: /^\$\$$/,
        handler: ({state, range}) => {
            const $from = state.doc.resolve(range.from);
            const depth = $from.depth;
            // The match is the whole paragraph: Tiptap has put the typed `$` in it before the rule runs.
            if ($from.parent.type.name !== 'paragraph' || depth < 1 || range.from !== $from.start() || range.to !== $from.end()) {
                return null;
            }
            const node = state.schema.nodes.blockMath.create({latex: ''});
            const holder = $from.node(depth - 1);
            const index = $from.index(depth - 1);
            if (!holder.canReplace(index, index + 1, Fragment.from(node))) {
                return null;
            }
            const at = $from.before(depth);
            const content = [node];
            // A line after the formula when the paragraph was its holder's last block: the document's trailing line
            // would otherwise come in a transaction of its own, after which Backspace no longer undoes the rule.
            if (index === holder.childCount - 1) {
                content.push(state.schema.nodes.paragraph.create());
            }
            const tr = state.tr;
            tr.replaceWith(at, $from.after(depth), content);
            tr.setSelection(NodeSelection.create(tr.doc, at));
            // The popover opens once the rule's transaction is dispatched; Backspace before then undoes the rule, and
            // the popover finds no formula and does not open.
            Promise.resolve().then(() => ctx.open(editor, at)).catch(() => null);
            return undefined;
        },
    }),
];

/**
 * The formula extension: its typing rules, Enter on a selected formula, and the toast the first formula inserted
 * with the filter off raises.
 *
 * @param {Object} ctx The formula context.
 * @returns {Object} A Tiptap extension.
 */
const mathExtension = (ctx) => {
    let count = 0;
    let warned = false;
    return Extension.create({
        name: 'ivMath',
        // Ahead of the containers' Enter (nodes.js ContainerKeys).
        priority: 1001,
        addInputRules() {
            return inputRules(this.editor, ctx);
        },
        addKeyboardShortcuts() {
            return {
                Enter: ({editor}) => {
                    const {selection} = editor.state;
                    if (!(selection instanceof NodeSelection) || !MATH_NODES.includes(selection.node.type.name)) {
                        return false;
                    }
                    ctx.open(editor, selection.from);
                    return true;
                },
            };
        },
        onCreate() {
            count = ctx.filter ? 0 : countMath(this.editor.state.doc);
        },
        onUpdate() {
            if (ctx.filter || warned) {
                return;
            }
            const now = countMath(this.editor.state.doc);
            if (now > count && ctx.notify) {
                warned = true;
                ctx.notify(ctx.strings.filterOff || '');
            }
            count = now;
        },
    });
};

/**
 * Everything the editor needs for formulas, sharing one context.
 *
 * @param {Object} options {host: the editor's holder, where the popover goes; strings: the tool config's `math`
 *     section, with `filter` and `filterSettings`; caps: limits.js capsOf(); tooLong: the limits text of mathLength;
 *     typesetMath: (container) => void, or none where nothing can typeset; notify: (text) => void, a toast}.
 * @returns {Object} {views: node type => view constructor, extension, open: (editor, pos) => the popover or null}.
 */
export const mathSupport = (options) => {
    const strings = options.strings || {};
    const ctx = {
        host: options.host,
        strings,
        // Only an explicit false is the filter off: a config without the flag warns of nothing.
        filter: strings.filter !== false,
        filterSettings: typeof strings.filterSettings === 'string' && strings.filterSettings !== '' ? strings.filterSettings
            : null,
        caps: options.caps || {mathLength: Infinity},
        tooLong: options.tooLong || '',
        typesetMath: typeof options.typesetMath === 'function' ? options.typesetMath : null,
        notify: options.notify || null,
    };
    ctx.open = (editor, pos) => openMath(editor, pos, ctx);
    return {
        views: {inlineMath: mathView(false, ctx), blockMath: mathView(true, ctx)},
        extension: mathExtension(ctx),
        open: ctx.open,
    };
};
