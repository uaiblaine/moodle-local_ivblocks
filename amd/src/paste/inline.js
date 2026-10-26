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
 * The inline content of a pasted element, rewritten as plain semantic HTML: the editor-agnostic cleaner's output.
 *
 * The element is read as runs of text, each with the formatting that applies to it (bold, italic, underline,
 * strikethrough, subscript, superscript, highlight, link), and written back from those runs. Nothing of the pasted
 * markup is copied: every tag in the result is one of OPEN's, `a` or a line break, and every text is escaped.
 * Formatting is decided per run, so a `font-weight:normal` inside a bold wrapper (Google Docs) un-bolds its text,
 * which nesting the pasted tags could not express. See docs/PLAN-paste.md, D4.
 *
 * @module     local_ivblocks/paste/inline
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import {declarationsOf, styleOf} from 'local_ivblocks/paste/styles';

/** @type {string[]} Formatting keys, outermost first, as the result nests them. */
const ORDER = ['href', 'bold', 'italic', 'underline', 'strike', 'sub', 'sup', 'mark'];

/** @type {Object} The opening tag of each formatting key but the link's. */
const OPEN = {bold: '<b>', italic: '<i>', underline: '<u>', strike: '<s>', sub: '<sub>', sup: '<sup>', mark: '<mark>'};

/** @type {Object} Closing tags, per formatting key. */
const CLOSE = {href: '</a>', bold: '</b>', italic: '</i>', underline: '</u>', strike: '</s>', sub: '</sub>', sup: '</sup>',
    mark: '</mark>'};

/** @type {RegExp} Links worth keeping: to the web or to an address; never `#anchor`, `file:` or script. */
const SAFE_LINK = /^(https?:\/\/|mailto:)/i;

/** @type {Set<string>} Elements whose content is never text of the document. */
export const SKIPPED = new Set(['style', 'script', 'template', 'meta', 'link', 'title', 'head', 'xml', 'del',
    'object', 'iframe', 'svg', 'math', 'noscript', 'button', 'input', 'select', 'textarea']);

/** @type {Set<string>} Block elements: met inside inline content, each starts a new line. */
export const BLOCKS = new Set(['p', 'div', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'li', 'ul', 'ol', 'table', 'tr',
    'blockquote', 'pre', 'dl', 'dt', 'dd', 'section', 'article', 'header', 'footer', 'center', 'address', 'hr']);

/**
 * Whether a CSS font weight is bold; undefined when the value says nothing.
 *
 * @param {string|undefined} value The font-weight value.
 * @returns {boolean|undefined}
 */
const isBold = (value) => {
    if (value === undefined) {
        return undefined;
    }
    const number = parseInt(value, 10);
    if (!isNaN(number)) {
        return number >= 600;
    }
    if (value === 'bold' || value === 'bolder') {
        return true;
    }
    return value === 'normal' || value === 'lighter' ? false : undefined;
};

/** @type {Object} The formatting each tag sets on its content. */
const TAG_FORMATS = {
    b: {bold: true}, strong: {bold: true}, i: {italic: true}, em: {italic: true}, u: {underline: true},
    s: {strike: true}, strike: {strike: true}, sub: {sub: true, sup: false}, sup: {sup: true, sub: false}, mark: {mark: true},
};

/**
 * The formatting an element's styles and classes set, over what it had.
 *
 * @param {Object} format The formatting so far, changed in place.
 * @param {Element} element The element.
 * @param {Object} declarations Its declarations (styles.js declarationsOf()).
 */
const styleFormat = (format, element, declarations) => {
    const bold = isBold(declarations['font-weight']);
    if (bold !== undefined) {
        format.bold = bold;
    }
    if (declarations['font-style']) {
        format.italic = /italic|oblique/.test(declarations['font-style']);
    }
    const decoration = declarations['text-decoration'] || declarations['text-decoration-line'];
    if (decoration && !format.href && !/\bMsoHyperlink/.test(element.getAttribute('class') || '')) {
        // Word underlines a link through the link or its MsoHyperlink span: the link's look, not the author's underline.
        format.underline = decoration.includes('underline');
    }
    if (decoration) {
        format.strike = decoration.includes('line-through');
    }
    const vertical = declarations['vertical-align'];
    if (vertical === 'super' || vertical === 'sub') {
        format.sub = vertical === 'sub';
        format.sup = vertical === 'super';
    }
    if (declarations['mso-highlight']) {
        format.mark = declarations['mso-highlight'] !== 'none';
    }
};

/**
 * The formatting of an element's content: what it inherits, changed by its tag and its styles.
 *
 * @param {Element} element The element.
 * @param {Object} inherited The formatting around it.
 * @param {Object} classes The payload's class rules (Excel's cell classes).
 * @returns {Object}
 */
const formatOf = (element, inherited, classes) => {
    const format = Object.assign({}, inherited, TAG_FORMATS[element.localName] || {});
    if (element.localName === 'a') {
        const href = (element.getAttribute('href') || '').trim();
        // An anchor that is not a kept link (a bookmark, a note reference) leaves its text in the link around it, if any.
        if (SAFE_LINK.test(href)) {
            format.href = href;
        }
    }
    styleFormat(format, element, declarationsOf(element, classes));
    return format;
};

/**
 * Whether a `<br>` is Word's page or section break rather than a line break.
 *
 * @param {Element} element The br element.
 * @returns {boolean}
 */
const isPageBreak = (element) => element.getAttribute('clear') === 'all'
    || /page|column/.test(styleOf(element)['page-break-before'] || '')
    || /page|column/.test(styleOf(element)['mso-break-type'] || '');

/**
 * The runs of an element's content: {text, format}, {br: true} or {image: <descriptor>}.
 *
 * @param {Node} node The element to read.
 * @param {Object} context The conversion context: classes, and image(element) to describe an image.
 * @param {Object} format The formatting around the node's content.
 * @param {Object[]} runs The runs read so far, appended to.
 * @returns {Object[]} The runs.
 */
export const inlineRuns = (node, context, format = {}, runs = []) => {
    node.childNodes.forEach((child) => {
        if (child.nodeType === Node.TEXT_NODE) {
            runs.push({text: child.nodeValue, format});
            return;
        }
        if (child.nodeType !== Node.ELEMENT_NODE) {
            return;
        }
        const tag = child.localName;
        if (SKIPPED.has(tag)) {
            return;
        }
        if (tag === 'br') {
            if (!isPageBreak(child)) {
                runs.push({br: true});
            }
            return;
        }
        if (tag === 'img') {
            runs.push({image: context.image(child)});
            return;
        }
        const block = BLOCKS.has(tag);
        if (block && runs.length) {
            runs.push({br: true});
        }
        inlineRuns(child, context, formatOf(child, format, context.classes), runs);
        if (block) {
            runs.push({br: true});
        }
    });
    return runs;
};

/**
 * Text escaped for HTML content.
 *
 * @param {string} text Plain text.
 * @returns {string}
 */
export const escapeHtml = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/**
 * The HTML of a run of white space between two words. Word writes runs of spaces as `&nbsp;` (its
 * `mso-spacerun`), and those are kept; line breaks in its source and plain spaces count as one space.
 *
 * @param {string} space The white space.
 * @returns {string}
 */
const spaceHtml = (space) => {
    const fixed = (space.match(/\u00a0/g) || []).length;
    const width = fixed + (/[^\u00a0]/.test(space) ? 1 : 0);
    return width > 1 ? '&nbsp;'.repeat(width - 1) + ' ' : ' ';
};

/**
 * The tag that opens one formatting key.
 *
 * @param {Object} entry {key, value}.
 * @returns {string}
 */
const openTag = (entry) => (entry.key === 'href'
    ? `<a href="${escapeHtml(entry.value).replace(/"/g, '&quot;')}">`
    : OPEN[entry.key]);

/**
 * HTML from runs without images: white space collapsed, line breaks at the edges dropped, and the
 * formatting tags opened and closed with as little nesting as the runs allow.
 *
 * @param {Object[]} runs Runs from inlineRuns(), images excluded.
 * @returns {string} Inline HTML; empty when the runs hold no visible text.
 */
export const serialise = (runs) => {
    const items = [];
    let space = '';
    let spaceFormat = null;
    let lineHasText = false;
    runs.forEach((run) => {
        if (run.br) {
            space = '';
            items.push(run);
            lineHasText = false;
            return;
        }
        run.text.split(/([\s\u00a0]+)/).forEach((piece) => {
            if (piece === '') {
                return;
            }
            if (/^[\s\u00a0]+$/.test(piece)) {
                spaceFormat = space === '' ? run.format : spaceFormat;
                space += piece;
                return;
            }
            if (space !== '' && lineHasText) {
                items.push({text: spaceHtml(space), format: spaceFormat});
            }
            space = '';
            items.push({text: escapeHtml(piece), format: run.format});
            lineHasText = true;
        });
    });
    while (items.length && items[0].br) {
        items.shift();
    }
    while (items.length && items[items.length - 1].br) {
        items.pop();
    }
    if (!items.some((item) => item.text)) {
        return '';
    }
    let html = '';
    let open = [];
    items.forEach((item) => {
        const wanted = item.br ? open : ORDER.filter((key) => item.format[key]).map((key) => ({key, value: item.format[key]}));
        let common = 0;
        while (common < open.length && common < wanted.length && open[common].key === wanted[common].key
                && open[common].value === wanted[common].value) {
            common++;
        }
        html += open.slice(common).reverse().map((entry) => CLOSE[entry.key]).join('');
        html += wanted.slice(common).map((entry) => openTag(entry)).join('');
        open = wanted;
        html += item.br ? '<br>' : item.text;
    });
    return html + open.slice().reverse().map((entry) => CLOSE[entry.key]).join('');
};

/**
 * The inline content of an element, split at its images: [{html}, {image}, {html}, ...], empty parts left out.
 *
 * @param {Element} element The element.
 * @param {Object} context The conversion context: classes and image(element).
 * @returns {Object[]}
 */
export const inlineParts = (element, context) => {
    const parts = [];
    let runs = [];
    const flush = () => {
        const html = serialise(runs);
        if (html !== '') {
            parts.push({html});
        }
        runs = [];
    };
    // The element's own classes and style count too: Excel formats a cell through its class.
    inlineRuns(element, context, formatOf(element, {}, context.classes)).forEach((run) => {
        if (run.image) {
            flush();
            parts.push({image: run.image});
        } else {
            runs.push(run);
        }
    });
    flush();
    return parts;
};
