// Headless checks of our nodes in the editor (docs/PLAN-v3.md S4): the flip card's faces and front image, the block
// caps of editor/limits.js, and what S3 left. It loads amd/build under jsdom with a small AMD loader, so run
// `mdl grunt` after an amd/src edit.
// Run: tests/js/run.sh nodes (tests/js/README.md).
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
        reveal: 'Reveal', flipcard: 'Flip card', callout: 'Callout'},
    selection: {label: 'Formatting', bold: 'Bold', italic: 'Italic', underline: 'Underline', strike: 'Strikethrough',
        code: 'Inline code', highlight: 'Highlight', highlightNone: 'No highlight', textColor: 'Text colour', textColorNone: 'Default colour', link: 'Link', subscript: 'Subscript',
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
    full: {label: 'Editor actions', undo: 'Undo', redo: 'Redo'},
    nodes: {delete: 'Delete', callout: 'Callout', calloutTitle: 'Title', calloutBody: 'Message', accordion: 'Accordion',
        exclusive: 'One open', addPanel: 'Add panel', panel: 'Panel', panelOpen: 'Open', panelTitle: 'Panel title',
        panelBody: 'Panel content', reveal: 'Reveal', revealLabel: 'Button label', revealDefaultLabel: 'Show answer',
        revealPrompt: 'Prompt', revealBody: 'Answer', flipcard: 'Flip card', flipcardFront: 'Front', flipcardBack: 'Back',
        flipcardImage: 'Front image', front: 'Front', back: 'Back', imageUpload: 'Upload', moodleImage: 'Moodle image',
        embed: 'Video', toc: 'Table of contents', tocEmpty: 'Headings you add (levels 2 to 4) are listed here.'},
    limits: {maxBlocks: 'At most 500 blocks.', containerBlocks: 'At most 50 blocks in a body.',
        accordionPanels: 'At most 30 panels.', flipcardRun: 'At most 24 cards in a grid.',
        toc: 'A document holds one table of contents.', mathLength: 'A formula holds at most 2000 characters.'},
    math: {block: 'Formula (TeX)', inline: 'Formula', tex: 'TeX', preview: 'Preview', noPreview: 'Not previewed here.',
        help: 'Formulas are drawn by MathJax.', filterOff: 'The MathJax filter is off.', settings: 'Filter settings', ok: 'OK',
        cancel: 'Cancel', filter: true, filterSettings: false},
    image: {image: 'Image', alt: 'Alt', caption: 'Caption', wide: 'Wide', replace: 'Replace image'},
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
    mathLength: 2000};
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


// ---- S4 ----
const limits = load('local_ivblocks/editor/limits');
const nodes = load('local_ivblocks/editor/nodes');
const {Slice} = load('local_ivblocks/libraries/tiptap');
const {menuButton} = load('local_ivblocks/editor/ui');

const ps = (count, prefix = 'p') => Array.from({length: count}, (v, i) => p(`${prefix}${i + 1}`));
const card = (front, back = 'back') => titled('flipcard', front, [p(back)]);
const cards = (count) => Array.from({length: count}, (v, i) => card(`c${i + 1}`));
const panel = (title) => titled('accordionPanel', title, [p(`${title} body`)], {open: false});
const accordion = (count) => ({type: 'accordion', attrs: {exclusive: false},
    content: Array.from({length: count}, (v, i) => panel(`panel${i + 1}`))});
const json = (editor) => JSON.stringify(editor.getJSON());
const fileHandler = (editor) => editor.extensionManager.extensions.find((e) => e.name === 'fileHandler');
const png = () => new window.File(['x'], 'a.png', {type: 'image/png'});
const firstPos = (editor, type) => findPos(editor, (node) => node.type.name === type);
const caretAtEnd = (editor, textContent) => {
    const pos = findPos(editor, (node) => node.isTextblock && node.textContent === textContent);
    const node = editor.state.doc.nodeAt(pos);
    editor.view.dispatch(editor.state.tr.setSelection(TextSelection.create(editor.state.doc, pos + 1 + node.content.size)));
};
const bodyCount = (editor, index = 0) => {
    const found = [];
    editor.state.doc.descendants((node) => {
        if (node.type.name === 'ivBody') {
            found.push(node.childCount);
        }
    });
    return found[index];
};

// 1. The caps and how they are counted.
const capsMissing = limits.capsOf(null);
check('no cap without the form\'s limits (no literal in the client)', capsMissing.maxBlocks === Infinity
    && capsMissing.flipcardRun === Infinity && capsMissing.tableRows === Infinity);
const caps = limits.capsOf(LIMITS);
check('the caps are the form\'s numbers', caps.maxBlocks === 500 && caps.containerBlocks === 50
    && caps.accordionPanels === 30 && caps.flipcardRun === 24 && caps.tableRows === 50);
check('a cap that is not a positive integer is no cap', limits.capsOf({maxBlocks: 'x', flipcardRun: -1}).maxBlocks === Infinity
    && limits.capsOf({flipcardRun: -1}).flipcardRun === Infinity);
let made = fresh(doc(...ps(3)));
let {editor} = made;
const schemaDoc = (content) => editor.schema.nodeFromJSON(content);
const small = {...caps, maxBlocks: 5, containerBlocks: 2, accordionPanels: 2, flipcardRun: 2};
const ex = (content) => limits.excess(schemaDoc(content), small);
check('blocks count in the document, a body and a quote; a container counts as one',
    ex(doc(p('a'), titled('callout', 't', [p('1'), p('2')]), {type: 'blockquote', content: [p('q1'), p('q2')]})).maxBlocks === 2,
    ex(doc(p('a'), titled('callout', 't', [p('1'), p('2')]), {type: 'blockquote', content: [p('q1'), p('q2')]})));
check('a list\'s and a table\'s own blocks belong to them (document::blocks())',
    ex(doc({type: 'bulletList', content: [{type: 'listItem', content: [p('1')]}, {type: 'listItem', content: [p('2')]},
        {type: 'listItem', content: [p('3')]}]}, p('a'), p('b'), p('c'), p('d'))).maxBlocks === 0);
check('a body, a quote, a list item and a cell hold containerBlocks', ex(doc(titled('callout', 't', [p('1'), p('2'), p('3')]),
    {type: 'blockquote', content: [p('1'), p('2'), p('3')]})).containerBlocks === 2);
check('an accordion holds accordionPanels', ex(doc(accordion(3))).accordionPanels === 1);
check('consecutive cards are one run; a block between starts another', ex(doc(card('a'), card('b'), card('c'))).flipcardRun === 1
    && ex(doc(card('a'), card('b'), p('x'), card('c'), card('d'))).flipcardRun === 0);
check('a flip card\'s front image is not a block', ex(doc({type: 'flipcard', content: [{type: 'ivTitle'},
    {type: 'image', attrs: {src: 'x.png'}}, {type: 'ivBody', content: [p('1'), p('2')]}]}, p('a'), p('b'))).maxBlocks === 0);
check('refusal names the most specific cap first', limits.refusalBetween({flipcardRun: 0, accordionPanels: 0,
    containerBlocks: 0, maxBlocks: 0}, {flipcardRun: 1, accordionPanels: 0, containerBlocks: 0, maxBlocks: 1}) === 'flipcardRun');

// 2. A body refuses a 51st block: typed, pasted, dropped, moved, by Tiptap's commands.
made = fresh(doc(p('top'), titled('callout', 'c', ps(50, 'b')), p('after')));
({editor} = made);
caretAtEnd(editor, 'b50');
let before = json(editor);
key(editor, 'Enter');
check('typed: Enter in a full body is refused', json(editor) === before && bodyCount(editor) === 50);
check('…and a toast names the cap', toasts.join('|') === 'At most 50 blocks in a body.', toasts);
key(editor, 'Enter');
check('the same refusal again within two seconds is not toasted twice', toasts.length === 1, toasts);
caretAtEnd(editor, 'b50');
before = json(editor);
editor.view.pasteHTML('<p>one</p><p>two</p>');
// S5 changed this contract: a paste inserts what fits and leaves out the rest (editor/fit.js), where S4 refused it whole.
check('pasted: two paragraphs into a full body: the first joins the line, the second is left out',
    bodyCount(editor) === 50 && editor.getText().includes('b50one') && !editor.getText().includes('two'), editor.getText());
caretAtEnd(editor, 'b50one');
editor.view.pasteText('x');
check('a paste that adds no block still applies', editor.state.doc.textContent.includes('b50onex'));
before = json(editor);
check('Tiptap\'s insertContent cannot bypass it', editor.commands.insertContent({type: 'horizontalRule'}) === true
    ? json(editor) === before : json(editor) === before);
// A drop: ProseMirror's drop is one transaction that inserts the dragged slice where it lands.
const afterPos = findPos(editor, (node) => node.type.name === 'paragraph' && node.textContent === 'after');
const into = findPos(editor, (node) => node.textContent === 'b25') + 1;
const dragged = editor.state.doc.slice(afterPos, afterPos + editor.state.doc.nodeAt(afterPos).nodeSize);
const drop = editor.state.tr.delete(afterPos, afterPos + dragged.size).setMeta('uiEvent', 'drop');
drop.replaceRange(drop.mapping.map(into), drop.mapping.map(into), dragged);
before = json(editor);
editor.view.dispatch(drop);
check('dropped (moved by dragging): a block moved into a full body is refused whole', json(editor) === before
    && editor.getText().includes('after'));
// Moved by the keyboard: a body with room, moved into from outside is not possible (Alt+Up leaves bodies), so
// a block leaving a full body to a full document is the keyboard's case (section 4).
made = fresh(doc(titled('callout', 'c', ps(49, 'b')), p('top')));
({editor} = made);
caretAtEnd(editor, 'b49');
key(editor, 'Enter');
check('the 50th block of a body is fine', bodyCount(editor) === 50 && toasts.length === 0, [bodyCount(editor), toasts]);
// Duplicated from the grip's menu.
const b1 = findPos(editor, (node) => node.textContent === 'b1' && node.type.name === 'paragraph');
check('duplicating a block of a full body is unavailable in the grip\'s menu',
    !limits.allows(editor.state, commands.duplicateNodeAt(editor.state, b1)));
before = json(editor);
editor.view.dispatch(commands.duplicateNodeAt(editor.state, b1));
check('…and refused if dispatched anyway', json(editor) === before && toasts.length === 1, toasts);

// 3. Undo and redo cannot bypass the cap.
made = fresh(doc(titled('callout', 'c', ps(50, 'b')), p('top')));
({editor} = made);
const b3 = findPos(editor, (node) => node.textContent === 'b3' && node.type.name === 'paragraph');
editor.view.dispatch(commands.deleteNodeAt(editor.state, b3));
check('a block deleted from a full body', bodyCount(editor) === 49);
// A change outside the history (another plugin's, say) fills the body again.
const b4 = findPos(editor, (node) => node.textContent === 'b4' && node.type.name === 'paragraph');
editor.view.dispatch(editor.state.tr.insert(b4, editor.schema.nodes.paragraph.create(null, editor.schema.text('z')))
    .setMeta('addToHistory', false));
check('…and the body is full again outside the history', bodyCount(editor) === 50);
toasts = [];
before = json(editor);
editor.commands.undo();
check('undo that would bring back a 51st block is refused', json(editor) === before && bodyCount(editor) === 50);
check('…with the toast', toasts.join() === 'At most 50 blocks in a body.', toasts);
made = fresh(doc(titled('callout', 'c', ps(49, 'b')), p('top')));
({editor} = made);
caretAtEnd(editor, 'b49');
key(editor, 'Enter');
editor.commands.undo();
check('undo takes the 50th back', bodyCount(editor) === 49);
editor.commands.redo();
check('redo puts it back, within the cap', bodyCount(editor) === 50 && toasts.length === 0);

// 4. The document refuses a 501st block, nested ones counted.
made = fresh(doc(...ps(498), titled('callout', 'c', [p('inner')])));
({editor} = made);
caretAtEnd(editor, 'inner');
before = json(editor);
key(editor, 'Enter');
check('a body with room still refuses a block past the document\'s 500', json(editor) === before
    && toasts.join() === 'At most 500 blocks.', toasts);
made = fresh(doc(...ps(500)));
({editor} = made);
caretAtEnd(editor, 'p500');
key(editor, 'Enter');
check('typed: Enter on the 500th block is refused', editor.state.doc.childCount === 500 && toasts.length === 1);
caretAtEnd(editor, 'p10');
before = json(editor);
editor.view.pasteHTML('<p>x</p><p>y</p>');
// S5: what fits goes in ("x" joins the line), the 501st block is left out, and the document stays at 500.
check('pasted: a 501st block is left out, the document stays at 500', editor.state.doc.childCount === 500
    && editor.state.doc.child(9).textContent === 'p10x' && !json(editor).includes('"y"'), editor.state.doc.child(9).textContent);
caretAtEnd(editor, 'p10x');
key(editor, 'ArrowUp', {altKey: true});
check('moved: Alt+Up still works at the cap (a move adds no block)', editor.state.doc.child(8).textContent === 'p10x',
    editor.state.doc.child(8).textContent);
// "/" on a line of its own at the cap: the entry replaces the line, so it fits; after text it does not.
made = fresh(doc(...ps(499), p('')));
({editor} = made);
caretAtEnd(editor, '');
editor.commands.insertContent('/div');
await tick();
let option = [...holder.querySelectorAll('[role="option"]')].find((o) => o.textContent === 'Divider');
check('"/div" alone on the 500th line is available (it replaces the line)', option
    && option.getAttribute('aria-disabled') !== 'true');
key(editor, 'Enter');
await tick();
check('…and inserts the divider in its place, without the empty line after it, which has no room; no toast',
    editor.state.doc.child(499).type.name === 'horizontalRule' && editor.state.doc.childCount === 500 && toasts.length === 0,
    [editor.state.doc.childCount, toasts]);
check('…the divider is selected', editor.state.selection.node && editor.state.selection.node.type.name === 'horizontalRule');
made = fresh(doc(...ps(10), p('')));
({editor} = made);
caretAtEnd(editor, '');
editor.commands.insertContent('/div');
await tick();
key(editor, 'Enter');
await tick();
check('with room, the divider still gets its empty line after it', editor.state.doc.child(10).type.name === 'horizontalRule'
    && editor.state.doc.child(11).type.name === 'paragraph' && editor.state.selection.$from.parent.type.name === 'paragraph');
made = fresh(doc(...ps(500)));
({editor} = made);
caretAtEnd(editor, 'p500');
editor.commands.insertContent(' /div');
await tick();
option = [...holder.querySelectorAll('[role="option"]')].find((o) => o.textContent === 'Divider');
check('"/div" after text on the 500th block is unavailable', option && option.getAttribute('aria-disabled') === 'true'
    && option.classList.contains('local-ivblocks-ed-refused'));
key(editor, 'Enter');
await tick();
check('picking it says why and leaves the text and the list', toasts.join() === 'At most 500 blocks.'
    && editor.getText().endsWith('p500 /div') && holder.querySelector('[role="listbox"]') !== null, [toasts, editor.getText()]);
key(editor, 'Escape');
await tick();

// An image file pasted into a full document is refused like any block; on a card's front it adds no block.
made = fresh(doc(...ps(498), card('front')));
({editor} = made);
caretAtEnd(editor, 'p5');
before = json(editor);
fileHandler(editor).options.onPaste(editor, [png()], '');
await tick(30);
check('a pasted image file past 500 blocks is refused, with the toast', json(editor) === before
    && toasts.join() === 'At most 500 blocks.', toasts);
editor.view.dispatch(editor.state.tr.setSelection(TextSelection.create(editor.state.doc,
    findPos(editor, (node) => node.type.name === 'ivTitle') + 2)));
fileHandler(editor).options.onPaste(editor, [png()], '');
await tick(30);
check('…but one pasted on a flip card\'s front still goes in (a front image is no block)',
    editor.state.doc.lastChild.child(1).type.name === 'image');

// 5. An accordion: "Add panel" and duplicating a panel stop at 30.
made = fresh(doc(accordion(29), p('after')));
({editor} = made);
let add = [...holder.querySelectorAll('button')].find((b) => b.textContent === 'Add panel');
check('29 panels: "Add panel" is available', add.getAttribute('aria-disabled') === 'false' && add.title === '');
add.dispatchEvent(new window.MouseEvent('click', {bubbles: true}));
add = [...holder.querySelectorAll('button')].find((b) => b.textContent === 'Add panel');
check('…it adds the 30th', editor.state.doc.child(0).childCount === 30);
check('30 panels: "Add panel" is unavailable and says why', add.getAttribute('aria-disabled') === 'true'
    && add.title === 'At most 30 panels.' && add.classList.contains('local-ivblocks-ed-unavailable')
    && !add.classList.contains('disabled'));
before = json(editor);
add.dispatchEvent(new window.MouseEvent('click', {bubbles: true}));
check('…a click adds nothing and toasts the cap', json(editor) === before && toasts.join() === 'At most 30 panels.', toasts);
const panelPos = firstPos(editor, 'accordionPanel');
check('duplicating a panel of a full accordion is unavailable', !limits.allows(editor.state,
    commands.duplicateNodeAt(editor.state, panelPos)));
toasts = [];
editor.view.dispatch(commands.duplicateNodeAt(editor.state, panelPos));
check('…and refused if dispatched (no second toast while the first is fresh)', editor.state.doc.child(0).childCount === 30
    && toasts.length === 0, toasts);
editor.view.dispatch(commands.deleteNodeAt(editor.state, panelPos));
add = [...holder.querySelectorAll('button')].find((b) => b.textContent === 'Add panel');
check('deleting a panel makes "Add panel" available again', add.getAttribute('aria-disabled') === 'false');

// 6. A run of flip cards stops at 24: refused, never a new run (two cards side by side are one run on the server).
made = fresh(doc(...cards(24), p('')));
({editor} = made);
caretAtEnd(editor, '');
editor.commands.insertContent('/flip');
await tick();
option = [...holder.querySelectorAll('[role="option"]')].find((o) => o.textContent === 'Flip card');
check('"/flip" next to a full run is unavailable', option && option.getAttribute('aria-disabled') === 'true');
key(editor, 'Enter');
await tick();
check('picking it toasts the run\'s cap', toasts.join() === 'At most 24 cards in a grid.', toasts);
key(editor, 'Escape');
await tick();
made = fresh(doc(...cards(24), p('x'), p('')));
({editor} = made);
caretAtEnd(editor, '');
editor.commands.insertContent('/flip');
await tick();
option = [...holder.querySelectorAll('[role="option"]')].find((o) => o.textContent === 'Flip card');
check('a block between starts a new run: "/flip" is available', option && option.getAttribute('aria-disabled') !== 'true');
key(editor, 'Enter');
await tick();
check('…and inserts the 25th card in a run of its own', editor.state.doc.child(25).type.name === 'flipcard');
made = fresh(doc(...cards(24), p('sep'), card('loose')));
({editor} = made);
const cardPos = firstPos(editor, 'flipcard');
check('duplicating a card of a full run is unavailable', !limits.allows(editor.state,
    commands.duplicateNodeAt(editor.state, cardPos)));
caretIn(editor, 'loose');
before = json(editor);
key(editor, 'ArrowUp', {altKey: true});
check('Alt+Up of a card past the separator into the full run is refused', json(editor) === before
    && toasts.join() === 'At most 24 cards in a grid.', toasts);
const loosePos = findPos(editor, (node) => node.type.name === 'flipcard' && node.textContent.startsWith('loose'));
check('…and Move up is unavailable in the grip\'s menu', !limits.allows(editor.state,
    commands.moveNodeAt(editor.state, loosePos, -1)));
const sepPos = findPos(editor, (node) => node.textContent === 'sep');
before = json(editor);
editor.view.dispatch(commands.deleteNodeAt(editor.state, sepPos));
check('deleting the block between a full run and a card is refused (it would join them)', json(editor) === before);
toasts = [];
made = fresh(doc(...cards(23), p('')));
({editor} = made);
caretAtEnd(editor, '');
nodes.containerTransaction && editor.view.dispatch(nodes.containerTransaction(editor.state,
    {type: 'flipcard', content: [{type: 'ivTitle'}, {type: 'ivBody', content: [{type: 'paragraph'}]}]}));
check('the 24th card joins the run', editor.state.doc.childCount >= 24 && editor.state.doc.child(23).type.name === 'flipcard'
    && toasts.length === 0);

// 7. The flip card in the editor: faces, front image by menu, paste, drop; alt rule; back is a body.
made = fresh(doc(card('', 'the back'), p('after')));
({editor} = made);
const view = holder.querySelector('.local-ivblocks-ed-flipcard');
check('the faces are named "Front" and "Back" (CSS reads them)', view.style.getPropertyValue('--local-ivblocks-ed-front') === '"Front"'
    && view.style.getPropertyValue('--local-ivblocks-ed-back') === '"Back"');
check('the title and body placeholders stay', view.style.getPropertyValue('--local-ivblocks-ed-title') === '"Front"'
    && view.style.getPropertyValue('--local-ivblocks-ed-body') === '"Back"');
const imageMenu = [...view.querySelectorAll('button')].find((b) => b.textContent === 'Front image');
check('a card without an image offers "Front image"', imageMenu && !imageMenu.closest('.local-ivblocks-ed-menu').hidden);
[...view.querySelectorAll('[role="menuitem"]')].find((b) => b.textContent === 'Moodle image')
    .dispatchEvent(new window.MouseEvent('click', {bubbles: true}));
await tick(30);
let front = editor.state.doc.child(0).child(1);
check('"Image from Moodle files" puts the front image between title and back', front.type.name === 'image'
    && front.attrs.src.endsWith('picked.png'), front.type.name);
check('…and the menu hides: the front holds one image', imageMenu.closest('.local-ivblocks-ed-menu').hidden === true);
check('without front text the alt field shows', !holder.querySelector('.local-ivblocks-ed-flipcard')
    .classList.contains('local-ivblocks-ed-fronttext'));
const altInput = holder.querySelector('.local-ivblocks-ed-flipcard .local-ivblocks-ed-alt input');
altInput.value = 'A heart';
altInput.dispatchEvent(new window.Event('input'));
check('the alt field writes the image\'s alt', editor.state.doc.child(0).child(1).attrs.alt === 'A heart');
// Paste a file with the caret in the front's title: it replaces the front image, keeping its alt.
editor.view.dispatch(editor.state.tr.setSelection(TextSelection.create(editor.state.doc, 2)));
fileHandler(editor).options.onPaste(editor, [png()], '');
await tick(30);
front = editor.state.doc.child(0).child(1);
check('pasted on the front: the image replaces the front image', front.attrs.src.endsWith('new.png') && front.attrs.alt === 'A heart'
    && editor.state.doc.child(0).childCount === 3, front.attrs);
check('…and nothing landed in the back', editor.state.doc.child(0).child(2).childCount === 1);
// Remove it with its toolbar's delete button.
const trash = holder.querySelector('.local-ivblocks-ed-flipcard .local-ivblocks-ed-imagebar [aria-label="Delete"]');
trash.dispatchEvent(new window.MouseEvent('click', {bubbles: true}));
check('the image toolbar\'s delete removes the front image', editor.state.doc.child(0).childCount === 2);
// Drop a file on the title: a new front image.
fileHandler(editor).options.onDrop(editor, [png()], 2);
await tick(30);
check('dropped on the front: the file becomes the front image', editor.state.doc.child(0).child(1).type.name === 'image');
// Dropped on the front image itself (the position before it): replaced.
const imagePos = findPos(editor, (node) => node.type.name === 'image');
editor.view.dispatch(editor.state.tr.setNodeMarkup(imagePos, undefined, {...editor.state.doc.nodeAt(imagePos).attrs,
    src: 'http://x/old.png'}));
fileHandler(editor).options.onDrop(editor, [png()], imagePos);
await tick(30);
check('dropped on the front image: replaced, still one', editor.state.doc.child(0).child(1).attrs.src.endsWith('new.png')
    && editor.state.doc.child(0).childCount === 3);
// A file dropped on the back is an image block of the back.
const backPos = findPos(editor, (node) => node.textContent === 'the back' && node.type.name === 'paragraph');
fileHandler(editor).options.onDrop(editor, [png()], backPos);
await tick(30);
const back = editor.state.doc.child(0).child(2);
check('dropped on the back: an image block in the back', back.childCount === 2 && back.child(0).type.name === 'image',
    outline(editor.getJSON()));
// Replace through the image toolbar's menu (the same images.js paths).
const replace = [...holder.querySelectorAll('.local-ivblocks-ed-flipcard .local-ivblocks-ed-imagebar [role="menuitem"]')]
    .find((b) => b.textContent === 'Moodle image');
replace.dispatchEvent(new window.MouseEvent('click', {bubbles: true}));
await tick(30);
check('the toolbar\'s "Image from Moodle files" replaces the front image',
    editor.state.doc.child(0).child(1).attrs.src.endsWith('picked.png'));
// Front text hides the alt field (S2's rule).
editor.view.dispatch(editor.state.tr.insertText('Heart', 2));
check('with front text the alt field hides', holder.querySelector('.local-ivblocks-ed-flipcard')
    .classList.contains('local-ivblocks-ed-fronttext'));
const frontFigure = holder.querySelector('.local-ivblocks-ed-flipcard .local-ivblocks-ed-inner > .local-ivblocks-ed-image');
check('the front image has no caption and no wide switch', frontFigure.querySelectorAll('input').length === 1
    && !frontFigure.querySelector('[aria-label="Wide"]'));
const backFigure = holder.querySelector('.local-ivblocks-ed-flipcard [data-iv-body] .local-ivblocks-ed-image');
check('an image of the back is an image block: caption and wide', backFigure.querySelectorAll('input').length === 2
    && backFigure.querySelector('[aria-label="Wide"]') !== null);
// "/" works in the back, without containers.
caretAtEnd(editor, 'the back');
key(editor, 'Enter');
editor.commands.insertContent('/');
await tick();
const offered = [...holder.querySelectorAll('[role="option"]')].map((o) => o.textContent);
check('"/" opens in the back, without containers', offered.includes('Divider') && !offered.includes('Flip card')
    && !offered.includes('Accordion'), offered);
editor.commands.insertContent('div');
await tick();
key(editor, 'Enter');
await tick();
check('…and inserts into the back', editor.state.doc.child(0).child(2).lastChild.type.name === 'horizontalRule'
    || editor.state.doc.child(0).child(2).child(2).type.name === 'horizontalRule', outline(editor.getJSON()));
// A container cannot go into the back, even by a crafted insert.
const backEnd = findPos(editor, (node) => node.type.name === 'ivBody') + 1;
check('a container never fits in the back (schema)', !editor.state.doc.resolve(backEnd).parent
    .canReplace(0, 0, Fragment.from(editor.schema.nodeFromJSON(card('x')))));

// 8. "Turn into" keeps the text alignment.
made = fresh(doc({type: 'paragraph', attrs: {textAlign: 'center'}, content: text('centred')},
    {type: 'paragraph', attrs: {textAlign: 'right'}, content: text('right')}));
({editor} = made);
caretIn(editor, 'centred');
commands.turnInto(editor, 'heading2');
check('paragraph to heading keeps its alignment', editor.state.doc.child(0).type.name === 'heading'
    && editor.state.doc.child(0).attrs.textAlign === 'center', editor.state.doc.child(0).attrs);
commands.turnInto(editor, 'paragraph');
check('heading back to paragraph keeps it', editor.state.doc.child(0).type.name === 'paragraph'
    && editor.state.doc.child(0).attrs.textAlign === 'center', editor.state.doc.child(0).attrs);
commands.turnInto(editor, 'heading3');
commands.turnInto(editor, 'heading4');
check('heading level to level keeps it', editor.state.doc.child(0).attrs.textAlign === 'center'
    && editor.state.doc.child(0).attrs.level === 4);
const start = 1;
const end = editor.state.doc.content.size - 1;
editor.view.dispatch(editor.state.tr.setSelection(TextSelection.create(editor.state.doc, start, end)));
commands.turnInto(editor, 'heading2');
check('two blocks keep their own alignments', editor.state.doc.child(0).attrs.textAlign === 'center'
    && editor.state.doc.child(1).attrs.textAlign === 'right' && editor.state.doc.child(1).type.name === 'heading');
commands.turnInto(editor, 'bulletList');
check('into a list, each line keeps its alignment', editor.state.doc.child(0).type.name === 'bulletList'
    && editor.state.doc.child(0).child(0).child(0).attrs.textAlign === 'center'
    && editor.state.doc.child(0).child(1).child(0).attrs.textAlign === 'right');
commands.turnInto(editor, 'paragraph');
check('…and out of it', editor.state.doc.child(0).attrs.textAlign === 'center' && editor.state.doc.child(1).attrs.textAlign
    === 'right' && editor.state.doc.child(0).type.name === 'paragraph');
made = fresh(doc(p('plain')));
({editor} = made);
caretIn(editor, 'plain');
commands.turnInto(editor, 'heading2');
check('a block without alignment gets none', editor.state.doc.child(0).attrs.textAlign === null
    || editor.state.doc.child(0).attrs.textAlign === undefined, editor.state.doc.child(0).attrs);
// Wrapping in a quote counts a block more: unavailable at the document's cap.
made = fresh(doc(...ps(500)));
({editor} = made);
caretIn(editor, 'p3');
check('"turn into quote" is unavailable at 500 blocks', !commands.canTurnInto(editor, 'quote')
    && commands.canTurnInto(editor, 'heading2'));

// 9. The selection toolbar's menus stay inside the editor (the toolbar's own shift boundary).
const box = document.createElement('div');
document.body.append(box);
const bounded = menuButton('More', [{label: 'One', run: () => null}], {icon: 'more', boundary: box});
const unbounded = menuButton('Other', [{label: 'One', run: () => null}], {icon: 'more'});
box.append(bounded.element, unbounded.element);
const boundedList = bounded.element.querySelector('[role="menu"]');
const unboundedList = unbounded.element.querySelector('[role="menu"]');
bounded.toggle.dispatchEvent(new window.MouseEvent('click', {bubbles: true}));
await tick(30);
check('a bounded menu\'s list is placed by Floating UI', boundedList.style.left !== '' && boundedList.style.top !== '',
    [boundedList.style.left, boundedList.style.top]);
bounded.toggle.dispatchEvent(new window.MouseEvent('click', {bubbles: true}));
check('a click on its button closes it', boundedList.hidden === true);
unbounded.toggle.dispatchEvent(new window.MouseEvent('click', {bubbles: true}));
await tick(30);
check('an unbounded one keeps its CSS place', unboundedList.hidden === false && unboundedList.style.left === '');
made = fresh(doc(p('words here')));
({editor} = made);
const bubble = editor.extensionManager.extensions.find((e) => e.name === 'bubbleMenu').options.element;
if (!bubble.isConnected) {
    holder.append(bubble);
}
const bubbleMenus = [...bubble.querySelectorAll('.local-ivblocks-ed-menu')];
check('the selection toolbar has its four menus', bubbleMenus.length === 4);
editor.commands.focus();
editor.view.dispatch(editor.state.tr.setSelection(TextSelection.create(editor.state.doc, 1, 6)));
await tick();
const moreToggle = bubble.querySelector('button[aria-label="More"]');
moreToggle.closest('.local-ivblocks-ed-menu').hidden = false;
moreToggle.dispatchEvent(new window.MouseEvent('click', {bubbles: true}));
await tick(30);
const moreList = moreToggle.parentElement.querySelector('[role="menu"]');
check('the toolbar\'s More list is placed inside the editor by Floating UI', moreList.style.left !== '', moreList.style.left);

// 10. Item 4 still opens whole, with the caps on.
const item4 = JSON.parse(readFileSync(new URL('item4.json', import.meta.url), 'utf8'));
made = fresh(item4);
check('item 4 opens with no content error and no refusal', made.errors.length === 0 && toasts.length === 0, made.errors);

// 11. The table of contents (PLAN-v4, D4): its cap, its node view and its "/" entry.
const h = (level, t) => ({type: 'heading', attrs: {level}, content: text(t)});
const toc = () => ({type: 'tableOfContents'});
const tocBox = (ed) => ed.view.dom.querySelector('.local-ivblocks-ed-toc');
const tocLabels = (ed) => [...tocBox(ed).querySelectorAll('button.local-ivblocks-ed-tocentry')].map((b) => b.textContent);
const tocCount = (ed) => limits.countOf(ed.state.doc, 'tableOfContents');
check('capsOf reads toc from the form; a missing one is no cap', limits.capsOf(LIMITS).toc === 1
    && limits.capsOf(null).toc === Infinity);
check('excess counts tables of contents past the cap, and the refusal names it first', limits.excess(schemaDoc(doc(toc(), toc())), caps).toc === 1
    && limits.excess(schemaDoc(doc(toc())), caps).toc === 0 && limits.CAPS[0] === 'toc');

made = fresh(doc(h(2, 'One'), p('x'), h(3, 'Two'), titled('callout', 'c', [h(3, 'InCallout')]),
    {type: 'accordion', attrs: {exclusive: false}, content: [titled('accordionPanel', 'p', [h(2, 'Hidden')], {open: false})]},
    titled('reveal', 'r', [h(2, 'AlsoHidden')]), titled('flipcard', 'f', [h(2, 'CardHidden')]), toc(), h(2, 'Last'), h(4, 'Deep')));
({editor} = made);
check('the node view lists the headings that show on load, skipping an accordion, a reveal and a flip card',
    tocLabels(editor).join() === 'One,Two,InCallout,Last,Deep', tocLabels(editor));
const tocList = tocBox(editor).querySelector('.local-ivblocks-ed-toclist > ol');
check('nested by level: Two and InCallout under One, Deep under Last', tocList.children.length === 2
    && [...tocList.children[0].querySelectorAll(':scope > ol > li > button')].map((b) => b.textContent).join() === 'Two,InCallout'
    && tocList.children[1].querySelector(':scope > ol > li > button').textContent === 'Deep');
check('the box carries a visible label', tocBox(editor).querySelector('.local-ivblocks-ed-name').textContent === 'Table of contents');
caretAtEnd(editor, 'Last');
editor.commands.insertContent('!');
check('typing in a heading updates the list', tocLabels(editor).includes('Last!'), tocLabels(editor));
editor.commands.insertContent({type: 'heading', attrs: {level: 2}, content: text('Fresh')});
check('a heading added updates it too', tocLabels(editor).includes('Fresh'), tocLabels(editor));
const twoButton = [...tocBox(editor).querySelectorAll('button')].find((b) => b.textContent === 'Two');
twoButton.dispatchEvent(new window.MouseEvent('click', {bubbles: true}));
check('a click on an entry puts the selection in that heading', caret(editor).startsWith('Two@') && editor.state.selection.$from.parent
    .type.name === 'heading', caret(editor));
const hiddenSet = tocBox(editor).textContent;
check('a heading inside an accordion is not an entry', !hiddenSet.includes('Hidden') && !hiddenSet.includes('CardHidden'));

made = fresh(doc(p('x'), toc()));
({editor} = made);
check('with no heading it shows the empty text', tocLabels(editor).length === 0 && tocBox(editor)
    .querySelector('.local-ivblocks-ed-tocempty').textContent === 'Headings you add (levels 2 to 4) are listed here.');
check('"/" refuses a second one with the limits text', commands.slashRefusal(editor, commands.SLASH_ITEMS.find((i) => i.id === 'toc')) === 'toc');
// The trailing empty line StarterKit keeps after a last atom is not a change of the author's: compare outlines.
before = outline(editor.getJSON());
commands.insertToc(editor);
check('the menu insert does nothing and the author is told', outline(editor.getJSON()) === before && tocCount(editor) === 1
    && toasts.includes('A document holds one table of contents.'), [outline(editor.getJSON()), before, toasts]);
editor.view.dispatch(editor.state.tr.insert(0, editor.state.schema.nodes.tableOfContents.create()));
check('a transaction that would leave two is refused whole', outline(editor.getJSON()) === before && tocCount(editor) === 1);
editor.view.dispatch(editor.state.tr.replaceWith(0, 1, [editor.state.schema.nodes.tableOfContents.create()]));
check('a replace that would leave two is refused too', tocCount(editor) === 1);
made = fresh(doc(p('x')));
({editor} = made);
check('"/" offers it where there is none', commands.slashRefusal(editor, commands.SLASH_ITEMS.find((i) => i.id === 'toc')) === null);
commands.insertToc(editor);
check('insertToc puts one at the top level, with a line after it', tocCount(editor) === 1
    && outline(editor.getJSON()).startsWith('paragraph(x),tableOfContents()'), outline(editor.getJSON()));
const lone = editor.state.doc.nodeAt(firstPos(editor, 'tableOfContents'));
check('the node is an atom, selectable and draggable', lone.isAtom && lone.type.spec.selectable === true && lone.type.spec.draggable === true);
made = fresh(doc(titled('callout', 'c', [p('b')])));
({editor} = made);
check('an editor refuses a table of contents inside a body at the schema', (() => {
    try {
        editor.schema.nodeFromJSON(titled('callout', 'c', [toc()])).check();
        return false;
    } catch (e) {
        return true;
    }
})());

// 12. The gallery card (PLAN-v5, D4): its rows, fields, moves, removal, the cap, files dropped on it, the held submit.
{
    const {fitContent} = load('local_ivblocks/editor/fit');
    const {galleryRows, moved, newGallery} = load('local_ivblocks/editor/gallery');
    const galleryStrings = {...strings,
        nodes: {...strings.nodes, gallery: 'Gallery', galleryAdd: 'Add images', galleryRemove: 'Remove image',
            galleryMoveLeft: 'Move left', galleryMoveRight: 'Move right', galleryCaption: 'Gallery caption'},
        limits: {...strings.limits, gallery: 'A gallery holds at most 9 images.'}};
    const galleryLimits = {...LIMITS, gallery: 9, galleryMin: 2};
    let served = 0;
    const image = (n) => ({src: `http://x/g${n}.png`, alt: '', caption: ''});
    const gallery = (count, caption = '') => ({type: 'gallery', attrs: {images: Array.from({length: count}, (v, i) => image(i + 1)),
        caption}});
    const open = (content, extra = {}) => fresh(content, {strings: galleryStrings, limits: galleryLimits,
        upload: async() => `http://x/up${++served}.png`, ...extra});
    const card = () => holder.querySelector('.local-ivblocks-ed-gallery');
    const sources = (editor) => editor.state.doc.child(0).attrs.images.map((item) => item.src.replace('http://x/', ''));
    const control = (index, label) => card().querySelectorAll('.local-ivblocks-ed-galleryitem')[index]
        .querySelector(`[aria-label="${label}"]`);
    const click = (element) => element.dispatchEvent(new window.MouseEvent('click', {bubbles: true}));
    const drop = (files) => {
        const event = new window.Event('drop', {bubbles: true, cancelable: true});
        Object.defineProperty(event, 'dataTransfer', {value: {types: ['Files'], files}});
        card().dispatchEvent(event);
        return event;
    };

    check('the rows follow the server\'s rule for 2 to 9', [2, 3, 4, 5, 6, 7, 8, 9].map((n) => galleryRows(n).join('+')).join(' ')
        === '2 3 2+2 3+2 3+3 3+2+2 3+3+2 3+3+3');
    check('moved() swaps one place and never leaves the list', moved([1, 2, 3], 0, 1).join() === '2,1,3'
        && moved([1, 2, 3], 0, -1).join() === '1,2,3' && moved([1, 2, 3], 2, 1).join() === '1,2,3');
    check('newGallery(): one image is an image block, two a gallery, none nothing',
        newGallery(['a'], 2).type === 'image' && newGallery(['a', 'b'], 2).type === 'gallery'
        && newGallery([], 2) === null && newGallery(['a', 'b'], undefined).type === 'gallery');

    let made = open(doc(gallery(5, 'Trip'), p('after')));
    let {editor} = made;
    check('a stored gallery opens with no content error', made.errors.length === 0, made.errors);
    const node = editor.state.doc.child(0);
    check('the node is an atom block, selectable and draggable', node.isAtom && node.isBlock
        && node.type.spec.selectable === true && node.type.spec.draggable === true);
    const rows = [...card().querySelectorAll('.local-ivblocks-ed-galleryrow')]
        .map((row) => row.querySelectorAll('.local-ivblocks-ed-galleryitem').length);
    check('its thumbnails sit in the learner\'s rows', rows.join('+') === '3+2', rows);
    check('every control is named', [...card().querySelectorAll('button')]
        .every((b) => (b.getAttribute('aria-label') || b.textContent).trim() !== ''));

    // Alt text and caption of an image, and the gallery's caption.
    const fields = card().querySelectorAll('.local-ivblocks-ed-galleryitem')[1].querySelectorAll('input');
    fields[0].value = 'A river';
    fields[0].dispatchEvent(new window.Event('input'));
    fields[1].value = 'Its bank';
    fields[1].dispatchEvent(new window.Event('input'));
    const captionInput = [...card().querySelectorAll('input')].pop();
    captionInput.value = 'Day one';
    captionInput.dispatchEvent(new window.Event('input'));
    let attrs = editor.state.doc.child(0).attrs;
    check('the alt and caption fields write the image\'s own', attrs.images[1].alt === 'A river'
        && attrs.images[1].caption === 'Its bank' && attrs.images[0].alt === '', attrs.images);
    check('the gallery caption field writes the gallery\'s', attrs.caption === 'Day one');
    check('a field keeps its focus while typing (no redraw)', card().querySelectorAll('.local-ivblocks-ed-galleryitem')[1]
        .querySelectorAll('input')[0] === fields[0]);

    // Moves, by keyboard-reachable buttons.
    check('the first image cannot move left, the last cannot move right', control(0, 'Move left').getAttribute('aria-disabled')
        === 'true' && control(4, 'Move right').getAttribute('aria-disabled') === 'true'
        && control(1, 'Move left').getAttribute('aria-disabled') === 'false');
    click(control(0, 'Move left'));
    check('an unavailable move does nothing', sources(editor).join() === 'g1.png,g2.png,g3.png,g4.png,g5.png');
    click(control(0, 'Move right'));
    check('move right swaps with the next image', sources(editor).join() === 'g2.png,g1.png,g3.png,g4.png,g5.png',
        sources(editor));
    check('the focus follows the moved image', document.activeElement === control(1, 'Move right'));
    check('its text moved with it', editor.state.doc.child(0).attrs.images[0].alt === 'A river');
    click(control(4, 'Move left'));
    check('move left swaps with the previous image', sources(editor).join() === 'g2.png,g1.png,g3.png,g5.png,g4.png');
    click(control(0, 'Move left'));
    click(control(1, 'Move left'));
    check('moved to the first place, the focus goes to its other move', sources(editor)[0] === 'g1.png'
        && document.activeElement === control(0, 'Move right'));

    // Removal; the last image takes the card with it.
    click(control(2, 'Remove image'));
    check('remove takes one image out', sources(editor).join() === 'g1.png,g2.png,g5.png,g4.png', sources(editor));
    made = open(doc(gallery(1), p('after')));
    ({editor} = made);
    click(control(0, 'Remove image'));
    check('removing the last image removes the card', editor.state.doc.child(0).type.name === 'paragraph'
        && !holder.querySelector('.local-ivblocks-ed-gallery'), outline(editor.getJSON()));

    // Files dropped on the card join it, within the cap, the rest refused with the limits note.
    made = open(doc(gallery(7), p('after')));
    ({editor} = made);
    served = 0;
    const event = drop([png(), png(), png(), png()]);
    await made.settled();
    await tick(10);
    check('files dropped on the card are added, up to the cap', sources(editor).length === 9
        && sources(editor).slice(7).join() === 'up1.png,up2.png', sources(editor));
    check('the drop is the card\'s, not the editor\'s', event.defaultPrevented && editor.state.doc.childCount <= 3);
    check('the author is told of the cap', toasts.includes('A gallery holds at most 9 images.'), toasts);
    // A fresh editor for each refusal below: the same note is not repeated within two seconds (editor.js).
    made = open(doc(gallery(9), p('after')));
    ({editor} = made);
    const add = card().querySelector('[aria-haspopup="menu"]');
    check('a full gallery\'s add says why it does nothing', add.getAttribute('aria-disabled') === 'true'
        && add.title === 'A gallery holds at most 9 images.');
    click(add);
    check('…and tells the author on a click', toasts.length === 1 && add.getAttribute('aria-expanded') === 'false', toasts);

    // The caps' guard refuses a gallery past the cap, whatever made it.
    made = open(doc(gallery(9), p('after')));
    ({editor} = made);
    const before = JSON.stringify(editor.getJSON());
    editor.view.dispatch(editor.state.tr.setNodeMarkup(0, undefined, {...editor.state.doc.child(0).attrs,
        images: Array.from({length: 10}, (v, i) => image(i + 1))}));
    check('the guard refuses a tenth image', JSON.stringify(editor.getJSON()) === before && toasts.length === 1, toasts);
    check('limits.js names the cap', limits.CAPS.includes('gallery') && limits.capsOf(galleryLimits).gallery === 9
        && limits.capsOf(galleryLimits).galleryMin === 2);

    // The held submit waits for a file dropped on the card.
    let release = null;
    made = open(doc(gallery(2), p('after')), {upload: () => new Promise((resolve) => {
        release = () => resolve('http://x/late.png');
    })});
    ({editor} = made);
    drop([png()]);
    let settled = false;
    made.settled().then(() => {
        settled = true;
        return null;
    }).catch(() => null);
    await tick(20);
    check('while the upload runs, settled() waits', settled === false && sources(editor).length === 2);
    release();
    await made.settled();
    await tick(10);
    check('once it is in, settled() resolves and the image is in the gallery', sources(editor).join() === 'g1.png,g2.png,late.png',
        sources(editor));

    // Copy and paste inside the editor: the JSON data attribute carries every image's fields.
    made = open(doc(p('x')));
    ({editor} = made);
    // Its entrance animation travels too (data-iv-animate, editor/entrance.js).
    const stored = {type: 'gallery', attrs: {animate: 'fade', images: [
        {src: 'http://x/a.png', alt: 'A "q" <b>', caption: 'one', width: 40, height: 30},
        {src: 'http://x/b.png', alt: '', caption: ''},
    ], caption: 'C'}};
    editor.commands.setContent(doc(stored));
    const html = editor.getHTML();
    editor.commands.setContent(html);
    check('the HTML round trip keeps the gallery whole', JSON.stringify(editor.getJSON().content[0]) === JSON.stringify(stored),
        [html, editor.getJSON().content[0]]);
    editor.commands.setContent('<div data-iv-gallery="" data-images="not json" data-caption="x"></div>'
        + '<div data-iv-gallery="" data-images="[{&quot;src&quot;:1},{&quot;src&quot;:&quot;http://x/c.png&quot;,&quot;width&quot;:-1}]"></div>');
    const parsed = editor.getJSON().content;
    check('a foreign data attribute parses to clean images', parsed[0].attrs.images.length === 0
        && JSON.stringify(parsed[1].attrs.images) === '[{"src":"http://x/c.png","alt":"","caption":""}]', parsed);

    // A paste of a gallery past the cap keeps its first images (fit.js), as the server would.
    const cut = fitContent([{type: 'gallery', attrs: {images: Array.from({length: 12}, (v, i) => image(i + 1)), caption: ''}}],
        limits.capsOf(galleryLimits));
    check('fitContent() cuts a gallery to the cap and counts it', cut.galleriesCut === 1 && cut.changed
        && cut.nodes[0].attrs.images.length === 9 && cut.nodes[0].attrs.images[8].src === 'http://x/g9.png');
    if (typeof editor.view.pasteHTML === 'function') {
        made = open(doc(p('x')));
        ({editor} = made);
        const twelve = JSON.stringify(Array.from({length: 12}, (v, i) => image(i + 1))).replace(/"/g, '&quot;');
        editor.view.pasteHTML(`<div data-iv-gallery="" data-images="${twelve}" data-caption=""></div>`);
        await tick(10);
        const pasted = editor.getJSON().content.find((block) => block.type === 'gallery');
        check('a pasted gallery of 12 is cut to 9 with the limits note', pasted && pasted.attrs.images.length === 9
            && toasts.includes('A gallery holds at most 9 images.'), [pasted, toasts]);
    }
}

// 13. The file, audio and video cards (PLAN-v5, D5 and D6): routing, refusals, the cards' fields, the video's poster and
// tracks, the held submit.
{
    const media = load('local_ivblocks/editor/media');
    const mediaStrings = {...strings, media: {file: 'File', audio: 'Audio', video: 'Video', title: 'Title',
        caption: 'Description', videoCaption: 'Caption', loop: 'Loop', poster: 'Cover image', posterRemove: 'Remove cover image',
        tracks: 'Subtitles', trackAdd: 'Add subtitles (.vtt)', trackLang: 'Language',
        trackLangInvalid: 'Use a code such as en or pt-BR', trackLabel: 'Label',
        trackRemove: 'Remove subtitles', type: 'This type of file cannot be added here.', tooLarge: 'The file is larger than 5 KB.',
        videoTooLarge: 'The file is larger than 2 KB.'}};
    const TYPES = {file: ['.pdf', '.docx', '.txt'], audio: ['.mp3', '.ogg'], video: ['.mp4', '.webm'], track: ['.vtt']};
    const mediaLimits = {...LIMITS, maxBytes: 5000, videoBytes: 2000, videoTracks: 2, mediaTitle: 200, fileCaption: 250,
        trackLabel: 50};
    const file = (name, size = 10, type = '') => new window.File([new Uint8Array(size)], name, {type});
    let uploads = [];
    const open = (content, extra = {}) => {
        uploads = [];
        return fresh(content, {strings: mediaStrings, limits: mediaLimits, fileTypes: TYPES, imageTypes: ['image/png'],
            upload: async(f, kind) => {
                uploads.push(`${f.name}:${kind || 'image'}`);
                return `http://x/draftfile.php/5/user/draft/1/${f.name}`;
            }, ...extra});
    };
    const types = (editor) => editor.getJSON().content.map((block) => block.type).join(',');
    const click = (element) => element.dispatchEvent(new window.MouseEvent('click', {bubbles: true}));
    const caps = limits.capsOf(mediaLimits);
    // The browser's file dialogue, answered with the given files: chooseFile() reads the input's change.
    const answerChooser = (files) => {
        const original = window.HTMLInputElement.prototype.click;
        let accept = null;
        window.HTMLInputElement.prototype.click = function() {
            if (this.type === 'file') {
                accept = this.accept;
                Object.defineProperty(this, 'files', {value: files});
                this.dispatchEvent(new window.Event('change'));
            }
        };
        return () => {
            window.HTMLInputElement.prototype.click = original;
            return accept;
        };
    };

    check('kindOf() routes by the name\'s extension, case aside', media.kindOf(file('A.PDF'), TYPES) === 'file'
        && media.kindOf(file('a.mp3'), TYPES) === 'audio' && media.kindOf(file('a.webm'), TYPES) === 'video'
        && media.kindOf(file('a.exe'), TYPES) === null && media.kindOf(file('pdf'), TYPES) === null
        && media.kindOf(file('a.vtt'), TYPES) === null);
    check('fileRefusal(): the type, then the upload limit, a video\'s the smaller of it and the video cap',
        media.fileRefusal(file('a.exe'), 'file', TYPES, caps) === 'type'
        && media.fileRefusal(file('a.mp3'), 'file', TYPES, caps) === 'type'
        && media.fileRefusal(file('a.pdf', 5000), 'file', TYPES, caps) === null
        && media.fileRefusal(file('a.pdf', 5001), 'file', TYPES, caps) === 'size'
        && media.fileRefusal(file('a.mp4', 2000), 'video', TYPES, caps) === null
        && media.fileRefusal(file('a.mp4', 2001), 'video', TYPES, caps) === 'size'
        && media.fileRefusal(file('a.mp3', 2001), 'audio', TYPES, caps) === null
        && media.fileRefusal(file('a.vtt', 5001), 'track', TYPES, caps) === 'size'
        && media.fileRefusal(file('a.pdf', 10 ** 9), 'file', TYPES, limits.capsOf({})) === null);
    check('limits.js reads the media caps', caps.maxBytes === 5000 && caps.videoBytes === 2000 && caps.videoTracks === 2
        && caps.mediaTitle === 200 && caps.fileCaption === 250 && caps.trackLabel === 50);
    check('the language rule is the server\'s', ['en', 'pt-BR', 'zh-Hant', 'pt-br'].every((l) => media.LANG_PATTERN.test(l))
        && !['pt_br', 'EN', '', 'english', 'en-'].some((l) => media.LANG_PATTERN.test(l)));
    check('newMedia() makes each card', JSON.stringify(media.newMedia('file', 'u', file('a.pdf', 12)))
        === '{"type":"file","attrs":{"src":"u","title":"","caption":"","name":"a.pdf","size":12}}'
        && media.newMedia('audio', 'u', file('a.mp3')).attrs.title === ''
        && JSON.stringify(media.newMedia('video', 'u', file('a.mp4')).attrs)
        === '{"src":"u","poster":"","caption":"","loop":false,"tracks":[]}');

    // Drops: each file goes to its card, an image to an image, the rest refused.
    let made = open(doc(p('a'), p('b')));
    let {editor} = made;
    fileHandler(editor).options.onDrop(editor, [file('notes.pdf', 100), file('talk.mp3'), file('clip.mp4'),
        file('pic.png', 10, 'image/png'), file('tool.exe', 10, 'application/x-msdownload')], 3);
    await made.settled();
    await tick(30);
    check('dropped files land in their cards, an image as an image', types(editor) === 'paragraph,file,audio,video,image,paragraph',
        types(editor));
    check('each upload names its card', uploads.join() === 'notes.pdf:file,talk.mp3:audio,clip.mp4:video,pic.png:image', uploads);
    check('a file no card keeps is refused with the type note', toasts.join() === 'This type of file cannot be added here.', toasts);
    const fileNode = editor.state.doc.child(1);
    check('the file card holds the browser\'s name and size until the save reads the stored file',
        fileNode.attrs.name === 'notes.pdf' && fileNode.attrs.size === 100
        && fileNode.attrs.src === 'http://x/draftfile.php/5/user/draft/1/notes.pdf');

    // Size refusals, before any upload.
    made = open(doc(p('a')));
    ({editor} = made);
    fileHandler(editor).options.onDrop(editor, [file('big.pdf', 5001), file('long.mp4', 2001)], 1);
    await made.settled();
    await tick(20);
    check('files past the limits are refused before they upload', uploads.length === 0 && types(editor) === 'paragraph'
        && toasts.join('|') === 'The file is larger than 5 KB.|The file is larger than 2 KB.', [uploads, toasts]);
    fileHandler(editor).options.onPaste(editor, [file('paste.ogg')], '');
    await made.settled();
    await tick(20);
    check('a pasted audio file becomes an audio card', types(editor).includes('audio') && uploads.join() === 'paste.ogg:audio',
        [types(editor), uploads]);

    // The file card's view.
    made = open(doc({type: 'file', attrs: {src: 'http://x/pluginfile.php/1/c/7/n%C3%A3o.pdf', title: 'T', caption: '',
        name: '', size: 2048}}, p('after')));
    ({editor} = made);
    let cardDom = holder.querySelector('.local-ivblocks-ed-filecard');
    check('a stored file card opens with no content error', made.errors.length === 0 && cardDom !== null, made.errors);
    check('it shows the name from the URL when none is stored, and the size',
        cardDom.querySelector('.local-ivblocks-ed-filename').textContent === 'não.pdf'
        && /2/.test(cardDom.querySelector('.local-ivblocks-ed-filesize').textContent),
        cardDom.querySelector('.local-ivblocks-ed-fileinfo').textContent);
    let inputs = cardDom.querySelectorAll('input');
    check('its fields carry the server\'s caps', inputs[0].maxLength === 200 && inputs[1].maxLength === 250);
    inputs[1].value = 'Read first';
    inputs[1].dispatchEvent(new window.Event('input'));
    check('the description field writes the caption', editor.state.doc.child(0).attrs.caption === 'Read first'
        && editor.state.doc.child(0).attrs.title === 'T');
    check('a field keeps its node while typing (no redraw)', holder.querySelectorAll('.local-ivblocks-ed-filecard input')[1]
        === inputs[1]);
    click(cardDom.querySelector('.local-ivblocks-ed-delete'));
    check('Delete removes the card', types(editor) === 'paragraph', types(editor));

    // The audio card's view.
    made = open(doc({type: 'audio', attrs: {src: 'http://x/a.mp3', title: 'Talk'}}));
    ({editor} = made);
    cardDom = holder.querySelector('.local-ivblocks-ed-audiocard');
    check('the audio card shows its player and its title', cardDom.querySelector('audio').getAttribute('src') === 'http://x/a.mp3'
        && cardDom.querySelector('audio').controls && cardDom.querySelector('input').value === 'Talk');

    // The video card: caption, loop, poster, tracks.
    document.documentElement.setAttribute('lang', 'pt-br');
    made = open(doc({type: 'video', attrs: {src: 'http://x/clip.mp4', poster: '', caption: '', loop: false, tracks: []}}, p('z')));
    ({editor} = made);
    cardDom = holder.querySelector('.local-ivblocks-ed-videocard');
    const video = () => editor.state.doc.child(0).attrs;
    const named = (label) => [...cardDom.querySelectorAll('button')].find((b) => (b.getAttribute('aria-label') || b.textContent)
        === label);
    check('the video card shows its player', cardDom.querySelector('video').getAttribute('src') === 'http://x/clip.mp4'
        && named('Remove cover image').hidden === true);
    const loopBox = cardDom.querySelector('input[type="checkbox"]');
    loopBox.checked = true;
    loopBox.dispatchEvent(new window.Event('change'));
    check('the loop box sets loop', video().loop === true && cardDom.querySelector('video').loop === true);
    let restore = answerChooser([file('cover.png', 10, 'image/png')]);
    click(named('Cover image'));
    await made.settled();
    await tick(20);
    let accept = restore();
    check('the cover image is an image upload, offered the image types', video().poster.endsWith('/cover.png')
        && accept === 'image/png' && uploads.join() === 'cover.png:image', [video().poster, accept, uploads]);
    check('the player shows it, and it can be removed', cardDom.querySelector('video').getAttribute('poster').endsWith('cover.png')
        && named('Remove cover image').hidden === false);
    click(named('Remove cover image'));
    check('Remove cover image clears it', video().poster === '' && !cardDom.querySelector('video').hasAttribute('poster'));

    restore = answerChooser([file('en.vtt')]);
    click(named('Add subtitles (.vtt)'));
    await made.settled();
    await tick(20);
    accept = restore();
    check('a subtitle file is offered and uploaded as a track, in the page\'s language', accept === '.vtt'
        && JSON.stringify(video().tracks) === '[{"src":"http://x/draftfile.php/5/user/draft/1/en.vtt","lang":"pt-br","label":""}]',
        [accept, video().tracks]);
    const row = () => cardDom.querySelectorAll('.local-ivblocks-ed-track');
    let fields = row()[0].querySelectorAll('input');
    fields[0].value = 'pt_br';
    fields[0].dispatchEvent(new window.Event('input'));
    check('a language the server would refuse is marked invalid', video().tracks[0].lang === 'pt_br'
        && row()[0].querySelectorAll('input')[0].getAttribute('aria-invalid') === 'true');
    const why = () => (document.getElementById(row()[0].querySelectorAll('input')[0].getAttribute('aria-describedby')) || {})
        .textContent;
    check('and the text that describes the field says which codes it takes', why() === 'Use a code such as en or pt-BR', why());
    check('nothing in the card carries the plain "error" class, which would hold core\'s submit for good',
        cardDom.querySelector('.error') === null);
    fields[0].value = 'en';
    fields[0].dispatchEvent(new window.Event('input'));
    fields[1].value = 'English';
    fields[1].dispatchEvent(new window.Event('input'));
    check('the language and label fields write the track', video().tracks[0].lang === 'en' && video().tracks[0].label === 'English'
        && row()[0].querySelectorAll('input')[0].getAttribute('aria-invalid') === 'false' && fields[1].maxLength === 50);
    check('a valid language clears the message', why() === '', why());
    check('the player carries the track', cardDom.querySelectorAll('video track').length === 1);
    restore = answerChooser([file('notes.txt')]);
    click(named('Add subtitles (.vtt)'));
    await made.settled();
    await tick(20);
    restore();
    check('a file that is no WebVTT is refused as a track', video().tracks.length === 1
        && toasts.includes('This type of file cannot be added here.'), toasts);
    restore = answerChooser([file('pt.vtt')]);
    click(named('Add subtitles (.vtt)'));
    await made.settled();
    await tick(20);
    restore();
    check('a second track joins', video().tracks.length === 2 && row().length === 2);
    check('at the server\'s track cap the add is unavailable', named('Add subtitles (.vtt)').getAttribute('aria-disabled') === 'true');
    restore = answerChooser([file('fr.vtt')]);
    click(named('Add subtitles (.vtt)'));
    await tick(20);
    restore();
    check('…and adds nothing', video().tracks.length === 2);
    click(row()[0].querySelector('[aria-label="Remove subtitles"]'));
    check('Remove subtitles takes one track out', video().tracks.length === 1 && video().tracks[0].src.endsWith('pt.vtt')
        && row().length === 1 && named('Add subtitles (.vtt)').getAttribute('aria-disabled') === 'false');
    document.documentElement.removeAttribute('lang');

    // The held submit waits for a non-image upload, and for a track's.
    let release = null;
    made = open(doc(p('a')), {upload: () => new Promise((resolve) => {
        release = () => resolve('http://x/draftfile.php/5/user/draft/1/late.mp4');
    })});
    ({editor} = made);
    fileHandler(editor).options.onDrop(editor, [file('late.mp4')], 1);
    let settled = false;
    made.settled().then(() => {
        settled = true;
        return null;
    }).catch(() => null);
    await tick(20);
    check('while a video uploads, settled() waits', settled === false && !types(editor).includes('video'));
    release();
    await made.settled();
    await tick(10);
    check('once it is in, settled() resolves and the card is there', settled === true && types(editor).includes('video'),
        types(editor));
    made = open(doc({type: 'video', attrs: {src: 'http://x/clip.mp4', tracks: []}}), {upload: () => new Promise((resolve) => {
        release = () => resolve('http://x/draftfile.php/5/user/draft/1/late.vtt');
    })});
    ({editor} = made);
    cardDom = holder.querySelector('.local-ivblocks-ed-videocard');
    restore = answerChooser([file('late.vtt')]);
    click([...cardDom.querySelectorAll('button')].find((b) => b.textContent === 'Add subtitles (.vtt)'));
    restore();
    // The dialogue's change starts the upload in the same task, before the author can press save.
    await tick(0);
    settled = false;
    made.settled().then(() => {
        settled = true;
        return null;
    }).catch(() => null);
    await tick(20);
    check('while a track uploads, settled() waits', settled === false && editor.state.doc.child(0).attrs.tracks.length === 0);
    release();
    await made.settled();
    await tick(10);
    check('then the track is in', settled === true && editor.state.doc.child(0).attrs.tracks.length === 1);

    // Copy and paste inside the editor: the data attributes carry every field.
    made = open(doc(p('x')));
    ({editor} = made);
    const stored = [
        {type: 'file', attrs: {animate: 'zoom', src: 'http://x/a.pdf', title: 'A "t"', caption: 'c', name: 'a.pdf', size: 12}},
        {type: 'audio', attrs: {animate: null, src: 'http://x/a.mp3', title: 'T'}},
        {type: 'video', attrs: {animate: 'slide-up', src: 'http://x/a.mp4', poster: 'http://x/p.png', caption: 'C', loop: true,
            tracks: [{src: 'http://x/en.vtt', lang: 'en', label: 'E <b>'}]}},
    ];
    editor.commands.setContent(doc(...stored));
    editor.commands.setContent(editor.getHTML());
    check('the HTML round trip keeps the three cards whole', JSON.stringify(editor.getJSON().content.slice(0, 3))
        === JSON.stringify(stored), editor.getJSON().content);
    editor.commands.setContent('<div data-iv-video="" data-src="http://x/v.mp4" data-tracks="[{&quot;src&quot;:2},{&quot;src&quot;:'
        + '&quot;http://x/t.vtt&quot;,&quot;lang&quot;:5}]"></div><div data-iv-file="" data-src="http://x/f.pdf" data-size="-3"></div>');
    const parsed = editor.getJSON().content;
    check('foreign data attributes parse to clean values', JSON.stringify(parsed[0].attrs.tracks)
        === '[{"src":"http://x/t.vtt","lang":"","label":""}]' && parsed[1].attrs.size === null, parsed);
}

// 14. An embed's preview is framed with the permissions the learner's page gives its service (embed::frame(), the map in
// tests/fixtures/embed-frames.json, which tests/local/embed_test.php holds to the server's).
{
    const frames = JSON.parse(readFileSync(`${root}tests/fixtures/embed-frames.json`, 'utf8'));
    const embedIds = {youtube: 'dQw4w9WgXcQ', vimeo: '76979871', googleslides: '2PACX-1vTxJhs1SMd4q3t78e-n8',
        googledocs: '2PACX-1vTxJhs1SMd4q3t78e-n8', h5p: 'demo/1290', geogebra: 'mcqjbpqy'};
    const embed = (service) => ({type: 'embed', attrs: {service, id: embedIds[service], caption: ''}});
    const framed = () => {
        const iframe = holder.querySelector('.local-ivblocks-ed-embed iframe');
        return {sandbox: iframe.getAttribute('sandbox'), allow: iframe.getAttribute('allow') || '',
            fullscreen: iframe.hasAttribute('allowfullscreen')};
    };
    // What the sandbox held at each navigation: it applies to the next one only, so it has to be set before the src.
    const loads = [];
    const setAttribute = window.HTMLIFrameElement.prototype.setAttribute;
    window.HTMLIFrameElement.prototype.setAttribute = function(name, value) {
        if (name === 'src') {
            loads.push(this.getAttribute('sandbox'));
        }
        return setAttribute.call(this, name, value);
    };
    for (const service of Object.keys(frames)) {
        loads.length = 0;
        fresh(doc(embed(service)), {strings: {...strings, frames}});
        check(`${service}: the preview has the learner page's sandbox, allow and full screen, before it loads`,
            JSON.stringify(framed()) === JSON.stringify(frames[service]) && loads.length > 0
            && loads.every((sandbox) => sandbox === frames[service].sandbox)
            && holder.querySelector('.local-ivblocks-ed-embed iframe').getAttribute('referrerpolicy')
                === 'strict-origin-when-cross-origin', [framed(), loads]);
    }
    const {editor} = fresh(doc(embed('youtube')), {strings: {...strings, frames}});
    loads.length = 0;
    editor.view.dispatch(editor.state.tr.setNodeMarkup(0, undefined, {...editor.state.doc.child(0).attrs, ...embed('googledocs').attrs}));
    check('a frame whose service changes takes the new one\'s permissions first', JSON.stringify(framed())
        === JSON.stringify(frames.googledocs) && loads.join() === frames.googledocs.sandbox, [framed(), loads]);
    fresh(doc(embed('youtube')));
    check('without the map (an older form) the frame gets the strictest set, never none', JSON.stringify(framed())
        === '{"sandbox":"allow-scripts allow-same-origin","allow":"","fullscreen":false}', framed());
    window.HTMLIFrameElement.prototype.setAttribute = setAttribute;
}

console.log(`\n${passes} passed, ${failures} failed`);
process.exit(failures ? 1 : 0);
