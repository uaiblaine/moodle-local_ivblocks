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
 * Clean HTML (local_ivblocks/paste/office) as Editor.js block data, inside this plugin's limits.
 *
 * The editor-specific half of the paste: headings one level down to the editor's H2–H4, lists capped at
 * three levels and 200 items, tables unmerged and capped at 50 × 12, the inline tools' markup, and
 * the blocks a target editor lacks rewritten with the ones it has. The limits are document::normalise()'s,
 * so what the editor shows is what the server stores. See docs/PLAN-paste.md, D5–D9 and D13.
 *
 * @module     local_ivblocks/paste/blocks
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import {escapeHtml, inlineParts} from 'local_ivblocks/paste/inline';
import {holdsBlocks} from 'local_ivblocks/paste/office';
import {tableBlocks} from 'local_ivblocks/paste/table';

/** @type {number} List nesting kept, as document::LIST_MAX_DEPTH and the List tool's maxLevel. */
const LIST_MAX_DEPTH = 3;

/** @type {number} Items of one list block, as document::LIST_MAX_ITEMS. */
const LIST_MAX_ITEMS = 200;

/** @type {number} Characters of alternative text kept, as document::IMAGE_ALT_MAX. */
const ALT_MAX = 250;

/** @type {string} The bullet that marks an unordered item when a list is written as lines. */
const BULLET = '•';

/** @type {Object} The List tool's counter type for an `ol` type attribute. */
const COUNTER_TYPES = {'1': 'numeric', 'a': 'lower-alpha', 'A': 'upper-alpha', 'i': 'lower-roman', 'I': 'upper-roman'};

/**
 * Describe an image of the clean HTML: one the editor can upload (a data or blob URL), or none. A web
 * address is not fetched: that is a server-side request under the SSRF rules, which the image tool's
 * uploadByUrl does not offer either.
 *
 * @param {Element} image The img element.
 * @returns {Object} {kind: 'data'|'blob'|'none', src, alt}.
 */
const describeImage = (image) => {
    const src = image.getAttribute('src') || '';
    const alt = (image.getAttribute('alt') || '').replace(/\s+/g, ' ').trim();
    if (/^data:image\/(png|jpe?g|gif|webp);base64,/i.test(src)) {
        return {kind: 'data', src, alt};
    }
    return /^blob:/i.test(src) ? {kind: 'blob', src, alt} : {kind: 'none', alt};
};

/**
 * The inline HTML of parts, images counted as skipped: for places that hold no image.
 *
 * @param {Object[]} parts Parts from inlineParts().
 * @param {Object} context The conversion context.
 * @returns {string}
 */
const partsHtml = (parts, context) => parts.filter((part) => {
    if (part.image) {
        context.notices.imagesSkipped++;
        return false;
    }
    return true;
}).map((part) => part.html).join('<br>');

/**
 * An image block for a described image, or nothing when it cannot be uploaded (D10).
 *
 * @param {Object} image The image's description.
 * @param {Object} context The conversion context.
 * @returns {Object[]}
 */
const imageBlocks = (image, context) => {
    if (image.kind === 'none') {
        context.notices.imagesSkipped++;
        return [];
    }
    const block = {
        type: 'image',
        data: {file: {url: ''}, caption: '', withBorder: false, withBackground: false, stretched: false},
        source: {kind: image.kind, src: image.src},
    };
    if (image.alt) {
        // Stored escaped, as the alternative text tune saves it (tools/imagealt.js).
        block.tunes = {imageAlt: {text: escapeHtml(image.alt.slice(0, ALT_MAX))}};
    }
    return [block];
};

/**
 * List blocks for items, split every LIST_MAX_ITEMS top-level items with the numbering carried on.
 *
 * @param {Object[]} items The items: {content, meta, items}.
 * @param {string|null} type The counter type, or null for an unordered list.
 * @param {number} start The first number of an ordered list.
 * @returns {Object[]}
 */
const listBlocks = (items, type, start) => {
    const blocks = [];
    for (let i = 0; i < items.length; i += LIST_MAX_ITEMS) {
        blocks.push({
            type: 'list',
            data: {
                style: type ? 'ordered' : 'unordered',
                meta: type ? {start: start + i, counterType: type} : {},
                items: items.slice(i, i + LIST_MAX_ITEMS),
            },
        });
    }
    return blocks;
};

/**
 * The items of a list, nesting capped at LIST_MAX_DEPTH: deeper items join the deepest kept level after
 * their parent. The List tool has one style and counter type per block, so a sublist takes its top
 * list's (D6).
 *
 * @param {Element} list The ul or ol.
 * @param {Object} context The conversion context.
 * @param {number} depth The depth of these items.
 * @returns {Object[]}
 */
const listItems = (list, context, depth) => {
    const items = [];
    Array.from(list.children).filter((child) => child.localName === 'li').forEach((child) => {
        const nested = Array.from(child.children).filter((element) => element.localName === 'ul' || element.localName === 'ol');
        nested.forEach((element) => element.remove());
        const item = {content: partsHtml(inlineParts(child, context), context), meta: {}, items: []};
        const children = nested.flatMap((element) => listItems(element, context, Math.min(depth + 1, LIST_MAX_DEPTH)));
        if (depth < LIST_MAX_DEPTH) {
            item.items = children;
        }
        if (item.content !== '' || item.items.length) {
            items.push(item);
        }
        if (depth >= LIST_MAX_DEPTH) {
            items.push(...children);
        }
    });
    return items;
};

/**
 * A counter as the list shows it: 3, c, C, iii or III.
 *
 * @param {number} number The number.
 * @param {string} type The counter type.
 * @returns {string}
 */
const counterText = (number, type) => {
    if (type === 'lower-alpha' || type === 'upper-alpha') {
        let text = '';
        for (let n = number; n > 0; n = Math.floor((n - 1) / 26)) {
            text = String.fromCharCode(97 + ((n - 1) % 26)) + text;
        }
        return type === 'upper-alpha' ? text.toUpperCase() : text;
    }
    if (type === 'lower-roman' || type === 'upper-roman') {
        const numerals = [[1000, 'm'], [900, 'cm'], [500, 'd'], [400, 'cd'], [100, 'c'], [90, 'xc'], [50, 'l'], [40, 'xl'],
            [10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i']];
        let rest = number;
        let text = '';
        numerals.forEach(([value, numeral]) => {
            while (rest >= value) {
                text += numeral;
                rest -= value;
            }
        });
        return type === 'upper-roman' ? text.toUpperCase() : text;
    }
    return String(number);
};

/**
 * Blocks as lines of inline HTML, for a place that holds no blocks: a field of our own tools, a table
 * cell. Lists become marked lines, tables one line per row, images are counted as skipped.
 *
 * @param {Object[]} blocks Blocks.
 * @param {Object} context The conversion context.
 * @returns {string[]}
 */
const blockLines = (blocks, context) => blocks.flatMap((block) => {
    switch (block.type) {
        case 'paragraph':
        case 'header':
        case 'quote':
            return [block.data.text];
        case 'list': {
            const lines = [];
            const walk = (items, depth) => items.forEach((item, i) => {
                const meta = block.data.meta;
                const number = (depth ? 1 : meta.start) + i;
                const mark = block.data.style === 'ordered' ? `${counterText(number, meta.counterType)}.` : BULLET;
                lines.push(`${' '.repeat(depth * 4)}${mark} ${item.content}`);
                walk(item.items, depth + 1);
            });
            walk(block.data.items, 0);
            return lines;
        }
        case 'table':
            return block.data.content.map((row) => row.filter((cell) => cell !== '').join(' | ')).filter((line) => line !== '');
        case 'image':
            context.notices.imagesSkipped++;
            return [];
        default:
            return [];
    }
});

/**
 * Blocks of a container's children.
 *
 * @param {Element} container The body of the clean HTML, a table cell or a quote.
 * @param {Object} context The conversion context.
 * @returns {Object[]}
 */
const blocksOf = (container, context) => Array.from(container.children).flatMap((element) => {
    const tag = element.localName;
    const heading = /^h([1-6])$/.exec(tag);
    if (heading) {
        const text = partsHtml(inlineParts(element, context), context);
        // The editor's levels are H2–H4 (document::HEADER_LEVELS) under the page's own H1: one level down (Q3).
        return text ? [{type: 'header', data: {text, level: Math.min(4, Number(heading[1]) + 1)}}] : [];
    }
    switch (tag) {
        case 'p':
            return inlineParts(element, context).flatMap((part) => (part.image
                ? imageBlocks(part.image, context)
                : [{type: 'paragraph', data: {text: part.html}}]));
        case 'img':
            return imageBlocks(context.image(element), context);
        case 'ul':
        case 'ol': {
            const type = tag === 'ol' ? COUNTER_TYPES[element.getAttribute('type') || '1'] || 'numeric' : null;
            return listBlocks(listItems(element, context, 1), type, parseInt(element.getAttribute('start'), 10) || 1);
        }
        case 'table':
            return tableBlocks(element, (cell) => (holdsBlocks(cell)
                ? blockLines(blocksOf(cell, context), context).join('<br>')
                : partsHtml(inlineParts(cell, context), context)), context.notices);
        case 'blockquote': {
            const text = blockLines(blocksOf(element, context), context).join('<br>');
            return text ? [{type: 'quote', data: {text, caption: '', alignment: 'left'}}] : [];
        }
        case 'hr':
            return [{type: 'delimiter', data: {}}];
        default:
            return [];
    }
});

/**
 * Blocks the target editor has no tool for, rewritten with the tools it has (D9): headings and quotes
 * become paragraphs, lists and tables paragraphs of lines; delimiters go, images are skipped.
 *
 * @param {Object[]} blocks Blocks.
 * @param {Set<string>|null} tools The target editor's block tools; null for all.
 * @param {Object} context The conversion context.
 * @returns {Object[]}
 */
const fitToTools = (blocks, tools, context) => (tools ? blocks.flatMap((block) => {
    if (tools.has(block.type)) {
        return [block];
    }
    if (block.type === 'header') {
        return [{type: 'paragraph', data: {text: `<b>${block.data.text}</b>`}}];
    }
    if (block.type === 'list' || block.type === 'table') {
        return blockLines([block], context).map((text) => ({type: 'paragraph', data: {text}}));
    }
    if (block.type === 'image') {
        context.notices.imagesSkipped++;
        return [];
    }
    return block.type === 'quote' ? [{type: 'paragraph', data: {text: block.data.text}}] : [];
}) : blocks);

/**
 * Clean HTML as Editor.js blocks, or as lines of inline HTML for a field.
 *
 * @param {string} html Clean HTML from cleanOffice().
 * @param {Object} options {tools: block tool names of the target editor (all when absent), inline: true
 *     for lines of inline HTML instead of blocks}.
 * @returns {Object} {blocks, html (inline only), notices: {imagesSkipped, columnsDropped, tablesSplit}}. An
 *     image block carries `source` ({kind: 'data'|'blob', src}) and an empty URL until it is uploaded.
 */
export const htmlToBlocks = (html, options = {}) => {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const context = {
        classes: {},
        dialect: 'editorjs',
        image: describeImage,
        notices: {imagesSkipped: 0, columnsDropped: 0, tablesSplit: 0},
    };
    const blocks = blocksOf(doc.body, context);
    if (options.inline) {
        return {html: blockLines(blocks, context).join('<br>'), blocks: [], notices: context.notices};
    }
    return {blocks: fitToTools(blocks, options.tools ? new Set(options.tools) : null, context), notices: context.notices};
};
