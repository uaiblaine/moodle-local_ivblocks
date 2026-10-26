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
 * Markdown into the editor: the paste's detection, the token mapping, and the import dialogue
 * (docs/PLAN-markdown.md, ported to the Tiptap editor by docs/PLAN-v3.md, D7). The typing shortcuts are the input
 * rules of StarterKit and of editor/schema.js, not this module's.
 *
 * The text is read by the lexer of the `marked` inside the lazy bundle local_ivblocks/libraries/tiptapmarkdown,
 * loaded on first use; its tokens are mapped here to the editor's JSON, not through MarkdownManager.parse(),
 * which turns HTML in the Markdown into markup, makes a code block of a node this schema lacks, and keeps every
 * image's web address. The mapping of PLAN-markdown.md holds:
 * - headings: `#` and `##` level 2, `###` level 3, deeper level 4 (its decision D2, the clamp);
 * - a code block: one paragraph of inline-code lines with hard breaks between them, leading spaces kept as
 *   no-break spaces (D3), since the schema has no code block;
 * - an image: an image node without a source, which the editor shows as a place to choose a file from Moodle
 *   files or upload one (D5); one left without a file is never saved (document::normalise());
 * - HTML, inline or block: its text, never markup;
 * - links: http, https and mailto only; any other keeps its text;
 * - a task list's boxes go: the editor has no checklists;
 * - maths (PLAN-v4, D5): `$$` on lines of their own around a block makes a block formula, and `$…$` inside text an
 *   inline formula by Pandoc's rule, the typing rule's (editor/math.js), so prices stay text. marked knows neither:
 *   MATH_TOKENS teaches its lexer both, and their TeX is the source as typed, which marked never unescapes.
 *
 * Framework-free and without core imports, like every editor module.
 *
 * @module     local_ivblocks/editor/markdown
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import {button, labelled, stopKey, floatAt} from 'local_ivblocks/editor/ui';

/** @type {RegExp} Link targets kept as links, as document::link_href() keeps them. */
const SAFE_HREF = /^(https?:|mailto:)/i;

/** @type {number} The longest alternative text an image keeps (document::IMAGE_ALT_MAX). */
const ALT_MAX = 250;

/** @type {number} The largest file the import reads, in bytes: a bigger one is not a document to import. */
export const FILE_MAX = 2 * 1024 * 1024;

/**
 * @type {RegExp} Clipboard HTML written by Word, Excel, PowerPoint or Google Docs: the Office paste's, never read
 *     as Markdown.
 */
const OFFICE_HTML = /urn:schemas-microsoft-com|mso-|class=["']?Mso|docs-internal-guid|ProgId|google-sheets-html-origin/i;

/** @type {string} Elements that make clipboard HTML rich text rather than a copy of plain text. */
const RICH_ELEMENTS = 'h1, h2, h3, h4, h5, h6, ul, ol, li, table, blockquote, strong, b, em, i, u, img, a, hr';

/**
 * @type {RegExp} A cheap first look for Markdown in a text: a block marker at a line's start, or inline markup. Only
 *     a text that passes it is lexed, which needs the lazy bundle; the lexer's isMarkdown() then decides.
 */
const HINT = new RegExp([
    '^ {0,3}(#{1,6}\\s|[-*+]\\s|\\d{1,9}[.)]\\s|>|```|~~~|\\$\\$|(-{3,}|\\*{3,}|_{3,})\\s*$|\\|.*\\|)',
    '\\*\\*[^*\\n]+\\*\\*', '__[^_\\n]+__', '`[^`\\n]+`', '\\[[^\\]\\n]+\\]\\([^)\\s]+\\)', '!\\[', '~~[^~\\n]+~~',
    '(^|[\\s(])[*_][^*_\\s][^*_\\n]*[*_]', '\\$[^\\s$][^$\\n]*\\$',
].join('|'), 'm');

/**
 * Whether the clipboard's HTML is only a wrapper around its text, as a code editor's copy is (`<div>` and `<span>`
 * for colours), so its text/plain is what the author meant. No HTML at all counts.
 *
 * @param {string} html The clipboard's text/html.
 * @returns {boolean}
 */
export const isPlainHtml = (html) => {
    if (!html || html.trim() === '') {
        return true;
    }
    if (OFFICE_HTML.test(html)) {
        return false;
    }
    const doc = new DOMParser().parseFromString(html, 'text/html');
    return !doc.body.querySelector(RICH_ELEMENTS);
};

/**
 * Whether a text may be Markdown, before the lexer is loaded to say.
 *
 * @param {string} text The text.
 * @returns {boolean}
 */
export const mayBeMarkdown = (text) => HINT.test(text);

/** @type {string[]} Inline token types that are Markdown formatting, not plain text. */
const FORMATTING = ['strong', 'em', 'codespan', 'image', 'del', 'br', 'inlineMath'];

/** @type {RegExp} A block formula: `$$` alone on a line, the TeX on the lines after it, `$$` alone on a line. */
const BLOCK_MATH = /^ {0,3}\$\$[ \t]*\n([\s\S]*?)\n {0,3}\$\$[ \t]*(?:\n+|$)/;

/**
 * @type {RegExp} An inline formula by Pandoc's rule: the opening `$` has no whitespace after it, the closing one none
 *     before it and no digit after it, and an escaped `\$` inside does not close it.
 */
const INLINE_MATH = /^\$(?![\s$])((?:\\[^]|[^\\$])*?(?:\\[^]|[^\\$\s]))\$(?!\d)/;

/**
 * The lexer extensions of the two formulas: their tokens are `blockMath` and `inlineMath`, each with the TeX as its
 * text. An inline `$` right after another `$` (or the escape that ends in one) opens nothing, as in Pandoc.
 *
 * @type {Object[]}
 */
export const MATH_TOKENS = [
    {
        name: 'blockMath',
        level: 'block',
        start: (src) => {
            const found = src.match(/^ {0,3}\$\$[ \t]*$/m);
            return found ? found.index : undefined;
        },
        tokenizer: (src) => {
            const found = BLOCK_MATH.exec(src);
            return found ? {type: 'blockMath', raw: found[0], text: found[1]} : undefined;
        },
    },
    {
        name: 'inlineMath',
        level: 'inline',
        start: (src) => {
            const index = src.indexOf('$');
            return index < 0 ? undefined : index;
        },
        tokenizer: (src, tokens) => {
            const before = tokens && tokens.length ? String(tokens[tokens.length - 1].raw || '') : '';
            const found = before.endsWith('$') ? null : INLINE_MATH.exec(src);
            return found ? {type: 'inlineMath', raw: found[0], text: found[1]} : undefined;
        },
    },
];

/**
 * Whether inline tokens hold formatting: emphasis, code, an image or a written link. A bare URL that GFM links on
 * its own is not enough, or every pasted link would lose the editor's own paste.
 *
 * @param {Array} tokens Inline tokens.
 * @returns {boolean}
 */
const hasFormatting = (tokens) => (tokens || []).some((token) => FORMATTING.includes(token.type)
    || (token.type === 'link' && (token.raw || '').startsWith('['))
    || hasFormatting(token.tokens));

/**
 * Whether a text, as the lexer read it, is Markdown rather than plain text: a block other than a paragraph, or
 * formatting inside one. Plain paragraphs are left to the editor's own paste.
 *
 * @param {Array} tokens The tokens of marked's lexer().
 * @returns {boolean}
 */
export const isMarkdown = (tokens) => (tokens || []).some((token) => {
    if (token.type === 'space' || token.type === 'html' || token.type === 'def') {
        return false;
    }
    if (token.type === 'paragraph' || token.type === 'text') {
        return hasFormatting(token.tokens);
    }
    return true;
});

/** @type {Promise<Function>|null} The lexer, once its bundle is loading. */
let lexerPromise = null;

/**
 * The lexer of the `marked` inside the lazy Markdown bundle. Moodle's lazy AMD import hands back the module value
 * itself, not a namespace.
 *
 * @returns {Promise<Function>} (text) => tokens.
 */
export const loadLexer = () => {
    if (!lexerPromise) {
        lexerPromise = import('local_ivblocks/libraries/tiptapmarkdown').then((module) => {
            const library = module && module.MarkdownManager ? module : module.default;
            const marked = new library.MarkdownManager({}).instance;
            marked.use({extensions: MATH_TOKENS});
            return (text) => marked.lexer(text);
        });
        lexerPromise.catch(() => {
            lexerPromise = null;
        });
    }
    return lexerPromise;
};

/**
 * Text as the author meant it: HTML entities decoded (marked keeps `&amp;` as typed), never parsed as markup.
 *
 * @param {string} text Text from a token.
 * @returns {string}
 */
const decode = (text) => {
    const value = String(text || '');
    if (!value.includes('&')) {
        return value;
    }
    const area = document.createElement('textarea');
    area.innerHTML = value;
    return area.value;
};

/**
 * The heading level a Markdown heading gets: the editor offers 2 to 4, so `#` and `##` are both level 2.
 *
 * @param {number} depth The number of `#`.
 * @returns {number}
 */
export const headingLevel = (depth) => Math.min(4, Math.max(2, depth));

/**
 * A text node, or nothing for an empty text.
 *
 * @param {string} text The text.
 * @param {Object[]} marks Its marks.
 * @returns {Object[]}
 */
const textNode = (text, marks) => (text === '' ? [] : [marks.length ? {type: 'text', text, marks} : {type: 'text', text}]);

/**
 * An image that waits for its file: the place where a Markdown image stood.
 *
 * @param {string} alt The image's alternative text.
 * @returns {Object}
 */
const placeholder = (alt) => ({type: 'image', attrs: {src: '', alt: decode(alt).slice(0, ALT_MAX), caption: '', wide: false}});

/**
 * One conversion's state: what it met that the author is told of.
 */
class Conversion {
    /**
     * Constructor.
     */
    constructor() {
        this.images = 0;
    }

    /**
     * The inline nodes of inline tokens; images met are collected as placeholders into `found`.
     *
     * @param {Array} tokens Inline tokens.
     * @param {Object[]} marks The marks around them.
     * @param {Object[]} found Placeholders, appended to.
     * @returns {Object[]}
     */
    inline(tokens, marks, found) {
        // A formula carries no mark (the schema's marks: ''), so the marks around it end at it.
        return (tokens || []).flatMap((token) => (token.type === 'inlineMath'
            ? [{type: 'inlineMath', attrs: {latex: String(token.text || '')}}]
            : this.inlineToken(token, marks, found)));
    }

    /**
     * The inline nodes of one inline token.
     *
     * @param {Object} token The token.
     * @param {Object[]} marks The marks around it.
     * @param {Object[]} found Placeholders, appended to.
     * @returns {Object[]}
     */
    inlineToken(token, marks, found) {
        switch (token.type) {
            case 'strong':
                return this.inline(token.tokens, [...marks, {type: 'bold'}], found);
            case 'em':
                return this.inline(token.tokens, [...marks, {type: 'italic'}], found);
            case 'del':
                return this.inline(token.tokens, [...marks, {type: 'strike'}], found);
            case 'codespan':
                // The code mark stands alone: the schema's code excludes every other mark, as document::marks() does.
                return textNode(decode(token.text), [{type: 'code'}]);
            case 'br':
                return [{type: 'hardBreak'}];
            case 'link': {
                const href = String(token.href || '').trim();
                const kept = SAFE_HREF.test(href) ? [...marks, {type: 'link', attrs: {href}}] : marks;
                return this.inline(token.tokens, kept, found);
            }
            case 'image':
                this.images++;
                found.push(placeholder(token.text || ''));
                return [];
            case 'checkbox':
                return [];
            case 'text':
                return token.tokens ? this.inline(token.tokens, marks, found)
                    : textNode(decode(token.text).replace(/\n/g, ' '), marks);
            case 'html':
                // HTML in Markdown is out of scope: its text, as typed.
                return textNode(String(token.raw || token.text || '').replace(/\n/g, ' '), marks);
            default:
                // Escapes and anything a newer marked adds.
                return textNode(decode(token.text || token.raw || '').replace(/\n/g, ' '), marks);
        }
    }

    /**
     * A textblock of inline tokens, then the placeholders of the images it held; nothing for an empty one.
     *
     * @param {Object} block The textblock without content: {type: 'paragraph'} or a heading.
     * @param {Array} tokens Inline tokens.
     * @returns {Object[]}
     */
    textblock(block, tokens) {
        const found = [];
        const content = this.inline(tokens, [], found);
        const text = content.some((node) => (node.type === 'text' && node.text.trim() !== '') || node.type === 'inlineMath');
        return [...(text ? [{...block, content}] : []), ...found];
    }

    /**
     * A code block as one paragraph of inline-code lines.
     *
     * @param {string} code The code.
     * @returns {Object[]}
     */
    code(code) {
        const lines = String(code || '').replace(/\n+$/, '').split('\n');
        if (lines.every((line) => line.trim() === '')) {
            return [];
        }
        const content = [];
        lines.forEach((line, index) => {
            if (index > 0) {
                content.push({type: 'hardBreak'});
            }
            // Spaces at the start and in runs would collapse in the learner's page: no-break spaces keep them.
            const kept = line.replace(/^ +| {2,}/g, (spaces) => ' '.repeat(spaces.length));
            content.push(...textNode(kept, [{type: 'code'}]));
        });
        return [{type: 'paragraph', content}];
    }

    /**
     * A list token as a list node; its items' nesting is kept, and editor/fit.js caps it.
     *
     * @param {Object} token The list token.
     * @returns {Object}
     */
    list(token) {
        const items = (token.items || []).map((item) => {
            const content = this.blocks(item.tokens || []);
            return {type: 'listItem', content: content.length && content[0].type === 'paragraph' ? content
                : [{type: 'paragraph'}, ...content]};
        });
        if (!token.ordered) {
            return {type: 'bulletList', content: items};
        }
        const start = parseInt(token.start, 10);
        return {type: 'orderedList', attrs: {start: start > 0 ? Math.min(start, 9999) : 1}, content: items};
    }

    /**
     * A table token: the heading row of header cells, then the rows.
     *
     * @param {Object} token The table token.
     * @returns {Object}
     */
    table(token) {
        const cell = (type) => (entry) => {
            const content = this.textblock({type: 'paragraph'}, entry.tokens || []);
            return {type, content: content.length && content[0].type === 'paragraph' ? content : [{type: 'paragraph'}, ...content]};
        };
        const rows = [{type: 'tableRow', content: (token.header || []).map(cell('tableHeader'))}];
        (token.rows || []).forEach((row) => rows.push({type: 'tableRow', content: row.map(cell('tableCell'))}));
        return {type: 'table', content: rows.filter((row) => row.content.length)};
    }

    /**
     * The blocks of block tokens.
     *
     * @param {Array} tokens Block tokens.
     * @returns {Object[]}
     */
    blocks(tokens) {
        return (tokens || []).flatMap((token) => (token.type === 'blockMath' ? this.blockMath(token) : this.block(token)));
    }

    /**
     * A block formula, or nothing for one without TeX.
     *
     * @param {Object} token The blockMath token (MATH_TOKENS).
     * @returns {Object[]}
     */
    blockMath(token) {
        const latex = String(token.text || '').trim();
        return latex ? [{type: 'blockMath', attrs: {latex}}] : [];
    }

    /**
     * The blocks of one block token.
     *
     * @param {Object} token The token.
     * @returns {Object[]}
     */
    block(token) {
        switch (token.type) {
            case 'space':
            case 'def':
            case 'checkbox':
                // A task list item's box: the editor has no checklists.
                return [];
            case 'paragraph':
                return this.textblock({type: 'paragraph'}, token.tokens || [{type: 'text', text: token.text}]);
            case 'text':
                return this.textblock({type: 'paragraph'}, token.tokens || [{type: 'text', text: token.text}]);
            case 'heading':
                return this.textblock({type: 'heading', attrs: {level: headingLevel(token.depth)}}, token.tokens);
            case 'list':
                return [this.list(token)];
            case 'blockquote': {
                const content = this.blocks(token.tokens);
                return content.length ? [{type: 'blockquote', content}] : [];
            }
            case 'hr':
                return [{type: 'horizontalRule'}];
            case 'code':
                return this.code(token.text);
            case 'table':
                return [this.table(token)];
            default: {
                // Raw HTML blocks (shown as text, never markup) and anything a newer marked adds.
                const lines = String(token.raw || token.text || '').trim().split('\n');
                const content = [];
                lines.forEach((line, index) => {
                    if (index > 0) {
                        content.push({type: 'hardBreak'});
                    }
                    content.push(...textNode(line, []));
                });
                return content.some((node) => node.type === 'text') ? [{type: 'paragraph', content}] : [];
            }
        }
    }
}

/**
 * The editor's JSON blocks of a Markdown text's tokens.
 *
 * @param {Array} tokens The tokens of marked's lexer().
 * @returns {Object} {nodes: the blocks, images: how many images became placeholders}.
 */
export const markdownNodes = (tokens) => {
    const conversion = new Conversion();
    const nodes = conversion.blocks(tokens);
    return {nodes, images: conversion.images};
};

/**
 * The text of a file the author chose, read in the browser and never uploaded.
 *
 * @param {File} file The file.
 * @returns {Promise<string>}
 */
const readFile = (file) => (typeof file.text === 'function' ? file.text() : new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsText(file);
}));

/**
 * The import dialogue: a text area and a file input. A chosen `.md` file is read into the text area, so the author
 * sees what will be converted; Convert gives back the text, Cancel or Escape nothing.
 *
 * @param {HTMLElement} host Where it goes: the editor's holder.
 * @param {Object} reference What it sits under (ui.js floatAt()).
 * @param {Object} strings The tool config's `markdown` section.
 * @returns {Promise<string|null>}
 */
export const askMarkdown = (host, reference, strings) => new Promise((resolve) => {
    const box = document.createElement('div');
    box.className = 'local-ivblocks-ed-popover local-ivblocks-ed-mddialog local-ivblocks-ed-floating';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', strings.title);
    const title = document.createElement('div');
    title.className = 'local-ivblocks-ed-dialogtitle';
    title.textContent = strings.title;
    const area = document.createElement('textarea');
    area.className = 'form-control form-control-sm';
    area.rows = 10;
    area.placeholder = strings.placeholder || '';
    const file = document.createElement('input');
    file.type = 'file';
    file.className = 'form-control form-control-sm';
    file.accept = '.md,.markdown,.txt,text/markdown,text/plain';
    const error = document.createElement('div');
    error.className = 'local-ivblocks-ed-error';
    error.setAttribute('aria-live', 'polite');
    let stop = () => null;
    let settled = false;
    const settle = (result) => {
        if (settled) {
            return;
        }
        settled = true;
        stop();
        box.remove();
        resolve(result);
    };
    const fail = (text) => {
        error.textContent = text;
    };
    file.addEventListener('change', () => {
        const chosen = file.files && file.files[0];
        if (!chosen) {
            return;
        }
        if (chosen.size > FILE_MAX) {
            fail(strings.fileTooLarge);
            return;
        }
        readFile(chosen).then((text) => {
            area.value = text;
            fail('');
            area.focus();
            return null;
        }).catch(() => fail(strings.fileError));
    });
    const convert = () => {
        if (area.value.trim() === '') {
            fail(strings.empty);
            area.focus();
            return;
        }
        settle(area.value);
    };
    area.addEventListener('input', () => fail(''));
    box.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            stopKey(e);
            settle(null);
        }
    });
    const row = document.createElement('div');
    row.className = 'local-ivblocks-ed-popover-buttons';
    row.append(button(strings.convert, convert, 'btn btn-sm btn-primary'),
        button(strings.cancel, () => settle(null), 'btn btn-sm btn-secondary'));
    const areaLabel = labelled(strings.text, area);
    const fileLabel = labelled(strings.file, file);
    areaLabel.classList.add('local-ivblocks-ed-stacked');
    fileLabel.classList.add('local-ivblocks-ed-stacked');
    box.append(title, areaLabel, fileLabel, error, row);
    host.append(box);
    stop = floatAt(box, reference);
    area.focus();
    // Tiptap's focus command, which the "/" menu runs before its entry, focuses the editor on the next frame.
    window.requestAnimationFrame(() => {
        if (!settled) {
            area.focus();
        }
    });
});
