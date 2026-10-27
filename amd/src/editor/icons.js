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
 * The editor's icons: small line drawings in the text colour, always beside a name that says the same
 * thing (the control's text or its aria-label), so every icon is hidden from assistive technology.
 *
 * @module     local_ivblocks/editor/icons
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

/** @type {Object} Icon name => the SVG's inner markup, on a 24 by 24 grid, stroked in currentColor. */
const PATHS = {
    text: '<path d="M5 6V4h14v2M12 4v16M9 20h6"/>',
    heading2: '<path d="M4 6v12M12 6v12M4 12h8"/><path d="M16 10a2 2 0 1 1 4 0c0 2-4 4-4 6h4"/>',
    heading3: '<path d="M4 6v12M12 6v12M4 12h8"/><path d="M16 9h4l-2 3a2 2 0 1 1-2 3"/>',
    heading4: '<path d="M4 6v12M12 6v12M4 12h8"/><path d="M19 18V9l-4 6h5"/>',
    bulletList: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/>'
        + '<circle cx="4.5" cy="18" r="1"/>',
    orderedList: '<path d="M10 6h10M10 12h10M10 18h10M4 4h1v4M4 8h2M4 14a1 1 0 0 1 2 0c0 1-2 2-2 3h2"/>',
    quote: '<path d="M6 17c-1.5 0-2-1-2-3 0-4 2-6 5-7M15 17c-1.5 0-2-1-2-3 0-4 2-6 5-7"/>',
    divider: '<path d="M3 12h18M8 6h8M8 18h8"/>',
    toc: '<path d="M4 6h2M10 6h10M7 12h2M13 12h7M7 18h2M13 18h7"/>',
    math: '<path d="M11 5H4l4 7-4 7h7"/><path d="M14 10l6 6M20 10l-6 6"/>',
    table: '<rect x="3" y="4" width="18" height="16" rx="1"/><path d="M3 10h18M3 15h18M9 4v16M15 4v16"/>',
    image: '<rect x="3" y="4" width="18" height="16" rx="1"/><circle cx="9" cy="10" r="2"/><path d="M21 17l-5-5-9 8"/>',
    gallery: '<rect x="3" y="4" width="8" height="7" rx="1"/><rect x="13" y="4" width="8" height="7" rx="1"/>'
        + '<rect x="3" y="13" width="8" height="7" rx="1"/><rect x="13" y="13" width="8" height="7" rx="1"/>',
    file: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M12 11v6M9 14l3 3 3-3"/>',
    audio: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
    video: '<rect x="2" y="6" width="14" height="12" rx="2"/><path d="M16 10l6-3v10l-6-3z"/>',
    moodleImage: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>'
        + '<path d="M8 16l3-3 2 2 3-3"/>',
    embed: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M10 9l5 3-5 3z"/>',
    bookmark: '<rect x="3" y="4" width="18" height="16" rx="2"/><rect x="6" y="7" width="5" height="5" rx="1"/>'
        + '<path d="M14 8h4M14 11h4M6 16h12"/>',
    accordion: '<rect x="3" y="4" width="18" height="5" rx="1"/><rect x="3" y="11" width="18" height="9" rx="1"/>'
        + '<path d="M15 6l1.5 1.5L18 6"/>',
    reveal: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    flipcard: '<rect x="7" y="3" width="13" height="15" rx="2"/><path d="M4 7v12a2 2 0 0 0 2 2h9"/>',
    callout: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v.5"/>',
    button: '<rect x="3" y="8" width="18" height="8" rx="3"/><path d="M8 12h8"/>',
    bold: '<path d="M7 5h6a3.5 3.5 0 0 1 0 7H7zM7 12h7a3.5 3.5 0 0 1 0 7H7z"/>',
    italic: '<path d="M10 5h8M6 19h8M14 5l-4 14"/>',
    underline: '<path d="M7 4v7a5 5 0 0 0 10 0V4M5 20h14"/>',
    strike: '<path d="M4 12h16M16 7a4 3 0 0 0-8 0c0 4 8 3 8 7a4 3 0 0 1-8 1"/>',
    code: '<path d="M8 7l-5 5 5 5M16 7l5 5-5 5"/>',
    highlight: '<path d="M9 15l-3 3h5l1.5-1.5M9 15l8.5-8.5a2 2 0 0 1 3 3L12 18M9 15l3 3"/><path d="M3 21h18"/>',
    textColor: '<path d="M7 15l5-11 5 11M9 11h6"/><path d="M4 20h16"/>',
    link: '<path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1"/>',
    subscript: '<path d="M4 6l8 10M12 6l-8 10M17 20h4c0-2-4-2-4-4a2 2 0 0 1 4 0"/>',
    superscript: '<path d="M4 8l8 10M12 8l-8 10M17 10h4c0-2-4-2-4-4a2 2 0 0 1 4 0"/>',
    alignLeft: '<path d="M4 6h16M4 10h10M4 14h16M4 18h10"/>',
    alignCenter: '<path d="M4 6h16M7 10h10M4 14h16M7 18h10"/>',
    alignRight: '<path d="M4 6h16M10 10h10M4 14h16M10 18h10"/>',
    alignJustify: '<path d="M4 6h16M4 10h16M4 14h16M4 18h16"/>',
    more: '<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    grip: '<circle cx="9" cy="6" r="1"/><circle cx="15" cy="6" r="1"/><circle cx="9" cy="12" r="1"/>'
        + '<circle cx="15" cy="12" r="1"/><circle cx="9" cy="18" r="1"/><circle cx="15" cy="18" r="1"/>',
    emoji: '<circle cx="12" cy="12" r="9"/><path d="M8 14a4.5 4.5 0 0 0 8 0M9 9.5v.5M15 9.5v.5"/>',
    markdown: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M6 15V9l3 3 3-3v6M17 9v6M15 13l2 2 2-2"/>',
    undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>',
    redo: '<path d="M15 14l5-5-5-5"/><path d="M20 9H9a5 5 0 0 0 0 10h3"/>',
    wide: '<path d="M3 12h18M7 8l-4 4 4 4M17 8l4 4-4 4"/>',
    replace: '<path d="M4 9a8 8 0 0 1 14-3l2 2M20 15a8 8 0 0 1-14 3l-2-2M20 4v4h-4M4 20v-4h4"/>',
    moveLeft: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    moveRight: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
    rowAbove: '<rect x="3" y="12" width="18" height="8" rx="1"/><path d="M12 3v6M9 6h6"/>',
    rowBelow: '<rect x="3" y="4" width="18" height="8" rx="1"/><path d="M12 15v6M9 18h6"/>',
    columnLeft: '<rect x="12" y="3" width="8" height="18" rx="1"/><path d="M3 12h6M6 9v6"/>',
    columnRight: '<rect x="4" y="3" width="8" height="18" rx="1"/><path d="M15 12h6M18 9v6"/>',
    deleteRow: '<rect x="3" y="8" width="18" height="8" rx="1"/><path d="M9 10l6 4M15 10l-6 4"/>',
    deleteColumn: '<rect x="8" y="3" width="8" height="18" rx="1"/><path d="M10 9l4 6M14 9l-4 6"/>',
    headerRow: '<rect x="3" y="4" width="18" height="16" rx="1"/><path d="M3 10h18"/><path d="M3 4h18v6H3z" '
        + 'fill="currentColor" fill-opacity="0.3"/>',
    merge: '<rect x="3" y="5" width="18" height="14" rx="1"/><path d="M7 12h10M9 10l-2 2 2 2M15 10l2 2-2 2"/>',
    split: '<rect x="3" y="5" width="18" height="14" rx="1"/><path d="M12 5v14M5 12h4M15 12h4"/>',
    animate: '<circle cx="15" cy="12" r="5"/><path d="M2 9h5M3 12h4M2 15h5"/>',
};

/**
 * An icon as SVG markup, hidden from assistive technology: the control it sits in carries the name.
 *
 * @param {string} name A key of PATHS.
 * @returns {string} The markup, empty for an unknown name.
 */
export const icon = (name) => (PATHS[name]
    ? '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="18" height="18" fill="none" '
        + 'stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" '
        + `focusable="false">${PATHS[name]}</svg>`
    : '');
