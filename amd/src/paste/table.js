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
 * A table of the clean HTML as Table blocks, inside the Table tool's and the server's limits. See
 * docs/PLAN-paste.md, D7.
 *
 * @module     local_ivblocks/paste/table
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

/** @type {number} Rows a table block keeps, as document::TABLE_MAX_ROWS. */
export const MAX_ROWS = 50;

/** @type {number} Columns a table block keeps, as document::TABLE_MAX_COLS. */
export const MAX_COLS = 12;

/**
 * The rows of a table, merged cells spread out: a cell's content stays in its first slot and the slots
 * it covered stay empty, because the Table tool has no merged cells.
 *
 * @param {HTMLTableElement} table The table.
 * @param {Function} cellHtml (cell) => inline HTML of the cell.
 * @returns {{rows: string[][], headings: boolean[]}} headings: per row, whether every cell is a `th` or
 *     the row is in the `thead`.
 */
const grid = (table, cellHtml) => {
    const rows = [];
    const headings = [];
    const taken = [];
    // The table's own rows (thead, tbody, tfoot in order), never a nested table's.
    Array.from(table.rows).forEach((tr, r) => {
        rows[r] = rows[r] || [];
        taken[r] = taken[r] || [];
        headings[r] = tr.parentElement.localName === 'thead'
            || (tr.cells.length > 0 && Array.from(tr.cells).every((cell) => cell.localName === 'th'));
        let c = 0;
        Array.from(tr.cells).forEach((cell) => {
            while (taken[r][c]) {
                c++;
            }
            const rowspan = Math.max(1, Math.min(parseInt(cell.getAttribute('rowspan'), 10) || 1, table.rows.length - r));
            const colspan = Math.max(1, Math.min(parseInt(cell.getAttribute('colspan'), 10) || 1, 1000));
            const html = cellHtml(cell);
            for (let i = 0; i < rowspan; i++) {
                rows[r + i] = rows[r + i] || [];
                taken[r + i] = taken[r + i] || [];
                for (let j = 0; j < colspan; j++) {
                    taken[r + i][c + j] = true;
                    rows[r + i][c + j] = i === 0 && j === 0 ? html : '';
                }
            }
            c += colspan;
        });
    });
    const width = Math.max(0, ...rows.map((row) => row.length));
    return {rows: rows.map((row) => Array.from({length: width}, (v, i) => row[i] || '')), headings};
};

/**
 * Rows without their empty edges: fully empty rows above and below, fully empty columns left and right.
 *
 * @param {string[][]} rows Rows of equal width.
 * @param {boolean[]} headings Per row, whether the table marks it as headings.
 * @returns {{rows: string[][], headings: boolean[]}}
 */
const trimEdges = (rows, headings) => {
    const empty = (cells) => cells.every((cell) => cell === '');
    let top = 0;
    let bottom = rows.length;
    while (bottom > top && empty(rows[bottom - 1])) {
        bottom--;
    }
    while (top < bottom && empty(rows[top])) {
        top++;
    }
    const kept = rows.slice(top, bottom);
    const column = (index) => kept.map((row) => row[index]);
    let right = kept.length ? kept[0].length : 0;
    while (right > 0 && empty(column(right - 1))) {
        right--;
    }
    let left = 0;
    while (left < right && empty(column(left))) {
        left++;
    }
    return {rows: kept.map((row) => row.slice(left, right)), headings: headings.slice(top, bottom)};
};

/**
 * Table blocks of rows, MAX_ROWS each; with a heading row, each block repeats it.
 *
 * @param {string[][]} rows The rows, the heading row first when there is one.
 * @param {boolean} withHeadings Whether the first row is the heading row.
 * @returns {Object[]}
 */
const splitRows = (rows, withHeadings) => {
    const chunk = withHeadings ? MAX_ROWS - 1 : MAX_ROWS;
    const body = withHeadings ? rows.slice(1) : rows;
    const blocks = [];
    for (let start = 0; start < body.length; start += chunk) {
        const content = body.slice(start, start + chunk);
        blocks.push({
            type: 'table',
            data: {withHeadings, stretched: false, content: withHeadings ? [rows[0].slice()].concat(content) : content},
        });
    }
    return blocks;
};

/**
 * Table blocks from a table element: merged cells spread out, empty edge rows and columns dropped,
 * columns over MAX_COLS left out and rows over MAX_ROWS split into further tables, each repeating the
 * heading row.
 *
 * A one-cell table (a single Excel cell) is not a table: it comes back as a paragraph.
 *
 * @param {HTMLTableElement} table The table.
 * @param {Function} cellHtml (cell) => inline HTML of the cell.
 * @param {Object} notices Counters: columnsDropped and tablesSplit are raised here.
 * @returns {Object[]} Blocks.
 */
export const tableBlocks = (table, cellHtml, notices) => {
    const spread = grid(table, cellHtml);
    let {rows, headings} = trimEdges(spread.rows, spread.headings);
    const width = rows.length ? rows[0].length : 0;
    if (!width) {
        return [];
    }
    if (rows.length === 1 && width === 1) {
        return [{type: 'paragraph', data: {text: rows[0][0]}}];
    }
    if (width > MAX_COLS) {
        notices.columnsDropped = Math.max(notices.columnsDropped, width - MAX_COLS);
        rows = rows.map((row) => row.slice(0, MAX_COLS));
    }
    // The clean HTML marks the heading row (local_ivblocks/paste/office decides it).
    const withHeadings = rows.length > 1 && headings[0];
    const blocks = splitRows(rows, withHeadings);
    if (blocks.length > 1) {
        notices.tablesSplit++;
    }
    return blocks;
};
