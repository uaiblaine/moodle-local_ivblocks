// Headless checks of the editor's interface (docs/PLAN-v3.md S3): the "/" menu and its ranking, the selection and
// table toolbars, the block handles and the grip's menu, the keyboard move, the link popover, Escape, and the full
// screen toolbar. It loads amd/build under jsdom with a small AMD loader, so run `mdl grunt` after an amd/src edit.
// Run: tests/js/run.sh ui (tests/js/README.md).
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';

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
        table: 'Table', image: 'Image', gallery: 'Gallery', file: 'File', audio: 'Audio', video: 'Video file',
        moodleImage: 'Image from Moodle files', embed: 'Video', bookmark: 'Link preview', math: 'Formula (TeX)',
        accordion: 'Accordion', reveal: 'Reveal', flipcard: 'Flip card', callout: 'Callout', button: 'Button', emoji: 'Emoji',
        markdown: 'Import Markdown'},
    selection: {label: 'Formatting', bold: 'Bold', italic: 'Italic', underline: 'Underline', strike: 'Strikethrough',
        code: 'Inline code', highlight: 'Highlight', highlightNone: 'No highlight', textColor: 'Text colour', textColorNone: 'Default colour', link: 'Link',
        math: 'Formula', subscript: 'Subscript',
        superscript: 'Superscript', alignLeft: 'Align left', alignCenter: 'Centre', alignRight: 'Align right',
        alignJustify: 'Justify', more: 'More', turnInto: 'Turn into'},
    link: {add: 'Add a link', edit: 'Link', url: 'Link address', remove: 'Remove link', invalid: 'Bad link', ok: 'OK',
        cancel: 'Cancel'},
    prompt: {embed: 'Link to embed', embedHelp: 'Paste a link from a service', embedInvalid: 'Not a supported link', ok: 'OK', cancel: 'Cancel'},
    block: {label: 'Block actions', insert: 'Insert below', grip: 'Drag', turnInto: 'Turn into', duplicate: 'Duplicate',
        moveUp: 'Move up', moveDown: 'Move down', delete: 'Delete', animate: 'Entrance animation', animateNone: 'None'},
    table: {label: 'Table', addRowAbove: 'Row above', addRowBelow: 'Row below', addColumnLeft: 'Column left',
        addColumnRight: 'Column right', deleteRow: 'Delete row', deleteColumn: 'Delete column', headerRow: 'Header row',
        merge: 'Merge', split: 'Split', delete: 'Delete table', maxRows: 'At most 50 rows.', maxColumns: 'At most 12 columns.'},
    full: {label: 'Editor actions', undo: 'Undo', redo: 'Redo', emoji: 'Emoji', markdown: 'Import Markdown'},
    emoji: {grid: 'Emoji', help: 'Your system has a fuller picker: Windows key + . or Control + Command + Space.'},
    nodes: {delete: 'Delete', callout: 'Callout', calloutTitle: 'Title', calloutBody: 'Message', calloutTone: 'Tone',
        calloutEmoji: 'Emoji', calloutEmojiNone: 'No emoji', button: 'Button', buttonText: 'Button text', buttonUrl: 'Link',
        buttonEmpty: 'Write the text of the button', buttonInvalid: 'Bad link', buttonAlign: 'Alignment', buttonAlignLeft: 'Left', buttonAlignCenter: 'Center', ok: 'OK',
        cancel: 'Cancel', accordion: 'Accordion',
        exclusive: 'One open', addPanel: 'Add panel', panel: 'Panel', panelOpen: 'Open', panelTitle: 'Panel title',
        panelBody: 'Panel content', reveal: 'Reveal', revealLabel: 'Button label', revealDefaultLabel: 'Show answer',
        revealPrompt: 'Prompt', revealBody: 'Answer', flipcard: 'Flip card', flipcardFront: 'Front', flipcardBack: 'Back',
        flipcardImage: 'Front image', imageUpload: 'Upload', moodleImage: 'Moodle image', embed: 'Video',
        toc: 'Table of contents', tocEmpty: 'Headings you add (levels 2 to 4) are listed here.'},
    image: {image: 'Image', alt: 'Alt', caption: 'Caption', wide: 'Wide', replace: 'Replace image'},
    bookmark: {bookmark: 'Link preview', url: 'Link address', fetch: 'Fetch preview', title: 'Title', description: 'Description',
        publisher: 'Site', thumbRemove: 'Remove image', invalid: 'Use a web address', rateLimit: 'Too many previews',
        blocked: 'Cannot be reached', failed: 'Could not be fetched', ok: 'OK', cancel: 'Cancel', delete: 'Delete'},
    highlights: [{name: 'yellow', color: '#fff3cd', label: 'Yellow'}, {name: 'green', color: '#d1e7dd', label: 'Green'},
        {name: 'blue', color: '#cff4fc', label: 'Blue'}, {name: 'red', color: '#f8d7da', label: 'Red'},
        {name: 'grey', color: '#e2e3e5', label: 'Grey'}],
    textColours: [{name: 'blue', label: 'Blue'}, {name: 'red', label: 'Red'}, {name: 'green', label: 'Green'},
        {name: 'grey', label: 'Grey'}],
    callouttones: [{name: 'info', label: 'Information'}, {name: 'success', label: 'Success'}, {name: 'warning', label: 'Warning'},
        {name: 'danger', label: 'Danger'}, {name: 'neutral', label: 'Neutral'}],
    animations: [{name: 'fade', label: 'Fade'}, {name: 'slide-up', label: 'Slide up'},
        {name: 'slide-side', label: 'Slide in from the side'}, {name: 'zoom', label: 'Zoom'}],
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
const fresh = (content, extra = {}) => {
    const errors = [];
    const made = mount(holder, {
        content, strings, imageTypes: ['image/png'], limits: {tableRows: 50, tableColumns: 12, buttonText: 100},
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

// 1. The "/" menu's entries and filter.
const top = {inTitle: false, inBody: false, inCell: false};
const ids = (items) => items.map((item) => item.id).join(',');
check('"/" offers every insertable block at the top level', commands.slashItems(strings.slash, '', top).length === 26);
check('the table of contents follows the divider, with its icon and keywords', ids(commands.slashItems(strings.slash, '', top))
    .includes('divider,toc,table') && ids(commands.slashItems(strings.slash, 'summary', top)) === 'toc'
    && ids(commands.slashItems(strings.slash, 'index', top)) === 'toc' && commands.SLASH_ITEMS.find((item) => item.id === 'toc').icon === 'toc');
check('every entry has an icon and its lang string', commands.slashItems(strings.slash, '', top)
    .every((item) => item.icon && item.label === strings.slash[item.id]));
check('"/head" finds the headings', ids(commands.slashItems(strings.slash, 'head', top)) === 'heading2,heading3,heading4');
check('"/h2" finds heading 2 by its short name', ids(commands.slashItems(strings.slash, 'h2', top)) === 'heading2');
check('accents fold: "/titulo" finds "Título 2"', ids(commands.slashItems(strings.slash, 'titulo', top)) === 'heading2');
check('"/zzz" finds nothing', commands.slashItems(strings.slash, 'zzz', top).length === 0);
const inBody = commands.slashItems(strings.slash, '', {...top, inBody: true});
check('no container is offered inside a container body', inBody.length === 21
    && !inBody.some((item) => item.kind === 'container'), ids(inBody));
check('nor the table of contents, which sits at the top level only', !inBody.some((item) => item.id === 'toc'), ids(inBody));
const inCell = commands.slashItems(strings.slash, '', {...top, inCell: true});
check('no container and no table inside a table cell', inCell.length === 20 && !inCell.some((item) => item.id === 'table'),
    ids(inCell));
check('nor the table of contents in a cell', !inCell.some((item) => item.id === 'toc'), ids(inCell));

// 1b. Ranking, with the pt_br labels from lang/pt_br.
const ptLang = readFileSync(`${root}lang/pt_br/local_ivblocks.php`, 'utf8');
const ptString = (id) => ptLang.match(new RegExp(`\\$string\\['${id}'\\] = '((?:[^'\\\\]|\\\\.)*)';`))[1];
const php = readFileSync(`${root}classes/local/editor_strings.php`, 'utf8');
const pt = {};
for (const [, id, lang] of php.slice(php.indexOf("'slash' => ["), php.indexOf("'selection' => [")).matchAll(/'(\w+)' => self::str\('(\w+)'\)/g)) {
    pt[id] = ptString(lang);
}
const labels = (query) => commands.slashItems(pt, query, top).map((item) => item.label);
check('pt_br labels loaded', pt.table === 'Tabela' && pt.quote === 'Citação', [pt.table, pt.quote]);
check('"/ta" puts Tabela first', labels('ta')[0] === 'Tabela', labels('ta'));
check('"/ta" still lists the substring matches after it', labels('ta').length > 1, labels('ta'));
check('"/tab" finds Tabela only', labels('tab').join() === 'Tabela', labels('tab'));
check('"/h2" finds heading 2 in Portuguese', labels('h2').join() === pt.heading2, labels('h2'));
check('"/table" finds Tabela by keyword', labels('table')[0] === 'Tabela');
check('"/citacao" finds Citação', labels('citacao').join() === 'Citação', labels('citacao'));
check('"/quote", "/ul", "/hr", "/flip" work by keyword', labels('quote')[0] === 'Citação'
    && labels('ul')[0] === pt.bulletList && labels('hr')[0] === pt.divider && labels('flip')[0] === pt.flipcard,
    [labels('quote'), labels('ul'), labels('hr'), labels('flip')]);
const rankOrder = commands.slashItems({paragraph: 'Xa', heading2: 'aXb', heading3: 'Xb', heading4: 'bXc'}, 'x', top)
    .map((item) => item.id).slice(0, 4).join();
check('prefix, then word start, then substring; menu order inside a group', rankOrder === 'paragraph,heading3,heading2,heading4'
    || rankOrder.startsWith('paragraph,heading3'), rankOrder);

// 2. The "/" menu in the editor.
let made = fresh(doc(p('')));
let {editor} = made;
check('the empty document shows the placeholder "Type / for blocks"',
    editor.view.dom.querySelector('p.is-editor-empty[data-placeholder="Type / for blocks"]') !== null);
check('the editor is a named textbox with the keyboard help as its description',
    editor.view.dom.getAttribute('role') === 'textbox' && editor.view.dom.getAttribute('aria-label') === 'Content'
    && document.getElementById(editor.view.dom.getAttribute('aria-describedby')).textContent === 'Keyboard help');
check('no fixed toolbar but the full-screen one', holder.querySelectorAll('[role="toolbar"]').length === 1
    && holder.querySelector('.local-ivblocks-ed-fulltoolbar') !== null);
editor.commands.focus();
editor.commands.insertContent('/tab');
await tick();
let listbox = holder.querySelector('[role="listbox"]');
check('typing "/tab" opens a listbox', listbox !== null);
check('it lists the table first, filtered as typed (the table of contents matches "tab" too, and comes after it)', listbox
    && [...listbox.querySelectorAll('[role="option"]')].map((o) => o.textContent).join() === 'Table,Table of contents',
    listbox && listbox.textContent);
check('the editor points at the active option', listbox
    && editor.view.dom.getAttribute('aria-activedescendant') === listbox.querySelector('[aria-selected="true"]').id
    && editor.view.dom.getAttribute('aria-controls') === listbox.id);
key(editor, 'Enter');
await tick();
check('Enter inserts a table and removes "/tab"', outline(editor.getJSON()).startsWith('table(')
    && !editor.getText().includes('/tab'), outline(editor.getJSON()));
check('the caret is in the table', commands.tableAt(editor.state) !== null);
check('the list closed', holder.querySelector('[role="listbox"]') === null
    && !editor.view.dom.hasAttribute('aria-activedescendant'));

made = fresh(doc(p('')));
({editor} = made);
editor.commands.focus();
editor.commands.insertContent('/');
await tick();
const firstActive = editor.view.dom.getAttribute('aria-activedescendant');
key(editor, 'ArrowDown');
key(editor, 'ArrowDown');
const options = [...holder.querySelectorAll('[role="option"]')];
check('ArrowDown moves the active option', editor.view.dom.getAttribute('aria-activedescendant') !== firstActive
    && options[2].getAttribute('aria-selected') === 'true', editor.view.dom.getAttribute('aria-activedescendant'));
key(editor, 'Enter');
await tick();
check('Enter picks it: heading 3', outline(editor.getJSON()) === 'heading()', outline(editor.getJSON()));

made = fresh(doc(p('')));
({editor} = made);
editor.commands.focus();
editor.commands.insertContent('/xyz');
await tick();
check('"/xyz" shows "Nothing found"', holder.querySelector('[role="listbox"]').textContent === 'Nothing found');
modalEscapes = 0;
const escape = key(editor, 'Escape');
await tick();
check('Escape closes the list', holder.querySelector('[role="listbox"]') === null);
check('Escape leaves the typed text', editor.getText() === '/xyz', editor.getText());
check('Escape does not reach the modal', modalEscapes === 0 && escape.defaultPrevented, modalEscapes);
key(editor, 'Enter');
check('Enter after Escape is a new line, not a pick', editor.state.doc.childCount === 2);

made = fresh(doc(titled('callout', '', [p('')])));
({editor} = made);
editor.commands.focus();
editor.commands.setTextSelection(2);
editor.commands.insertContent('/');
await tick();
check('"/" in a title opens no menu', holder.querySelector('[role="listbox"]') === null);
caretIn(editor, '', 0);
editor.view.dispatch(editor.state.tr.setSelection(TextSelection.near(editor.state.doc.resolve(
    findPos(editor, (n) => n.type.name === 'ivBody') + 1))));
editor.commands.insertContent('/acc');
await tick();
check('"/acc" in a callout body finds no accordion', holder.querySelector('[role="listbox"]')
    && holder.querySelector('[role="listbox"]').textContent === 'Nothing found');
key(editor, 'Escape');

made = fresh(doc(p('Intro'), p('')));
({editor} = made);
editor.commands.focus('end');
editor.commands.insertContent('/divi');
await tick();
key(editor, 'Enter');
await tick();
check('"/divider" puts a divider and a new line under it', outline(editor.getJSON()) === 'paragraph(Intro),horizontalRule()'
    && editor.state.doc.childCount === 3,
    outline(editor.getJSON()));
check('the caret is on the new line', editor.state.selection.$from.parent.type.name === 'paragraph'
    && editor.state.selection.$from.index(0) === 2);
editor.commands.insertContent('/acc');
await tick();
key(editor, 'Enter');
await tick();
check('"/accordion" replaces the empty line with an accordion at the top level',
    outline(editor.getJSON()) === 'paragraph(Intro),horizontalRule(),accordion(accordionPanel(ivTitle(),ivBody(paragraph())))',
    outline(editor.getJSON()));

// 3. Turn into.
made = fresh(doc(p('One'), {type: 'bulletList', content: [{type: 'listItem', content: [p('Item')]}]},
    titled('callout', 'T', [{type: 'bulletList', content: [{type: 'listItem', content: [p('Inner')]}]}])));
({editor} = made);
caretIn(editor, 'One');
check('turn into heading 2', commands.turnInto(editor, 'heading2') && outline(editor.getJSON()).startsWith('heading(One)'));
caretIn(editor, 'Item');
commands.turnInto(editor, 'paragraph');
check('turn a list item into text lifts it out of the list', outline(editor.getJSON())
    .startsWith('heading(One),paragraph(Item),callout'), outline(editor.getJSON()));
caretIn(editor, 'Inner');
commands.turnInto(editor, 'quote');
check('turn into quote inside a body stays in the body', outline(editor.getJSON())
    .endsWith('callout(ivTitle(T),ivBody(blockquote(paragraph(Inner))))'), outline(editor.getJSON()));
caretIn(editor, 'Item');
commands.turnInto(editor, 'orderedList');
caretIn(editor, 'Item');
commands.turnInto(editor, 'bulletList');
check('a numbered list turns into a bulleted one in place', outline(editor.getJSON())
    .includes('bulletList(listItem(paragraph(Item)))'), outline(editor.getJSON()));
caretIn(editor, 'T', 0);
check('nothing turns a title into another block', !commands.canTurnInto(editor, 'heading2')
    && !commands.turnInto(editor, 'heading2'));

// 4. Alt+Up and Alt+Down, the caret kept.
made = fresh(doc(p('A'), p('B'), p('C')));
({editor} = made);
caretIn(editor, 'B', 1);
key(editor, 'ArrowDown', {altKey: true});
check('Alt+Down moves the block down', outline(editor.getJSON()) === 'paragraph(A),paragraph(C),paragraph(B)');
check('the caret stays in the moved block, at its offset', caret(editor) === 'B@1', caret(editor));
key(editor, 'ArrowUp', {altKey: true});
key(editor, 'ArrowUp', {altKey: true});
check('Alt+Up twice: to the top', outline(editor.getJSON()) === 'paragraph(B),paragraph(A),paragraph(C)' && caret(editor) === 'B@1');
const before = JSON.stringify(editor.getJSON());
const altUp = key(editor, 'ArrowUp', {altKey: true});
check('Alt+Up at the top moves nothing and is still handled', JSON.stringify(editor.getJSON()) === before && altUp.defaultPrevented);

made = fresh(doc(p('P'), titled('callout', 'T', [p('X'), p('Y')]), p('Q')));
({editor} = made);
caretIn(editor, 'Y', 1);
key(editor, 'ArrowUp', {altKey: true});
check('inside a body, Alt+Up swaps with the block above', outline(editor.getJSON())
    === 'paragraph(P),callout(ivTitle(T),ivBody(paragraph(Y),paragraph(X))),paragraph(Q)' && caret(editor) === 'Y@1',
    outline(editor.getJSON()));
key(editor, 'ArrowUp', {altKey: true});
check('at the body\'s top, Alt+Up leaves the container to the top level', outline(editor.getJSON())
    === 'paragraph(P),paragraph(Y),callout(ivTitle(T),ivBody(paragraph(X))),paragraph(Q)' && caret(editor) === 'Y@1',
    outline(editor.getJSON()));
caretIn(editor, 'X', 0);
key(editor, 'ArrowDown', {altKey: true});
check('the only block of a body leaves it and the body keeps an empty line', outline(editor.getJSON())
    === 'paragraph(P),paragraph(Y),callout(ivTitle(T),ivBody(paragraph())),paragraph(X),paragraph(Q)' && caret(editor) === 'X@0',
    outline(editor.getJSON()));
caretIn(editor, 'Y', 0);
key(editor, 'ArrowDown', {altKey: true});
check('a paragraph moved down passes the container whole, never into its body', outline(editor.getJSON())
    === 'paragraph(P),callout(ivTitle(T),ivBody(paragraph())),paragraph(Y),paragraph(X),paragraph(Q)',
    outline(editor.getJSON()));
caretIn(editor, 'T', 1);
key(editor, 'ArrowUp', {altKey: true});
check('Alt+Up in a title moves its container', outline(editor.getJSON())
    === 'callout(ivTitle(T),ivBody(paragraph())),paragraph(P),paragraph(Y),paragraph(X),paragraph(Q)' && caret(editor) === 'T@1',
    outline(editor.getJSON()));

made = fresh(doc(p('P'), {type: 'accordion', attrs: {exclusive: false}, content: [
    titled('accordionPanel', 'One', [p('a')], {open: false}), titled('accordionPanel', 'Two', [p('b')], {open: false})]}));
({editor} = made);
caretIn(editor, 'Two', 1);
key(editor, 'ArrowUp', {altKey: true});
check('a panel moves among its accordion\'s panels', outline(editor.getJSON()).includes(
    'accordion(accordionPanel(ivTitle(Two),ivBody(paragraph(b))),accordionPanel(ivTitle(One)') && caret(editor) === 'Two@1',
    outline(editor.getJSON()));
key(editor, 'ArrowUp', {altKey: true});
check('the first panel moving up takes its accordion along', outline(editor.getJSON()).startsWith('accordion(')
    && outline(editor.getJSON()).endsWith(',paragraph(P)'), outline(editor.getJSON()));

made = fresh(doc({type: 'bulletList', content: [{type: 'listItem', content: [p('a')]}, {type: 'listItem', content: [p('b')]}]}));
({editor} = made);
caretIn(editor, 'b', 1);
key(editor, 'ArrowUp', {altKey: true});
check('a list item moves among its items', outline(editor.getJSON()) === 'bulletList(listItem(paragraph(b)),listItem(paragraph(a)))'
    && caret(editor) === 'b@1');
const listBefore = outline(editor.getJSON());
key(editor, 'ArrowUp', {altKey: true});
check('the first item stops at the list\'s top', outline(editor.getJSON()) === listBefore);

made = fresh(doc(p('P'), commands.newTable(2, 2)));
({editor} = made);
editor.view.dispatch(editor.state.tr.setSelection(TextSelection.near(editor.state.doc.resolve(findPos(editor,
    (n) => n.type.name === 'tableCell') + 1))));
key(editor, 'ArrowUp', {altKey: true});
check('from a cell, Alt+Up moves the table', outline(editor.getJSON()).startsWith('table(') && commands.tableAt(editor.state) !== null,
    outline(editor.getJSON()));

// 5. Nothing moves, or is copied, into a place the schema refuses.
made = fresh(doc(p('P'), {type: 'flipcard', content: [{type: 'ivTitle', content: text('Front')},
    {type: 'image', attrs: {src: 'http://x/a.png', alt: '', caption: '', wide: false}}, {type: 'ivBody', content: [p('Back')]}]}));
({editor} = made);
const imagePos = findPos(editor, (n) => n.type.name === 'image');
check('the front image cannot move before the card\'s title', commands.moveNodeAt(editor.state, imagePos, -1) === null);
const bodyPos = findPos(editor, (n) => n.type.name === 'ivBody');
check('a body cannot swap with its title', commands.moveNodeAt(editor.state, bodyPos, -1) === null);
check('a title cannot be duplicated', commands.duplicateNodeAt(editor.state, findPos(editor, (n) => n.type.name === 'ivTitle')) === null);
editor.view.dispatch(editor.state.tr.setSelection(NodeSelection.create(editor.state.doc, imagePos)));
check('with the front image selected, the card is what moves', commands.movableAt(editor.state)[0] === imagePos - 0
    ? false : editor.state.doc.nodeAt(commands.movableAt(editor.state)[0]).type.name === 'flipcard');
const cardJson = editor.getJSON();
let all = true;
editor.state.doc.descendants((node, pos) => {
    for (const direction of [-1, 1]) {
        const tr = commands.moveNodeAt(editor.state, pos, direction);
        if (tr) {
            try {
                tr.doc.check();
            } catch (e) {
                all = false;
            }
            let containerInBody = false;
            tr.doc.descendants((child, at) => {
                if (['callout', 'accordion', 'reveal', 'flipcard'].includes(child.type.name)
                    && tr.doc.resolve(at).depth > 0) {
                    containerInBody = true;
                }
            });
            all = all && !containerInBody;
        }
    }
});
check('every move from every position fits the schema, and no container leaves the top level', all);
check('the document is unchanged by the checks', JSON.stringify(editor.getJSON()) === JSON.stringify(cardJson));
made = fresh(doc(p('P'), titled('reveal', 'R', [p('in')], {label: ''})));
({editor} = made);
let refused = true;
const revealNode = editor.state.doc.nodeAt(findPos(editor, (n) => n.type.name === 'reveal'));
editor.state.doc.descendants((node) => {
    if (node.type.name === 'ivBody' || node.type.name === 'ivTitle') {
        refused = refused && !node.canReplace(0, 0, Fragment.from(revealNode));
    }
});
check('the schema refuses a container inside a body or a title (the check moveNodeAt relies on)', refused);

// 6. Duplicate and delete from the block menu's commands.
made = fresh(doc({type: 'bulletList', content: [{type: 'listItem', content: [p('only')]}]}, p('after')));
({editor} = made);
const itemPos = findPos(editor, (n) => n.type.name === 'listItem');
editor.view.dispatch(commands.deleteNodeAt(editor.state, itemPos));
check('deleting the only item deletes its list', outline(editor.getJSON()) === 'paragraph(after)', outline(editor.getJSON()));
editor.view.dispatch(commands.deleteNodeAt(editor.state, 0));
check('deleting the only block leaves an empty line', outline(editor.getJSON()) === 'paragraph()');
made = fresh(doc(titled('callout', 'T', [p('x')])));
({editor} = made);
editor.view.dispatch(commands.duplicateNodeAt(editor.state, 0));
check('duplicate copies the container after it', outline(editor.getJSON())
    === 'callout(ivTitle(T),ivBody(paragraph(x))),callout(ivTitle(T),ivBody(paragraph(x)))');

// 7. The "+" handle and the handle rules.
made = fresh(doc({type: 'bulletList', content: [{type: 'listItem', content: [p('a')]}]}, p('z')));
({editor} = made);
const li = findPos(editor, (n) => n.type.name === 'listItem');
check('"+" on a list item adds the line after the list', lineBelow(editor.state.doc, li) === editor.state.doc.child(0).nodeSize);
insertBelow(editor, li);
await tick();
check('"+" opens the "/" menu on the new line', outline(editor.getJSON()) === 'bulletList(listItem(paragraph(a))),paragraph(/),paragraph(z)'
    && holder.querySelector('[role="listbox"]') !== null, outline(editor.getJSON()));
key(editor, 'Escape');
const rule = (node, parent) => HANDLE_RULES.reduce((sum, r) => sum + r.evaluate({node, parent}), 0);
const schema = editor.schema;
check('the handles never pick a title or a body', rule(schema.nodes.ivTitle.create(), null) >= 1000
    && rule(schema.nodes.ivBody.create(null, schema.nodes.paragraph.create()), null) >= 1000);
check('the handles pick a panel\'s paragraph', rule(schema.nodes.paragraph.create(), schema.nodes.ivBody.create(null,
    schema.nodes.paragraph.create())) === 0);
check('a cell\'s content is its table\'s', rule(schema.nodes.paragraph.create(), schema.nodes.tableCell.create(null,
    schema.nodes.paragraph.create())) >= 1000);
const handles = holder.querySelector('.local-ivblocks-ed-handles');
check('the handles are hidden from assistive technology and out of the tab order', handles
    && handles.getAttribute('aria-hidden') === 'true' && [...handles.querySelectorAll('button')].every((b) => b.tabIndex === -1));

// 8. Links: the server's rule.
const links = [
    ['https://example.org/a?b=1', 'https://example.org/a?b=1'], ['http://x.test', 'http://x.test'],
    ['mailto:someone@example.org', 'mailto:someone@example.org'], ['/course/view.php?id=2', '/course/view.php?id=2'],
    ['page.html', 'page.html'], ['#part', '#part'], ['?x=1', '?x=1'], ['www.example.org', 'https://www.example.org'],
    ['javascript:alert(1)', null], ['JaVaScRiPt:alert(1)', null], [' java\tscript:alert(1)', null], ['java\nscript:x', null],
    ['data:text/html,<b>x</b>', null], ['vbscript:x', null], ['ftp://x.test', null], ['tel:123', null], ['a:b/c', null],
    ['', null], ['   ', null], [`https://x.test/${'a'.repeat(2040)}`, null],
];
for (const [input, expected] of links) {
    check(`link ${JSON.stringify(input.slice(0, 30))} -> ${expected === null ? 'refused' : 'kept'}`, commands.linkHref(input) === expected,
        commands.linkHref(input));
}
made = fresh(doc(p('Read this text')));
({editor} = made);
editor.view.dispatch(editor.state.tr.setSelection(TextSelection.create(editor.state.doc, 6, 10)));
let pending = editLink(editor, holder, strings.link);
let dialog = holder.querySelector('[role="dialog"]');
check('the link popover opens, named, with its labelled field', dialog && dialog.getAttribute('aria-label') === 'Add a link'
    && dialog.querySelector('label').textContent.includes('Link address'));
let field = dialog.querySelector('input');
field.value = 'javascript:alert(1)';
field.dispatchEvent(new window.KeyboardEvent('keydown', {key: 'Enter', bubbles: true}));
check('an unsafe link is refused with the message, and the popover stays', holder.querySelector('[role="dialog"]') !== null
    && dialog.textContent.includes('Bad link') && field.getAttribute('aria-invalid') === 'true');
field.value = 'https://moodle.org';
field.dispatchEvent(new window.KeyboardEvent('keydown', {key: 'Enter', bubbles: true}));
await pending;
let json = editor.getJSON();
check('Enter applies the link to the selection', json.content[0].content.some((n) => n.text === 'this'
    && (n.marks || []).some((m) => m.type === 'link' && m.attrs.href === 'https://moodle.org')), json);
check('the popover is gone', holder.querySelector('[role="dialog"]') === null);
caretIn(editor, 'Read this text', 7);
pending = editLink(editor, holder, strings.link);
dialog = holder.querySelector('[role="dialog"]');
check('on a link, the popover edits it', dialog.getAttribute('aria-label') === 'Link'
    && dialog.querySelector('input').value === 'https://moodle.org');
modalEscapes = 0;
dialog.querySelector('input').dispatchEvent(new window.KeyboardEvent('keydown', {key: 'Escape', bubbles: true, cancelable: true}));
await pending;
check('Escape closes the popover without a change, and the modal stays', modalEscapes === 0
    && holder.querySelector('[role="dialog"]') === null && JSON.stringify(editor.getJSON()) === JSON.stringify(json));
pending = editLink(editor, holder, strings.link);
[...holder.querySelectorAll('[role="dialog"] button')].find((b) => b.textContent === 'Remove link')
    .dispatchEvent(new window.MouseEvent('click', {bubbles: true}));
await pending;
check('Remove takes the link off', !JSON.stringify(editor.getJSON()).includes('"link"'));

// 9. The selection toolbar's controls.
const bubble = editor.extensionManager.extensions.find((e) => e.name === 'bubbleMenu').options.element;
const bubbleButtons = [...bubble.querySelectorAll('button:not([role^="menuitem"])')].filter((b) => !b.closest('[hidden]'));
check('the selection toolbar is a named toolbar', bubble.getAttribute('role') === 'toolbar' && bubble.getAttribute('aria-label') === 'Formatting');
check('it has every control: 5 marks, highlight, text colour, link, formula, sub, sup, 4 alignments, turn into', bubbleButtons.length === 16,
    bubbleButtons.map((b) => b.getAttribute('aria-label') || b.textContent));
check('every control is named', bubbleButtons.every((b) => (b.getAttribute('aria-label') || b.textContent).trim() !== ''));
check('one tab stop (roving)', bubbleButtons.filter((b) => b.tabIndex === 0).length === 1);
check('every icon is hidden from assistive technology', [...bubble.querySelectorAll('svg')].every((svg) => svg.getAttribute('aria-hidden') === 'true'));
const highlightItems = [...bubble.querySelectorAll('[role^="menuitem"]')].filter((b) => b.closest('[aria-label="Highlight"]'));
check('highlight offers the five server colours and none', highlightItems.map((b) => b.textContent).join()
    === 'Yellow,Green,Blue,Red,Grey,No highlight', highlightItems.map((b) => b.textContent));
const colourItems = [...bubble.querySelectorAll('[role^="menuitem"]')].filter((b) => b.closest('[aria-label="Text colour"]'));
check('text colour offers the four server colours and the default', colourItems.map((b) => b.textContent).join()
    === 'Blue,Red,Green,Grey,Default colour', colourItems.map((b) => b.textContent));
editor.view.dispatch(editor.state.tr.setSelection(TextSelection.create(editor.state.doc, 1, 5)));
colourItems.find((b) => b.textContent === 'Red').dispatchEvent(new window.MouseEvent('click', {bubbles: true}));
check('a text colour item applies the mark with the palette name', editor.isActive('textColor', {color: 'red'})
    && JSON.stringify(editor.getJSON()).includes('"textColor"') && JSON.stringify(editor.getJSON()).includes('"color":"red"'));
check('the mark renders as a span of the page\'s class, with no style', editor.getHTML().includes('data-iv-color="red"')
    && editor.getHTML().includes('local-ivblocks-color-red') && !editor.getHTML().includes('style="color'), editor.getHTML());
colourItems.find((b) => b.textContent === 'Default colour').dispatchEvent(new window.MouseEvent('click', {bubbles: true}));
check('Default colour removes the mark', !editor.isActive('textColor') && !JSON.stringify(editor.getJSON()).includes('"textColor"'));
bubbleButtons.find((b) => b.getAttribute('aria-label') === 'Bold').dispatchEvent(new window.MouseEvent('click', {bubbles: true}));
check('Bold applies and shows pressed', editor.isActive('bold')
    && bubbleButtons.find((b) => b.getAttribute('aria-label') === 'Bold').getAttribute('aria-pressed') === 'true');
bubbleButtons.find((b) => b.getAttribute('aria-label') === 'Centre').dispatchEvent(new window.MouseEvent('click', {bubbles: true}));
check('Centre aligns the paragraph', editor.getJSON().content[0].attrs.textAlign === 'center');
bubbleButtons.find((b) => b.getAttribute('aria-label') === 'Superscript').dispatchEvent(new window.MouseEvent('click', {bubbles: true}));
check('Superscript applies', editor.isActive('superscript'));
const turnMenu = [...bubble.querySelectorAll('[role="menu"]')].find((m) => m.getAttribute('aria-label') === 'Turn into');
[...turnMenu.querySelectorAll('[role^="menuitem"]')].find((b) => b.textContent === 'Quote')
    .dispatchEvent(new window.MouseEvent('click', {bubbles: true}));
check('turn into from the toolbar: quote', outline(editor.getJSON()).startsWith('blockquote('), outline(editor.getJSON()));

// 10. Table controls and the caps.
const bigTable = commands.newTable(50, 12);
made = fresh(doc(bigTable));
({editor} = made);
editor.view.dispatch(editor.state.tr.setSelection(TextSelection.near(editor.state.doc.resolve(3))));
const tablebar = editor.extensionManager.extensions.find((e) => e.name === 'ivTableMenu').options.element;
const tableButton = (label) => [...tablebar.querySelectorAll('button')].find((b) => b.getAttribute('aria-label') === label);
check('the table toolbar is named and every control too', tablebar.getAttribute('role') === 'toolbar'
    && [...tablebar.querySelectorAll('button')].every((b) => b.getAttribute('aria-label')));
check('at 50 rows, adding a row is unavailable and says why', tableButton('Row below').getAttribute('aria-disabled') === 'true'
    && tableButton('Row below').title === 'At most 50 rows.' && tableButton('Row above').getAttribute('aria-disabled') === 'true');
check('at 12 columns, adding a column is unavailable', tableButton('Column right').getAttribute('aria-disabled') === 'true'
    && tableButton('Column right').getAttribute('aria-description') === 'At most 12 columns.');
const rowsBefore = editor.state.doc.child(0).childCount;
tableButton('Row below').dispatchEvent(new window.MouseEvent('click', {bubbles: true}));
check('the unavailable button does nothing', editor.state.doc.child(0).childCount === rowsBefore);
check('the header row shows pressed', tableButton('Header row').getAttribute('aria-pressed') === 'true');
made = fresh(doc(commands.newTable(3, 3)));
({editor} = made);
editor.view.dispatch(editor.state.tr.setSelection(TextSelection.near(editor.state.doc.resolve(3))));
const tablebar2 = editor.extensionManager.extensions.find((e) => e.name === 'ivTableMenu').options.element;
const button2 = (label) => [...tablebar2.querySelectorAll('button')].find((b) => b.getAttribute('aria-label') === label);
check('below the caps, adding is available', button2('Row below').getAttribute('aria-disabled') === 'false'
    && button2('Column right').getAttribute('aria-disabled') === 'false');
button2('Row below').dispatchEvent(new window.MouseEvent('click', {bubbles: true}));
button2('Column right').dispatchEvent(new window.MouseEvent('click', {bubbles: true}));
check('a row and a column are added', editor.state.doc.child(0).childCount === 4
    && commands.tableSize(editor.state.doc.child(0), {tableRows: 50, tableColumns: 12}).columns === 4);
button2('Header row').dispatchEvent(new window.MouseEvent('click', {bubbles: true}));
check('the header row toggles off', !commands.hasHeaderRow(editor.state.doc.child(0)));
check('sizes against the caps', JSON.stringify(commands.tableSize(editor.schema.nodeFromJSON(commands.newTable(50, 12)),
    {tableRows: 50, tableColumns: 12})) === '{"rows":50,"columns":12,"canAddRow":false,"canAddColumn":false}');
button2('Delete table').dispatchEvent(new window.MouseEvent('click', {bubbles: true}));
check('delete table', !outline(editor.getJSON()).includes('table'), outline(editor.getJSON()));

// 11. Images: toolbar, fields, the flip card's front rule.
made = fresh(doc(p('x'), {type: 'image', attrs: {src: 'http://x/a.png', alt: '', caption: '', wide: false}},
    {type: 'flipcard', content: [{type: 'ivTitle', content: text('Front')},
        {type: 'image', attrs: {src: 'http://x/b.png', alt: '', caption: '', wide: false}}, {type: 'ivBody', content: [p('Back')]}]}));
({editor} = made);
const [plainImage, frontImage] = holder.querySelectorAll('.local-ivblocks-ed-image');
const imagebar = plainImage.querySelector('[role="toolbar"]');
check('an image has a named toolbar: wide, replace, delete', imagebar && imagebar.getAttribute('aria-label') === 'Image'
    && [...imagebar.querySelectorAll('button:not([role^="menuitem"])')].map((b) => b.getAttribute('aria-label')).join()
    === 'Wide,Replace image,Delete');
imagebar.querySelector('[aria-label="Wide"]').dispatchEvent(new window.MouseEvent('click', {bubbles: true}));
check('Wide toggles the attribute and shows pressed', editor.getJSON().content[1].attrs.wide === true
    && plainImage.querySelector('[aria-label="Wide"]').getAttribute('aria-pressed') === 'true');
check('the alt text and caption fields stay', plainImage.querySelectorAll('input').length === 2);
check('the front image has no wide switch and no caption', !frontImage.querySelector('[aria-label="Wide"]')
    && frontImage.querySelectorAll('input').length === 1);
const card = holder.querySelector('.local-ivblocks-ed-flipcard');
check('a card with front text hides the front image\'s alt field (class)', card.classList.contains('local-ivblocks-ed-fronttext'));
const titlePos = findPos(editor, (n) => n.type.name === 'ivTitle');
editor.view.dispatch(editor.state.tr.delete(titlePos + 1, titlePos + 6));
check('without front text the alt field shows', !card.classList.contains('local-ivblocks-ed-fronttext'));
const replaceItem = [...plainImage.querySelectorAll('[role^="menuitem"]')].find((b) => b.textContent === 'Moodle image');
replaceItem.dispatchEvent(new window.MouseEvent('click', {bubbles: true}));
await tick(20);
check('Replace swaps the picture', editor.getJSON().content[1].attrs.src.endsWith('picked.png'));
plainImage.querySelector('[aria-label="Delete"]').dispatchEvent(new window.MouseEvent('click', {bubbles: true}));
check('Delete removes the image', outline(editor.getJSON()).startsWith('paragraph(x),flipcard('), outline(editor.getJSON()));

// 11b. The emoji picker.
const emojiMod = load('local_ivblocks/editor/emoji');
const emojiBox = () => holder.querySelector('.local-ivblocks-ed-emoji');
const emojiButtons = () => [...holder.querySelectorAll('.local-ivblocks-ed-emoji button')];
const press = (name) => {
    const event = new window.KeyboardEvent('keydown', {key: name, bubbles: true, cancelable: true});
    document.activeElement.dispatchEvent(event);
    return event;
};
const stops = (name) => {
    let stopped = false;
    const watch = () => {
        stopped = true;
    };
    holder.addEventListener('keydown', watch, {once: true});
    return {fired: () => stopped, off: () => holder.removeEventListener('keydown', watch)};
};
check('the set is the brief\'s 73 characters in five groups', emojiMod.EMOJI_GROUPS.length === 5
    && emojiMod.EMOJI_GROUPS.map((g) => g.length).join() === '17,12,12,20,12', emojiMod.EMOJI_GROUPS.map((g) => g.length));
check('variation selectors survive the build', emojiMod.EMOJI_GROUPS[2][2] === '\u26A0\uFE0F'
    && emojiMod.EMOJI_GROUPS[1][10] === '\u270D\uFE0F' && emojiMod.EMOJI_GROUPS[2][5] === '\u2139\uFE0F');

made = fresh(doc(p('')));
({editor} = made);
editor.commands.focus();
editor.commands.insertContent('/emo');
await tick();
check('"/emo" lists the Emoji entry', holder.querySelector('[role="listbox"]')
    && holder.querySelector('[role="listbox"]').textContent === 'Emoji');
key(editor, 'Enter');
await tick(40);
check('picking it opens the grid, with 73 buttons and the help line', emojiBox() !== null
    && emojiButtons().length === 73 && emojiBox().textContent.includes('Control + Command + Space')
    && emojiBox().getAttribute('role') === 'group' && emojiBox().getAttribute('aria-label') === 'Emoji');
check('"/emo" is gone and the list closed', !editor.getText().includes('/emo') && holder.querySelector('[role="listbox"]') === null);
check('roving tabindex: one stop, on the first button, which has the focus', emojiButtons().filter((b) => b.tabIndex === 0).length === 1
    && document.activeElement === emojiButtons()[0]);
press('ArrowRight');
check('ArrowRight moves to the next one', document.activeElement === emojiButtons()[1]
    && emojiButtons().filter((b) => b.tabIndex === 0).length === 1 && emojiButtons()[1].tabIndex === 0);
press('ArrowDown');
check('ArrowDown moves a row of 10 columns', document.activeElement === emojiButtons()[11], emojiButtons().indexOf(document.activeElement));
press('ArrowUp');
check('ArrowUp moves back a row', document.activeElement === emojiButtons()[1]);
press('End');
check('End goes to the last button', document.activeElement === emojiButtons()[72]);
press('Home');
check('Home goes to the first', document.activeElement === emojiButtons()[0]);
press('ArrowLeft');
check('ArrowLeft at the start stays', document.activeElement === emojiButtons()[0]);
check('Down from the last row of a group lands in the next group, same column',
    JSON.stringify(emojiMod.emojiTarget('ArrowDown', 0, 15)) === '[1,5]'
    && JSON.stringify(emojiMod.emojiTarget('ArrowUp', 1, 5)) === '[0,15]'
    && JSON.stringify(emojiMod.emojiTarget('ArrowUp', 1, 1)) === '[0,11]'
    && emojiMod.emojiTarget('ArrowDown', 4, 11) === null && emojiMod.emojiTarget('ArrowUp', 0, 3) === null);
check('the rows are those of the columns given', JSON.stringify(emojiMod.emojiTarget('ArrowDown', 0, 1, 6)) === '[0,7]'
    && JSON.stringify(emojiMod.emojiTarget('ArrowUp', 1, 1, 6)) === '[0,13]');
// A narrow box draws fewer columns: the keys follow the grid as drawn (getComputedStyle resolves the tracks to pixels).
const computed = window.getComputedStyle;
window.getComputedStyle = (element, ...rest) => (element.classList.contains('local-ivblocks-ed-emoji-row')
    ? {gridTemplateColumns: Array(6).fill('36px').join(' ')} : computed.call(window, element, ...rest));
emojiButtons()[1].focus();
emojiButtons()[1].dispatchEvent(new window.KeyboardEvent('keydown', {key: 'ArrowDown', bubbles: true, cancelable: true}));
check('ArrowDown moves by the columns drawn, six in a narrow editor', document.activeElement === emojiButtons()[7],
    emojiButtons().indexOf(document.activeElement));
window.getComputedStyle = computed;
emojiButtons()[0].focus();
press('ArrowRight');
press('Enter');
await tick();
await tick(40);
check('Enter inserts the focused character at the caret, closes the grid and returns the focus to the text',
    editor.getText() === emojiMod.EMOJI_GROUPS[0][1] && emojiBox() === null && editor.view.hasFocus(), editor.getText());

made = fresh(doc(p('ab')));
({editor} = made);
caretIn(editor, 'ab', 1);
editor.commands.focus();
// Tiptap's focus command lands on the next frame, after which the grid would see the focus leave.
await tick(40);
const toolbarEmoji = holder.querySelector('.local-ivblocks-ed-fulltoolbar [aria-label="Emoji"]');
toolbarEmoji.dispatchEvent(new window.MouseEvent('click', {bubbles: true}));
await tick(40);
check('the full-screen toolbar button opens the same grid', emojiBox() !== null && emojiButtons().length === 73
    && emojiBox().textContent.includes('fuller picker'));
press('ArrowDown');
press('Enter');
await tick();
await tick(40);
check('Enter inserts at the caret, between the letters, and closes the grid, the editor focused',
    editor.getText() === `a${emojiMod.EMOJI_GROUPS[0][10]}b` && emojiBox() === null && editor.view.hasFocus(), editor.getText());

made = fresh(doc(p('')));
({editor} = made);
editor.commands.focus();
modalEscapes = 0;
await tick(40);
holder.querySelector('.local-ivblocks-ed-fulltoolbar [aria-label="Emoji"]').dispatchEvent(new window.MouseEvent('click', {bubbles: true}));
await tick(40);
const escaped = press('Escape');
await tick(40);
check('Escape closes the grid without inserting, stays out of the modal and returns the focus',
    emojiBox() === null && editor.getText() === '' && modalEscapes === 0 && escaped.defaultPrevented && editor.view.hasFocus());
holder.querySelector('.local-ivblocks-ed-fulltoolbar [aria-label="Emoji"]').dispatchEvent(new window.MouseEvent('click', {bubbles: true}));
await tick(40);
document.body.dispatchEvent(new window.MouseEvent('mousedown', {bubbles: true}));
check('a click outside closes it', emojiBox() === null && editor.getText() === '');

made = fresh(doc(titled('callout', 'T', [p('x')])));
({editor} = made);
caretIn(editor, 'T', 1);
holder.querySelector('.local-ivblocks-ed-fulltoolbar [aria-label="Emoji"]').dispatchEvent(new window.MouseEvent('click', {bubbles: true}));
await tick(40);
emojiButtons()[29 + 6].dispatchEvent(new window.MouseEvent('click', {bubbles: true}));
await tick();
const titleNode = editor.getJSON().content[0].content[0];
check('a click inserts in a callout title as plain text, no marks, and closes the grid', titleNode.type === 'ivTitle'
    && titleNode.content.map((n) => n.text).join('') === `T${emojiMod.EMOJI_GROUPS[2][6]}` && emojiBox() === null
    && titleNode.content.every((n) => !n.marks), JSON.stringify(titleNode));

// 12. The full-screen toolbar: undo and redo.
made = fresh(doc(p('a')));
({editor} = made);
const full = holder.querySelector('.local-ivblocks-ed-fulltoolbar');
const undo = full.querySelector('[aria-label="Undo"]');
check('undo starts unavailable', undo.getAttribute('aria-disabled') === 'true');
editor.commands.insertContentAt(2, 'bc');
check('after a change undo is available', undo.getAttribute('aria-disabled') === 'false');
undo.dispatchEvent(new window.MouseEvent('click', {bubbles: true}));
check('undo undoes', editor.getText() === 'a', editor.getText());
check('redo is available after it', full.querySelector('[aria-label="Redo"]').getAttribute('aria-disabled') === 'false');
check('S5 adds the Markdown import button, S2 of v4 the emoji one', full.querySelectorAll('button').length === 4
    && full.querySelector('[aria-label="Import Markdown"]') !== null && full.querySelector('[aria-label="Emoji"]') !== null);

// 13. Escape with text selected collapses it and keeps the modal.
modalEscapes = 0;
editor.view.dispatch(editor.state.tr.setSelection(TextSelection.create(editor.state.doc, 1, 2)));
key(editor, 'Escape');
check('Escape with text selected collapses it, and the modal stays', editor.state.selection.empty && modalEscapes === 0);
key(editor, 'Escape');
check('a second Escape with nothing selected does nothing and stays out of the modal', modalEscapes === 0);
editor.commands.focus();
const plain = key(editor, 'Escape');
check('Escape in a plain paragraph never reaches the modal', modalEscapes === 0 && plain.type === 'keydown');
const bar = editor.extensionManager.extensions.find((e) => e.name === 'bubbleMenu').options.element;
const barButton = bar.querySelector('button');
barButton.dispatchEvent(new window.KeyboardEvent('keydown', {key: 'Escape', bubbles: true, cancelable: true}));
const full0 = holder.querySelector('.local-ivblocks-ed-fulltoolbar button');
full0.dispatchEvent(new window.KeyboardEvent('keydown', {key: 'Escape', bubbles: true, cancelable: true}));
check('Escape from our toolbars never reaches the modal', modalEscapes === 0);
const outside = document.createElement('input');
document.querySelector('#modal form').append(outside);
outside.dispatchEvent(new window.KeyboardEvent('keydown', {key: 'Escape', bubbles: true, cancelable: true}));
check('Escape in another field of the modal still reaches it', modalEscapes === 1);
outside.remove();

// 13b. The More menu: low-priority groups move into it when the row does not fit.
const moreWrap = bar.querySelector('.local-ivblocks-ed-menu [aria-label="More"]').closest('.local-ivblocks-ed-menu');
check('More is hidden while the row fits', moreWrap.hidden === true
    && bar.querySelectorAll('button:not([role^="menuitem"])').length === 17);
bar.querySelectorAll('[aria-expanded="true"]').forEach((b) => b.click());
let narrow = true;
Object.defineProperty(bar, 'scrollWidth', {configurable: true, get: () => (narrow && !moreWrap.hidden ? 300 : (narrow ? 900 : 300))});
Object.defineProperty(bar, 'clientWidth', {configurable: true, get: () => 300});
editor.view.dispatch(editor.state.tr.setSelection(TextSelection.create(editor.state.doc, 1, 2)));
editor.commands.focus();
editor.view.dispatch(editor.state.tr.setSelection(TextSelection.create(editor.state.doc, 1, 2)));
await tick();
check('on a narrow toolbar More shows and the low groups hide', moreWrap.hidden === false
    && bar.querySelector('[aria-label="Superscript"]').hidden === true
    && bar.querySelector('[aria-label="Centre"]').hidden === true);
const moreToggle = moreWrap.querySelector('button[aria-haspopup]');
check('More follows the menu button pattern', moreToggle.getAttribute('aria-haspopup') === 'menu'
    && moreToggle.getAttribute('aria-expanded') === 'false' && moreToggle.getAttribute('aria-label') === 'More');
const moreItems = [...moreWrap.querySelectorAll('[role^="menuitem"]')];
check('its menu holds sub, super and the four alignments', moreItems.map((i) => i.textContent.trim()).join()
    === 'Subscript,Superscript,Align left,Centre,Align right,Justify', moreItems.map((i) => i.textContent));
check('arrows skip the hidden controls', (() => {
    const visible = [...bar.querySelectorAll('button:not([role^="menuitem"])')].filter((b) => !b.closest('[hidden]'));
    return visible.length === 11 && !visible.some((b) => b.getAttribute('aria-label') === 'Justify');
})());
if (!bar.isConnected) {
    holder.append(bar);
}
moreToggle.dispatchEvent(new window.MouseEvent('click', {bubbles: true}));
check('opening More focuses its first entry', moreToggle.getAttribute('aria-expanded') === 'true'
    && document.activeElement === moreItems[0]);
moreWrap.querySelector('[role="menu"]').dispatchEvent(new window.KeyboardEvent('keydown', {key: 'ArrowDown', bubbles: true, cancelable: true}));
check('ArrowDown moves inside the menu', document.activeElement === moreItems[1]);
modalEscapes = 0;
moreWrap.querySelector('[role="menu"]').dispatchEvent(new window.KeyboardEvent('keydown', {key: 'Escape', bubbles: true, cancelable: true}));
check('Escape closes More, returns to its button and stays out of the modal', moreToggle.getAttribute('aria-expanded') === 'false'
    && document.activeElement === moreToggle && modalEscapes === 0);
moreToggle.dispatchEvent(new window.MouseEvent('click', {bubbles: true}));
moreItems[3].dispatchEvent(new window.MouseEvent('click', {bubbles: true}));
check('a More entry applies its command (centre)', editor.isActive({textAlign: 'center'}));
narrow = false;
editor.view.dispatch(editor.state.tr.setSelection(TextSelection.create(editor.state.doc, 1, 2)));
await tick();
check('when it fits again the groups come back', moreWrap.hidden === true
    && bar.querySelector('[aria-label="Superscript"]').hidden === false);
delete bar.scrollWidth;
delete bar.clientWidth;

// 13b. "/toc" inserts the table of contents at the top level, from a body too, with the caret on the line after it.
made = fresh(doc(p('Intro'), p('')));
({editor} = made);
editor.commands.focus('end');
editor.commands.insertContent('/toc');
await tick();
key(editor, 'Enter');
await tick();
check('"/toc" puts a table of contents in the empty line and a new line under it', outline(editor.getJSON())
    === 'paragraph(Intro),tableOfContents()' && editor.state.doc.childCount === 3, outline(editor.getJSON()));
check('its node view is drawn, labelled, with the empty text', holder.querySelector('.local-ivblocks-ed-toc .local-ivblocks-ed-name')
    .textContent === 'Table of contents' && holder.querySelector('.local-ivblocks-ed-tocempty').textContent.startsWith('Headings you add'));
check('the caret is on the line after it', editor.state.selection.$from.parent.type.name === 'paragraph'
    && editor.state.selection.$from.index(0) === 2);
made = fresh(doc(titled('callout', 'c', [p('in body')]), {type: 'bulletList', content: [{type: 'listItem', content: [p('item')]}]}));
({editor} = made);
editor.commands.focus();
caretIn(editor, 'item', 4);
editor.commands.insertContent(' /toc');
await tick();
key(editor, 'Enter');
await tick();
check('from a list item it lands after the list, at the top level', outline(editor.getJSON()).endsWith(
    'bulletList(listItem(paragraph(item ))),tableOfContents()'), outline(editor.getJSON()));

// 15. Formulas (PLAN-v4, D5): the "/" entry, the popover, the toolbar's "Formula", the typing rules and the alerts.
{
    const typeText = (ed, typed) => {
        for (const ch of typed) {
            const {from, to} = ed.state.selection;
            const handled = ed.view.someProp('handleTextInput', (f) => f(ed.view, from, to, ch, () => ed.state.tr.insertText(ch, from, to)));
            if (!handled) {
                ed.view.dispatch(ed.state.tr.insertText(ch, from, to));
            }
        }
    };
    const mathStrings = {block: 'Formula (TeX)', inline: 'Formula', tex: 'TeX', preview: 'Preview',
        noPreview: 'Not previewed here: the page draws it with MathJax.',
        help: 'Formulas are drawn on the learner\'s page by Moodle\'s MathJax filter; the preview here may be missing.',
        filterOff: 'The MathJax filter is off in this activity: learners will see the TeX source, not the formula.',
        settings: 'Filter settings', ok: 'OK', cancel: 'Cancel', filter: true, filterSettings: 'http://x/filter/manage.php?contextid=5'};
    const tooLong = 'A formula holds at most 20 characters.';
    let typesets = [];
    let renders = true;
    let toasts = [];
    // The page's MathJax, stubbed: it leaves an mjx-container in the equation it is handed, or nothing.
    const typesetMath = (container) => {
        typesets.push(container);
        if (renders) {
            container.querySelector('.filter_mathjaxloader_equation').append(document.createElement('mjx-container'));
        }
    };
    const mathEditor = (content, math = {}, extra = {}) => {
        typesets = [];
        toasts = [];
        return fresh(content, {
            strings: {...strings, math: {...mathStrings, ...math}, limits: {mathLength: tooLong}},
            limits: {tableRows: 50, tableColumns: 12, mathLength: 20},
            notify: (text) => toasts.push(text),
            typesetMath,
            ...extra,
        });
    };
    const dialog = () => holder.querySelector('.local-ivblocks-ed-mathdialog');
    const click = (element) => element.dispatchEvent(new window.MouseEvent('click', {bubbles: true}));
    const buttonOf = (box, label) => [...box.querySelectorAll('button')].find((b) => b.textContent === label);
    const mathNodes = (ed) => {
        const found = [];
        ed.state.doc.descendants((node, pos) => {
            if (node.type.name === 'inlineMath' || node.type.name === 'blockMath') {
                found.push({type: node.type.name, latex: node.attrs.latex, pos});
            }
        });
        return found;
    };

    // "/math" inserts a block formula and opens its popover.
    made = mathEditor(doc(p('first'), p('')));
    editor = made.editor;
    caretIn(editor, '', 0);
    editor.commands.focus();
    editor.commands.insertContent('/math');
    await tick();
    const option = [...holder.querySelectorAll('[role="option"]')].find((o) => o.textContent === 'Formula (TeX)');
    check('"/math" finds "Formula (TeX)" by its keywords too', Boolean(option)
        && ids(commands.slashItems(strings.slash, 'latex', top)) === 'math' && ids(commands.slashItems(strings.slash, 'equation', top)) === 'math');
    key(editor, 'Enter');
    await tick(40);
    let box = dialog();
    check('"/math" inserts a block formula in place of the line', mathNodes(editor).length === 1 && mathNodes(editor)[0].type === 'blockMath'
        && outline(editor.getJSON()).startsWith('paragraph(first),blockMath()'), outline(editor.getJSON()));
    check('…and opens its popover, named, with the TeX field focused', box && box.getAttribute('role') === 'dialog'
        && box.getAttribute('aria-label') === 'Formula (TeX)' && document.activeElement === box.querySelector('textarea'));
    const area = box.querySelector('textarea');
    check('the text area\'s maxlength is the server\'s cap from the limits', area.maxLength === 20);
    const help = box.querySelector('.local-ivblocks-ed-mathhelp');
    check('the help line is under the TeX field, and describes it', help && help.textContent === mathStrings.help
        && area.getAttribute('aria-describedby').split(' ').includes(help.id));
    check('with the filter on there is no warning, and a preview', !box.querySelector('.local-ivblocks-ed-mathwarning')
        && box.querySelector('.local-ivblocks-ed-mathpreview') !== null);
    area.value = 'x'.repeat(20);
    area.dispatchEvent(new window.Event('input', {bubbles: true}));
    check('at the cap the popover says why typing stops', box.querySelector('.local-ivblocks-ed-error').textContent === tooLong);
    area.value = 'x^2';
    area.dispatchEvent(new window.Event('input', {bubbles: true}));
    check('under it the message goes', box.querySelector('.local-ivblocks-ed-error').textContent === '');
    typesets = [];
    await tick(350);
    check('the preview follows the text after a pause, through typesetMath with a container holding the equation',
        typesets.length === 1 && typesets[0].querySelector('.filter_mathjaxloader_equation').textContent === '\\[ x^2 \\]'
        && box.querySelector('.local-ivblocks-ed-mathpreview mjx-container') !== null);
    click(buttonOf(box, 'OK'));
    check('OK stores the TeX, closes, and selects the formula', !box.isConnected && mathNodes(editor)[0].latex === 'x^2'
        && editor.state.selection instanceof NodeSelection && editor.state.selection.node.type.name === 'blockMath');
    const chip = editor.view.dom.querySelector('.local-ivblocks-ed-mathblock');
    check('the node view shows the typeset formula and hides the source', chip && chip.querySelector('mjx-container') !== null
        && chip.querySelector('.local-ivblocks-ed-mathsource').hidden === true && !chip.classList.contains('local-ivblocks-ed-mathoff')
        && chip.title === '');

    // Enter on the selected formula opens the popover; Escape closes it, keeps the TeX and never reaches the modal.
    modalEscapes = 0;
    key(editor, 'Enter');
    box = dialog();
    check('Enter on a selected formula opens its popover with its TeX', box && box.querySelector('textarea').value === 'x^2');
    box.querySelector('textarea').value = 'changed';
    box.querySelector('textarea').dispatchEvent(new window.KeyboardEvent('keydown', {key: 'Escape', bubbles: true, cancelable: true}));
    check('Escape closes it without a change, and stays out of the modal', !box.isConnected && mathNodes(editor)[0].latex === 'x^2'
        && modalEscapes === 0);
    click(editor.view.dom.querySelector('.local-ivblocks-ed-mathblock'));
    box = dialog();
    check('a click on a formula opens its popover', Boolean(box));
    box.querySelector('textarea').value = '   ';
    click(buttonOf(box, 'OK'));
    check('OK with empty TeX deletes the formula', mathNodes(editor).length === 0, outline(editor.getJSON()));

    // Cancel on a formula with no TeX yet (just inserted) takes it away again.
    caretIn(editor, '', 0);
    editor.commands.insertContent('/math');
    await tick();
    key(editor, 'Enter');
    await tick(40);
    click(buttonOf(dialog(), 'Cancel'));
    check('Cancel on a new empty formula removes it', mathNodes(editor).length === 0, outline(editor.getJSON()));

    // The selection toolbar's "Formula".
    made = mathEditor(doc(p('so a+b is'), p('next')));
    editor = made.editor;
    editor.commands.focus();
    editor.view.dispatch(editor.state.tr.setSelection(TextSelection.create(editor.state.doc, 4, 7)));
    const formulaButton = made.editor.extensionManager.extensions.find((e) => e.name === 'bubbleMenu').options.element
        .querySelector('[aria-label="Formula"]');
    check('"Formula" is in the selection toolbar and available over text', formulaButton
        && formulaButton.getAttribute('aria-disabled') === 'false');
    click(formulaButton);
    check('it turns the selected text into an inline formula of that TeX', mathNodes(editor).length === 1
        && mathNodes(editor)[0].type === 'inlineMath' && mathNodes(editor)[0].latex === 'a+b'
        && editor.state.doc.firstChild.textContent === 'so  is', mathNodes(editor));
    editor.view.dispatch(editor.state.tr.setSelection(TextSelection.create(editor.state.doc, 2, editor.state.doc.content.size - 2)));
    check('it is unavailable over two blocks', formulaButton.getAttribute('aria-disabled') === 'true');
    editor.view.dispatch(editor.state.tr.setSelection(TextSelection.create(editor.state.doc, 1, 6)));
    check('…and over a formula with text around it', formulaButton.getAttribute('aria-disabled') === 'true');
    made = mathEditor(doc(p('x'.repeat(30))));
    made.editor.commands.focus();
    made.editor.view.dispatch(made.editor.state.tr.setSelection(TextSelection.create(made.editor.state.doc, 1, 25)));
    check('…and over text longer than the cap', made.editor.extensionManager.extensions.find((e) => e.name === 'bubbleMenu')
        .options.element.querySelector('[aria-label="Formula"]').getAttribute('aria-disabled') === 'true');

    // Typing: $…$ and a space, by Pandoc's rule; $$ on an empty line; Backspace undoes either.
    made = mathEditor(doc(p('')));
    editor = made.editor;
    caretIn(editor, '', 0);
    typeText(editor, 'see $x^2$ ');
    check('"$x^2$ " makes an inline formula and keeps the space', mathNodes(editor).length === 1 && mathNodes(editor)[0].latex === 'x^2'
        && editor.state.doc.firstChild.textContent === 'see  ' && editor.state.doc.firstChild.child(2).text === ' ',
    editor.getJSON());
    key(editor, 'Backspace');
    check('Backspace right after gives the typed text back', mathNodes(editor).length === 0
        && editor.state.doc.firstChild.textContent === 'see $x^2$ ', editor.state.doc.firstChild.textContent);
    made = mathEditor(doc(p('')));
    editor = made.editor;
    caretIn(editor, '', 0);
    typeText(editor, 'costs $5 and $10 ');
    check('"costs $5 and $10 " stays text', mathNodes(editor).length === 0
        && editor.state.doc.firstChild.textContent === 'costs $5 and $10 ', editor.state.doc.firstChild.textContent);
    typeText(editor, 'or $ x$ and $y $ ');
    check('nor does a TeX that starts or ends with a space', mathNodes(editor).length === 0);
    made = mathEditor(doc(p('above'), p('')));
    editor = made.editor;
    caretIn(editor, '', 0);
    typeText(editor, '$$');
    check('"$$" on an empty line makes a block formula', mathNodes(editor).length === 1 && mathNodes(editor)[0].type === 'blockMath',
        outline(editor.getJSON()));
    key(editor, 'Backspace');
    await tick(40);
    check('Backspace straight after gives "$$" back, and no popover opens', mathNodes(editor).length === 0 && !dialog()
        && editor.getText().includes('$$'), outline(editor.getJSON()));
    made = mathEditor(doc(p('above'), p('')));
    editor = made.editor;
    caretIn(editor, '', 0);
    typeText(editor, '$$');
    await tick(40);
    check('…and otherwise its popover opens on the new formula', dialog() !== null
        && document.activeElement === dialog().querySelector('textarea'));
    click(buttonOf(dialog(), 'Cancel'));
    made = mathEditor(doc(p('a $$ b')));
    caretIn(made.editor, 'a $$ b', 6);
    typeText(made.editor, '$$');
    check('"$$" in a line with text stays text', mathNodes(made.editor).length === 0);
    made = mathEditor(doc(titled('callout', '', [p('x')])));
    caretIn(made.editor, '', 0);
    typeText(made.editor, '$t$ ');
    check('"$t$ " in a title stays text', mathNodes(made.editor).length === 0
        && made.editor.getJSON().content[0].content[0].content[0].text === '$t$ ');

    // With the filter off: one toast, the warning and its link, the outline and the title, and never a typeset.
    made = mathEditor(doc(p('x'), {type: 'blockMath', attrs: {latex: 'old'}}, p('')), {filter: false});
    editor = made.editor;
    check('a formula opened with the filter off says so in its title and outline, and raises no toast', toasts.length === 0
        && editor.view.dom.querySelector('.local-ivblocks-ed-mathblock').classList.contains('local-ivblocks-ed-mathoff')
        && editor.view.dom.querySelector('.local-ivblocks-ed-mathblock').title === mathStrings.filterOff);
    caretIn(editor, '', 0);
    typeText(editor, '$a$ ');
    check('the first formula inserted raises the toast once', toasts.length === 1 && toasts[0] === mathStrings.filterOff, toasts);
    typeText(editor, '$b$ ');
    check('…and the next one does not', toasts.length === 1, toasts);
    const off = editor.view.dom.querySelector('.local-ivblocks-ed-mathinline');
    check('each formula carries the outline and the warning as its title', off.classList.contains('local-ivblocks-ed-mathoff')
        && off.title === mathStrings.filterOff);
    check('nothing is typeset with the filter off', typesets.length === 0);
    click(off);
    box = dialog();
    const warning = box && box.querySelector('.local-ivblocks-ed-mathwarning');
    check('the popover shows the warning, with a link to the filter settings in a new tab', warning
        && warning.textContent.includes(mathStrings.filterOff) && warning.querySelector('a').getAttribute('href') === mathStrings.filterSettings
        && warning.querySelector('a').textContent === 'Filter settings' && warning.querySelector('a').target === '_blank'
        && !box.querySelector('.local-ivblocks-ed-mathpreview'));
    check('…and the help line too', box.querySelector('.local-ivblocks-ed-mathhelp').textContent === mathStrings.help);
    click(buttonOf(box, 'Cancel'));
    made = mathEditor(doc(p('x'), {type: 'blockMath', attrs: {latex: 'old'}}), {filter: false, filterSettings: false});
    click(made.editor.view.dom.querySelector('.local-ivblocks-ed-mathblock'));
    check('without the capability the warning has no link', dialog().querySelector('.local-ivblocks-ed-mathwarning')
        && !dialog().querySelector('.local-ivblocks-ed-mathwarning a'));
    click(buttonOf(dialog(), 'Cancel'));

    // Where nothing can preview, the source stays with the "not previewed" title, which is not a warning.
    made = mathEditor(doc(p('x'), {type: 'blockMath', attrs: {latex: 'old'}}), {}, {typesetMath: undefined});
    let quiet = made.editor.view.dom.querySelector('.local-ivblocks-ed-mathblock');
    check('without typesetMath the chip keeps the source, titled "not previewed", no outline', quiet.title === mathStrings.noPreview
        && quiet.querySelector('.local-ivblocks-ed-mathsource').hidden === false && !quiet.classList.contains('local-ivblocks-ed-mathoff'));
    renders = false;
    made = mathEditor(doc(p('x'), {type: 'blockMath', attrs: {latex: 'old'}}));
    quiet = made.editor.view.dom.querySelector('.local-ivblocks-ed-mathblock');
    check('a formula opened with the editor is typeset once it is in the page', typesets.length === 0);
    await tick(40);
    check('while MathJax may still answer the title is empty', quiet.title === '' && typesets.length === 1
        && typesets[0].isConnected);
    await tick(2100);
    check('when it has not answered in time the source stays, titled "not previewed"', quiet.title === mathStrings.noPreview
        && quiet.querySelector('.local-ivblocks-ed-mathsource').hidden === false);
    renders = true;
}

// 13b. The callout's tone and emoji (PLAN-v5, D2).
{
    const box = () => holder.querySelector('.local-ivblocks-ed-callout');
    const barButton = (label) => [...box().querySelectorAll('.local-ivblocks-ed-bar button')].find((b) => b.textContent === label);
    const calloutAttrs = () => editor.getJSON().content[0].attrs;
    const click = (element) => element.dispatchEvent(new window.MouseEvent('click', {bubbles: true}));
    made = fresh(doc(titled('callout', 'T', [p('x')])));
    ({editor} = made);
    check('a callout without a tone draws as the warning, on the same alert class the page uses',
        box().classList.contains('alert') && box().classList.contains('alert-warning'), box().className);
    const entries = [...box().querySelectorAll('.local-ivblocks-ed-menu-list [role^="menuitem"]')];
    check('the tone menu lists the five tones by name', entries.map((e) => e.textContent).join() === 'Information,Success,Warning,Danger,Neutral',
        entries.map((e) => e.textContent));
    check('the menu button is named "Tone"', barButton('Tone') !== undefined && barButton('Tone').getAttribute('aria-haspopup') === 'menu');
    click(barButton('Tone'));
    const checkedTone = () => [...box().querySelectorAll('[role="menuitemradio"][aria-checked="true"]')].map((e) => e.textContent).join();
    check('the current tone is marked', checkedTone() === 'Warning', checkedTone());
    click(entries[3]);
    check('Danger sets the attribute and the box\'s class', calloutAttrs().tone === 'danger' && box().classList.contains('alert-danger')
        && !box().classList.contains('alert-warning'), [calloutAttrs(), box().className]);
    click(entries[4]);
    check('Neutral draws as alert-secondary, as the page does', calloutAttrs().tone === 'neutral'
        && box().classList.contains('alert-secondary') && !box().classList.contains('alert-danger'), box().className);
    check('the mark follows the attribute', checkedTone() === 'Neutral', checkedTone());
    check('the title and body are untouched by a tone change', outline(editor.getJSON()) === 'callout(ivTitle(T),ivBody(paragraph(x)))');

    check('no emoji at first: nothing shown, and no "No emoji" button', box().querySelector('.local-ivblocks-ed-calloutemoji').hidden
        && barButton('No emoji').hidden && !calloutAttrs().emoji);
    click(barButton('Emoji'));
    await tick(40);
    check('the Emoji button opens the same grid, with its 73 buttons', emojiBox() !== null && emojiButtons().length === 73);
    emojiButtons()[2].dispatchEvent(new window.MouseEvent('click', {bubbles: true}));
    await tick();
    check('a pick sets the callout\'s emoji instead of inserting text', calloutAttrs().emoji === emojiMod.EMOJI_GROUPS[0][2]
        && emojiBox() === null && editor.getText().replace(/\s/g, '') === 'Tx', [calloutAttrs(), editor.getText()]);
    const shown = box().querySelector('.local-ivblocks-ed-calloutemoji');
    check('the editor shows it, hidden from assistive technology', shown.textContent === emojiMod.EMOJI_GROUPS[0][2] && !shown.hidden
        && shown.getAttribute('aria-hidden') === 'true');
    check('and "No emoji" now shows', barButton('No emoji').hidden === false);
    click(barButton('No emoji'));
    check('"No emoji" clears the attribute', calloutAttrs().emoji === '' && shown.hidden && barButton('No emoji').hidden, calloutAttrs());
    check('the tone survived the emoji changes', calloutAttrs().tone === 'neutral');
    check('the doc keeps its callout as one node', outline(editor.getJSON()) === 'callout(ivTitle(T),ivBody(paragraph(x)))');

    made = fresh(doc(titled('callout', 'T', [p('x')], {tone: 'purple', emoji: ''})));
    ({editor} = made);
    check('a tone outside the list draws as the warning, as the server reads it', box().classList.contains('alert-warning')
        && !box().className.includes('purple'), box().className);

    // The insert path of the grid is unchanged without onPick (the S2 checks above); once more beside a callout.
    made = fresh(doc(p('a'), titled('callout', 'T', [p('x')])));
    ({editor} = made);
    caretIn(editor, 'a', 1);
    holder.querySelector('.local-ivblocks-ed-fulltoolbar [aria-label="Emoji"]').dispatchEvent(new window.MouseEvent('click', {bubbles: true}));
    await tick(40);
    emojiButtons()[0].dispatchEvent(new window.MouseEvent('click', {bubbles: true}));
    await tick();
    check('the grid from the toolbar still inserts at the caret', editor.getJSON().content[0].content[0].text === `a${emojiMod.EMOJI_GROUPS[0][0]}`
        && !editor.getJSON().content[1].attrs.emoji, JSON.stringify(editor.getJSON().content));
}

// 13c. The "/" entries' descriptions (PLAN-v5, D9): shown under the label, named by aria-describedby, never searched.
{
    const described = {...strings.slash};
    for (const item of commands.SLASH_ITEMS) {
        described[`${item.id}Desc`] = pt[`${item.id}Desc`];
    }
    check('every "/" entry has a pt_br description in the lang pack', commands.SLASH_ITEMS.every((item) => pt[`${item.id}Desc`]),
        commands.SLASH_ITEMS.filter((item) => !pt[`${item.id}Desc`]).map((item) => item.id));
    check('slashItems carries each description', commands.slashItems(described, '', top)
        .every((item) => item.description === pt[`${item.id}Desc`]));
    check('without a description string the field is empty', commands.slashItems(strings.slash, '', top).every((item) => item.description === ''));
    check('a description is not searched: "/linhas" (in Tabela\'s description) finds nothing', pt.tableDesc.includes('Linhas')
        && commands.slashItems(described, 'linhas', top).length === 0, commands.slashItems(described, 'linhas', top).map((i) => i.id));
    check('the tie-break is as before: "/table" lists the table before the table of contents', commands.slashItems(described, 'tab', top)
        .map((item) => item.id).join() === commands.slashItems(strings.slash, 'tab', top).map((item) => item.id).join());
    made = fresh(doc(p('')), {strings: {...strings, slash: described}});
    ({editor} = made);
    editor.commands.focus();
    editor.commands.insertContent('/');
    await tick();
    const rows = [...holder.querySelectorAll('[role="listbox"] [role="option"]')];
    check('every option shows a description under its label', rows.length === 26 && rows.every((row) => {
        const note = row.querySelector('.local-ivblocks-ed-optiondesc');
        return note && note.textContent.length > 0 && row.querySelector('.local-ivblocks-ed-optiontext').children[0].textContent !== note.textContent;
    }), rows.length);
    check('and aria-describedby names that element', rows.every((row) => {
        const note = row.querySelector('.local-ivblocks-ed-optiondesc');
        return note.id && row.getAttribute('aria-describedby') === note.id && document.getElementById(note.id) === note;
    }));
    check('the description ids are unique', new Set(rows.map((row) => row.getAttribute('aria-describedby'))).size === 26);
    key(editor, 'Escape');
}

// 13b. The button card (PLAN-v5, D3): "/" inserts it and opens its popover; OK sets the attributes, Cancel on a new empty
// one removes it, a link the server would drop is refused, and Escape stays inside the editor.
{
    const popoverOf = () => holder.querySelector('.local-ivblocks-ed-buttonpopover');
    const fields = () => ({text: popoverOf().querySelector('input'), url: popoverOf().querySelectorAll('input')[1],
        align: popoverOf().querySelector('select')});
    const type = (input, value) => {
        input.value = value;
        input.dispatchEvent(new window.Event('input', {bubbles: true}));
    };
    const click = (name) => [...popoverOf().querySelectorAll('button')].find((b) => b.textContent === name).click();
    const buttons = () => outline(editor.getJSON()).split('button(').length - 1;
    const attrsOf = () => {
        const found = [];
        editor.state.doc.descendants((node) => {
            if (node.type.name === 'button') {
                found.push(node.attrs);
            }
        });
        return found;
    };
    const slash = async(query) => {
        editor.commands.focus();
        editor.commands.insertContent(query);
        await tick();
        key(editor, 'Enter');
        await tick(40);
    };

    check('"/" has a Button entry after the callout, with its icon, keywords and description', ids(commands.slashItems(strings.slash, '', top))
        .includes('callout,button,emoji') && commands.SLASH_ITEMS.find((i) => i.id === 'button').icon === 'button'
        && ids(commands.slashItems(strings.slash, 'cta', top)) === 'button' && ids(commands.slashItems(strings.slash, 'action', top)) === 'button'
        && ids(commands.slashItems(strings.slash, 'link', top)).split(',').includes('button'));
    check('and the button is offered in a body and in a cell, as a block is', ids(commands.slashItems(strings.slash, 'button', {...top, inBody: true})) === 'button'
        && ids(commands.slashItems(strings.slash, 'button', {...top, inCell: true})) === 'button');
    check('the icon exists', load('local_ivblocks/editor/icons').icon('button').startsWith('<svg'));

    made = fresh(doc(p('')));
    ({editor} = made);
    await slash('/butt');
    check('"/button" inserts an empty button card and opens the popover', buttons() === 1 && popoverOf() !== null
        && popoverOf().getAttribute('role') === 'dialog' && popoverOf().getAttribute('aria-label') === 'Button', outline(editor.getJSON()));
    check('the popover names Text, Link and Alignment, with OK, Cancel and Delete', popoverOf() && [...popoverOf().querySelectorAll('label')]
        .map((l) => l.firstChild.textContent).join() === 'Button text,Link,Alignment'
        && [...popoverOf().querySelectorAll('button')].map((b) => b.textContent).join() === 'OK,Cancel,Delete'
        && [...popoverOf().querySelectorAll('option')].map((o) => `${o.value}:${o.textContent}`).join() === 'left:Left,center:Center');
    check('the cap from the limits is the text field\'s maxlength, and focus is in it', fields().text.maxLength === 100
        && document.activeElement === fields().text);
    check('the card shows the node\'s name while it has no text', editor.view.dom.querySelector('.local-ivblocks-ed-button button').textContent === 'Button');

    // An invalid link is refused, with the link popover's text, and nothing changes.
    type(fields().text, 'Enroll now');
    for (const bad of ['javascript:alert(1)', 'data:text/html,x', ' JaVa\tScRiPt:x', 'vbscript:x']) {
        type(fields().url, bad);
        click('OK');
        check(`${bad.trim()} is refused: the popover stays, says why and marks the field`, popoverOf() !== null
            && popoverOf().querySelector('.local-ivblocks-ed-error').textContent === 'Bad link'
            && fields().url.getAttribute('aria-invalid') === 'true' && attrsOf()[0].url === '', attrsOf());
    }
    type(fields().url, 'https://a.example/x');
    check('typing again clears the error', popoverOf().querySelector('.local-ivblocks-ed-error').textContent === '');
    type(fields().text, '   ');
    click('OK');
    check('an empty text is refused too, and the field is marked', popoverOf() !== null && fields().text.getAttribute('aria-invalid') === 'true'
        && attrsOf()[0].text === '');
    const described = (field) => (field.getAttribute('aria-describedby') || '').split(' ')
        .map((id) => (document.getElementById(id) || {}).textContent).join('');
    check('an empty text says what is wrong, in the text that describes the field', described(fields().text)
        === 'Write the text of the button', described(fields().text));
    check('the link is described by the same message', fields().url.getAttribute('aria-describedby')
        && fields().url.getAttribute('aria-describedby') === fields().text.getAttribute('aria-describedby'));
    type(fields().text, 'Enroll now');
    fields().align.value = 'center';
    click('OK');
    check('OK sets text, link and alignment, and closes', popoverOf() === null
        && JSON.stringify(attrsOf()) === JSON.stringify([{animate: null, text: 'Enroll now', url: 'https://a.example/x', align: 'center'}]), attrsOf());
    const shown = editor.view.dom.querySelector('.local-ivblocks-ed-button');
    check('the card now shows its text and its alignment', shown.querySelector('button').textContent === 'Enroll now'
        && shown.classList.contains('local-ivblocks-ed-button-center'));
    check('the server keeps it as stored: it normalises to the same attributes', JSON.stringify(editor.getJSON().content.find((n) => n.type === 'button').attrs)
        === '{"animate":null,"text":"Enroll now","url":"https://a.example/x","align":"center"}');

    // A click opens the popover on the stored values; the www. spelling gets https as the link popover gives it.
    shown.querySelector('button').click();
    check('a click on the card opens the popover with its values', popoverOf() !== null && fields().text.value === 'Enroll now'
        && fields().url.value === 'https://a.example/x' && fields().align.value === 'center');
    type(fields().url, 'www.example.org/page');
    fields().url.dispatchEvent(new window.KeyboardEvent('keydown', {key: 'Enter', bubbles: true, cancelable: true}));
    check('Enter in a field applies, and www. becomes https', popoverOf() === null && attrsOf()[0].url === 'https://www.example.org/page', attrsOf());

    // Cancel on an existing card changes nothing; Escape too, and neither reaches the modal.
    shown.querySelector('button').click();
    type(fields().text, 'Changed');
    click('Cancel');
    check('Cancel on an existing card leaves it as it was', popoverOf() === null && attrsOf()[0].text === 'Enroll now' && buttons() === 1);
    shown.querySelector('button').click();
    type(fields().text, 'Changed');
    modalEscapes = 0;
    const escaped = new window.KeyboardEvent('keydown', {key: 'Escape', bubbles: true, cancelable: true});
    fields().text.dispatchEvent(escaped);
    check('Escape closes the popover with no change and never reaches the modal', popoverOf() === null && attrsOf()[0].text === 'Enroll now'
        && modalEscapes === 0 && escaped.defaultPrevented && buttons() === 1, modalEscapes);

    // Delete removes the card.
    shown.querySelector('button').click();
    click('Delete');
    check('Delete removes the card', buttons() === 0 && popoverOf() === null, outline(editor.getJSON()));

    // Cancel and Escape on a NEW, empty card remove it.
    await slash('/butt');
    check('a new card is there with its popover', buttons() === 1 && popoverOf() !== null);
    click('Cancel');
    check('Cancel on a new empty card removes it', buttons() === 0 && popoverOf() === null, outline(editor.getJSON()));
    await slash('/butt');
    modalEscapes = 0;
    const esc = new window.KeyboardEvent('keydown', {key: 'Escape', bubbles: true, cancelable: true});
    fields().text.dispatchEvent(esc);
    check('Escape on a new empty card removes it too, and stays out of the modal', buttons() === 0 && popoverOf() === null
        && modalEscapes === 0 && esc.defaultPrevented, modalEscapes);
    check('the editor still has the focus after it closes', editor.view.hasFocus() || document.activeElement === editor.view.dom);

    // The refusal of the caps: a button next to a full body is refused as any block is (slashRefusal).
    check('slashRefusal knows the entry and lets it through where there is room', commands.slashRefusal(editor, commands.SLASH_ITEMS
        .find((i) => i.id === 'button')) === null);

    // A card in a container body keeps working; a second popover closes the first.
    made = fresh(doc(titled('callout', 'T', [p('x')]), {type: 'button', attrs: {text: 'A', url: '/a', align: 'left'}},
        {type: 'button', attrs: {text: 'B', url: '/b', align: 'left'}}));
    ({editor} = made);
    const views = [...editor.view.dom.querySelectorAll('.local-ivblocks-ed-button button')];
    views[0].click();
    views[1].click();
    check('one popover at a time', holder.querySelectorAll('.local-ivblocks-ed-buttonpopover').length === 1
        && fields().text.value === 'B');
    click('Cancel');
    check('a card opened with text is not removed by Cancel', buttons() === 2, outline(editor.getJSON()));
}

// 13e. The gallery's "/" entry (PLAN-v5, D4): several images make a gallery, one makes an image block.
{
    const {runItem} = load('local_ivblocks/editor/slash');
    const entry = commands.SLASH_ITEMS.find((i) => i.id === 'gallery');
    check('"/" has a Gallery entry after the image, with its icon, keywords and description',
        ids(commands.slashItems(strings.slash, '', top)).includes('image,gallery,file') && entry.icon === 'gallery'
        && ids(commands.slashItems(strings.slash, 'album', top)) === 'gallery'
        && ids(commands.slashItems(strings.slash, 'photos', top)) === 'gallery'
        && pt.gallery === 'Galeria' && pt.galleryDesc === 'De duas a nove imagens em linhas');
    check('the gallery is offered in a body and in a cell, as an image is',
        ids(commands.slashItems(strings.slash, 'gallery', {...top, inBody: true})) === 'gallery'
        && ids(commands.slashItems(strings.slash, 'gallery', {...top, inCell: true})) === 'gallery');
    check('the icon exists', load('local_ivblocks/editor/icons').icon('gallery').startsWith('<svg'));
    const types = (ed) => ed.getJSON().content.map((block) => block.type).join(',');
    const run = async(sources, min = 2) => {
        made = fresh(doc(p('a'), p('')));
        ({editor} = made);
        caretIn(editor, '', 0);
        check(`slashRefusal lets a gallery in (${sources.length})`, commands.slashRefusal(editor, entry) === null);
        runItem(editor, entry, {chooseImages: async() => sources, galleryMin: min});
        await tick(20);
        return editor;
    };
    let ed = await run(['http://x/one.png']);
    const lone = ed.getJSON().content.find((block) => block.type === 'image');
    check('one image chosen inserts an image block, not a gallery', types(ed).startsWith('paragraph,image')
        && lone.attrs.src === 'http://x/one.png' && !types(ed).includes('gallery'), types(ed));
    ed = await run(['http://x/one.png', 'http://x/two.png', 'http://x/three.png']);
    const made3 = ed.getJSON().content.find((block) => block.type === 'gallery');
    check('several images insert a gallery holding them in order', made3
        && made3.attrs.images.map((i) => i.src).join() === 'http://x/one.png,http://x/two.png,http://x/three.png'
        && made3.attrs.caption === '', types(ed));
    ed = await run([]);
    check('no image chosen inserts nothing', !types(ed).includes('gallery') && !types(ed).includes('image'), types(ed));
    ed = await run(['http://x/one.png', 'http://x/two.png'], undefined);
    check('without the server\'s galleryMin, two images still make a gallery', types(ed).includes('gallery'), types(ed));
}

// 13f. The file, audio and video "/" entries (PLAN-v5, D5 and D6): each after the gallery, each opening its own chooser.
{
    const {runItem} = load('local_ivblocks/editor/slash');
    const entries = ['file', 'audio', 'video'].map((id) => commands.SLASH_ITEMS.find((i) => i.id === id));
    check('"/" lists file, audio and video right after the gallery', ids(commands.slashItems(strings.slash, '', top))
        .includes('image,gallery,file,audio,video,moodleImage'));
    check('each has its icon, its kind and its pt_br label and description', entries.every((entry) => entry.kind === 'media'
        && load('local_ivblocks/editor/icons').icon(entry.icon).startsWith('<svg'))
        && pt.file === 'Arquivo' && pt.audio === 'Áudio' && pt.video === 'Arquivo de vídeo'
        && pt.fileDesc === 'Um documento para baixar' && pt.audioDesc === 'Um arquivo de áudio com player'
        && pt.videoDesc === 'Um vídeo com player e legendas');
    check('keywords find them', ids(commands.slashItems(strings.slash, 'pdf', top)) === 'file'
        && ids(commands.slashItems(strings.slash, 'podcast', top)) === 'audio'
        && ids(commands.slashItems(strings.slash, 'mp4', top)) === 'video');
    check('they are offered in a body and in a cell, as an image is',
        ids(commands.slashItems(strings.slash, 'audio', {...top, inBody: true})) === 'audio'
        && ids(commands.slashItems(strings.slash, 'audio', {...top, inCell: true})) === 'audio');
    const types = (ed) => ed.getJSON().content.map((block) => block.type).join(',');
    for (const entry of entries) {
        made = fresh(doc(p('a'), p('')));
        ({editor} = made);
        caretIn(editor, '', 0);
        check(`slashRefusal lets a ${entry.id} card in`, commands.slashRefusal(editor, entry) === null);
        const asked = [];
        runItem(editor, entry, {chooseMedia: async(kind) => {
            asked.push(kind);
            return {type: kind, attrs: {src: `http://x/draftfile.php/5/user/draft/1/a.${kind}`}};
        }});
        await tick(20);
        check(`"/${entry.id}" asks for its own kind and inserts the card`, asked.join() === entry.id
            && types(editor).startsWith(`paragraph,${entry.id}`), [asked, types(editor)]);
        made = fresh(doc(p('a'), p('')));
        ({editor} = made);
        caretIn(editor, '', 0);
        runItem(editor, entry, {chooseMedia: async() => null});
        await tick(20);
        check(`a refused or failed ${entry.id} inserts nothing`, !types(editor).includes(entry.id), types(editor));
    }
    // The chooser offers the card's extensions only: the dialogue's input carries them in `accept`.
    made = fresh(doc(p('')), {fileTypes: {file: ['.pdf', '.docx'], audio: ['.mp3'], video: ['.mp4'], track: ['.vtt']}});
    ({editor} = made);
    let accepted = null;
    const click = window.HTMLInputElement.prototype.click;
    window.HTMLInputElement.prototype.click = function() {
        accepted = this.type === 'file' ? this.accept : accepted;
    };
    editor.commands.focus();
    editor.commands.insertContent('/pdf');
    await tick();
    key(editor, 'Enter');
    await tick();
    window.HTMLInputElement.prototype.click = click;
    check('"/file" opens the file chooser filtered by the card\'s extensions', accepted === '.pdf,.docx', accepted);
}

// 13g. More embed services and "/embed <link>" (PLAN-v5, D8 and D9).
{
    const {idFromLink, videoFromLink, playerUrl, isVideoId, SERVICES} = load('local_ivblocks/editor/embed');
    const fixture = JSON.parse(readFileSync(`${root}tests/fixtures/embed-links.json`, 'utf8'));
    const wrong = [];
    for (const c of fixture) {
        const any = videoFromLink(c.url);
        const same = c.id === null
            ? idFromLink(c.service, c.url) === null && (any === null || any.service !== c.service)
            : idFromLink(c.service, c.url) === c.id && any !== null && any.service === c.service && any.id === c.id;
        if (!same) {
            wrong.push(c.label);
        }
    }
    check(`the editor reads the ${fixture.length} links of tests/fixtures/embed-links.json as the server does`, wrong.length === 0, wrong);
    check('every service of the fixture is one the editor knows, and the other way round',
        [...new Set(fixture.map((c) => c.service))].filter((name) => name !== 'instagram').sort().join() === [...SERVICES].sort().join());
    check('the editor frames only ids of the service\'s shape, with the server\'s player URLs',
        isVideoId('h5p', 'demo/12345') && !isVideoId('h5p', 'demo/12345\n') && !isVideoId('geogebra', 'ab')
        && playerUrl('h5p', 'demo/12345') === 'https://demo.h5p.com/content/12345/embed'
        && playerUrl('googledocs', 'A'.repeat(20)) === `https://docs.google.com/document/d/e/${'A'.repeat(20)}/pub?embedded=true`);
    check('the embed entry is "Incorporar" in pt_br and keeps its id, and its keywords name the new services',
        pt.embed === 'Incorporar' && pt.embedDesc === 'YouTube, Vimeo, Google Slides e Docs, H5P, GeoGebra'
        && ids(commands.slashItems(strings.slash, 'geogebra', top)) === 'embed' && ids(commands.slashItems(strings.slash, 'h5p', top)) === 'embed');

    const typeSlash = async(typed, content = doc(p(''))) => {
        made = fresh(content);
        ({editor} = made);
        editor.commands.focus();
        editor.commands.insertContent(typed);
        await tick();
        return editor;
    };
    const embeds = (ed) => ed.getJSON().content.filter((block) => block.type === 'embed').map((block) => block.attrs);
    const options = () => [...holder.querySelectorAll('.local-ivblocks-ed-slash [role="option"]')].map((o) => o.textContent);

    let ed = await typeSlash('/embed https://demo.h5p.com/content/12345/embed');
    check('"/embed <link>" keeps the menu open on the embed entry alone', options().length === 1 && options()[0].startsWith('Video'), options());
    key(ed, 'Enter');
    await tick(20);
    check('Enter inserts that embed at once, with no prompt and no leftover text', embeds(ed).length === 1
        && embeds(ed)[0].service === 'h5p' && embeds(ed)[0].id === 'demo/12345' && holder.querySelector('[role="dialog"]') === null
        && !ed.state.doc.textContent.includes('/embed'), outline(ed.getJSON()));
    ed = await typeSlash('/embed   https://www.geogebra.org/m/mcqjbpqy');
    key(ed, 'Enter');
    await tick(20);
    check('several spaces after the command are fine', embeds(ed).length === 1 && embeds(ed)[0].id === 'mcqjbpqy', embeds(ed));
    ed = await typeSlash('/https://docs.google.com/presentation/d/e/2PACX-1vTxJhs1SMd4q3t78e-n8/pub?start=false&loop=false');
    key(ed, 'Enter');
    await tick(20);
    check('a link typed straight after the "/" inserts its embed', embeds(ed).length === 1 && embeds(ed)[0].service === 'googleslides'
        && embeds(ed)[0].id === '2PACX-1vTxJhs1SMd4q3t78e-n8', embeds(ed));
    ed = await typeSlash('See /embed https://vimeo.com/76979871', doc(p('')));
    key(ed, 'Enter');
    await tick(20);
    check('the command works after a space in a sentence too, and keeps the words before it', embeds(ed).length === 1
        && embeds(ed)[0].service === 'vimeo' && ed.state.doc.textContent.startsWith('See'), outline(ed.getJSON()));

    ed = await typeSlash('a/embed https://vimeo.com/76979871');
    check('a "/" glued to a word opens nothing', options().length === 0 && embeds(ed).length === 0, options());
    ed = await typeSlash('/ some words after a slash');
    check('a slash and a sentence do not keep the menu open', options().length === 0, options());
    ed = await typeSlash('/table of nothing');
    check('only the embed command takes spaces: "/table of nothing" closes the menu', options().length === 0, options());

    ed = await typeSlash('/embed https://evil.example/video');
    check('"/embed" with a link of no accepted service still offers the embed entry', options().length === 1, options());
    key(ed, 'Enter');
    await tick(20);
    let box = holder.querySelector('[role="dialog"]');
    check('and picking it opens the prompt, with its help text', embeds(ed).length === 0 && box
        && box.textContent.includes('Paste a link from a service') && box.getAttribute('aria-label') === 'Link to embed', embeds(ed));
    const input = box.querySelector('input');
    input.value = 'https://evil.example/video';
    input.dispatchEvent(new window.KeyboardEvent('keydown', {key: 'Enter', bubbles: true}));
    check('the prompt refuses a link of no accepted service, names the reason and stays open',
        holder.querySelector('[role="dialog"]') !== null && box.textContent.includes('Not a supported link')
        && input.getAttribute('aria-invalid') === 'true' && embeds(ed).length === 0);
    input.value = 'https://docs.google.com/document/d/e/2PACX-1vTxJhs1SMd4q3t78e-n8/pub';
    input.dispatchEvent(new window.KeyboardEvent('keydown', {key: 'Enter', bubbles: true}));
    await tick(20);
    check('a link of an accepted service is then inserted', embeds(ed).length === 1 && embeds(ed)[0].service === 'googledocs'
        && holder.querySelector('[role="dialog"]') === null, embeds(ed));
}

// 13h. Entrance animations (PLAN-v5, D11): the grip's menu sets and clears a top-level block's animation, marks the
// choice, plays it once unless reduced motion is asked for, and offers nothing below the top level; a marker names it.
{
    const entrance = load('local_ivblocks/editor/entrance');
    const click = (element) => element.dispatchEvent(new window.MouseEvent('click', {bubbles: true}));
    const played = [];
    let reduced = false;
    window.matchMedia = (query) => ({matches: reduced && query === '(prefers-reduced-motion: reduce)', media: query});
    window.HTMLElement.prototype.animate = function(keyframes, options) {
        played.push({element: this, keyframes, options});
        return {cancel: () => null};
    };
    const hover = (pos) => {
        const drag = editor.extensionManager.extensions.find((extension) => extension.name === 'dragHandle');
        drag.options.onNodeChange({node: editor.state.doc.nodeAt(pos), pos});
    };
    const openMenu = () => {
        click(holder.querySelector('.local-ivblocks-ed-grip'));
        return actionMenuOpen();
    };
    // The grip's menus float in the holder; a callout's tone menu is a list of its own bar, always in the page.
    const actionMenuOpen = () => holder.querySelector('.local-ivblocks-ed-floating[role="menu"]');
    const entryNamed = (menu, label) => [...menu.querySelectorAll('[role^="menuitem"]')].find((e) => e.textContent === label);
    const animations = () => editor.getJSON().content.map((block) => (block.attrs || {}).animate || null);
    const marks = () => [...holder.querySelectorAll('.local-ivblocks-ed-animmark')];
    const nestedAnimations = () => JSON.stringify(editor.getJSON().content.map((block) => block.content || []))
        .includes('"animate":"');

    made = fresh(doc(p('Top'), titled('callout', 'T', [p('Inner')]), p('Other')));
    ({editor} = made);
    check('a document opens with no animation and no marker', animations().every((a) => a === null) && marks().length === 0);

    hover(0);
    let menu = openMenu();
    const item = menu && entryNamed(menu, 'Entrance animation');
    check('the grip\'s menu of a top-level block offers "Entrance animation"', item !== undefined, menu && menu.textContent);
    click(item);
    menu = actionMenuOpen();
    check('which opens a menu of its own, named after it', menu && menu.getAttribute('aria-label') === 'Entrance animation');
    const radios = [...menu.querySelectorAll('[role="menuitemradio"]')];
    check('listing None and the server\'s four, by name', radios.map((e) => e.textContent).join()
        === 'None,Fade,Slide up,Slide in from the side,Zoom', radios.map((e) => e.textContent));
    check('None is the current choice', radios.map((e) => e.getAttribute('aria-checked')).join() === 'true,false,false,false,false');
    click(entryNamed(menu, 'Slide up'));
    await tick(40);
    check('Slide up sets the attribute on that block only', animations().join() === 'slide-up,,', animations());
    check('and closes the menu', actionMenuOpen() === null);
    check('the choice plays once on the block, with the page\'s motion', played.length === 1
        && played[0].element === editor.view.nodeDOM(0) && played[0].options.duration === 600
        && played[0].options.easing === 'ease-out'
        && JSON.stringify(played[0].keyframes) === JSON.stringify(entrance.PREVIEW['slide-up']), played.map((x) => x.options));
    check('a marker names the animation', marks().length === 1 && marks()[0].getAttribute('aria-label') === 'Slide up'
        && marks()[0].getAttribute('role') === 'img', marks().map((m) => m.outerHTML));

    hover(0);
    click(entryNamed(openMenu(), 'Entrance animation'));
    menu = actionMenuOpen();
    check('the menu marks the current choice', [...menu.querySelectorAll('[aria-checked="true"]')].map((e) => e.textContent).join()
        === 'Slide up');
    reduced = true;
    click(entryNamed(menu, 'Zoom'));
    await tick(40);
    check('under reduced motion the choice is set and nothing plays', animations()[0] === 'zoom' && played.length === 1,
        [animations(), played.length]);
    check('the marker follows', marks().length === 1 && marks()[0].getAttribute('aria-label') === 'Zoom');
    reduced = false;

    hover(0);
    click(entryNamed(openMenu(), 'Entrance animation'));
    click(entryNamed(actionMenuOpen(), 'None'));
    await tick(40);
    check('None clears it, and plays nothing', animations()[0] === null && played.length === 1, animations());
    check('and the marker goes', marks().length === 0);

    const innerPos = findPos(editor, (node) => node.type.name === 'paragraph' && node.textContent === 'Inner');
    hover(innerPos);
    menu = openMenu();
    check('a block inside a container is offered no animation', menu && entryNamed(menu, 'Entrance animation') === undefined
        && entryNamed(menu, 'Duplicate') !== undefined, menu && menu.textContent);
    key(editor, 'Escape');
    menu.dispatchEvent(new window.KeyboardEvent('keydown', {key: 'Escape', bubbles: true, cancelable: true}));
    check('nor can one be set there', entrance.setAnimation(editor.state, innerPos, 'fade') === null
        && entrance.animationAt(editor.state.doc, innerPos) === null);
    check('a name of another shape is refused at the top level', entrance.setAnimation(editor.state, 0, 'Fade" x') === null);
    hover(findPos(editor, (node) => node.type.name === 'callout'));
    menu = openMenu();
    check('the container itself is offered one', menu && entryNamed(menu, 'Entrance animation') !== undefined);
    menu.dispatchEvent(new window.KeyboardEvent('keydown', {key: 'Escape', bubbles: true, cancelable: true}));

    // A block that arrives below the top level with an animation loses it, as the server's save would drop it.
    editor.view.dispatch(editor.state.tr.insert(innerPos, editor.schema.nodes.paragraph.create({animate: 'fade'},
        editor.schema.text('Moved'))));
    check('a block put into a container loses its animation at once', !nestedAnimations()
        && editor.getText().includes('Moved'), JSON.stringify(editor.getJSON()));

    // From the keyboard: Ctrl+/ (Cmd+/ on a Mac) opens the menu of the block holding the caret, with no pointer near it.
    made = fresh(doc(p('First'), p('Second'), titled('callout', 'T', [p('Inner')])));
    ({editor} = made);
    const blockKey = () => key(editor, '/', {ctrlKey: true});
    const down = (element, name) => element.dispatchEvent(new window.KeyboardEvent('keydown', {key: name, bubbles: true,
        cancelable: true}));
    caretIn(editor, 'Second', 3);
    let pressed = blockKey();
    menu = actionMenuOpen();
    check('Ctrl+/ opens the menu of the block holding the caret', menu !== null && pressed.defaultPrevented
        && menu.contains(document.activeElement) && entryNamed(menu, 'Entrance animation') !== undefined);
    if (menu) {
        down(menu, 'End');
        check('its last entry, the animation, is reached with End', document.activeElement === entryNamed(menu, 'Entrance animation'));
        document.activeElement.click();
        menu = actionMenuOpen();
        down(menu, 'ArrowDown');
        check('the arrows move to Fade', document.activeElement.textContent === 'Fade');
        document.activeElement.click();
        await tick(40);
        check('and it is set on that block, the caret where it was', animations().join() === ',fade,,' && caret(editor) === 'Second@3'
            && actionMenuOpen() === null, [animations(), caret(editor)]);
        caretIn(editor, 'Inner', 2);
        blockKey();
        menu = actionMenuOpen();
        check('inside a container the menu is the container\'s', menu && entryNamed(menu, 'Entrance animation') !== undefined);
        down(menu, 'Escape');
        check('Escape puts the caret back where it was', actionMenuOpen() === null && caret(editor) === 'Inner@2', caret(editor));
        blockKey();
        click(entryNamed(actionMenuOpen(), 'Entrance animation'));
        click(entryNamed(actionMenuOpen(), 'Zoom'));
        await tick(40);
        check('and the container is what gets the animation', animations().join() === ',fade,zoom,', animations());
    }

    made = fresh(doc({...p('Stored'), attrs: {animate: 'fade'}}, titled('flipcard', 'F', [p('B')], {animate: 'zoom'})));
    ({editor} = made);
    await tick(40);
    check('a stored animation opens with its markers', made.errors.length === 0 && animations().join() === 'fade,zoom'
        && marks().map((m) => m.getAttribute('aria-label')).join() === 'Fade,Zoom', [made.errors, animations()]);
    check('the editor\'s HTML carries it as data-iv-animate', editor.getHTML().includes('data-iv-animate="fade"'));
    editor.commands.setContent('<p data-iv-animate="Bad name">x</p><p data-iv-animate="slide-side">y</p>');
    check('parsing keeps a name of the right shape only', animations().join() === ',slide-side', animations());
    delete window.HTMLElement.prototype.animate;
    delete window.matchMedia;
}

// 13i. The bookmark card (PLAN-v5, D7 and D9): "/bookmark <link>" inserts the card and fetches at once, a refusal is said,
// the popover's fetch fills fields that stay editable, and the held submit waits for a running fetch.
{
    const bm = load('local_ivblocks/editor/bookmark');
    const calls = [];
    const notes = [];
    let answer = () => Promise.resolve(null);
    const fetchLinkPreview = (url) => {
        calls.push(url);
        return answer(url);
    };
    const thumb = 'http://x/draftfile.php/5/user/draft/1/bookmark.png';
    const found = {ok: true, title: 'A page', description: 'About it', publisher: 'Example', thumbnail: thumb};
    const limits = {tableRows: 50, tableColumns: 12, buttonText: 100, bookmarkTitle: 200, bookmarkDescription: 300,
        bookmarkPublisher: 100};
    const bookmarks = (ed) => ed.getJSON().content.filter((block) => block.type === 'bookmark').map((block) => block.attrs);
    const options = () => [...holder.querySelectorAll('.local-ivblocks-ed-slash [role="option"]')].map((o) => o.textContent);
    const popover = () => holder.querySelector('.local-ivblocks-ed-bookmarkpopover');
    const press = (element) => element.dispatchEvent(new window.MouseEvent('click', {bubbles: true}));
    const named = (root, text) => [...root.querySelectorAll('button')].find((element) => element.textContent === text);
    const typeSlash = async(typed) => {
        calls.length = 0;
        notes.length = 0;
        made = fresh(doc(p('')), {fetchLinkPreview, notify: (text) => notes.push(text), limits});
        ({editor} = made);
        editor.commands.focus();
        editor.commands.insertContent(typed);
        await tick();
        return editor;
    };

    check('a bookmark takes a web address with a host, and nothing else', bm.webUrl('https://a.example/x') === 'https://a.example/x'
        && bm.webUrl('www.a.example') === 'https://www.a.example' && bm.webUrl('mailto:a@b.example') === null
        && bm.webUrl('/relative') === null && bm.webUrl('javascript:alert(1)') === null && bm.webUrl('https://') === null);
    check('"/bookmark <link>" names its link; another word or scheme does not', bm.bookmarkFromQuery('bookmark https://a.example/')
        === 'https://a.example/' && bm.bookmarkFromQuery('BOOKMARK   https://a.example/') === 'https://a.example/'
        && bm.bookmarkFromQuery('bookmark ftp://a.example/') === null && bm.bookmarkFromQuery('bookmarks https://a.example/') === null);
    check('the bookmark entry follows the embed, with its icon and keywords', ids(commands.slashItems(strings.slash, '', top))
        .includes('embed,bookmark,math') && ids(commands.slashItems(strings.slash, 'preview', top)) === 'bookmark'
        && commands.SLASH_ITEMS.find((item) => item.id === 'bookmark').icon === 'bookmark');
    check('its pt_br label and description come from the lang pack', pt.bookmark === 'Prévia de link'
        && pt.bookmarkDesc === 'Um link mostrado como cartão, com título e imagem', [pt.bookmark, pt.bookmarkDesc]);

    answer = () => Promise.resolve(found);
    let ed = await typeSlash('/bookmark https://a.example/page');
    check('"/bookmark <link>" keeps the menu open on the bookmark entry alone', options().length === 1
        && options()[0].startsWith('Link preview'), options());
    key(ed, 'Enter');
    await tick(20);
    check('Enter inserts the card and asks for its preview at once, with no popover', calls.join() === 'https://a.example/page'
        && popover() === null && !ed.state.doc.textContent.includes('/bookmark'), calls);
    check('the preview fills the card', bookmarks(ed).length === 1 && bookmarks(ed)[0].url === 'https://a.example/page'
        && bookmarks(ed)[0].title === 'A page' && bookmarks(ed)[0].description === 'About it'
        && bookmarks(ed)[0].publisher === 'Example' && bookmarks(ed)[0].thumbnail === thumb, bookmarks(ed));
    const card = holder.querySelector('.local-ivblocks-ed-bookmarkcard');
    check('the card shows the image, title, description and site', card
        && card.querySelector('.local-ivblocks-ed-bookmarktitle').textContent === 'A page'
        && card.querySelector('.local-ivblocks-ed-bookmarkpublisher').textContent === 'Example'
        && card.querySelector('img').getAttribute('src') === thumb && card.querySelector('img').alt === '');

    ed = await typeSlash('/bookmark mailto:a@b.example');
    check('"/bookmark" and a link that is no web address still offers the bookmark entry', options().length === 1
        && options()[0].startsWith('Link preview'), options());
    key(ed, 'Enter');
    await tick(20);
    check('and picking it opens the popover, asking nothing', popover() !== null && calls.length === 0
        && bookmarks(ed).length === 1 && bookmarks(ed)[0].url === '');
    popover().dispatchEvent(new window.KeyboardEvent('keydown', {key: 'Escape', bubbles: true, cancelable: true}));
    await tick(20);
    check('Escape on that new card without a link removes it', popover() === null && bookmarks(ed).length === 0);

    const refusals = [['ratelimit', 'Too many previews'], ['blocked', 'Cannot be reached'], ['fetch', 'Could not be fetched'],
        ['other', 'Could not be fetched']];
    for (const [error, text] of refusals) {
        answer = () => Promise.resolve({ok: false, error});
        ed = await typeSlash('/bookmark https://b.example/');
        key(ed, 'Enter');
        await tick(20);
        check(`a "${error}" refusal is said, and the card keeps its link with fields to fill by hand`, notes.join() === text
            && bookmarks(ed).length === 1 && bookmarks(ed)[0].url === 'https://b.example/' && bookmarks(ed)[0].title === '', notes);
    }
    answer = () => Promise.reject(new Error('lost'));
    ed = await typeSlash('/bookmark https://b.example/');
    key(ed, 'Enter');
    await tick(20);
    check('a call that fails is a refusal like the others', notes.join() === 'Could not be fetched', notes);

    let release = null;
    answer = () => new Promise((resolve) => {
        release = resolve;
    });
    ed = await typeSlash('/bookmark https://c.example/');
    key(ed, 'Enter');
    await tick(20);
    let done = false;
    made.settled().then(() => {
        done = true;
        return null;
    }).catch(() => null);
    await tick(20);
    check('the held submit waits for a running fetch', release !== null && !done);
    release(found);
    await tick(20);
    check('and goes on once it is in, with the preview in the card', done && bookmarks(ed)[0].title === 'A page', bookmarks(ed));

    answer = () => Promise.resolve(found);
    ed = await typeSlash('/bookmark');
    key(ed, 'Enter');
    await tick(20);
    let box = popover();
    check('"/bookmark" alone inserts a card and opens its popover, with no fetch', box !== null && bookmarks(ed).length === 1
        && calls.length === 0 && box.getAttribute('aria-label') === 'Link preview');
    let inputs = box.querySelectorAll('input');
    check('its fields carry the server\'s caps', inputs[1].maxLength === 200 && inputs[2].maxLength === 300
        && inputs[3].maxLength === 100);
    inputs[0].value = 'mailto:a@b.example';
    press(named(box, 'Fetch preview'));
    await tick(20);
    check('Fetch preview refuses a link that is not a web address, and asks nothing', calls.length === 0
        && box.textContent.includes('Use a web address') && inputs[0].getAttribute('aria-invalid') === 'true');
    check('and the message describes the link field', (document.getElementById(inputs[0].getAttribute('aria-describedby')) || {})
        .textContent === 'Use a web address');
    inputs[0].value = 'https://d.example/';
    press(named(box, 'Fetch preview'));
    await tick(20);
    check('Fetch preview fills the fields', calls.join() === 'https://d.example/' && inputs[1].value === 'A page'
        && inputs[2].value === 'About it' && inputs[3].value === 'Example' && box.querySelector('img').getAttribute('src') === thumb);
    inputs[1].value = 'My own title';
    inputs[1].dispatchEvent(new window.Event('input', {bubbles: true}));
    press(named(box, 'OK'));
    await tick(20);
    check('the fields stay editable: OK stores them as edited, with the image', popover() === null
        && bookmarks(ed)[0].url === 'https://d.example/' && bookmarks(ed)[0].title === 'My own title'
        && bookmarks(ed)[0].thumbnail === thumb, bookmarks(ed));

    press(holder.querySelector('.local-ivblocks-ed-bookmarkcard'));
    await tick(20);
    box = popover();
    inputs = box.querySelectorAll('input');
    answer = () => Promise.resolve({ok: false, error: 'blocked'});
    press(named(box, 'Fetch preview'));
    await tick(20);
    check('a click on the card opens it again; a refusal there is said and leaves the fields as they were',
        box.textContent.includes('Cannot be reached') && inputs[1].value === 'My own title');
    press(named(box, 'Remove image'));
    press(named(box, 'OK'));
    await tick(20);
    check('Remove image takes the image off the card', bookmarks(ed)[0].thumbnail === '' && bookmarks(ed)[0].title === 'My own title',
        bookmarks(ed));
    press(holder.querySelector('.local-ivblocks-ed-bookmarkcard'));
    await tick(20);
    popover().dispatchEvent(new window.KeyboardEvent('keydown', {key: 'Escape', bubbles: true, cancelable: true}));
    await tick(20);
    check('Escape closes it without a change', popover() === null && bookmarks(ed).length === 1);
    press(holder.querySelector('.local-ivblocks-ed-bookmarkcard'));
    await tick(20);
    press(named(popover(), 'Delete'));
    await tick(20);
    check('Delete removes the card', bookmarks(ed).length === 0);

    // Answers that come late: only the last link asked for fills the fields, and never over what was typed meanwhile.
    const late = {};
    answer = (url) => new Promise((resolve) => {
        late[url] = resolve;
    });
    const typeIn = (field, value) => {
        field.value = value;
        field.dispatchEvent(new window.Event('input', {bubbles: true}));
    };
    const enter = (field) => field.dispatchEvent(new window.KeyboardEvent('keydown', {key: 'Enter', bubbles: true, cancelable: true}));
    const openEmpty = async() => {
        ed = await typeSlash('/bookmark');
        key(ed, 'Enter');
        await tick(20);
        box = popover();
        return box.querySelectorAll('input');
    };
    const pageOf = (name) => ({ok: true, title: name, description: `About ${name}`, publisher: name, thumbnail: `${thumb}?${name}`});
    inputs = await openEmpty();
    typeIn(inputs[0], 'https://a.example/');
    enter(inputs[0]);
    await tick();
    typeIn(inputs[0], 'https://b.example/');
    enter(inputs[0]);
    await tick();
    check('Enter on a corrected link asks for it while the first one is still out', calls.join()
        === 'https://a.example/,https://b.example/', calls);
    late['https://a.example/'](pageOf('A'));
    await tick();
    check('the answer of the link it replaced is dropped, and the popover still waits', inputs[1].value === ''
        && box.getAttribute('aria-busy') === 'true' && named(box, 'Fetch preview').getAttribute('aria-disabled') === 'true');
    late['https://b.example/'](pageOf('B'));
    await tick();
    check('the last link\'s answer fills the fields', inputs[1].value === 'B' && !box.hasAttribute('aria-busy')
        && named(box, 'Fetch preview').getAttribute('aria-disabled') === 'false', inputs[1].value);

    inputs = await openEmpty();
    typeIn(inputs[0], 'https://a.example/');
    enter(inputs[0]);
    await tick();
    typeIn(inputs[0], 'https://b.example/');
    enter(inputs[0]);
    await tick();
    late['https://b.example/'](pageOf('B'));
    await tick();
    late['https://a.example/']({ok: false, error: 'blocked'});
    await tick();
    check('a late refusal is dropped as a late answer is', inputs[1].value === 'B' && !box.textContent.includes('Cannot be reached'));

    inputs = await openEmpty();
    typeIn(inputs[0], 'https://a.example/');
    enter(inputs[0]);
    await tick();
    typeIn(inputs[0], 'https://changed.example/');
    late['https://a.example/'](pageOf('A'));
    await tick();
    check('an answer for a link changed since fills nothing, and the popover no longer waits', inputs[1].value === ''
        && !box.hasAttribute('aria-busy') && box.querySelector('img').getAttribute('src') === null, inputs[1].value);

    typeIn(inputs[0], 'https://a.example/');
    typeIn(inputs[3], 'Typed before');
    enter(inputs[0]);
    await tick();
    typeIn(inputs[1], 'Typed while waiting');
    late['https://a.example/'](pageOf('A'));
    await tick();
    check('a field typed in while waiting is kept; one typed before the fetch is filled, as "Fetch preview" does',
        inputs[1].value === 'Typed while waiting' && inputs[2].value === 'About A' && inputs[3].value === 'A',
        [...inputs].map((i) => i.value));
    enter(inputs[0]);
    await tick();
    press(named(box, 'Remove image'));
    late['https://a.example/'](pageOf('A'));
    await tick();
    check('an image removed while waiting stays removed', box.querySelector('img').getAttribute('src') === null
        && inputs[1].value === 'A');

    ed = await typeSlash('/bookmark');
    key(ed, 'Enter');
    await tick(20);
    press(named(popover(), 'Cancel'));
    await tick(20);
    check('Cancel on a new card without a link removes it', popover() === null && bookmarks(ed).length === 0);
}

// 14. Item 4 still opens whole.
const item4 = JSON.parse(readFileSync(new URL('item4.json', import.meta.url), 'utf8'));
made = fresh(item4);
check('item 4 opens with no content error', made.errors.length === 0, made.errors);

console.log(`\n${passes} passed, ${failures} failed`);
process.exit(failures ? 1 : 0);
