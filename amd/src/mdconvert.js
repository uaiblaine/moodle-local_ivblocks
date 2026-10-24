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
 * Markdown tokens to Editor.js block data, the mapping of docs/PLAN-markdown.md.
 *
 * Takes the token tree of the vendored marked's lexer() and returns blocks in the data shapes the editor's
 * tools save, so the server cannot tell a converted block from a typed one. Nothing marked renders is
 * used: every text is escaped here, and the only markup produced is `b`, `i`, `a[href]`,
 * `code.inline-code` and `br`, which the inline tools declare to Editor.js's sanitizer. No imports, so the
 * mapping can be exercised outside Moodle.
 *
 * @module     local_ivblocks/mdconvert
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

/**
 * The server's caps, {@see \local_ivblocks\local\document}: MAX_BLOCKS, LIST_MAX_ITEMS, LIST_MAX_DEPTH,
 * TABLE_MAX_ROWS and TABLE_MAX_COLS. The server applies them again; here they keep the author from losing
 * content without a word.
 * @type {Object}
 */
export const LIMITS = {blocks: 500, listItems: 200, listDepth: 3, tableRows: 50, tableCols: 12};

/** @type {number} Characters of an image's Markdown shown on its launcher block. */
const IMAGE_HINT_MAX = 200;

/** @type {RegExp} The link schemes kept as links; any other link keeps its text only. */
const SAFE_HREF = /^(https?:|mailto:)/i;

/**
 * Text as HTML text. An `&` that already starts an entity is left alone: marked keeps `&amp;` as typed.
 *
 * @param {string} text Text from a token.
 * @returns {string}
 */
export const escapeHtml = (text) => String(text)
    .replace(/&(?!(#\d+|#x[0-9a-f]+|[a-z][a-z0-9]*);)/gi, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

/**
 * The heading level a Markdown heading gets: the editor offers 2 to 4, so `#` and `##` are both level 2.
 *
 * @param {number} depth The number of `#`.
 * @returns {number}
 */
export const headerLevel = (depth) => Math.min(4, Math.max(2, depth));

/**
 * One line of code as inline code, its leading and repeated spaces kept.
 *
 * @param {string} line A line of a code block.
 * @returns {string}
 */
const codeLine = (line) => {
    if (line.trim() === '') {
        return '';
    }
    const html = escapeHtml(line).replace(/^ +| {2,}/g, (spaces) => '&nbsp;'.repeat(spaces.length));
    return `<code class="inline-code">${html}</code>`;
};

/**
 * The block data of a code block: one paragraph of inline-code lines (decision D3).
 *
 * @param {string} text The code.
 * @returns {string}
 */
export const codeHtml = (text) => text.replace(/\n+$/, '').split('\n').map(codeLine).join('<br>');

/**
 * A conversion: the blocks produced and what had to be left out.
 */
class Conversion {
    /**
     * Constructor.
     *
     * @param {number} capacity Blocks the editor can still take.
     */
    constructor(capacity) {
        this.capacity = Math.max(0, capacity);
        this.blocks = [];
        this.images = 0;
        this.cut = false;
    }

    /**
     * Add a block, unless the document is full.
     *
     * @param {string} type The block type.
     * @param {Object} data The block data.
     */
    push(type, data) {
        if (this.blocks.length >= this.capacity) {
            this.cut = true;
            return;
        }
        this.blocks.push({type, data});
    }

    /**
     * The inline HTML of a list of inline tokens. Images are collected into `found`.
     *
     * @param {Array} tokens Inline tokens.
     * @param {Array} found The images met, as their Markdown.
     * @returns {string}
     */
    inline(tokens, found) {
        return (tokens || []).map((token) => this.inlineToken(token, found)).join('');
    }

    /**
     * The inline HTML of one inline token.
     *
     * @param {Object} token The token.
     * @param {Array} found The images met, as their Markdown.
     * @returns {string}
     */
    inlineToken(token, found) {
        switch (token.type) {
            case 'strong':
                return `<b>${this.inline(token.tokens, found)}</b>`;
            case 'em':
                return `<i>${this.inline(token.tokens, found)}</i>`;
            case 'codespan':
                return `<code class="inline-code">${escapeHtml(token.text)}</code>`;
            case 'br':
                return '<br>';
            case 'link': {
                const text = this.inline(token.tokens, found);
                const href = String(token.href || '').trim();
                return SAFE_HREF.test(href) ? `<a href="${escapeHtml(href)}">${text}</a>` : text;
            }
            case 'image':
                found.push(String(token.raw || token.href || '').slice(0, IMAGE_HINT_MAX));
                return '';
            case 'checkbox':
                // A task list's box: the plugin offers no checklists.
                return '';
            case 'del':
                // No strikethrough tool, and the sanitizer drops `<s>`: the text stays.
                return this.inline(token.tokens, found);
            case 'text':
                return token.tokens ? this.inline(token.tokens, found) : escapeHtml(token.text).replace(/\n/g, ' ');
            default:
                // Escapes, inline HTML (out of scope: shown as text) and anything a newer marked adds.
                return escapeHtml(token.text || '').replace(/\n/g, ' ');
        }
    }

    /**
     * A paragraph block, then a launcher block for each image it held (decision D5).
     *
     * @param {Array} tokens The paragraph's inline tokens.
     */
    paragraph(tokens) {
        const found = [];
        const html = this.inline(tokens, found);
        if (html.replace(/<br>/g, '').trim() !== '') {
            this.push('paragraph', {text: html.trim()});
        }
        found.forEach((markdown) => {
            this.images++;
            this.push('moodleimage', {markdown});
        });
    }

    /**
     * The text of block tokens nested where only text can go (a quote, a list item, a table cell), with
     * paragraphs joined by line breaks.
     *
     * @param {Array} tokens Block tokens.
     * @param {Array} found The images met, as their Markdown.
     * @returns {string}
     */
    flatText(tokens, found) {
        const parts = [];
        (tokens || []).forEach((token) => {
            switch (token.type) {
                case 'space':
                case 'def':
                    break;
                case 'paragraph':
                case 'text':
                case 'heading':
                    parts.push(token.tokens ? this.inline(token.tokens, found) : escapeHtml(token.text));
                    break;
                case 'code':
                    parts.push(codeHtml(token.text));
                    break;
                case 'blockquote':
                    parts.push(this.flatText(token.tokens, found));
                    break;
                case 'list':
                    token.items.forEach((item) => parts.push(this.flatText(item.tokens, found)));
                    break;
                default:
                    parts.push(escapeHtml(String(token.text || '').trim()).replace(/\n/g, '<br>'));
            }
        });
        return parts.filter((part) => part.trim() !== '').join('<br>');
    }

    /**
     * The items of a list token in the list tool's shape, nested no deeper than the server keeps: items
     * below the deepest level join their ancestor's level.
     *
     * @param {Object} list The list token.
     * @param {number} depth The depth of its items, 1 for the top level.
     * @param {Array} found The images met, as their Markdown.
     * @returns {Array} Items as {content, meta, items}.
     */
    listItems(list, depth, found) {
        const items = [];
        list.items.forEach((item) => {
            const own = (item.tokens || []).filter((token) => token.type !== 'list');
            const children = [];
            (item.tokens || []).filter((token) => token.type === 'list').forEach((sublist) => {
                children.push(...this.listItems(sublist, Math.min(depth + 1, LIMITS.listDepth), found));
            });
            const content = this.flatText(own, found);
            if (depth < LIMITS.listDepth) {
                items.push({content, meta: {}, items: children});
            } else {
                items.push({content, meta: {}, items: []}, ...children);
            }
        });
        if (items.length > LIMITS.listItems) {
            this.cut = true;
        }
        return items.slice(0, LIMITS.listItems);
    }

    /**
     * A table block, capped at the server's rows and columns (decision D4).
     *
     * @param {Object} token The table token.
     */
    table(token) {
        const found = [];
        const cell = (entry) => this.inline(entry.tokens, found);
        let rows = [token.header.map(cell), ...token.rows.map((row) => row.map(cell))];
        if (rows.length > LIMITS.tableRows || rows.some((row) => row.length > LIMITS.tableCols)) {
            this.cut = true;
            rows = rows.slice(0, LIMITS.tableRows).map((row) => row.slice(0, LIMITS.tableCols));
        }
        this.push('table', {withHeadings: true, content: rows});
        this.images += found.length;
        found.forEach((markdown) => this.push('moodleimage', {markdown}));
    }

    /**
     * A list block.
     *
     * @param {Object} token The list token.
     * @param {Array} found The images met, as their Markdown.
     */
    list(token, found) {
        const items = this.listItems(token, 1, found);
        const ordered = !!token.ordered;
        const meta = ordered ? {start: Math.max(1, parseInt(token.start, 10) || 1), counterType: 'numeric'} : {};
        this.push('list', {style: ordered ? 'ordered' : 'unordered', meta, items});
    }

    /**
     * The block of one top-level token; images inside it are collected into `found`.
     *
     * @param {Object} token The token.
     * @param {Array} found The images met, as their Markdown.
     */
    block(token, found) {
        switch (token.type) {
            case 'space':
            case 'def':
                break;
            case 'heading': {
                const text = this.inline(token.tokens, found);
                if (text.trim() !== '') {
                    this.push('header', {text, level: headerLevel(token.depth)});
                }
                break;
            }
            case 'list':
                this.list(token, found);
                break;
            case 'blockquote': {
                const text = this.flatText(token.tokens, found);
                if (text.trim() !== '') {
                    this.push('quote', {text, caption: '', alignment: 'left'});
                }
                break;
            }
            case 'hr':
                this.push('delimiter', {});
                break;
            case 'code':
                if (token.text.trim() !== '') {
                    this.push('paragraph', {text: codeHtml(token.text)});
                }
                break;
            default: {
                // Raw HTML blocks (out of scope) and anything a newer marked adds: their text, escaped.
                const text = escapeHtml(String(token.text || token.raw || '').trim()).replace(/\n/g, '<br>');
                if (text !== '') {
                    this.push('paragraph', {text});
                }
            }
        }
    }

    /**
     * Convert top-level block tokens. Paragraphs and tables place their own image launchers; any other
     * block's images follow it.
     *
     * @param {Array} tokens The lexer's tokens.
     * @returns {Conversion}
     */
    run(tokens) {
        (tokens || []).forEach((token) => {
            if (token.type === 'paragraph' || token.type === 'text') {
                this.paragraph(token.tokens || [{type: 'text', text: token.text}]);
                return;
            }
            if (token.type === 'table') {
                this.table(token);
                return;
            }
            const found = [];
            this.block(token, found);
            this.images += found.length;
            found.forEach((markdown) => this.push('moodleimage', {markdown}));
        });
        return this;
    }
}

/**
 * Convert a lexer's tokens into block data.
 *
 * @param {Array} tokens The tokens of marked's lexer().
 * @param {number} capacity Blocks the editor can still take.
 * @returns {Object} {blocks: [{type, data}], images: number of images turned into launchers, cut: whether
 *     a cap left something out}
 */
export const tokensToBlocks = (tokens, capacity = LIMITS.blocks) => {
    const conversion = new Conversion(capacity).run(tokens);
    return {blocks: conversion.blocks, images: conversion.images, cut: conversion.cut};
};

/** @type {string[]} Inline token types that are Markdown formatting, not plain text. */
const FORMATTING = ['strong', 'em', 'codespan', 'image', 'del', 'br'];

/**
 * Whether inline tokens hold formatting: emphasis, code, an image or a written link. A bare URL that GFM
 * links on its own is not enough, or every pasted link would bypass the embed tool's own paste.
 *
 * @param {Array} tokens Inline tokens.
 * @returns {boolean}
 */
const hasFormatting = (tokens) => (tokens || []).some((token) => FORMATTING.includes(token.type)
    || (token.type === 'link' && !token.autolink)
    || hasFormatting(token.tokens));

/**
 * Whether a text, as the lexer read it, is Markdown rather than plain text: it has a block other than a
 * paragraph, or formatting inside one. Plain paragraphs are left to Editor.js's own paste.
 *
 * @param {Array} tokens The tokens of marked's lexer().
 * @returns {boolean}
 */
export const isMarkdown = (tokens) => (tokens || []).some((token) => {
    if (token.type === 'space' || token.type === 'html') {
        return false;
    }
    if (token.type === 'paragraph' || token.type === 'text') {
        return hasFormatting(token.tokens);
    }
    return true;
});
