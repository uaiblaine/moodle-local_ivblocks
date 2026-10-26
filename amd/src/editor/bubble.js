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
 * The toolbar over selected text (@tiptap/extension-bubble-menu), and the link popover it opens.
 *
 * The toolbar follows the ARIA toolbar pattern: one tab stop, arrows between its controls, every button named
 * and with aria-pressed. Alt+F10 reaches it from the text and Escape goes back (editor/toolbar.js). It does not
 * show in a container's title, which holds plain text.
 *
 * @module     local_ivblocks/editor/bubble
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import {BubbleMenu, Extension, TextSelection} from 'local_ivblocks/libraries/tiptap';
import {TURN_INTO, canTurnInto, isKind, linkHref, placeOf, turnInto} from 'local_ivblocks/editor/commands';
import {iconButton, menuButton, popover, rovingToolbar, setDisabled} from 'local_ivblocks/editor/ui';
import {formulaTransaction} from 'local_ivblocks/editor/math';

/** @type {Object} The icon of each kind of "turn into", as the "/" menu shows it. */
const KIND_ICONS = {paragraph: 'text', heading2: 'heading2', heading3: 'heading3', heading4: 'heading4',
    bulletList: 'bulletList', orderedList: 'orderedList', quote: 'quote'};

/**
 * A reference for a floating part: the rectangle of a range of the document, read again on every placement.
 *
 * @param {Object} view The editor view.
 * @param {number} from The range's start.
 * @param {number} to The range's end.
 * @returns {Object} A Floating UI virtual element.
 */
export const rangeReference = (view, from, to) => ({
    getBoundingClientRect: () => {
        const size = view.state.doc.content.size;
        const start = view.coordsAtPos(Math.min(from, size));
        const end = view.coordsAtPos(Math.min(to, size));
        const left = Math.min(start.left, end.left);
        const top = Math.min(start.top, end.top);
        const right = Math.max(start.right, end.right);
        const bottom = Math.max(start.bottom, end.bottom);
        return {x: left, y: top, left, top, right, bottom, width: right - left, height: bottom - top};
    },
    contextElement: view.dom,
});

/**
 * Edit the link at the selection in a popover: add one to the selected text, or change or remove the one the
 * caret is in. The target is checked with the server's rule (commands.js linkHref()) before it is applied.
 *
 * @param {Object} editor The editor.
 * @param {HTMLElement} host The editor's holder.
 * @param {Object} strings The tool config's `link` section.
 * @returns {Promise<boolean>} Whether the document changed.
 */
export const editLink = (editor, host, strings) => {
    if (placeOf(editor.state.selection.$from).inTitle) {
        return Promise.resolve(false);
    }
    const current = editor.getAttributes('link').href || '';
    if (current) {
        editor.chain().extendMarkRange('link').run();
    }
    const {from, to, empty} = editor.state.selection;
    return popover(host, rangeReference(editor.view, from, to), {
        title: current ? strings.edit : strings.add,
        label: strings.url,
        value: current,
        ok: strings.ok,
        cancel: strings.cancel,
        remove: current ? strings.remove : '',
        validate: (value) => (linkHref(value) === null ? strings.invalid : null),
    }).then((result) => {
        const chain = editor.chain().focus().setTextSelection({from, to});
        if (!result) {
            chain.run();
            return false;
        }
        if (result.remove) {
            return chain.extendMarkRange('link').unsetLink().run();
        }
        const href = linkHref(result.value);
        if (empty) {
            return chain.insertContent({type: 'text', text: href, marks: [{type: 'link', attrs: {href}}]}).run();
        }
        return chain.extendMarkRange('link').setLink({href}).run();
    });
};

/**
 * A separator between groups of a toolbar.
 *
 * @returns {HTMLElement}
 */
export const separator = () => {
    const element = document.createElement('span');
    element.className = 'local-ivblocks-ed-separator';
    element.setAttribute('role', 'separator');
    element.setAttribute('aria-orientation', 'vertical');
    return element;
};

/**
 * Whether the selection toolbar shows: text is selected, outside a title, and the editor or the toolbar has the
 * focus.
 *
 * @param {Object} editor The editor.
 * @param {HTMLElement} element The toolbar.
 * @returns {boolean}
 */
export const showsOverText = (editor, element) => {
    const {state, view} = editor;
    const {selection} = state;
    if (!editor.isEditable || selection.empty || !(selection instanceof TextSelection)) {
        return false;
    }
    if (!(view.hasFocus() || element.contains(document.activeElement))) {
        return false;
    }
    if (placeOf(selection.$from).inTitle || placeOf(selection.$to).inTitle) {
        return false;
    }
    return state.doc.textBetween(selection.from, selection.to).length > 0;
};

/**
 * The selection toolbar: marks, highlight, text colour, link, formula, subscript and superscript, alignment and "turn
 * into". It stays in one row; what does not fit (sub- and superscript, alignment) goes to a "More" menu.
 *
 * "Formula" turns the selected text into an inline formula whose TeX is that text (editor/math.js
 * formulaTransaction()): only within one textblock, over text alone, and within the server's cap.
 *
 * @param {Function} editorOf Returns the editor, which exists only after the extension is made.
 * @param {HTMLElement} host The editor's holder, where the link popover goes.
 * @param {Object} strings The tool config.
 * @param {Object} caps limits.js capsOf(): the formula's mathLength.
 * @returns {Object} {element, extension, refresh, fit}.
 */
export const selectionToolbar = (editorOf, host, strings, caps = {}) => {
    const s = strings.selection || {};
    const element = document.createElement('div');
    element.className = 'local-ivblocks-ed-bubble local-ivblocks-ed-toolbar';
    element.setAttribute('role', 'toolbar');
    element.setAttribute('aria-label', s.label);
    const refreshers = [];
    const chain = () => editorOf().chain().focus();

    /**
     * A button that applies while it is pressed (a mark, an alignment).
     *
     * @param {string} label Its name.
     * @param {string} name Its icon.
     * @param {Function} run What it does.
     * @param {Function} active Whether it applies to the selection.
     * @param {Function} can Whether it can run there.
     * @returns {HTMLButtonElement}
     */
    const toggle = (label, name, run, active, can) => {
        const control = iconButton(label, name, run);
        refreshers.push(() => {
            control.setAttribute('aria-pressed', active() ? 'true' : 'false');
            setDisabled(control, !can());
        });
        return control;
    };
    const mark = (label, name, command, markName) => toggle(label, name, () => chain()[command]().run(),
        () => editorOf().isActive(markName), () => editorOf().can()[command]());
    const align = (label, name, value) => toggle(label, name, () => chain().setTextAlign(value).run(),
        () => editorOf().isActive({textAlign: value}), () => editorOf().can().setTextAlign(value));

    // Exactly document::HIGHLIGHT_COLOURS, from the tool config: the server drops any other colour.
    const highlight = menuButton(s.highlight, (strings.highlights || []).map((colour) => ({
        label: colour.label,
        run: () => chain().setHighlight({color: colour.color}).run(),
        active: () => editorOf().isActive('highlight', {color: colour.color}),
    })).concat([{label: s.highlightNone, run: () => chain().unsetHighlight().run()}]), {icon: 'highlight', boundary: host});
    refreshers.push(() => {
        highlight.refresh();
        highlight.toggle.setAttribute('aria-pressed', editorOf().isActive('highlight') ? 'true' : 'false');
        setDisabled(highlight.toggle, !editorOf().can().setHighlight());
    });

    // Exactly document::TEXT_COLOURS, from the tool config: the server drops any other name.
    const textColor = menuButton(s.textColor, (strings.textColours || []).map((colour) => ({
        label: colour.label,
        run: () => chain().setTextColor(colour.name).run(),
        active: () => editorOf().isActive('textColor', {color: colour.name}),
    })).concat([{label: s.textColorNone, run: () => chain().unsetTextColor().run()}]), {icon: 'textColor', boundary: host});
    refreshers.push(() => {
        textColor.refresh();
        textColor.toggle.setAttribute('aria-pressed', editorOf().isActive('textColor') ? 'true' : 'false');
        setDisabled(textColor.toggle, !editorOf().can().setTextColor('blue'));
    });

    const link = toggle(s.link, 'link', () => editLink(editorOf(), host, strings.link || {}),
        () => editorOf().isActive('link'), () => editorOf().can().setLink({href: 'https://example.org'}));

    const mathLength = caps.mathLength === undefined ? Infinity : caps.mathLength;
    const formula = iconButton(s.math, 'math', () => {
        const editor = editorOf();
        const tr = formulaTransaction(editor.state, mathLength);
        if (tr) {
            editor.view.dispatch(tr.scrollIntoView());
            editor.view.focus();
        }
    });
    refreshers.push(() => setDisabled(formula, formulaTransaction(editorOf().state, mathLength) === null));

    // The groups the toolbar gives up first when it does not fit in one row: sub- and superscript, alignment.
    const lowPriority = [];
    const low = (node) => {
        lowPriority.push(node);
        return node;
    };
    const moreItems = [
        ['subscript', s.subscript, 'toggleSubscript', 'subscript', 'subscript'],
        ['superscript', s.superscript, 'toggleSuperscript', 'superscript', 'superscript'],
    ].map(([name, label, command, markName]) => ({
        label, icon: name,
        run: () => chain()[command]().run(),
        active: () => editorOf().isActive(markName),
        enabled: () => editorOf().can()[command](),
    })).concat([['alignLeft', s.alignLeft, 'left'], ['alignCenter', s.alignCenter, 'center'],
        ['alignRight', s.alignRight, 'right'], ['alignJustify', s.alignJustify, 'justify']].map(([name, label, value]) => ({
        label, icon: name,
        run: () => chain().setTextAlign(value).run(),
        active: () => editorOf().isActive({textAlign: value}),
        enabled: () => editorOf().can().setTextAlign(value),
    })));
    // Its list stays inside the editor like the toolbar (the position options below): the button sits at the row's
    // end, and the list hanging from its left edge went past a narrow editor's right edge.
    const more = menuButton(s.more, moreItems, {icon: 'more', boundary: host});
    more.element.hidden = true;
    refreshers.push(() => more.refresh());

    const turn = menuButton(s.turnInto, TURN_INTO.map((kind) => ({
        label: (strings.slash || {})[kind],
        icon: KIND_ICONS[kind],
        run: () => turnInto(editorOf(), kind),
        active: () => isKind(editorOf(), kind),
        enabled: () => canTurnInto(editorOf(), kind),
    })), {className: 'btn btn-sm local-ivblocks-ed-text', boundary: host});
    refreshers.push(() => turn.refresh());

    element.append(
        mark(s.bold, 'bold', 'toggleBold', 'bold'),
        mark(s.italic, 'italic', 'toggleItalic', 'italic'),
        mark(s.underline, 'underline', 'toggleUnderline', 'underline'),
        mark(s.strike, 'strike', 'toggleStrike', 'strike'),
        mark(s.code, 'code', 'toggleCode', 'code'),
        highlight.element,
        textColor.element,
        link,
        formula,
        low(separator()),
        low(mark(s.subscript, 'subscript', 'toggleSubscript', 'subscript')),
        low(mark(s.superscript, 'superscript', 'toggleSuperscript', 'superscript')),
        low(separator()),
        low(align(s.alignLeft, 'alignLeft', 'left')),
        low(align(s.alignCenter, 'alignCenter', 'center')),
        low(align(s.alignRight, 'alignRight', 'right')),
        low(align(s.alignJustify, 'alignJustify', 'justify')),
        more.element,
        separator(),
        turn.element,
    );
    rovingToolbar(element);

    /**
     * Put the low-priority groups in the "More" menu, or back in the row.
     *
     * @param {boolean} collapsed Whether they go to the menu.
     */
    const collapse = (collapsed) => {
        lowPriority.forEach((node) => {
            node.hidden = collapsed;
        });
        more.element.hidden = !collapsed;
        if (collapsed && element.contains(document.activeElement) && document.activeElement.closest('[hidden]')) {
            more.toggle.focus();
        }
    };

    /**
     * Keep the toolbar in one row inside the editor: as wide as the editor at most, and when its controls do not
     * fit, the low-priority groups move to the "More" menu. Skipped while one of its menus is open, whose list
     * would count in the width. It runs while the menu is still hidden too: BubbleMenu hides with visibility,
     * which keeps the layout measurable, and the update that shows it comes after this refresh.
     */
    const fit = () => {
        if (element.querySelector('[aria-expanded="true"]')) {
            return;
        }
        // The shift middleware keeps 8px clear on each side (see the position options below).
        const width = host.clientWidth - 16;
        element.style.maxWidth = width > 0 ? `${width}px` : '';
        collapse(false);
        if (element.scrollWidth > element.clientWidth + 1) {
            collapse(true);
        }
    };
    if (typeof ResizeObserver !== 'undefined') {
        new ResizeObserver(fit).observe(host);
    }
    // Measured again whenever the toolbar itself changes size: BubbleMenu attaches it only when it shows, so the
    // refresh that runs before that sees no layout and no overflow. Its own collapse changes its width too; a
    // width fit() just produced is not measured again.
    let measured = -1;
    if (typeof ResizeObserver !== 'undefined') {
        new ResizeObserver(() => {
            const width = Math.round(element.getBoundingClientRect().width);
            if (width && width !== measured) {
                fit();
                measured = Math.round(element.getBoundingClientRect().width);
            }
        }).observe(element);
    }

    const extension = BubbleMenu.configure({
        element,
        pluginKey: 'ivSelectionMenu',
        shouldShow: ({editor}) => showsOverText(editor, element),
        // Both stay inside the editor's holder, so the row never goes past a narrow modal's edge.
        options: {placement: 'top-start', offset: 8, flip: {boundary: host}, shift: {padding: 8, boundary: host}},
    });
    return {
        element,
        extension,
        refresh: () => {
            refreshers.forEach((update) => update());
            fit();
        },
        fit,
    };
};

/**
 * Ctrl+K (Cmd+K on a Mac): the link popover from the keyboard, with or without the selection toolbar.
 *
 * @param {HTMLElement} host The editor's holder.
 * @param {Object} strings The tool config's `link` section.
 * @returns {Object} A Tiptap extension.
 */
export const linkKeys = (host, strings) => Extension.create({
    name: 'ivLinkKeys',
    addKeyboardShortcuts() {
        return {
            'Mod-k': ({editor}) => {
                editLink(editor, host, strings).catch(() => null);
                return true;
            },
        };
    },
});
