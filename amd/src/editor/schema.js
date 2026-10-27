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
 * The extensions that make the editor's schema: every node, mark and node attribute a document may hold.
 *
 * This list is one of the three places a node type lives (PLAN-v3, D2): the server's allow-list and the
 * renderer must agree with it. vendor/tiptap/schema.mjs loads this module from amd/build and writes the
 * schema it builds to tests/fixtures/schema.json, which PHPUnit compares with the allow-list; rebuild
 * amd/build and run it after any change here. The editor adds its interface extensions (menus, handles,
 * placeholder, file handler) to this list; none of those changes the schema.
 *
 * @module     local_ivblocks/editor/schema
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import {
    StarterKit, Image, Highlight, TextAlign, Subscript, Superscript, TableKit, Node, Mark, mergeAttributes, textblockTypeInputRule,
} from 'local_ivblocks/libraries/tiptap';
import {EntranceAttribute} from 'local_ivblocks/editor/entrance';

/**
 * The image node with the attributes of D2: the caption, drawn as the figure's figcaption by the learner
 * render, and `wide`, which the Editor.js migration keeps from an image's "stretched".
 *
 * @type {object}
 */
const IvImage = Image.extend({
    addAttributes() {
        return {
            ...(this.parent ? this.parent() : {}),
            caption: {'default': ''},
            wide: {'default': false},
        };
    },
}).configure({allowBase64: false});

/**
 * A node attribute kept as a data attribute of the node's element, so the editor's HTML (copy, paste,
 * drag) carries it.
 *
 * @param {string} name The attribute's name in the data attribute, e.g. "exclusive" for data-exclusive.
 * @param {*} fallback The default value.
 * @param {Function} read Turns the data attribute's text, or null when it is missing, into the value.
 * @returns {object} The attribute's spec.
 */
const dataAttribute = (name, fallback, read) => ({
    'default': fallback,
    parseHTML: (element) => read(element.getAttribute(`data-${name}`)),
    renderHTML: (attributes) => ({[`data-${name}`]: String(attributes[name])}),
});

/**
 * A gallery's images as a clean list: objects with a string src, their text fields strings, a size kept only when both
 * values are positive integers. Anything else in the attribute (a paste from elsewhere) is left out.
 *
 * @param {*} value The `images` attribute.
 * @returns {Object[]}
 */
export const imagesOf = (value) => (Array.isArray(value) ? value : [])
    .filter((image) => image && typeof image === 'object' && typeof image.src === 'string' && image.src !== '')
    .map((image) => {
        const clean = {
            src: image.src,
            alt: typeof image.alt === 'string' ? image.alt : '',
            caption: typeof image.caption === 'string' ? image.caption : '',
        };
        if (Number.isInteger(image.width) && Number.isInteger(image.height) && image.width > 0 && image.height > 0) {
            clean.width = image.width;
            clean.height = image.height;
        }
        return clean;
    });

/**
 * The `images` attribute as the schema reads it from the data attribute of the card's element (editor/schema.js).
 *
 * @param {string|null} text The data attribute's JSON.
 * @returns {Object[]}
 */
export const parseImages = (text) => {
    try {
        return imagesOf(JSON.parse(text || '[]'));
    } catch (e) {
        return [];
    }
};

/**
 * A video's subtitle tracks as a clean list: objects with a string src, their language and label strings. Anything else
 * in the attribute (a paste from elsewhere) is left out; the server checks each file and language again
 * (document::video_track()).
 *
 * @param {*} value The `tracks` attribute.
 * @returns {Object[]} {src, lang, label}.
 */
export const tracksOf = (value) => (Array.isArray(value) ? value : [])
    .filter((track) => track && typeof track === 'object' && typeof track.src === 'string' && track.src !== '')
    .map((track) => ({
        src: track.src,
        lang: typeof track.lang === 'string' ? track.lang : '',
        label: typeof track.label === 'string' ? track.label : '',
    }));

/**
 * The `tracks` attribute as the schema reads it from the data attribute of the video card's element.
 *
 * @param {string|null} text The data attribute's JSON.
 * @returns {Object[]}
 */
export const parseTracks = (text) => {
    try {
        return tracksOf(JSON.parse(text || '[]'));
    } catch (e) {
        return [];
    }
};

/**
 * A byte count read from a data attribute: a non-negative integer, or null for none.
 *
 * @param {string|null} value The data attribute's text.
 * @returns {number|null}
 */
const bytes = (value) => (/^\d+$/.test(value || '') ? Number(value) : null);

/**
 * An atom block of our own, drawn by its node view and stored with its attributes as data attributes of a div marked
 * with `data-iv-<name>`, which also parses it back.
 *
 * @param {string} name The node's name, which names the marker too.
 * @param {Function} attributes Returns the node's attribute specs.
 * @returns {object} A Tiptap node extension.
 */
const card = (name, attributes) => Node.create({name, group: 'block', atom: true, selectable: true, draggable: true,
    addAttributes: attributes,
    parseHTML: () => [{tag: `div[data-iv-${name}]`}],
    renderHTML: ({HTMLAttributes}) => ['div', mergeAttributes(HTMLAttributes, {[`data-iv-${name}`]: ''})]});

/**
 * A flag read from a data attribute: only the text "true" sets it.
 *
 * @param {string|null} value The data attribute's text.
 * @returns {boolean}
 */
const flag = (value) => value === 'true';

/**
 * A text read from a data attribute.
 *
 * @param {string|null} value The data attribute's text.
 * @returns {string}
 */
const text = (value) => value || '';

/**
 * A node rendered as a div marked with a data attribute of its own, which also parses it back.
 *
 * @param {string} marker The data attribute naming the node, e.g. "data-iv-callout".
 * @returns {object} The parseHTML and renderHTML of a node spec.
 */
const marked = (marker) => ({
    parseHTML() {
        return [{tag: `div[${marker}]`}];
    },
    renderHTML({HTMLAttributes}) {
        return ['div', mergeAttributes(HTMLAttributes, {[marker]: ''}), 0];
    },
});

/**
 * The text colour mark: one attribute, `color`, holding a palette name (document::TEXT_COLOURS), never a hex
 * value. It renders as a span the page's own classes colour, and parses only that span, so a Word or web paste
 * with a style="color:..." brings no colour in (PLAN-v4, D2).
 *
 * @type {object}
 */
const TextColor = Mark.create({
    name: 'textColor',
    addAttributes() {
        return {
            color: {
                'default': null,
                // A name is lower-case letters only: anything else would add classes of its own to the editor's span.
                parseHTML: (element) => (/^[a-z]+$/.test(element.getAttribute('data-iv-color') || '')
                    ? element.getAttribute('data-iv-color') : null),
                renderHTML: (attributes) => (attributes.color ? {
                    'data-iv-color': attributes.color,
                    'class': `local-ivblocks-color local-ivblocks-color-${attributes.color}`,
                } : {}),
            },
        };
    },
    parseHTML() {
        return [{tag: 'span[data-iv-color]'}];
    },
    renderHTML({HTMLAttributes}) {
        return ['span', HTMLAttributes, 0];
    },
    addCommands() {
        return {
            setTextColor: (color) => ({commands}) => commands.setMark(this.name, {color}),
            unsetTextColor: () => ({commands}) => commands.unsetMark(this.name),
        };
    },
});

/**
 * The document: blocks, and the containers and the table of contents that sit at its top level only. A container
 * holds an ivBody, an ivBody holds blocks, and no block is a container, so the nesting is one level deep by
 * construction (PLAN-v3, D2; the server's document::CONTAINER_TYPES). The table of contents is in a group of its
 * own, `toc`, so no body, item or cell can hold it (PLAN-v4, D4; document::TOC_TYPES).
 *
 * @type {object}
 */
const IvDoc = Node.create({
    name: 'doc',
    topNode: true,
    content: '(block | container | toc)+',
});

/**
 * Our own nodes, schema only: name, group, content, attributes and the HTML they parse and render. Their
 * node views and menus come with the editor UI (PLAN-v3, S2 and S3). Each has a twin in
 * classes/local/document.php and templates/node.mustache.
 *
 * - ivTitle: a container's title, text without marks (an accordion panel's title, a reveal's prompt, a
 *   callout's title, a flip card's front);
 * - ivBody: a container's blocks;
 * - callout (tone, emoji), accordion (exclusive) of accordionPanel (open), reveal (label), flipcard (with an optional
 *   front image): the containers;
 * - embed: a YouTube or Vimeo video by service and id, its player URL rebuilt by the server on render;
 * - button: an atom block with a text, a URL and an alignment (left, or centre), drawn on the learner's page as the theme's
 *   primary button (PLAN-v5, D3; document::button());
 * - gallery: an atom block holding its images in `images`, a list of {src, alt, caption, width, height}, and a caption
 *   (PLAN-v5, D4; document::gallery()). The list travels as JSON in one data attribute of the card's element, which
 *   copy and paste inside the editor carry whole, sizes included; child img elements would need a rule per field;
 * - file, audio and video: atom blocks holding one file of the item's area each (PLAN-v5, D5 and D6; document::file_card(),
 *   audio(), video()). A file card has a title, a caption and the file's name and size, which the server reads from the
 *   stored file at save; an audio has a title; a video has an optional poster image, a caption, `loop` and its WebVTT
 *   subtitle tracks, a list of {src, lang, label} that travels as JSON in one data attribute, as a gallery's images do;
 * - bookmark: an atom block holding a web link, the page's title, description and publisher, and an optional thumbnail, a
 *   file of the item's area (PLAN-v5, D7; document::bookmark()), filled by the link preview service or by hand;
 * - tableOfContents: an atom with no attributes and no content, at the document's top level, at most one (the
 *   limits guard holds the number). It renders as an empty marker: the server lists the document's headings at
 *   render, and the node view draws the same list while editing;
 * - inlineMath and blockMath: a formula as TeX in `latex`, an inline atom without marks and a block atom (PLAN-v4, D5).
 *   The names and the attribute are Tiptap's Mathematics extension's, so a later switch reads the same documents.
 *   Neither sits in an ivTitle, whose `text*` excludes both. Each renders as an empty marker holding the TeX in
 *   data-latex; the learner's page draws it with Moodle's MathJax filter, and editor/math.js gives the views.
 *
 * @returns {Array} Tiptap node extensions.
 */
const ownNodes = () => [
    IvDoc,
    Node.create({name: 'ivTitle', content: 'text*', marks: '', defining: true, ...marked('data-iv-title')}),
    Node.create({name: 'ivBody', content: 'block+', defining: true, ...marked('data-iv-body')}),
    Node.create({name: 'callout', group: 'container', content: 'ivTitle ivBody', isolating: true,
        addAttributes: () => ({
            tone: dataAttribute('tone', 'warning', (value) => value || 'warning'),
            emoji: dataAttribute('emoji', '', text),
        }),
        ...marked('data-iv-callout')}),
    Node.create({name: 'accordion', group: 'container', content: 'accordionPanel+', isolating: true,
        addAttributes: () => ({exclusive: dataAttribute('exclusive', false, flag)}),
        ...marked('data-iv-accordion')}),
    Node.create({name: 'accordionPanel', content: 'ivTitle ivBody', isolating: true,
        addAttributes: () => ({open: dataAttribute('open', false, flag)}),
        ...marked('data-iv-panel')}),
    Node.create({name: 'reveal', group: 'container', content: 'ivTitle ivBody', isolating: true,
        addAttributes: () => ({label: dataAttribute('label', '', text)}),
        ...marked('data-iv-reveal')}),
    Node.create({name: 'flipcard', group: 'container', content: 'ivTitle image? ivBody', isolating: true,
        ...marked('data-iv-flipcard')}),
    Node.create({name: 'embed', group: 'block', atom: true,
        addAttributes: () => ({
            service: dataAttribute('service', '', text),
            id: dataAttribute('id', '', text),
            caption: dataAttribute('caption', '', text),
        }),
        ...marked('data-iv-embed')}),
    // No content hole: an atom has no content, which marked() would give it.
    Node.create({name: 'tableOfContents', group: 'toc', atom: true, selectable: true, draggable: true,
        parseHTML: () => [{tag: 'div[data-iv-toc]'}],
        renderHTML: () => ['div', {'data-iv-toc': ''}]}),
    // A button card: an atom block with no content hole. Its target is checked by the server (document::button()).
    Node.create({name: 'button', group: 'block', atom: true, selectable: true, draggable: true,
        addAttributes: () => ({
            text: dataAttribute('text', '', text),
            url: dataAttribute('url', '', text),
            align: dataAttribute('align', 'left', (value) => (value === 'center' ? 'center' : 'left')),
        }),
        parseHTML: () => [{tag: 'div[data-iv-button]'}],
        renderHTML: ({HTMLAttributes}) => ['div', mergeAttributes(HTMLAttributes, {'data-iv-button': ''})]}),
    // A gallery card: an atom block, its images in one JSON data attribute (parseImages()).
    Node.create({name: 'gallery', group: 'block', atom: true, selectable: true, draggable: true,
        addAttributes: () => ({
            images: {
                'default': [],
                parseHTML: (element) => parseImages(element.getAttribute('data-images')),
                renderHTML: (attributes) => ({'data-images': JSON.stringify(imagesOf(attributes.images))}),
            },
            caption: dataAttribute('caption', '', text),
        }),
        parseHTML: () => [{tag: 'div[data-iv-gallery]'}],
        renderHTML: ({HTMLAttributes}) => ['div', mergeAttributes(HTMLAttributes, {'data-iv-gallery': ''})]}),
    card('file', () => ({
        src: dataAttribute('src', '', text),
        title: dataAttribute('title', '', text),
        caption: dataAttribute('caption', '', text),
        name: dataAttribute('name', '', text),
        size: {
            'default': null,
            parseHTML: (element) => bytes(element.getAttribute('data-size')),
            renderHTML: (attributes) => (Number.isInteger(attributes.size) ? {'data-size': String(attributes.size)} : {}),
        },
    })),
    card('audio', () => ({
        src: dataAttribute('src', '', text),
        title: dataAttribute('title', '', text),
    })),
    card('video', () => ({
        src: dataAttribute('src', '', text),
        poster: dataAttribute('poster', '', text),
        caption: dataAttribute('caption', '', text),
        loop: dataAttribute('loop', false, flag),
        tracks: {
            'default': [],
            parseHTML: (element) => parseTracks(element.getAttribute('data-tracks')),
            renderHTML: (attributes) => ({'data-tracks': JSON.stringify(tracksOf(attributes.tracks))}),
        },
    })),
    // A bookmark card (PLAN-v5, D7): a web link with the page's texts and a thumbnail copied into the item's area.
    card('bookmark', () => ({
        url: dataAttribute('url', '', text),
        title: dataAttribute('title', '', text),
        description: dataAttribute('description', '', text),
        publisher: dataAttribute('publisher', '', text),
        thumbnail: dataAttribute('thumbnail', '', text),
    })),
    Node.create({name: 'inlineMath', group: 'inline', inline: true, atom: true, marks: '', selectable: true,
        addAttributes: () => ({latex: dataAttribute('latex', '', text)}),
        parseHTML: () => [{tag: 'span[data-iv-math]'}],
        renderHTML: ({HTMLAttributes}) => ['span', mergeAttributes(HTMLAttributes, {'data-iv-math': ''})]}),
    Node.create({name: 'blockMath', group: 'block', atom: true, selectable: true,
        addAttributes: () => ({latex: dataAttribute('latex', '', text)}),
        parseHTML: () => [{tag: 'div[data-iv-math]'}],
        renderHTML: ({HTMLAttributes}) => ['div', mergeAttributes(HTMLAttributes, {'data-iv-math': ''})]}),
];

/**
 * The schema-bearing extensions, configured as the editor mounts them.
 *
 * StarterKit's code block is off (D2 has none), and so is its document, which ownNodes() replaces with one
 * that admits the containers. Headings are levels 2 to 4, and a heading made without a level is a level 2
 * one, as the server stores any level outside 2 to 4 (document::HEADER_LEVELS); text alignment applies to
 * paragraphs and headings. Typing `#` to `######` and a space at a line's start makes a heading as the Markdown
 * import maps one (editor/markdown.js headingLevel(), PLAN-markdown.md D2): `#` and `##` level 2, `###` level 3,
 * deeper level 4; Heading's own rules start at its lowest level, so `# ` would make nothing. A link renders with
 * rel="noopener" and no target, as the learner page draws it. Details, which the bundle carries, is not here: the
 * accordion and the reveal are our own nodes. Every type that may sit at the top level takes an entrance animation,
 * `animate`, a global attribute (editor/entrance.js).
 *
 * @returns {Array} Tiptap extensions.
 */
export const extensions = () => [
    StarterKit.configure({
        heading: {levels: [2, 3, 4]},
        codeBlock: false,
        document: false,
        link: {openOnClick: false, HTMLAttributes: {rel: 'noopener', target: null}},
    }).extend({
        // The bundle exports StarterKit, not Heading, and Heading writes its level's default (1) in its
        // attributes rather than in an option: the heading StarterKit adds is extended in place, which keeps
        // its place in the schema's node order.
        addExtensions() {
            return this.parent().map((extension) => (extension.name !== 'heading' ? extension : extension.extend({
                addAttributes() {
                    return {...this.parent(), level: {'default': 2, rendered: false}};
                },
                addInputRules() {
                    return [textblockTypeInputRule({
                        find: /^(#{1,6})\s$/,
                        type: this.type,
                        getAttributes: (match) => ({level: Math.min(4, Math.max(2, match[1].length))}),
                    })];
                },
            })));
        },
    }),
    IvImage,
    Highlight.configure({multicolor: true}),
    TextColor,
    TextAlign.configure({types: ['heading', 'paragraph']}),
    Subscript,
    Superscript,
    TableKit.configure({table: {resizable: false}}),
    ...ownNodes(),
    EntranceAttribute,
];
