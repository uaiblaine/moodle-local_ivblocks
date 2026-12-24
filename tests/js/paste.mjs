// Headless checks of paste and Markdown (docs/PLAN-v3.md S5): Office paste (the fixtures into ProseMirror trees),
// Markdown shortcuts, paste and import, and the caps on paste. It loads amd/build under jsdom with a small AMD
// loader, so run `mdl grunt` after an amd/src edit.
// Run: tests/js/run.sh paste [--write] (tests/js/README.md). --write regenerates tests/fixtures/paste/expected-pm/*.json
// from the pipeline instead of comparing with them.
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';

// The bundle's one-line source would hide the message: print the stack only.
const report = (e) => {
    console.log(`ERROR ${String(e && e.stack || e).split('\n').slice(0, 8).map((l) => l.slice(0, 200)).join('\n')}`);
    process.exit(2);
};
process.on('uncaughtException', report);
process.on('unhandledRejection', report);

// The plugin's root, two levels up from tests/js: the harness reads amd/build, the lang packs and the fixtures there.
const root = new URL('../../', import.meta.url).pathname;
const dom = new JSDOM('<!doctype html><html><body><div id="modal"><form><div id="holder"></div></form></div></body></html>',
    {pretendToBeVisual: true});
for (const key of Object.getOwnPropertyNames(dom.window)) {
    if (!(key in globalThis)) {
        try {
            globalThis[key] = dom.window[key];
        } catch (e) {
            // Read-only.
        }
    }
}
globalThis.window = dom.window;
globalThis.document = dom.window.document;
document.elementFromPoint = () => null;
dom.window.HTMLElement.prototype.getClientRects = function() {
    return [];
};
dom.window.Range.prototype.getClientRects = () => [];
dom.window.Range.prototype.getBoundingClientRect = () => ({left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0});
class Observer {
    observe() {
        return null;
    }
    unobserve() {
        return null;
    }
    disconnect() {
        return null;
    }
}
globalThis.ResizeObserver = dom.window.ResizeObserver = Observer;
// jsdom has no ClipboardEvent; ProseMirror's pasteHTML() makes one to run a paste through the view's handlers.
globalThis.ClipboardEvent = dom.window.ClipboardEvent = class extends dom.window.Event {
    constructor(type, init = {}) {
        super(type, init);
        this.clipboardData = init.clipboardData || null;
    }
};
globalThis.IntersectionObserver = dom.window.IntersectionObserver = Observer;
// Moodle's lazy import (the Markdown bundle) looks for an AMD window.define, then calls window.require.
dom.window.define = Object.assign(() => null, {amd: {}});
dom.window.require = (deps, resolve, reject) => {
    try {
        resolve(...deps.map((dep) => load(dep)));
    } catch (e) {
        reject(e);
    }
};

const modules = {};
const load = (name) => {
    if (name in modules) {
        return modules[name];
    }
    const file = `${root}amd/build/${name.slice('local_ivblocks/'.length)}.min.js`;
    let value;
    const define = (...args) => {
        const factory = args.pop();
        const deps = Array.isArray(args[args.length - 1]) ? args.pop() : [];
        const exported = {};
        const result = typeof factory === 'function'
            ? factory(...deps.map((dep) => (dep === 'exports' ? exported : load(dep)))) : factory;
        value = result === undefined ? exported : result;
    };
    define.amd = {};
    new Function('define', readFileSync(file, 'utf8'))(define);
    modules[name] = value;
    return value;
};

let failures = 0;
let passes = 0;
const check = (label, condition, detail) => {
    if (condition) {
        passes++;
        console.log(`ok   ${label}`);
    } else {
        failures++;
        console.log(`FAIL ${label}${detail === undefined ? '' : ': ' + JSON.stringify(detail)}`);
    }
};
const tick = (ms = 10) => new Promise((r) => setTimeout(r, ms));

// The tool config, in the shape of editor_strings::tool_config().
const strings = {
    label: 'Content', placeholder: 'Type / for blocks', help: 'Keyboard help',
    slash: {label: 'Insert a block', empty: 'Nothing found', paragraph: 'Text', heading2: 'Título 2', heading3: 'Heading 3',
        heading4: 'Heading 4', bulletList: 'Bulleted list', orderedList: 'Numbered list', quote: 'Quote', divider: 'Divider', toc: 'Table of contents',
        table: 'Table', image: 'Image', moodleImage: 'Image from Moodle files', embed: 'Video', accordion: 'Accordion',
        reveal: 'Reveal', flipcard: 'Flip card', callout: 'Callout', markdown: 'Import Markdown'},
    selection: {label: 'Formatting', bold: 'Bold', italic: 'Italic', underline: 'Underline', strike: 'Strikethrough',
        code: 'Inline code', highlight: 'Highlight', highlightNone: 'No highlight', textColor: 'Text colour',
        textColorNone: 'Default colour', link: 'Link', subscript: 'Subscript',
        superscript: 'Superscript', alignLeft: 'Align left', alignCenter: 'Centre', alignRight: 'Align right',
        alignJustify: 'Justify', more: 'More', turnInto: 'Turn into'},
    link: {add: 'Add a link', edit: 'Link', url: 'Link address', remove: 'Remove link', invalid: 'Bad link', ok: 'OK',
        cancel: 'Cancel'},
    prompt: {embed: 'Video link', embedInvalid: 'Not a video', ok: 'OK', cancel: 'Cancel'},
    block: {label: 'Block actions', insert: 'Insert below', grip: 'Drag', turnInto: 'Turn into', duplicate: 'Duplicate',
        moveUp: 'Move up', moveDown: 'Move down', delete: 'Delete'},
    table: {label: 'Table', addRowAbove: 'Row above', addRowBelow: 'Row below', addColumnLeft: 'Column left',
        addColumnRight: 'Column right', deleteRow: 'Delete row', deleteColumn: 'Delete column', headerRow: 'Header row',
        merge: 'Merge', split: 'Split', delete: 'Delete table', maxRows: 'At most 50 rows.', maxColumns: 'At most 12 columns.'},
    full: {label: 'Editor actions', undo: 'Undo', redo: 'Redo', markdown: 'Import Markdown'},
    nodes: {delete: 'Delete', callout: 'Callout', calloutTitle: 'Title', calloutBody: 'Message', accordion: 'Accordion',
        exclusive: 'One open', addPanel: 'Add panel', panel: 'Panel', panelOpen: 'Open', panelTitle: 'Panel title',
        panelBody: 'Panel content', reveal: 'Reveal', revealLabel: 'Button label', revealDefaultLabel: 'Show answer',
        revealPrompt: 'Prompt', revealBody: 'Answer', flipcard: 'Flip card', flipcardFront: 'Front', flipcardBack: 'Back',
        flipcardImage: 'Front image', front: 'Front', back: 'Back', imageUpload: 'Upload', moodleImage: 'Moodle image',
        embed: 'Video', toc: 'Table of contents', tocEmpty: 'Headings you add (levels 2 to 4) are listed here.'},
    limits: {maxBlocks: 'At most 500 blocks.', containerBlocks: 'At most 50 blocks in a body.',
        accordionPanels: 'At most 30 panels.', flipcardRun: 'At most 24 cards in a grid.',
        toc: 'A document holds one table of contents.', mathLength: 'A formula holds at most 20 characters.'},
    image: {image: 'Image', alt: 'Alt', caption: 'Caption', wide: 'Wide', replace: 'Replace image', pending: 'No file yet.'},
    markdown: {title: 'Import Markdown', text: 'Markdown text', placeholder: 'Type here', file: 'Open a file',
        convert: 'Convert to blocks', cancel: 'Cancel', empty: 'Nothing to import.', fileError: 'Unreadable.',
        fileTooLarge: 'Too large.'},
    paste: {imagesSkipped: 'Images skipped: {count}.', imagesPending: 'Images to choose: {count}.',
        blocksDropped: 'Blocks left out: {count}.', columnsDropped: 'Columns left out: {count} (12 max).',
        tablesSplit: 'Table split (50 rows).', listsSplit: 'List continued (200 items).', listsFlattened: 'Lists flattened (3 levels).',
        imagesForeign: 'Images without their file: {count}.', filesForeign: 'Files left out: {count}.'},
    highlights: [{name: 'yellow', color: '#fff3cd', label: 'Yellow'}, {name: 'green', color: '#d1e7dd', label: 'Green'},
        {name: 'blue', color: '#cff4fc', label: 'Blue'}, {name: 'red', color: '#f8d7da', label: 'Red'},
        {name: 'grey', color: '#e2e3e5', label: 'Grey'}],
    textColours: [{name: 'blue', label: 'Blue'}, {name: 'red', label: 'Red'}, {name: 'green', label: 'Green'},
        {name: 'grey', label: 'Grey'}],
};

const {mount} = load('local_ivblocks/editor/editor');
const commands = load('local_ivblocks/editor/commands');
const {HANDLE_RULES, lineBelow, insertBelow} = load('local_ivblocks/editor/handles');
const {editLink} = load('local_ivblocks/editor/bubble');
const {TextSelection, NodeSelection, Fragment} = load('local_ivblocks/libraries/tiptap');

const holder = document.getElementById('holder');
let modalEscapes = 0;
document.getElementById('modal').addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        modalEscapes++;
    }
});
// The server's caps as fbform::editor_limits() passes them.
const LIMITS = {tableRows: 50, tableColumns: 12, maxBlocks: 500, containerBlocks: 50, accordionPanels: 30, flipcardRun: 24, toc: 1,
    listDepth: 3, listItems: 200};
let toasts = [];
const fresh = (content, extra = {}) => {
    toasts = [];
    const errors = [];
    const made = mount(holder, {
        content, strings, imageTypes: ['image/png'], limits: LIMITS,
        notify: (message) => toasts.push(message),
        upload: async() => 'http://x/draftfile.php/5/user/draft/1/new.png',
        pickMoodle: async() => 'http://x/draftfile.php/5/user/draft/1/picked.png',
        onContentError: (error, created) => errors.push([error.message, created]),
        ...extra,
    });
    made.errors = errors;
    return made;
};
const text = (t) => (t ? [{type: 'text', text: t}] : []);
const p = (t) => ({type: 'paragraph', content: text(t)});
const titled = (type, title, blocks, attrs) => ({type, ...(attrs ? {attrs} : {}),
    content: [{type: 'ivTitle', content: text(title)}, {type: 'ivBody', content: blocks}]});
const doc = (...blocks) => ({type: 'doc', content: blocks});
const outline = (node) => {
    if (node.type === 'text') {
        return node.text;
    }
    const inner = (node.content || []).map(outline).join(',');
    // The document's trailing empty line (StarterKit's trailing node) is left out of the outline.
    return node.type === 'doc' ? inner.replace(/(.),paragraph\(\)$/, '$1') : `${node.type}(${inner})`;
};
const findPos = (editor, predicate) => {
    let found = null;
    editor.state.doc.descendants((node, pos) => {
        if (found === null && predicate(node)) {
            found = pos;
        }
    });
    return found;
};
const caretIn = (editor, textContent, offset = 1) => {
    const pos = findPos(editor, (node) => node.isTextblock && node.textContent === textContent);
    editor.view.dispatch(editor.state.tr.setSelection(TextSelection.create(editor.state.doc, pos + 1 + offset)));
};
const key = (editor, name, options = {}) => {
    const event = new window.KeyboardEvent('keydown', {key: name, bubbles: true, cancelable: true, ...options});
    editor.view.dom.dispatchEvent(event);
    return event;
};
const caret = (editor) => {
    const {$from} = editor.state.selection;
    return `${$from.parent.textContent}@${$from.parentOffset}`;
};


// ---- S5 ----
import {readdirSync, writeFileSync, mkdirSync, existsSync} from 'node:fs';
const WRITE = process.argv.includes('--write');
const FIX = `${root}tests/fixtures/paste/`;
const OUT = `${FIX}expected-pm/`;
const {cleanOffice, officeSource} = load('local_ivblocks/paste/office');
const {cleanForEditor, PENDING} = load('local_ivblocks/editor/officepaste');
const fit = load('local_ivblocks/editor/fit');
const md = load('local_ivblocks/editor/markdown');
const ps = (count, prefix = 'p') => Array.from({length: count}, (v, i) => p(`${prefix}${i + 1}`));
const caretAtEnd = (editor, textContent) => {
    const pos = findPos(editor, (node) => node.isTextblock && node.textContent === textContent);
    const node = editor.state.doc.nodeAt(pos);
    editor.view.dispatch(editor.state.tr.setSelection(TextSelection.create(editor.state.doc, pos + 1 + node.content.size)));
};

// A clipboard as a paste event carries it; ProseMirror reads getData() and files.
const clipboard = (types, files = []) => ({
    getData: (type) => types[type] || '',
    files,
    types: Object.keys(types),
});
const pasteEvent = (editor, types, files) => {
    const event = new ClipboardEvent('paste', {bubbles: true, cancelable: true, clipboardData: clipboard(types, files)});
    editor.view.dom.dispatchEvent(event);
    return event;
};
let uploads = [];
const uploader = async(file) => {
    uploads.push(file);
    return `http://x/draftfile.php/5/user/draft/1/${file.name}`;
};
// Waits for the late part of a paste (uploads, the lexer) through the editor's own settled().
const settle = async(made) => {
    await made.settled();
    await tick(5);
};

// 1. The fixtures, pasted into an empty editor through a real paste event.
const fixtures = [];
readdirSync(`${FIX}word`).filter((name) => name.endsWith('.html')).sort().forEach((name) => {
    const rtfFile = `${FIX}word/${name.replace(/\.html$/, '.rtf')}`;
    fixtures.push({name: `word-${name.replace(/\.html$/, '')}`, path: `word/${name}`, types: {'text/html': readFileSync(`${FIX}word/${name}`, 'utf8'),
        'text/rtf': existsSync(rtfFile) ? readFileSync(rtfFile, 'utf8') : ''}});
});
readdirSync(`${FIX}excel`).filter((name) => name.endsWith('.json')).sort().forEach((name) => {
    const data = JSON.parse(readFileSync(`${FIX}excel/${name}`, 'utf8'));
    // Excel puts a picture of the range beside its HTML: a PNG file on the clipboard (D3 of PLAN-paste.md).
    fixtures.push({name: `excel-${name.replace(/\.json$/, '')}`, path: `excel/${name}`, types: {'text/html': data['text/html'],
        'text/plain': data['text/plain']}, files: [new File([new Uint8Array([137, 80, 78, 71])], 'image.png', {type: 'image/png'})]});
});
readdirSync(`${FIX}gdocs`).filter((name) => name.endsWith('.html')).sort().forEach((name) => {
    fixtures.push({name: `gdocs-${name.replace(/\.html$/, '')}`, path: `gdocs/${name}`, types: {'text/html': readFileSync(`${FIX}gdocs/${name}`, 'utf8')}});
});
if (WRITE) {
    mkdirSync(OUT, {recursive: true});
}
let fixturePasses = 0;
const fixtureFailures = [];
for (const fixture of fixtures) {
    uploads = [];
    const made = fresh(undefined, {upload: uploader});
    pasteEvent(made.editor, fixture.types, fixture.files || []);
    await settle(made);
    const result = {
        fixture: fixture.name,
        path: fixture.path,
        source: officeSource(fixture.types['text/html']),
        html: cleanForEditor(fixture.types['text/html'], {rtf: fixture.types['text/rtf'] || '', uploads: true}).html,
        doc: made.editor.getJSON(),
        note: toasts.join(' | '),
        uploads: uploads.map((file) => `${file.name} ${file.type} ${file.size}`),
    };
    const file = `${OUT}${fixture.name}.json`;
    if (WRITE) {
        writeFileSync(file, JSON.stringify(result, null, 2) + '\n');
        fixturePasses++;
        continue;
    }
    const expected = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null;
    if (expected && JSON.stringify(expected) === JSON.stringify(result)) {
        fixturePasses++;
    } else {
        fixtureFailures.push(fixture.name);
    }
}
check(`every fixture pastes into its expected ProseMirror tree (${fixturePasses}/${fixtures.length})`,
    fixtureFailures.length === 0 && fixtures.length === 44, fixtureFailures);

// 1b. What the trees hold, read by eye in expected-pm and pinned here.
const tree = (name) => JSON.parse(readFileSync(`${OUT}${name}.json`, 'utf8'));
const types = (node) => (node.content || []).map((child) => child.type).join(',');
const find = (node, predicate, found = []) => {
    if (predicate(node)) {
        found.push(node);
    }
    (node.content || []).forEach((child) => find(child, predicate, found));
    return found;
};
const textOf = (node) => (node.type === 'text' ? node.text : (node.content || []).map(textOf).join(''));
const synthetic = tree('word-document-comments-footnotes.synthetic').doc;
check('Word: Title and Heading 1 become level 2 headings', find(synthetic, (n) => n.type === 'heading')
    .map((n) => `${n.attrs.level}:${textOf(n)}`).join('|') === '2:Guia da unidade|2:Objetivos',
find(synthetic, (n) => n.type === 'heading').map((n) => `${n.attrs.level}:${textOf(n)}`));
check('Word: a bulleted list holds a sublist', find(synthetic, (n) => n.type === 'bulletList')[0].content[0].content[1].type
    === 'bulletList');
const numbered = find(synthetic, (n) => n.type === 'orderedList')[0];
check('Word: a numbered list keeps its start (3) and its lettered sublist', numbered.attrs.start === 3
    && numbered.content[0].content[1].type === 'orderedList', numbered.attrs);
check('Word: the quote style is a quote', find(synthetic, (n) => n.type === 'blockquote').length === 1);
const synthTable = find(synthetic, (n) => n.type === 'table')[0];
check('Word: the bold first row is the heading row, its bold gone', synthTable.content[0].content.every((c) => c.type === 'tableHeader')
    && !JSON.stringify(synthTable.content[0]).includes('"bold"'));
check('Word: the merged row keeps colspan 2', synthTable.content[2].content[0].attrs.colspan === 2);
check('Word: two paragraphs in a cell stay two', synthTable.content[1].content[0].content.length === 2);
check('Word: highlight is a highlight mark', JSON.stringify(synthetic).includes('"highlight"'));
check('Word: comments are dropped', !JSON.stringify(synthetic).includes('AB1') && !JSON.stringify(synthetic).includes('Revisar'));
check('Word: the footnote follows the text after a divider', types(synthetic).endsWith('horizontalRule,paragraph')
    && textOf(synthetic.content[synthetic.content.length - 1]).startsWith('[1]'));
const skip = tree('word-list-multi-skip-level-deep.word2016').doc;
const depth = (node, d = 0) => Math.max(LISTS(node) ? d + 1 : d, ...(node.content || []).map((c) => depth(c, LISTS(node) ? d + 1 : d)));
function LISTS(node) {
    return node.type === 'bulletList' || node.type === 'orderedList';
}
check('Word: a skipped and too deep level nests no deeper than 3 lists, no item lost', depth(skip) === 3
    && ['Aaa', 'Bbb', 'Ccc', 'Ddd', 'Eee', 'Fff', 'Ggg'].every((t) => textOf(skip).includes(t)), [depth(skip), textOf(skip)]);
const mixed = tree('word-list-nested-mixed.word2016').doc;
check('Word: mixed nesting (a numbered list in a bulleted one) is kept', mixed.content[0].type === 'bulletList'
    && mixed.content[0].content[0].content[1].type === 'orderedList');
const strike = tree('word-basic-styles-strikethrough-ending-text.word2016').doc;
check('Word: strikethrough is kept as a mark', JSON.stringify(strike).includes('"strike"'));
const offline = tree('word-image-offline.word2016');
check('Word on Windows: file: images come from the RTF, uploaded as files', offline.uploads.length > 0
    && find(offline.doc, (n) => n.type === 'image').every((n) => n.attrs.src.startsWith('http://x/draftfile.php/')),
offline.uploads);
check('Word on Windows: no pending stand-in survives', !JSON.stringify(offline.doc).includes(PENDING));
const safariImage = tree('word-image-offline.safari.word2016');
check('Word via Safari: blob images that cannot be read are dropped with a note', !find(safariImage.doc, (n) => n.type === 'image').length
    && /Images skipped: \d+\./.test(safariImage.note), safariImage.note);
const online = tree('word-image-online-offline.word2016');
check('Word on Windows: an online picture comes from the RTF like the others (three uploads, in order)',
    online.uploads.length === 3 && find(online.doc, (n) => n.type === 'image').length === 3, online.uploads);
const grades = tree('excel-grades-formatting.mac').doc;
check('Excel: one table with a heading row, the PNG beside it ignored', types(grades) === 'table,paragraph' && !find(grades, (n) => n.type === 'image').length
    && grades.content[0].content[0].content.every((c) => c.type === 'tableHeader'), types(grades));
check('Excel: class-based italic and underline land on the cells', JSON.stringify(grades).includes('"italic"')
    && JSON.stringify(grades).includes('"underline"'));
check('Excel: < and & are text', textOf(grades).includes('Bruno <Lima> & Cia'));
const merged = tree('excel-merged-breaks-link.mac').doc;
check('Excel: merged cells keep colspan and rowspan', find(merged, (n) => n.attrs && n.attrs.colspan > 1).length > 0
    && find(merged, (n) => n.attrs && n.attrs.rowspan > 1).length > 0);
check('Excel: a line break in a cell is a hard break; the link is kept', JSON.stringify(merged).includes('"hardBreak"')
    && JSON.stringify(merged).includes('"link"'));
const oversize = tree('excel-oversize-61x14.mac');
const tables = oversize.doc.content.filter((n) => n.type === 'table');
check('Excel 61 x 14: split into two tables of at most 50 rows, 12 columns, the heading row repeated',
    tables.length === 2 && tables.every((t) => t.content.length <= 50 && t.content.every((r) => r.content.length <= 12))
    && JSON.stringify(tables[1].content[0]) === JSON.stringify(tables[0].content[0]),
tables.map((t) => `${t.content.length}x${t.content[0].content.length}`));
check('…and the note names both', oversize.note.includes('Columns left out: 2') && oversize.note.includes('Table split'), oversize.note);
const bold = tree('gdocs-bold-wrapper.chrome').doc;
check('Google Docs: the bold wrapper is removed', JSON.stringify(bold) === JSON.stringify({type: 'doc', content: [
    {type: 'paragraph', attrs: {textAlign: null, animate: null}, content: [{type: 'text', text: 'Hello world'}]}]}),
    JSON.stringify(bold));
const gnested = tree('gdocs-nested-ordered-lists.chrome').doc;
check('Google Docs: a list inside a list belongs to the item before it', gnested.content[0].content[0].content[1]
    && gnested.content[0].content[0].content[1].type === 'orderedList' && textOf(gnested.content[0].content[0].content[0]) === '1');
check('Google Docs: nesting stops at 3 lists, nothing lost', depth(gnested) === 3 && textOf(gnested).includes('1121'));

// 2. The cleaner alone: headings one level down, within 2 to 4.
const headings = cleanForEditor('<html><body class="x"><p class=MsoTitle>T</p><h1>A</h1><h2>B</h2><h3>C</h3><h5>E</h5>'
    + '<p class=MsoNormal style="mso-x:1">.</p></body></html>', {}).html;
check('cleanForEditor: Title and H1 to H2, H2 to H3, H3 and deeper to H4', headings.startsWith('<h2>T</h2><h2>A</h2><h3>B</h3><h4>C</h4><h4>E</h4>'),
    headings);
const imgs = cleanForEditor('<p class=MsoNormal>x</p><img src="data:image/png;base64,iVBORw0KGgo="><img src="https://e.x/a.png">',
    {uploads: true});
check('cleanForEditor: a data image waits for its upload, a web image is dropped and counted', imgs.images.length === 1
    && imgs.html.includes(`${PENDING}0`) && imgs.notices.imagesSkipped === 1 && !imgs.html.includes('e.x'), imgs);
const dropped = cleanForEditor('<p class=MsoNormal>x</p><img src="data:image/png;base64,iVBORw0KGgo=">', {uploads: false});
check('cleanForEditor: without an upload step (a drop) the image is dropped', dropped.images.length === 0
    && dropped.notices.imagesSkipped === 1);
check('the Word source is still the cleaner\'s, Google Docs now too', officeSource('<p class=MsoNormal>x</p>') === 'word'
    && officeSource('<b id="docs-internal-guid-1">x</b>') === 'gdocs' && officeSource('<p>x</p>') === null);

// 3. A failed upload drops its image; a real upload keeps it.
{
    const made = fresh(undefined, {upload: async() => null});
    pasteEvent(made.editor, {'text/html': readFileSync(`${FIX}word/image-offline.word2016.html`, 'utf8'),
        'text/rtf': readFileSync(`${FIX}word/image-offline.word2016.rtf`, 'utf8')});
    await settle(made);
    check('an image whose upload fails is left out (the upload told the author)', !find(made.editor.getJSON(), (n) => n.type === 'image').length
        && made.editor.getText().includes('This word contains some pictures'));
}
// The paste lands where the caret was, even when the author typed while the images uploaded.
{
    let release = null;
    const made = fresh({type: 'doc', content: [p('before'), p('after')]}, {upload: () => new Promise((resolve) => {
        release = () => resolve('http://x/draftfile.php/5/user/draft/1/late.png');
    })});
    const {editor} = made;
    caretIn(editor, 'before', 6);
    pasteEvent(editor, {'text/html': '<p class=MsoNormal>Pasted</p><img src="data:image/png;base64,iVBORw0KGgo=">'});
    await tick(5);
    editor.commands.insertContentAt(1, 'X');
    release();
    await settle(made);
    const json = editor.getJSON();
    check('a late paste lands where the caret was, mapped through later typing', outline(json).startsWith('paragraph(Xbefore),paragraph(Pasted),image()')
        || outline(json).startsWith('paragraph(XbeforePasted),image()'), outline(json));
    check('…with its uploaded image', find(json, (n) => n.type === 'image')[0].attrs.src.endsWith('late.png'));
}

// 3b. Text colour (PLAN-v4, D2): a style="color" from Word or the web brings none in; our own span keeps its name.
{
    const styled = fresh({type: 'doc', content: [p('')]});
    pasteEvent(styled.editor, {'text/html': '<p><span style="color:#ff0000">x</span></p>'});
    await settle(styled);
    check('a pasted style="color" brings no textColor mark', !JSON.stringify(styled.editor.getJSON()).includes('textColor')
        && textOf(styled.editor.getJSON()).includes('x'), styled.editor.getJSON());
    const named = fresh({type: 'doc', content: [p('')]});
    pasteEvent(named.editor, {'text/html': '<p><span data-iv-color="red">x</span></p>'});
    await settle(named);
    check('a pasted span[data-iv-color] keeps its palette name', JSON.stringify(named.editor.getJSON())
        .includes('{"type":"textColor","attrs":{"color":"red"}}'), named.editor.getJSON());
    const forged = fresh({type: 'doc', content: [p('')]});
    pasteEvent(forged.editor, {'text/html': '<p><span data-iv-color="red d-none">x</span></p>'});
    await settle(forged);
    check('a pasted colour name that is not one word adds no class to the editor', !forged.editor.getHTML().includes('d-none')
        && !JSON.stringify(forged.editor.getJSON()).includes('d-none'), forged.editor.getHTML());
}

// 4. Markdown: the detection, the mapping and the paste.
const lexer = await md.loadLexer();
check('the lexer loads from the lazy bundle', typeof lexer === 'function');
const conv = (text) => md.markdownNodes(lexer(text));
check('plain paragraphs are not Markdown', !md.isMarkdown(lexer('One line.\n\nAnother line.')));
check('a bare URL is not Markdown', !md.isMarkdown(lexer('https://www.youtube.com/watch?v=abc')));
check('a heading, a list, emphasis, a written link are', ['# T', '- a', 'a **b**', '[a](https://x.y)']
    .every((t) => md.isMarkdown(lexer(t))));
check('isPlainHtml: none, a code editor\'s divs; not Word, not rich HTML', md.isPlainHtml('')
    && md.isPlainHtml('<div><span style="color:red"># x</span></div>') && !md.isPlainHtml('<p class=MsoNormal>x</p>')
    && !md.isPlainHtml('<ul><li>x</li></ul>'));
const levels = conv('# a\n\n## b\n\n### c\n\n#### d\n\n##### e').nodes.map((n) => n.attrs.level).join('');
check('headings clamp: # and ## to 2, ### to 3, deeper to 4', levels === '22344', levels);
const code = conv('```\nif (a < b) {\n    x();\n}\n```').nodes;
check('a code block is one paragraph of inline code with hard breaks, indentation kept', code.length === 1
    && code[0].type === 'paragraph' && code[0].content.filter((n) => n.type === 'hardBreak').length === 2
    && code[0].content[2].text === '    x();' && code[0].content[0].marks[0].type === 'code',
JSON.stringify(code));
const image = conv('Look ![a cat](https://e.x/cat.png) here').nodes;
check('an image becomes a placeholder after its paragraph, never an external image', image.length === 2
    && image[1].type === 'image' && image[1].attrs.src === '' && image[1].attrs.alt === 'a cat' && !JSON.stringify(image).includes('e.x'),
JSON.stringify(image));
const html = conv('Text <b>bold</b> here\n\n<div>block</div>').nodes;
check('HTML in Markdown stays text', textOf(html[0]) === 'Text <b>bold</b> here' && textOf(html[1]) === '<div>block</div>'
    && !JSON.stringify(html).includes('"type":"bold"'), JSON.stringify(html));
const links = conv('[ok](https://x.y) [bad](javascript:alert(1)) [mail](mailto:a@b.c)').nodes;
check('links: http(s) and mailto kept, others lose the link', JSON.stringify(links).includes('https://x.y')
    && JSON.stringify(links).includes('mailto:a@b.c') && !JSON.stringify(links).includes('javascript'));
const inline = conv('a **b** _c_ `d<e` ~~f~~ &amp; g').nodes[0].content;
check('inline: bold, italic, code (alone), strike; entities decoded', JSON.stringify(inline) === JSON.stringify([
    {type: 'text', text: 'a '}, {type: 'text', text: 'b', marks: [{type: 'bold'}]}, {type: 'text', text: ' '},
    {type: 'text', text: 'c', marks: [{type: 'italic'}]}, {type: 'text', text: ' '}, {type: 'text', text: 'd<e', marks: [{type: 'code'}]},
    {type: 'text', text: ' '}, {type: 'text', text: 'f', marks: [{type: 'strike'}]}, {type: 'text', text: ' & g'}]), JSON.stringify(inline));
const lists = conv('3. three\n4. four\n   - sub\n\n- [ ] task').nodes;
check('lists: a start number, a nested list, a task list without its box', lists[0].attrs.start === 3
    && lists[0].content[1].content[1].type === 'bulletList' && lists[1].type === 'bulletList' && textOf(lists[1]) === 'task',
JSON.stringify(lists));
const table = conv('| a | b |\n|---|---|\n| 1 | 2 |').nodes[0];
check('a GFM table: a row of header cells, then cells', table.type === 'table' && table.content[0].content[0].type === 'tableHeader'
    && table.content[1].content[1].type === 'tableCell');
const quote = conv('> q1\n>\n> - item').nodes[0];
check('a quote holds its blocks', quote.type === 'blockquote' && types(quote) === 'paragraph,bulletList', types(quote));

{
    const made = fresh(doc(p('')));
    const {editor} = made;
    caretIn(editor, '', 0);
    const text = '## Title\n\nSome **bold** and a [link](https://moodle.org).\n\n1. one\n2. two\n\n![pic](x.png)\n\n---\n';
    pasteEvent(editor, {'text/plain': text});
    await settle(made);
    check('Markdown pasted as plain text becomes blocks', outline(editor.getJSON())
        .startsWith('heading(Title),paragraph(Some ,bold, and a ,link,.),orderedList(listItem(paragraph(one)),listItem(paragraph(two))),image(),horizontalRule'),
    outline(editor.getJSON()));
    check('…and the note counts the image to choose', toasts.join() === 'Images to choose: 1.', toasts);
    const pending = holder.querySelector('.local-ivblocks-ed-waiting');
    check('the placeholder shows the hint and the two choices, Moodle files first', pending
        && pending.querySelector('.local-ivblocks-ed-pendingimage').hidden === false
        && pending.querySelector('img').hidden === true
        && [...pending.querySelectorAll('.local-ivblocks-ed-pendingimage button')].map((b) => b.textContent).join('|')
        === 'Moodle image|Upload');
    pending.querySelector('.local-ivblocks-ed-pendingimage button').dispatchEvent(new window.MouseEvent('click', {bubbles: true}));
    await tick(20);
    const chosen = find(editor.getJSON(), (n) => n.type === 'image')[0];
    check('"Image from Moodle files" fills it, alt kept', chosen.attrs.src.endsWith('picked.png') && chosen.attrs.alt === 'pic',
        chosen.attrs);
    check('…and it shows as an image', holder.querySelector('.local-ivblocks-ed-waiting') === null);
}
{
    const made = fresh(doc(p('ab')));
    const {editor} = made;
    caretIn(editor, 'ab', 1);
    pasteEvent(editor, {'text/plain': 'x **y** z'});
    await settle(made);
    check('inline Markdown goes in at the caret, in the line', outline(editor.getJSON()) === 'paragraph(ax ,y, zb)', outline(editor.getJSON()));
    caretIn(editor, 'ax y zb', 0);
    pasteEvent(editor, {'text/plain': 'plain words'});
    await settle(made);
    check('plain text is ProseMirror\'s own paste', editor.getText().startsWith('plain words'), editor.getText());
    pasteEvent(editor, {'text/plain': '# Not markdown', 'text/html': '<h1>Rich</h1>'});
    await settle(made);
    check('text beside rich HTML is not read as Markdown', !editor.getText().includes('# Not markdown')
        && !find(editor.getJSON(), (n) => n.type === 'heading' && textOf(n) === 'Not markdown').length, outline(editor.getJSON()));
}
{
    const made = fresh(doc(titled('callout', 'Title', [p('body')])));
    const {editor} = made;
    caretIn(editor, 'Title', 5);
    pasteEvent(editor, {'text/plain': '- a\n- b'});
    await settle(made);
    check('in a title a paste stays text (no Markdown, no blocks)', outline(editor.getJSON()).startsWith('callout(ivTitle(Title'),
        outline(editor.getJSON()));
}

// 5. The typing shortcuts: StarterKit's input rules, and the heading rule of schema.js.
const typeText = (editor, text) => {
    for (const ch of text) {
        const {from, to} = editor.state.selection;
        const handled = editor.view.someProp('handleTextInput', (f) => f(editor.view, from, to, ch,
            () => editor.state.tr.insertText(ch, from, to)));
        if (!handled) {
            editor.view.dispatch(editor.state.tr.insertText(ch, from, to));
        }
    }
};
for (const [typed, level] of [['# ', 2], ['## ', 2], ['### ', 3], ['#### ', 4], ['##### ', 4]]) {
    const made = fresh(doc(p('')));
    caretIn(made.editor, '', 0);
    typeText(made.editor, `${typed}Head`);
    const first = made.editor.getJSON().content[0];
    check(`typing "${typed}" makes a level ${level} heading`, first.type === 'heading' && first.attrs.level === level
        && textOf(first) === 'Head', JSON.stringify(first));
}
for (const [typed, kind] of [['- ', 'bulletList'], ['1. ', 'orderedList'], ['> ', 'blockquote']]) {
    const made = fresh(doc(p('')));
    caretIn(made.editor, '', 0);
    typeText(made.editor, `${typed}x`);
    check(`typing "${typed}" makes a ${kind}`, made.editor.getJSON().content[0].type === kind);
}
{
    const made = fresh(doc(p('')));
    caretIn(made.editor, '', 0);
    typeText(made.editor, 'a **b** `c` ');
    const json = JSON.stringify(made.editor.getJSON());
    check('typing **b** and `c` makes bold and code', json.includes('"bold"') && json.includes('"code"'), json);
    const titledMade = fresh(doc(titled('callout', '', [p('x')])));
    caretIn(titledMade.editor, '', 0);
    typeText(titledMade.editor, '# T');
    check('"# " in a title stays text', titledMade.editor.getJSON().content[0].content[0].content[0].text === '# T');
}

// 6. The import: the "/" entry and the full-screen button open the dialogue; Convert inserts at the caret.
{
    const made = fresh(doc(p('first'), p('')));
    const {editor} = made;
    caretIn(editor, '', 0);
    editor.commands.insertContent('/mark');
    await tick();
    const option = [...holder.querySelectorAll('[role="option"]')].find((o) => o.textContent === 'Import Markdown');
    check('"/mark" finds "Import Markdown"', Boolean(option));
    key(editor, 'Enter');
    await tick();
    let dialog = holder.querySelector('.local-ivblocks-ed-mddialog');
    check('the dialogue opens, named, with a text area and a file input', dialog && dialog.getAttribute('role') === 'dialog'
        && dialog.getAttribute('aria-label') === 'Import Markdown' && dialog.querySelector('textarea')
        && dialog.querySelector('input[type="file"]'));
    await tick(40);
    check('…focused on its text area, after the menu\'s own focus', document.activeElement === dialog.querySelector('textarea'));
    const buttons = () => [...dialog.querySelectorAll('button')];
    buttons()[0].dispatchEvent(new window.MouseEvent('click', {bubbles: true}));
    check('Convert with nothing says so and stays open', dialog.isConnected && dialog.querySelector('.local-ivblocks-ed-error')
        .textContent === 'Nothing to import.');
    dialog.querySelector('textarea').value = '### Imported\n\n- one\n- two';
    buttons()[0].dispatchEvent(new window.MouseEvent('click', {bubbles: true}));
    await settle(made);
    check('Convert inserts the blocks where the "/" was, and closes', !dialog.isConnected
        && outline(editor.getJSON()) === 'paragraph(first),heading(Imported),bulletList(listItem(paragraph(one)),listItem(paragraph(two)))',
    outline(editor.getJSON()));
    const full = holder.querySelector('.local-ivblocks-ed-fulltoolbar [aria-label="Import Markdown"]');
    full.dispatchEvent(new window.MouseEvent('click', {bubbles: true}));
    dialog = holder.querySelector('.local-ivblocks-ed-mddialog');
    check('the full-screen button opens it too', Boolean(dialog));
    const fileInput = dialog.querySelector('input[type="file"]');
    Object.defineProperty(fileInput, 'files', {value: [new File(['# From a file ção'], 'notes.md', {type: 'text/markdown'})],
        configurable: true});
    fileInput.dispatchEvent(new window.Event('change'));
    await tick(20);
    check('a .md file is read into the text area, accents kept', dialog.querySelector('textarea').value === '# From a file ção',
        dialog.querySelector('textarea').value);
    Object.defineProperty(fileInput, 'files', {value: [{size: md.FILE_MAX + 1, name: 'big.md'}], configurable: true});
    fileInput.dispatchEvent(new window.Event('change'));
    check('a file over the limit is refused with a message', dialog.querySelector('.local-ivblocks-ed-error').textContent === 'Too large.');
    dialog.dispatchEvent(new window.KeyboardEvent('keydown', {key: 'Escape', bubbles: true}));
    check('Escape closes it without a change, and the modal stays', !dialog.isConnected && modalEscapes === 0);
}

// 7. The caps on paste and import: what fits goes in, the rest is left out and counted.
{
    const made = fresh(doc(...ps(495)));
    const {editor} = made;
    caretAtEnd(editor, 'p495');
    pasteEvent(editor, {'text/plain': Array.from({length: 20}, (v, i) => `# H${i}`).join('\n\n')});
    await settle(made);
    check('Markdown at the document cap: what fits goes in, the document stays at 500', editor.state.doc.childCount === 500
        && editor.getText().includes('H0') && !editor.getText().includes('H19'), editor.state.doc.childCount);
    check('…and the note says how many were left out', /Blocks left out: \d+\./.test(toasts.join()), toasts);
}
{
    const made = fresh(doc(titled('callout', 'c', ps(49, 'b')), p('top')));
    const {editor} = made;
    caretAtEnd(editor, 'b49');
    pasteEvent(editor, {'text/html': '<p class=MsoNormal>w1</p><p class=MsoNormal>w2</p><p class=MsoNormal>w3</p>'});
    await settle(made);
    const body = editor.state.doc.child(0).child(1);
    check('Word into a body with one place left: the body stays at 50', body.childCount === 50, body.childCount);
}
{
    const made = fresh(doc(...ps(500)));
    const {editor} = made;
    caretAtEnd(editor, 'p500');
    editor.view.dispatch(editor.state.tr.insertText(''));
    pasteEvent(editor, {'text/html': '<table><tr><td>a</td></tr><tr><td>b</td></tr></table><p>x</p>'});
    await settle(made);
    check('nothing fits at a full document: refused, the cap named', editor.state.doc.childCount === 500
        && toasts.includes('At most 500 blocks.'), toasts);
}
const caps = {...LIMITS};
const deep = {type: 'bulletList', content: [{type: 'listItem', content: [p('1'), {type: 'bulletList', content: [{type: 'listItem',
    content: [p('2'), {type: 'bulletList', content: [{type: 'listItem', content: [p('3'), {type: 'bulletList', content: [
        {type: 'listItem', content: [p('4'), {type: 'bulletList', content: [{type: 'listItem', content: [p('5')]}]}]}]}]},
        {type: 'listItem', content: [p('3b')]}]}]}]}]}]};
const fd = fit.fitContent([deep], caps);
check('fit: lists deeper than 3 bring their items up to level 3, in order', depth(fd.nodes[0]) === 3
    && textOf(fd.nodes[0]) === '123453b' && fd.notices.listsFlattened === 1, [depth(fd.nodes[0]), textOf(fd.nodes[0]), fd.notices]);
const long = {type: 'orderedList', attrs: {start: 5}, content: Array.from({length: 450}, (v, i) => ({type: 'listItem', content: [p(`i${i}`)]}))};
const fl = fit.fitContent([long], caps);
check('fit: 450 items make lists of 200, 200 and 50, numbering carried', fl.nodes.map((n) => `${n.content.length}@${n.attrs.start}`)
    .join(',') === '200@5,200@205,50@405' && fl.notices.listsSplit === 1, fl.nodes.map((n) => n.content.length));
const wide = {type: 'table', content: Array.from({length: 3}, () => ({type: 'tableRow', content: [
    {type: 'tableCell', attrs: {colspan: 10}, content: [p('a')]}, {type: 'tableCell', attrs: {colspan: 4}, content: [p('b')]},
    {type: 'tableCell', content: [p('c')]}]}))};
const fw = fit.fitContent([wide], caps);
check('fit: columns past 12 go, a span crossing the edge is clipped', fw.nodes[0].content[0].content.length === 2
    && fw.nodes[0].content[0].content[1].attrs.colspan === 2 && fw.notices.columnsDropped === 3, fw.notices);
const tall = {type: 'table', content: Array.from({length: 120}, (v, i) => ({type: 'tableRow', content: [
    {type: i ? 'tableCell' : 'tableHeader', attrs: {rowspan: i === 48 ? 5 : 1}, content: [p(`r${i}`)]}]}))};
const ft = fit.fitContent([tall], caps);
check('fit: 120 rows make tables of 50, 50 and 22, each after the first led by the heading row',
    ft.nodes.map((n) => n.content.length).join(',') === '50,50,22' && textOf(ft.nodes[1].content[0]) === 'r0'
    && textOf(ft.nodes[1].content[1]) === 'r50', ft.nodes.map((n) => n.content.length));
check('fit: a row span is clipped at its table\'s end', ft.nodes[0].content[48].content[0].attrs.rowspan === 2);
const crowded = {type: 'blockquote', content: ps(60, 'q')};
const fc = fit.fitContent([crowded], caps);
check('fit: a quote keeps its first 50 blocks', fc.nodes[0].content.length === 50 && fc.notices.blocksDropped === 10);
check('fit: content within every cap is unchanged', !fit.fitContent([p('a'), deep.content[0].content[0]], caps).changed);
{
    const made = fresh(doc(p('')));
    const {editor} = made;
    caretIn(editor, '', 0);
    pasteEvent(editor, {'text/html': '<ul><li>1<ul><li>2<ul><li>3<ul><li>4</li></ul></li></ul></li></ul></li></ul>'});
    await settle(made);
    check('any HTML paste is fitted too: a 4-level web list keeps 3 levels and every item', depth(editor.getJSON()) === 3
        && editor.getText().replace(/\s/g, '') === '1234' && toasts.join().includes('Lists flattened'), [depth(editor.getJSON()), toasts]);
}

// 8. A paste that starts with a block other than a paragraph lands as whole blocks beside a non-empty textblock.
{
    const heading = {'text/html': '<h2>Head</h2><p>tail</p>'};
    const run = async(where, types = heading) => {
        const made = fresh(doc(p('Pasted below')));
        const {editor} = made;
        if (where === 'end') {
            caretAtEnd(editor, 'Pasted below');
        } else {
            caretIn(editor, 'Pasted below', where === 'start' ? 0 : 6);
        }
        pasteEvent(editor, types);
        await settle(made);
        return editor.getJSON().content.map((n) => `${n.type}${n.attrs && n.attrs.level ? n.attrs.level : ''}:${textOf(n)}`);
    };
    const end = await run('end');
    check('heading-first paste at the end of a paragraph: the heading is its own block after it',
        end.slice(0, 3).join('|') === 'paragraph:Pasted below|heading2:Head|paragraph:tail', end);
    const start = await run('start');
    check('heading-first paste at the start of a paragraph: the blocks go before it',
        start.slice(0, 3).join('|') === 'heading2:Head|paragraph:tail|paragraph:Pasted below', start);
    const middle = await run('middle');
    check('heading-first paste in the middle of a paragraph: it is split around the blocks',
        middle.slice(0, 4).join('|') === 'paragraph:Pasted|heading2:Head|paragraph:tail|paragraph: below', middle);
    const plain = await run('end', {'text/html': '<p>one</p>'});
    check('a plain paragraph pasted at the end joins the line', plain[0] === 'paragraph:Pasted belowone', plain);
    const text = await run('end', {'text/plain': ' more'});
    check('inline text pasted at the end joins the line', text[0] === 'paragraph:Pasted below more', text);
    const word = await run('end', {'text/html': readFileSync(`${FIX}word/document-comments-footnotes.synthetic.html`, 'utf8')});
    check('the Word fixture pasted after a non-empty paragraph keeps its first heading',
        word[0] === 'paragraph:Pasted below' && word[1] === 'heading2:Guia da unidade', word.slice(0, 3));
    const made = fresh(doc(p('')));
    caretIn(made.editor, '', 0);
    pasteEvent(made.editor, heading);
    await settle(made);
    check('an empty paragraph is replaced by the pasted heading', made.editor.getJSON().content[0].type === 'heading',
        made.editor.getJSON().content.map((n) => n.type));
}

// 9. A paste carrying a second table of contents keeps one (PLAN-v4, D4): the others are left out, and the limits text says so.
{
    const tocs = (ed) => JSON.stringify(ed.getJSON()).split('tableOfContents').length - 1;
    const html = '<p>before</p><div data-iv-toc></div><p>after</p>';
    let made = fresh(doc(p('one'), {type: 'tableOfContents'}, p('')));
    caretIn(made.editor, '', 0);
    pasteEvent(made.editor, {'text/html': html});
    await settle(made);
    check('a table of contents pasted into a document that has one is left out, the rest goes in', tocs(made.editor) === 1
        && made.editor.getText().includes('before') && made.editor.getText().includes('after'), made.editor.getText());
    check('…and the limits text tells the author', toasts.includes('A document holds one table of contents.'), toasts);
    made = fresh(doc(p('')));
    caretIn(made.editor, '', 0);
    pasteEvent(made.editor, {'text/html': '<div data-iv-toc></div><p>mid</p><div data-iv-toc></div>'});
    await settle(made);
    check('two in one paste keep the first', tocs(made.editor) === 1 && made.editor.getText().includes('mid'), made.editor.getJSON());
    made = fresh(doc(p('')));
    caretIn(made.editor, '', 0);
    pasteEvent(made.editor, {'text/html': '<div data-iv-toc></div>'});
    await settle(made);
    check('one into a document with none goes in', tocs(made.editor) === 1, made.editor.getJSON());
    check('fitContent leaves the first and counts the rest', (() => {
        const result = fit.fitContent([{type: 'tableOfContents'}, p('a'), {type: 'tableOfContents'}], {...LIMITS, toc: 1,
            containerBlocks: 50, listDepth: 3, listItems: 200, tableRows: 50, tableColumns: 12});
        return result.tocsDropped === 1 && result.nodes.length === 2;
    })());
}

// 10. Formulas (PLAN-v4, D5): the Markdown import maps $…$ and $$ blocks, and a formula over the cap is left out with
// the limits note.
{
    const lexer = await md.loadLexer();
    const nodesOf = (text) => md.markdownNodes(lexer(text)).nodes;
    const inline = nodesOf('Area $\\pi r^2$ and **bold**');
    check('Markdown: $…$ inside text becomes an inline formula, its TeX as typed', JSON.stringify(inline[0].content)
        === JSON.stringify([{type: 'text', text: 'Area '}, {type: 'inlineMath', attrs: {latex: '\\pi r^2'}},
            {type: 'text', text: ' and '}, {type: 'text', text: 'bold', marks: [{type: 'bold'}]}]), inline);
    check('Markdown: a lone $a$ makes a paragraph of one formula, and counts as Markdown', JSON.stringify(nodesOf('$a$'))
        === JSON.stringify([{type: 'paragraph', content: [{type: 'inlineMath', attrs: {latex: 'a'}}]}])
        && md.isMarkdown(lexer('$a$')));
    const prices = nodesOf('It costs $5 and $10 today, or $ x$.');
    check('Markdown: prices and a TeX starting with a space stay text, by Pandoc\'s rule',
        !JSON.stringify(prices).includes('inlineMath') && !md.isMarkdown(lexer('It costs $5 and $10 today.')), prices);
    check('Markdown: an escaped \\$ opens nothing', !JSON.stringify(nodesOf('a \\$x$ b')).includes('inlineMath'));
    const display = nodesOf('Before\n\n$$\nx^2 + y_1 * z_2 * w\n\\frac{a}{b}\n$$\n\nAfter');
    check('Markdown: $$ on lines of their own around TeX becomes a block formula, emphasis marks untouched',
        JSON.stringify(display) === JSON.stringify([
            {type: 'paragraph', content: [{type: 'text', text: 'Before'}]},
            {type: 'blockMath', attrs: {latex: 'x^2 + y_1 * z_2 * w\n\\frac{a}{b}'}},
            {type: 'paragraph', content: [{type: 'text', text: 'After'}]},
        ]), display);
    check('Markdown: a $$ block inside a list item too', JSON.stringify(nodesOf('- item\n\n  $$\n  a\n  $$\n'))
        .includes('"blockMath"'));
    check('the paste hint sees maths', md.mayBeMarkdown('see $x$ here') && md.mayBeMarkdown('$$\nx\n$$'));

    let made = fresh(doc(p('first'), p('')));
    caretIn(made.editor, '', 0);
    pasteEvent(made.editor, {'text/plain': 'The area is $\\pi r^2$.\n\n$$\ne = mc^2\n$$'});
    await settle(made);
    const json = JSON.stringify(made.editor.getJSON());
    check('a Markdown paste brings both formulas in', json.includes('"inlineMath"') && json.includes('"latex":"\\\\pi r^2"')
        && json.includes('"blockMath"') && json.includes('"latex":"e = mc^2"'), made.editor.getJSON());

    const tex = 'x'.repeat(30);
    made = fresh(doc(p('')), {limits: {...LIMITS, mathLength: 20}});
    caretIn(made.editor, '', 0);
    pasteEvent(made.editor, {'text/html': `<p>a<span data-iv-math data-latex="${tex}"></span>b</p>`
        + '<div data-iv-math data-latex="y^2"></div><table><tr><td><div data-iv-math data-latex="' + tex + '"></div></td></tr></table>'});
    await settle(made);
    const pasted = JSON.stringify(made.editor.getJSON());
    check('a pasted formula over the cap is left out, the others go in', !pasted.includes(tex) && pasted.includes('"latex":"y^2"')
        && made.editor.getText().includes('ab'), made.editor.getJSON());
    check('…and the limits text says why', toasts.includes('A formula holds at most 20 characters.'), toasts);
    check('…and a cell it emptied keeps a line', made.editor.getJSON().content.some((n) => n.type === 'table'));
    toasts = [];
    made = fresh(doc(p('')), {limits: {...LIMITS, mathLength: 20}});
    caretIn(made.editor, '', 0);
    pasteEvent(made.editor, {'text/html': '<p>a<span data-iv-math data-latex="z"></span></p>'});
    await settle(made);
    check('a formula within the cap pastes with no note', JSON.stringify(made.editor.getJSON()).includes('"latex":"z"')
        && toasts.length === 0, toasts);
    const fitted = fit.fitContent([{type: 'paragraph', content: [{type: 'inlineMath', attrs: {latex: tex}}]},
        {type: 'blockMath', attrs: {latex: 'ok'}}], {...LIMITS, mathLength: 20});
    check('fitContent drops the formula over the cap and counts it', fitted.mathDropped === 1 && fitted.changed
        && JSON.stringify(fitted.nodes) === JSON.stringify([{type: 'paragraph', content: []},
            {type: 'blockMath', attrs: {latex: 'ok'}}]), fitted);
    check('fitContent with no cap given keeps it', fit.fitContent([{type: 'blockMath', attrs: {latex: tex}}], LIMITS).mathDropped === 0);
}

// 12. What names a file the save cannot keep (fbmain.js isDraftFile(), here one draft item), pasted or dropped: it is taken
// out here and said (PLAN-paste.md, D12).
{
    const own = 'http://x/draftfile.php/5/user/draft/1/';
    const other = 'http://x/draftfile.php/5/user/draft/2/';
    const ownFile = (src) => src.startsWith(own);
    const start = (content = doc(p(''))) => {
        const made = fresh(content, {ownFile});
        made.editor.commands.focus('start');
        return made;
    };
    const all = (editor, type) => find(editor.getJSON(), (n) => n.type === type);
    const paste = async(html, content) => {
        const made = start(content);
        pasteEvent(made.editor, {'text/html': html});
        await settle(made);
        return made.editor;
    };

    let editor = await paste('<p>x</p><img src="https://e.example/a.png" alt="A cat"><p>y</p>');
    check('a web page\'s image becomes a place to choose its file, its alternative text kept', all(editor, 'image').length === 1
        && all(editor, 'image')[0].attrs.src === '' && all(editor, 'image')[0].attrs.alt === 'A cat'
        && editor.getText().includes('x') && editor.getText().includes('y'), editor.getJSON());
    check('and the author is told', toasts.join() === 'Images without their file: 1.', toasts);
    editor = await paste(`<p>x</p><img src="${own}a.png" alt="Mine">`);
    check('an image the save can keep pastes as it is, with no note', all(editor, 'image')[0].attrs.src === `${own}a.png`
        && toasts.length === 0, [editor.getJSON(), toasts]);
    editor = await paste(`<img src="${other}a.png"><img src="http://x/pluginfile.php/9/mod_flexbook/content/3/b.png">`);
    check('images of a learner\'s page and of a draft that is not the author\'s are not', all(editor, 'image').length === 2
        && all(editor, 'image').every((n) => n.attrs.src === '') && toasts.join() === 'Images without their file: 2.', toasts);
    editor = await paste('<ul><li><p>one</p><img src="https://e.example/a.png"></li></ul><table><tbody><tr><td>'
        + '<img src="https://e.example/b.png"></td></tr></tbody></table>');
    check('in a list item and a cell too', all(editor, 'image').length === 2
        && all(editor, 'image').every((n) => n.attrs.src === '') && all(editor, 'table').length === 1, editor.getJSON());

    const cards = (base) => `<div data-iv-file="" data-src="${base}a.pdf" data-title="Syllabus"></div>`
        + `<div data-iv-audio="" data-src="${base}a.mp3" data-title=""></div>`;
    editor = await paste(cards(other));
    check('a file or an audio card whose file cannot be kept is left out, its title kept as text', all(editor, 'file').length === 0
        && all(editor, 'audio').length === 0 && editor.getText().includes('Syllabus') && toasts.join() === 'Files left out: 2.',
        [editor.getJSON(), toasts]);
    editor = await paste(cards(own));
    check('cards whose files can be kept paste whole', all(editor, 'file').length === 1 && all(editor, 'audio').length === 1
        && toasts.length === 0, [editor.getJSON(), toasts]);
    // The gallery, video and bookmark carry their files in attributes: copy them as the editor does.
    const nodes = [
        {type: 'gallery', attrs: {images: [{src: `${own}1.png`, alt: 'one', caption: ''}, {src: `${other}2.png`, alt: 'two', caption: ''}],
            caption: ''}},
        {type: 'gallery', attrs: {images: [{src: `${other}3.png`, alt: '', caption: ''}], caption: ''}},
        {type: 'video', attrs: {src: `${own}v.mp4`, poster: `${other}p.png`, caption: '', loop: false,
            tracks: [{src: `${other}t.vtt`, lang: 'en', label: ''}, {src: `${own}u.vtt`, lang: 'pt', label: ''}]}},
        {type: 'bookmark', attrs: {url: 'https://a.example/', title: 'T', description: '', publisher: '', thumbnail: `${other}b.png`}},
    ];
    const html = fresh(doc(...nodes)).editor.getHTML();
    editor = await paste(html);
    const galleries = all(editor, 'gallery');
    check('a gallery keeps its own images, and one left with none goes', galleries.length === 1
        && galleries[0].attrs.images.map((image) => image.alt).join() === 'one', galleries);
    check('a video keeps its own file and subtitles, without the foreign cover', all(editor, 'video').length === 1
        && all(editor, 'video')[0].attrs.poster === '' && all(editor, 'video')[0].attrs.tracks.map((t) => t.lang).join() === 'pt',
        all(editor, 'video'));
    check('a link preview keeps its link and texts without the foreign image', all(editor, 'bookmark').length === 1
        && all(editor, 'bookmark')[0].attrs.title === 'T' && all(editor, 'bookmark')[0].attrs.thumbnail === '', all(editor, 'bookmark'));
    check('each file left out is counted', toasts.join() === 'Files left out: 5.', toasts);

    // HTML dropped from a page never reaches handlePaste.
    const drop = async(types, files = []) => {
        const made = start(doc(p('here')));
        made.editor.view.posAtCoords = () => ({pos: 1, inside: 0});
        const event = new window.MouseEvent('drop', {bubbles: true, cancelable: true});
        Object.defineProperty(event, 'dataTransfer', {value: clipboard(types, files)});
        made.editor.view.dom.dispatchEvent(event);
        await settle(made);
        return made.editor;
    };
    editor = await drop({'text/html': '<p>dropped</p><img src="https://e.example/a.png" alt="A cat">'});
    check('a drop of a page\'s content is held to the same rule, and said', editor.getText().includes('dropped')
        && all(editor, 'image').length === 1 && all(editor, 'image')[0].attrs.src === ''
        && toasts.join() === 'Images without their file: 1.', [editor.getJSON(), toasts]);
    editor = await drop({'text/html': '<img src="https://e.example/a.png">'}, [new window.File(['x'], 'a.png', {type: 'image/png'})]);
    check('a picture dragged with its file is uploaded, with no note', all(editor, 'image').length === 1
        && all(editor, 'image')[0].attrs.src === `${own}new.png` && toasts.length === 0, [editor.getJSON(), toasts]);
}

console.log(`\n${passes} passed, ${failures} failed`);
process.exit(failures ? 1 : 0);
