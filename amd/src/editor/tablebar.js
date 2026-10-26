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
 * The toolbar of a table, over it while the caret or a cell selection is in one: rows, columns, the header row,
 * merging and splitting cells, deleting the table.
 *
 * The server keeps at most document::TABLE_MAX_ROWS rows and TABLE_MAX_COLS columns; at either cap the button
 * that would pass it stays in the toolbar, unavailable, and says why. While text is selected the selection
 * toolbar shows instead, so the two never cover each other.
 *
 * @module     local_ivblocks/editor/tablebar
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import {BubbleMenu} from 'local_ivblocks/libraries/tiptap';
import {hasHeaderRow, tableAt, tableSize} from 'local_ivblocks/editor/commands';
import {iconButton, rovingToolbar, setDisabled} from 'local_ivblocks/editor/ui';
import {separator} from 'local_ivblocks/editor/bubble';

/**
 * Whether the table toolbar shows: the caret, or a selection of cells, is in a table, and the editor or the
 * toolbar has the focus.
 *
 * @param {Object} editor The editor.
 * @param {HTMLElement} element The toolbar.
 * @returns {boolean}
 */
export const showsOverTable = (editor, element) => {
    const {state, view} = editor;
    const {selection} = state;
    if (!editor.isEditable || !tableAt(state)) {
        return false;
    }
    if (!(view.hasFocus() || element.contains(document.activeElement))) {
        return false;
    }
    // A cell selection (prosemirror-tables' CellSelection, which the bundle does not export) has anchor cells.
    return selection.empty || '$anchorCell' in selection;
};

/**
 * The table toolbar.
 *
 * @param {Function} editorOf Returns the editor, which exists only after the extension is made.
 * @param {Object} strings The tool config's `table` section.
 * @param {Object} limits {tableRows, tableColumns}: the server's caps.
 * @returns {Object} {element, extension, refresh}.
 */
export const tableToolbar = (editorOf, strings, limits) => {
    const s = strings || {};
    const element = document.createElement('div');
    element.className = 'local-ivblocks-ed-tablebar local-ivblocks-ed-toolbar';
    element.setAttribute('role', 'toolbar');
    element.setAttribute('aria-label', s.label);
    const refreshers = [];

    /**
     * A table command's button, unavailable where the command cannot run or a cap is reached.
     *
     * @param {string} label Its name.
     * @param {string} name Its icon.
     * @param {string} command The editor command.
     * @param {Function} capped Returns the reason it is unavailable at a cap, or null.
     * @returns {HTMLButtonElement}
     */
    const action = (label, name, command, capped = () => null) => {
        const control = iconButton(label, name, () => editorOf().chain().focus()[command]().run());
        refreshers.push(() => {
            const reason = capped();
            setDisabled(control, reason !== null || !editorOf().can()[command]());
            control.title = reason || label;
            if (reason) {
                control.setAttribute('aria-description', reason);
            } else {
                control.removeAttribute('aria-description');
            }
        });
        return control;
    };
    const size = () => {
        const table = tableAt(editorOf().state);
        return table ? tableSize(table.node, limits) : {canAddRow: true, canAddColumn: true};
    };
    const rowCap = () => (size().canAddRow ? null : s.maxRows);
    const columnCap = () => (size().canAddColumn ? null : s.maxColumns);

    const header = iconButton(s.headerRow, 'headerRow', () => editorOf().chain().focus().toggleHeaderRow().run());
    refreshers.push(() => {
        const table = tableAt(editorOf().state);
        header.setAttribute('aria-pressed', table && hasHeaderRow(table.node) ? 'true' : 'false');
        setDisabled(header, !editorOf().can().toggleHeaderRow());
    });

    element.append(
        action(s.addRowAbove, 'rowAbove', 'addRowBefore', rowCap),
        action(s.addRowBelow, 'rowBelow', 'addRowAfter', rowCap),
        action(s.deleteRow, 'deleteRow', 'deleteRow'),
        separator(),
        action(s.addColumnLeft, 'columnLeft', 'addColumnBefore', columnCap),
        action(s.addColumnRight, 'columnRight', 'addColumnAfter', columnCap),
        action(s.deleteColumn, 'deleteColumn', 'deleteColumn'),
        separator(),
        header,
        action(s.merge, 'merge', 'mergeCells'),
        action(s.split, 'split', 'splitCell'),
        separator(),
        action(s.delete, 'trash', 'deleteTable'),
    );
    rovingToolbar(element);

    const extension = BubbleMenu.extend({name: 'ivTableMenu'}).configure({
        element,
        pluginKey: 'ivTableMenu',
        shouldShow: ({editor}) => showsOverTable(editor, element),
        // Over the table, not the caret: the toolbar stays put while the caret moves between cells.
        getReferencedVirtualElement: () => {
            const editor = editorOf();
            const table = editor ? tableAt(editor.state) : null;
            const dom = table ? editor.view.nodeDOM(table.pos) : null;
            return dom && dom.getBoundingClientRect ? {
                getBoundingClientRect: () => dom.getBoundingClientRect(),
                getClientRects: () => [dom.getBoundingClientRect()],
            } : null;
        },
        options: {placement: 'top-start', offset: 6, flip: {}, shift: {padding: 8}},
    });
    return {
        element,
        extension,
        refresh: () => refreshers.forEach((update) => update()),
    };
};
