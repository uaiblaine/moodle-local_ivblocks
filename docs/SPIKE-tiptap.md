# Spike: Tiptap 3 (ProseMirror) as the editor of local_ivblocks, and as a Moodle editor

Time-boxed spike, 2026-10-23, on the local branch `spike-tiptap`; the editor plugin of the third way is a
second local repository, `~/dev/moodle-editor_tiptap` (branch `spike-tiptap-editor`). Neither was pushed.
This document was brought to `main` on 2026-10-26 as the record of the decision: the prototype files it
names (`amd/src/spike/*`, `classes/local/pm_document.php`) stayed on the spike branch, and the v3 code on
`main` replaced them (`amd/src/editor/*`, `classes/local/document.php`; `docs/PLAN-v3.md`). The questions: keep Editor.js
2.31.7 before investing in v3 (nested content), Word/Excel paste, Markdown and drag and drop on it, or move
to Tiptap; how close MIT parts get to Tiptap's Notion-like template; and whether Tiptap should replace
TinyMCE as Moodle's editor.

## Recommendation

**Architecture (a), with two cheap TinyMCE fixes from (c), and (b) kept as an opt-in for later:**

1. **local_ivblocks: Tiptap, JSON and our renderer (a).** Ship the current Editor.js line (v2 plus the paste,
   Markdown and drag branches, already built), do not build v3 on Editor.js, and make v3 the Tiptap port, with
   the stored documents converted by `pm_document::from_editorjs()`. The Notion-like interaction is reachable
   on MIT parts: the prototype has the `/` menu, the selection menu, the `+` and drag handles, Markdown and
   Office paste, in the flexbook modal on 4.5, 5.2 and 5.3.
2. **The rest of Moodle: stay on TinyMCE (c) for now**, and fix the owner's two pains there cheaply: a `tiny_*`
   plugin that sets TinyMCE's own `end_container_on_empty_block` to `div` (Enter on an empty line leaves a C4L
   or Bootstrap `div`; today it applies to `blockquote` only, measured live), and registers the Office
   normaliser this spike wrote as `paste_preprocess` (Word lists; TinyMCE 7/8 have no Word filter any more).
3. **Tiptap as `editor_tiptap` writing HTML everywhere (b) works**, and is not recommended as the site default
   now. It loaded, edited, saved and reopened a Page with C4L, an iframe, a merged table and filter syntax on
   4.5, 5.2 and 5.3 (Behat, 2 scenarios, 28 steps on each), and a user who prefers TinyMCE keeps it. But the
   site default means rebuilding what TinyMCE's subplugins give every form (autosave, equation, media, H5P,
   recording, accessibility checker, AI placement), owning the round trip of every text field in Moodle (14 of
   17 HTML samples come back with nothing lost; tables with a caption or `thead` and CSS spellings do not), and
   Moodle's display purifier strips `details`, `summary`, `iframe` and `role` anyway, so Notion-style toggles
   stored as HTML vanish for learners. It shares its bundle and UI with (a), so it can come later as a per-user
   choice for authors who want blocks everywhere.

The rest of this section is the argument for (a) inside local_ivblocks; the third way has its own section.

Why, in one paragraph: every feature Editor.js makes hard because its model is a flat list of blocks
(a panel that holds blocks, a block dragged into or out of a panel, a list inside a table cell, a bulleted
list under a numbered one, a table with merged cells) works in Tiptap out of the box, because the schema
is a tree. The prototype got all of it with about 400 lines of our own code, against about 3,400 lines on
the three Editor.js branches, which still cannot do some of it. What Tiptap costs is everything around
the editor: it is headless, so the toolbar, the menus and the block controls are ours to build; the
server model and its tests have to be rewritten; the stored documents have to be migrated; and the
bundle is 58 KB gzipped larger. That is a large job (estimate below: 12 to 17 agent-days), and it only
pays off when there is structure to edit. v3 is the first feature that needs structure. The three fronts
on Editor.js are already written, so shipping them costs little, and the port would replace them later.

If v3 is dropped or postponed for good, keep Editor.js: without nested content its limits are cosmetic
(mixed list nesting, merged cells, blocks in cells), and the port does not pay off.

## What was built

Everything runs in the real flexbook edit modal. The prototype's modules are loaded by Moodle's RequireJS
from a static server, into the open form, replacing the Editor.js instance (the harness is described at
the end). Nothing was saved, and the stacks' mounted checkout was not touched.

| Path | What it is |
|---|---|
| `spike/tiptap/` | `package.json` (Tiptap 3.32.0, exact versions), `entry.js` (what we export), `build.mjs` (esbuild into one UMD file ending in `define(factory)`), `stubs/` (see "Bundle"), `measure.mjs` (size per feature) |
| `amd/src/libraries/tiptap.js` | The vendored bundle, pre-minified (544,735 bytes) |
| `amd/src/spike/nodes.js` | `accordion > accordionPanel > (ivTitle, ivBody > block+)`; reveal, flip card and callout reuse `ivTitle` + `ivBody`; an atomic `embed` node; `Alt+↑/↓` moves a block |
| `amd/src/spike/officepaste.js` | Word list paragraphs into nested `ul`/`ol`; Excel's class-borne bold/italic/underline onto cells; H1 to H2 |
| `amd/src/spike/editor.js` | The editor: StarterKit, Image (with a caption attribute), Highlight, TableKit, our nodes, Placeholder, Markdown, a Markdown paste handler, FileHandler (upload through `mod/flexbook/draftupload.php`), DragHandle (`nested: true`), a minimal toolbar |
| `amd/src/spike/modal.js` | Mounts it in the form's holder, as `fbmain.js` mounts Editor.js |
| `amd/src/spike/menus.js` | The Notion-like interaction on MIT parts: `/` menu, selection menu, `+` beside the drag handle |
| `~/dev/moodle-editor_tiptap` (separate repository) | The third way: `editor_tiptap`, a Moodle editor plugin writing HTML, with the passthrough layers and a Behat feature |
| `classes/local/pm_document.php` | Server side: `normalise()` (schema allow-list), `render()` (own renderer, the classes of `content.mustache`), `from_editorjs()` (the migration converter) |
| `spike/` | `inject.js` (the in-modal harness), `serve.py`, `spike.css`, the PHP CLI harnesses, `hostile.json` |
| `docs/spike-tiptap/*.jpg` | The screens cited below |

`amd/build` was produced by core's own grunt (`grunt amd --root=…`) of 4.5, 5.2 and 5.3: ESLint clean,
byte-identical output on all three.

## Results against the six points

### 1. A panel whose body holds real blocks

Done on m502, m405 and m503. In a panel body, typed with the keyboard: a heading (`## `), a bulleted list
with a nested item (`- `, Enter, Tab), a numbered list (`1. `), a quote (`> `), inline code and bold, then
a table whose body cell holds a bulleted list, then a PNG pasted as a file, uploaded through the real
draft endpoint. A second panel through `+ Panel`; Enter in a title moves the caret to the body. The
saved JSON (`editor.getJSON()`) has the tree:
`accordion > accordionPanel > ivBody > {heading, bulletList > listItem > bulletList, orderedList,
blockquote, table > tableRow > tableCell > bulletList, image}`.

Screens: `m502-accordion-blocks.jpg`, `m405-accordion-blocks.jpg`.

On Editor.js the same needs a second Editor.js per panel (PLAN-v3 D1) with event isolation for
`keydown`, `keyup`, `dragover`, `dragleave`, a sanitizer exception, a stale parent toolbar, and one
paste, Markdown and drag installation per nested editor (the paste and drag branches' notes say so).

### 2. Paste from Word and Excel

The fixtures of the paste branch (`tests/fixtures/paste/` on `paste-office`), pasted into the modal's editor
through a `paste` event carrying the fixture's `DataTransfer`, on m502 (all 19 checked below), m405 and m503
(a subset, same results).

Without any code of ours (ProseMirror's schema-driven parser alone):

| Payload | Result | Editor.js baseline (PLAN-paste.md) |
|---|---|---|
| Word tables (`table-cell-properties`, `bookmark-table`, synthetic) | Tables, bold kept, each cell paragraph a paragraph, merged row kept as `colspan` | Cell paragraphs run together, merged cells drop columns |
| Excel `grades-formatting` | 4×4 table, bold header, italic, underline, `<Lima> & Cia` as text | Table, every class-based style lost |
| Excel `merged-breaks-link` | 7×4 table, 2 spans kept (`colspan` and `rowspan`), the link, the line break | **An empty table** |
| Excel `oversize-61x14` | 61×14 table (no cap in the editor: the server must cap) | Kept, then cut to 50×12 by the server |
| Excel with its PNG on the clipboard | The table (our FileHandler lets the HTML win) | The PNG uploaded, the table lost |
| Google Docs nested ordered lists | 4 levels kept | Flattened |
| Inline styles, links, strikethrough | Kept (strike is a mark in Tiptap) | Strike lost |

What still needs code, and got it in `officepaste.js` (142 lines): Word list paragraphs. With it:
`list-simple`, `list-multiple`, `list-heading1`, `list-resume-template` (8 lists), and `list-nested-mixed`
from Windows and from Safari both become `- A1 / 1. B2 / - C4 / - D3 / - E1 / 1. F2`: a numbered list under
a bulleted one, which the Editor.js List tool cannot hold (one style per block, PLAN-paste D6). Screen:
`m502-paste-word-list-excel-merged.jpg`.

Still to do in a port (all editor-independent, and partly written on `paste-office` already: its
`rtf.js`, `filters.js` could be reused as they are): Word images arrive as `file:///C:/…` sources (the
server drops them, the editor shows a broken image), comments and footnotes arrive as text, list start
numbers and counter types, a skipped level nests one level down rather than with an empty item, the list
depth and table caps on paste.

### 3. Markdown

Typing shortcuts come with StarterKit's input rules: `## `, `- `, `1. `, `> `, `**bold**`, `` `code` ``,
checked key by key inside a panel on m502 and m405. Paste: a 25-line handler (`MarkdownPaste` in
`editor.js`) inserts `text/plain` as Markdown through `@tiptap/markdown` when it has Markdown structure
and the HTML beside it has none (the contract of the Markdown branch). Heading, paragraph with bold,
italic, code and link, nested bulleted list, numbered list, quote, table, rule: all became nodes; a code
editor's `<div><span>` copy converted too. Screen: `m502-markdown-paste.jpg`. `editor.getMarkdown()` also
exports, which nobody asked for yet.

On Editor.js the Markdown branch needed 1,092 lines (`mdconvert.js`, `markdown.js`, `mdshortcuts.js`,
`markdownimport.js`) plus vendored `marked`, and its shortcuts fight Editor.js's own key handling.

### 4. Drag and drop

`@tiptap/extension-drag-handle` 3.32.0 (MIT, public npm; nothing from `@tiptap-pro`) with `nested: true`.
Measured on m502 and m405: a top-level paragraph dragged into panel 2's body, a block dragged out of a
panel to the top level, top-level blocks reordered. `Alt+↑` moved a block inside a panel body (our
30-line extension; the caret lands in the wrong place afterwards, a prototype bug).

Caveats found:

- The handle uses native HTML5 drag and drop. CDP mouse input (the browser tools, and Selenium the same
  way) does not start a native drag session, so the moves were driven by dispatching the browser's own
  sequence (`dragstart` on the handle, `dragover`/`drop` on the target, `dragend`), on the real editor.
  A real pointer drag is the owner's manual check; a Behat step would dispatch the same events.
- Which block the handle picks among nested ones depends on the pointer and the edge-detection rules:
  once it picked the whole accordion while the pointer was over a panel paragraph. It needs tuning
  (`edgeDetection`, `rules`, `allowedContainers`).
- A drop over the middle of a paragraph splits it (ProseMirror's `dropPoint`); a user sees the drop cursor.
- Editor.js left a capture-phase `drop` listener on the holder, which swallowed every drop until the
  harness mounted Tiptap on a clean clone of the holder. Irrelevant to a port, where Editor.js is gone.

On Editor.js the drag branch wrote 296 lines on pointer events, and it moves blocks only within one
editor: never into or out of a panel once v3 nests editors.

### 5. Server rendering

`pm_document` (602 lines with the converter): `normalise()` walks the tree against an allow-list of node
types, their content and their attributes; `render()` builds the learner markup with the classes of
`content.mustache` (`details`/`summary` for accordion and reveal, so the render needs no JavaScript, as
today).

- `clean_text()` over the whole output removes `details`, `summary`, `figure`, `figcaption`, `iframe` and
  `role` on 5.2 (measured: the first render came out without them). So it runs, as today, over the
  inline HTML of each text block, and `format_text(..., noclean)` over the result, as `main::get_content()`
  does now. The structure comes from node types, never from a stored string.
- Hostile input (`spike/hostile.json`): a `script` node, a `javascript:` link, a broken-out `href`, an
  unknown mark, an external image, an embed id with markup, a malformed accordion and reveal, a list item
  without a paragraph. All dropped or repaired; text with `<script>` comes out escaped; `normalise()` is
  idempotent on every run. It caught one schema drift: the server kept bold in a panel title, which the
  editor's schema forbids (`marks: ''`); fixed.
- Speed, item 4 warm on m502: normalise + render 0.31 ms, against 0.98 ms for today's normalise +
  `export_for_template()` + Mustache (today's path also checks the files).
- The same output on 4.5 and 5.2 for the same document (only the host in the URLs differs).
- Screens: `m405-server-render.jpg` (the panel with blocks, rendered by PHP), `m502-item4-converted-render-*.jpg`.

`ueberdosis/tiptap-php` 2.2.1 was tried too: vendoring only its `src/` (220 KB, 50 files) behind a
10-line autoloader works without Composer, and it rendered item 4 in 3 ms. It is not recommended: a
node renders without knowing its parent, so the panel title, the reveal prompt and the callout title
cannot be told apart (all three came out as `summary`); its `composer.json` requires `spatie/shiki-php`
(which runs Node through `symfony/process`) and `scrivo/highlight.php` (2.2 MB) for code blocks we do
not offer; and its HTML parser turned Word list paragraphs into paragraphs like everyone else. An own
renderer is about 150 lines and needs no `thirdpartylibs.xml` entry. A port should move the markup into
Mustache partials (recursive, as `list.mustache` already is), not keep it in PHP strings.

### 6. Bundle

| | minified | gzip -9 |
|---|---|---|
| Editor.js today: 12 vendored files, `amd/build` | 417,047 | 117,496 (each file gzipped) |
| Our Editor.js modules (`fbmain` + tools) | | 5,622 |
| Tiptap bundle, esbuild minified | 544,717 | 171,704 |
| …vendored pre-minified, after core's grunt (what would ship) | 565,341 | 175,217 |
| …vendored unminified, after core's grunt | 820,778 | 210,417 |
| …without the collaboration stubs (yjs bundled as the package asks) | 667,479 | 210,505 |
| Our prototype modules (`spike/*`) | 15,888 | 5,453 |

By feature (esbuild, minified / gzip): everything 544 / 172 KB; without Markdown 480 / 152; without the
drag handle 515 / 162; without tables 497 / 157; core only 402 / 127. Markdown (`@tiptap/markdown` +
`marked`) is the heaviest optional part, 20 KB gzipped, and could load lazily on first paste.

Facts the build depends on:

- Core's grunt does not mangle names, so an unminified bundle ships 45 % larger: vendor it minified.
- esbuild marks its namespace `__esModule`, so Moodle's babel interop read a missing `.default`; the
  factory returns a plain copy (`Object.assign({}, …)`).
- `@tiptap/extension-drag-handle` imports `@tiptap/extension-collaboration` and `@tiptap/y-tiptap` statically
  (for collaborative editing only). The build aliases them to 6-line stubs; without the stubs yjs adds
  39 KB gzipped. The bundle is therefore our build of npm packages, not an npm file: `docs/VENDOR.md`'s
  "one package, one file, unchanged" becomes "one lockfile, one build script, reproducible".
- The bundle loads as AMD on 4.5 (RequireJS 2.3.7), 5.2 (2.3.7) and 5.3 (2.3.8): checked by creating an
  editor from it on each stack's page, and in the modal on all three. Only the edit modal loads it;
  learners get server HTML.
- The grunt cap in `ci.yml` would go from 12 vendored files to 1 (or 13 during a transition).

## The Notion-like template, on MIT parts

The owner's target is Tiptap's Notion-like template. It cannot be used as it is: it needs a paid Start plan
under the Tiptap Pro licence, it is React, and it needs Tiptap Cloud tokens. What it is built from, though, is
mostly public: every Tiptap extension it relies on is MIT on npm at 3.32.0, checked with `npm view`
(`suggestion`, `bubble-menu`, `floating-menu`, `details`, `table-of-contents`, `emoji`, `mention`,
`mathematics`, `unique-id`, `text-align`, `subscript`, `superscript`, `code-block-lowlight`, `typography`,
`drag-handle`). The paid part is the React UI layer and the cloud services. The UI components install
through `@tiptap/cli`, whose licence is "SEE LICENSE IN LICENSE.md", and they are React, which Moodle 4.5 cannot load in a plugin.

So the spike rebuilt the interaction in plain JavaScript, on MIT parts only: `amd/src/spike/menus.js`,
about 230 lines. Measured in the m502 modal, typed key by key:

- **The `/` menu.** Typing `/ta` filters the list to Table and Toggle; ArrowDown and Enter inserted a toggle,
  which is `@tiptap/extension-details`. The list is a `listbox` with `aria-activedescendant`.
  Screen: `m502-slash-menu.jpg`.
- **The selection menu.** Selecting text shows bold, italic, underline, strike, highlight, code, link and
  "turn into" buttons; a click on B made the selection bold. Screen: `m502-selection-menu.jpg`.
- **The `+` and grip handles.** Hovering a block shows them; `+` opened a new line below with the `/` menu
  (12 entries).

The bundle with these extensions added is 616 KB minified and 190 KB gzipped after core's grunt (175 KB
without them).

| Template feature (measured in the live template, or from its documentation) | On MIT parts | Effort in a port |
|---|---|---|
| `/` menu: text, H1–3, lists, quote, code block, table, divider, image | Built (Suggestion) | in the UI estimate below |
| Toggle or details block | Built (`extension-details`); our accordion and reveal are ours either way | done |
| Floating selection toolbar, turn into, link | Built (BubbleMenu); link editing is a prompt in the spike | 0.5 day for a real link popover |
| `+` and drag handles, drag to move | Built (DragHandle, MIT); nested targeting needs tuning | 1 day |
| Drag context menu (duplicate, delete, turn into) | Not built; a menu on the grip, same parts | 0.5 day |
| Markdown input rules | Built (StarterKit), and they fire on real typing: key by key in the modal, and through WebDriver keys in Behat (`## Typed heading` became `<h2>` on 4.5, 5.2 and 5.3). A literal `#` in an automated check of the template is the automation inserting text all at once, which this spike hit too | done |
| Word/Excel paste | Tables and inline styles by the schema; Word lists need our converter (the template does not convert them either, measured) | 1–2 days |
| Text alignment, sub/superscript, highlight | Built (MIT extensions) | done |
| Colour | `extension-text-style` + `color`, MIT | 0.5 day |
| Emoji, mention, table of contents, math | MIT extensions exist; mention needs a users web service, math needs MathJax/KaTeX | 1–3 days, if wanted |
| Image upload | Built against Moodle's draft area (ours, not the template's server) | done |
| Dark mode, mobile toolbar | CSS and layout work | 1 day |
| Collaboration, AI, comments | Out of scope (Tiptap Cloud) | — |

## The third way: Tiptap as a Moodle editor (`editor_tiptap`)

Built in `~/dev/moodle-editor_tiptap`, a spike plugin of type `editor` for `lib/editor/tiptap`:

- `lib.php`: `tiptap_texteditor extends texteditor`, which is the class `get_texteditor()` loads by name. It
  supports HTML only, as TinyMCE does; `use_editor()` hands the element id, the context, the draft item and the
  file picker options per type to `editor_tiptap/editor` through `js_amd_inline()`, as `editor_tiny` does
  (`js_call_amd()` warns at that length). Also version, privacy (null provider), lang files and styles.
- `amd/src/editor.js`: Tiptap over the form's textarea. The textarea stays the form field: every change writes
  `getHTML()` into it, so the form posts `editor[text]` as before, and `core_form/changechecker` sees the
  edit. The value is not rewritten on load, so opening a form does not mark it changed. Images go into the
  form's draft area through `repository_ajax.php?action=upload` (the way `editor_tiny/uploader` does) or
  core's file picker. The `/` menu, the selection menu, the handles, Markdown and Office paste come from the
  same code as (a).
- `amd/src/passthrough.js`: the HTML the schema does not know (below).
- `tests/behat/round_trip.feature`.

**Proof on a form.** `mdl ci moodle-editor_tiptap --only behat --behat` on the CI host, Moodle 4.5 (PHP 8.3),
5.2 and 5.3 (PHP 8.4), pgsql: **2 scenarios and 28 steps passed on each**.

1. A Page created with C4L markup, a YouTube iframe, a merged table, a multilang span, `{mlang}` and `$$x^2$$`.
   The editing form opens in Tiptap with the C4L component visible. The caret goes to the end, Enter, and
   `## Typed heading` is typed with WebDriver keys. Save and display shows it. The stored content (read from
   the database, before any filter) holds `<h2>Typed heading</h2>`, `c4lv-keyconcept`, `aria-label`,
   `<iframe`, `colspan`, `{mlang pt_br}Olá{mlang} $$x^2$$` and `multilang`. Reopened, the editor shows the
   heading.
2. With the user preference `htmleditor = tiny`, the same form opens in TinyMCE, and Tiptap is not there.

On m502, in a course's edit form (Tiny removed from one field by hand, nothing saved): the C4L components, the
iframe as an atomic block, the merged table and the filter syntax in the editor
(`m502-editor_tiptap-course-summary.jpg`). **Enter on an empty last line inside a C4L `div` left it**, and the
next text landed in a new paragraph after the component (`passthrough.js`, a 25-line shortcut). The same
two Enters in TinyMCE 8.2.2 on the same stack stayed inside the `div` (measured; its
`end_container_on_empty_block` is `blockquote`).

**Round-trip fidelity**, the main risk. 17 samples of the HTML Moodle sites hold: TinyMCE styles and `dir`,
h1–h6, three real C4L components (markup taken from `tiny_c4l`'s `components.js`) and its inline tag, a
Bootstrap alert and grid, a YouTube iframe, a media-plugin `<video>`, a table with `caption`, `thead`, `scope`,
`colspan` and `rowspan`, `{mlang}` and multilang spans, `\(…\)`, `$$…$$`, `[[…]]` and `{fullname}`, an image
with class, size and style, a C4L figure, a styled list with `start`, empty and `&nbsp;` paragraphs, and
sub, sup, abbr, code, link with target, mark. Each was loaded into the editor and saved (`getHTML()`); the
tags and attributes that disappeared are counted.

| | Text kept | Samples with nothing lost | Stable after the first save |
|---|---|---|---|
| Schema only (StarterKit, image, table, details, align, sub/sup, highlight) | 17/17 | 3/17 | 17/17 |
| With the passthrough layers | 17/17 | 14/17 | 17/17 |

What the schema alone drops: every `div` with its class, role and aria (C4L, Bootstrap), styled spans
(colours, multilang), `dir`, iframes, video, figure, abbr, image class and style, list style. The passthrough
keeps them in four layers, cheapest first: the attributes `class`, `style`, `dir`, `lang`, `id`, `role`,
`title`, `aria-*` on known nodes; a container node for a `div` with attributes, whose content stays editable
blocks; a mark for spans and phrase tags with attributes; and an atomic raw node for iframe, video, audio,
figure, object, script, forms (shown as a box, edited as HTML). It costs about 180 lines and 2.1 ms per
document to load and save.

Still lost or changed with it: a table's `caption` becomes a row, and `thead`, `scope` and `border` are
lost (prosemirror-tables has neither; a caption attribute and a header section, about a day); CSS is
re-spelled by the browser (`#ccc` becomes `rgb(204, 204, 204)`); bare text directly in a `div` gets a `<p>`
(C4L's key concept); an empty decorative `div` gets an empty `<p>`; a styled underline gains a `<u>`. Filter
syntax is plain text to the editor and survives untouched, unless an author edits inside it.

**What Moodle does to the HTML afterwards** (measured on 5.2 earlier in this spike): `clean_text()` at display
removes `details`, `summary`, `figure`, `iframe` and `role`. That is true whatever the editor (Moodle cleans at
display, not at save), so a Notion-style toggle written as HTML into any normal text field disappears for the
learner. Structured interactive content needs its own renderer, as ivblocks has.

**Coexistence**: yes. `editors_get_preferred_editor()` puts the user's `htmleditor` preference first, then the
admin order (`$CFG->texteditors`), and takes the first editor that supports the content's format. TinyMCE
stays enabled as the fallback and as a per-user choice (`user/editor.php`); content in a format the editor
does not support falls through to the next one (seen live: a FORMAT_MOODLE course summary opened in the
plain textarea while TinyMCE served the other fields). Core assumes TinyMCE in only two places: a dead
`instanceof tinymce_texteditor` in `lib/form/editor.php`, and `changechecker` reading `window.tinyMCE`, which
the textarea's own value covers.

## Three architectures

| | (a) Tiptap as the ivblocks content type: JSON + PHP renderer | (b) `editor_tiptap` writing HTML everywhere; ivblocks uses it | (c) Stay on TinyMCE, with `tiny_*` plugins |
|---|---|---|---|
| Blocks you can move | Yes, nested included | Yes, in every text field | Top-level only, through an overlay we write; nothing nests |
| Panels or toggles holding blocks | Yes, rendered by us | Editable, but stripped by the purifier at display (`details`), unless classes and a JS filter stand in | No |
| Enter out of a styled `div` | Yes | Yes (measured) | Yes, with `end_container_on_empty_block: 'div'` (one setting in a `tiny_*` plugin's configure) |
| `/` menu | Yes | Yes | Autocompleter API (`addAutocompleter`, present in 7.3 and 8.2) |
| Markdown shortcuts | Yes | Yes | Default `text_patterns` (13 patterns, read from the live config); firing by real keys not verified here |
| Word lists, Excel tables | Our converter + schema | Same | Our converter as `paste_preprocess` (the same code) |
| Existing HTML everywhere | Untouched (only ivblocks items) | Owned by us: 14/17 lossless, tables and CSS spellings not | Untouched |
| TinyMCE subplugins (autosave, equation, media, H5P, recording, accessibility checker, AI) | Untouched | Lost where Tiptap is the editor; each rebuilt or the user switches back | Untouched |
| Moodle App | Server HTML, nothing new | The app uses its own editor; HTML stays the contract | Nothing new |
| Effort | 12–17 agent-days (below) | (a)'s editor plus ~15–25 days to be a credible site default (the plugin, Behat for core's editor steps, autosave, link, media, equation, H5P, tables with caption and `thead`, CSS fidelity), and a permanent round-trip risk | 3–6 days for Enter, paste, `/` menu; a top-level drag overlay 3–5 more |
| Risk | Migration of ivblocks items; schema lockstep | Every text field in Moodle; content written by other editors and plugins | Low; the ceiling stays low |

## Accessibility

Measured in the m503 modal, `local_ivblocks` as it is today:

- Editor.js: a `contenteditable` per editable field of each block (each `role="textbox"` with a label, from the
  v2 audit). The
  toolbox button (`+`) and the block-tunes button are a `div` and a `span` with `tabindex="-1"` and no
  accessible name; the keyboard reaches them only through Editor.js's own Tab handling inside a block.
  Moving blocks by keyboard is the "Move up/Move down" tunes.
- Tiptap prototype: one `contenteditable` with `role="textbox"`, `aria-multiline="true"` and a label (Tiptap
  sets the role; we set the rest through `editorProps.attributes`). The toolbar is ours, so it can be right:
  `role="toolbar"`, buttons with names and `aria-pressed`. The drag handle is `aria-hidden` and mouse-only,
  so a port must keep a keyboard move (`Alt+↑/↓` in the prototype) and a toolbar or menu entry for it.

The trade: Editor.js gives a finished UI whose controls are not keyboard-reachable; Tiptap gives none, and
whatever we build we can build accessibly (roving tabindex in the toolbar, menus that follow the ARIA menu
pattern). Neither was tested with a screen reader in this spike.

## Licences (`thirdpartylibs.xml`)

All MIT: `@tiptap/*` 3.32.0 (core, pm, starter-kit and the extensions used), ProseMirror (inside `@tiptap/pm`),
`marked` 17.0.6, `linkifyjs`, `@floating-ui/dom`, `rope-sequence`, `orderedmap`. Editor.js core is Apache-2.0
and its tools MIT. The prototype has one entry for the bundle; a port should list each package with its
version under the bundle's location, and `docs/VENDOR.md` should carry the lockfile's integrity values and
the build command.

## Migration of stored documents

`pm_document::from_editorjs()` is the converter, and it ran on real data: item 4 on m502 holds every v2 block
type (header, paragraph with every inline mark, image with alt and caption, nested ordered list, quote with
caption, delimiter, table with heading row, warning, YouTube embed, two grouped accordion panels, reveal,
flip card). Converted, normalised (idempotent) and rendered on 5.2 and 4.5 with identical output; 0.06 ms per
conversion. The converted document opened in the Tiptap editor on m502 and m503 (`m503-item4-converted-in-editor.jpg`).

| Editor.js block | ProseMirror node |
|---|---|
| paragraph, header (level) | `paragraph`, `heading` (level); inline HTML through DOMDocument into text nodes with marks: `b/strong` bold, `i/em` italic, `u` underline, `s` strike, `code` code, `mark` highlight, `a` link, `br` hardBreak |
| list (style, start, items) | `orderedList`/`bulletList` > `listItem` > `paragraph` + nested list |
| image (url, caption, alt tune) | `image` {src, alt, caption}; `@@PLUGINFILE@@` URLs carried over unchanged |
| quote (text, caption) | `blockquote` with the caption as a last paragraph |
| delimiter | `horizontalRule` |
| table (withHeadings, content) | `table` > `tableRow` > `tableHeader` (first row when withHeadings) / `tableCell` > `paragraph` |
| warning (title, message) | `callout` > `ivTitle` + `ivBody` |
| embed (service, embed URL) | `embed` {service, id}: the id read from the player URL, the URL rebuilt on render |
| consecutive accordion blocks | one `accordion` {exclusive} > `accordionPanel` > `ivTitle` + `ivBody` |
| reveal (prompt, label, body) | `reveal` {label} > `ivTitle` + `ivBody` |
| flipcard (front, back) | `flipcard` > `ivTitle` + `ivBody` |

Lost in the sketch, to decide in a port: image `withBorder`/`withBackground`/`stretched`, quote alignment, table
`stretched`, list counter type, embed size. And the flip card's back cannot hold blocks inside a `summary`
(phrasing content only): it needs new learner markup (the converted card rendered mirrored, screen 2).

Where to run it — sketch:

```php
// Read path, permanent: render and form-open accept both shapes, so restored old backups keep working.
$doc = json_decode($row->content, true);
if (isset($doc['blocks'])) {
    $doc = pm_document::from_editorjs($doc);
}
$doc = pm_document::normalise($doc);

// Optional one-off: rewrite rows of type 'blocks' in mod_flexbook's table (an upgrade step or a CLI script),
// in a recordset, skipping rows already in the new shape; then file pruning against the converted tree.
```

The images need nothing: they stay in `mod_flexbook/content/<item id>`, and the URL rewriting keeps working
because the JSON keeps unescaped slashes.

## Effort to parity: v2 + v3 + the three fronts

Estimates in agent-days, from what the spike and the sibling branches measured, not from a plan:

| Work | Tiptap port | Editor.js |
|---|---|---|
| Editor UI: toolbar, insert menu (`/` or `+`, the MIT Suggestion utility), bubble menu, link dialog, image alt and caption, table controls, panel controls, embed input, file picker launcher (reuse `moodleimage.js`), strings, accessible patterns | 4–6 (all new: headless) | done (v2) |
| Server model: normalise, render through Mustache partials, caps, file pruning on a tree, own-file check; PHPUnit and mutation spec rewritten | 2–3 | done (v2) |
| Migration: read path, optional rewrite, tests over every v2 shape | 1–2 | none |
| Nested content (v3) | done by the schema; reveal and flip card markup | 5–8 (PLAN-v3 S1–S6), with isolation leaks kept |
| Word/Excel paste | 1–2 (list start and type, images from RTF, footnotes, caps; reuse `paste-office` code) | built (P1–P4, 1,944 lines), plus wiring per nested editor |
| Markdown | 0.5 (import launcher) | built (M0–M4, 1,092 lines), plus wiring per nested editor |
| Drag and drop | 1 (handle tuning, keyboard move, touch check) | built within one editor (S1–S2, 296 lines); across panels not possible |
| Behat rewrite, manual pass on 4.5/5.2/5.3, the App | 2 | 1–2 for v3 |
| **Total from today** | **12–17** | **7–11 for v3**, with the limits listed |

## Risks of a port

- **Release churn.** `@tiptap/core` published 56 versions in 2026 (3.32.0 on 2026-10-13); Editor.js 7 (2.31.1 to 2.31.7, the last on
  2026-09-17). Pin exact versions, upgrade on purpose, rebuild and re-measure.
- **Content that does not fit the schema opens as an empty document, silently.** Measured: a converted document
  with a `highlight` mark the editor lacked opened empty. `enableContentCheck: true` with an error handler
  stops that; the server's allow-list and the editor's extensions must stay in lockstep, held by a test (for
  example a schema dump from the editor build compared with `pm_document::NODES` in PHPUnit).
- **The drag handle pulls in collaboration code** and needs build-time stubs; nested targeting needs tuning; HTML5
  drag and drop on touch screens was not tested.
- **Automation cannot start a native drag**: Behat for dragging dispatches the events itself.
- **Bundle +58 KB gzipped** in the edit modal only.
- **Two editors in one plugin during a transition** would double every rule above; switch in one release.
- **What the spike did not test**: a screen reader; the Moodle App (the editor is only in the teacher's modal);
  IME input; undo across nested containers under heavy editing; a real Word or Excel on the owner's machine;
  saving through `fbform` (the harness never saved).

## Running the harness again

1. `cd spike/tiptap && docker run --rm -v "$PWD:/w" -v "$PWD/../../amd:/amd" -w /w node:22-bookworm sh -c 'npm ci && MINIFY=1 node build.mjs /amd/src/libraries/tiptap.js'`,
   then core's grunt with this worktree bound over the plugin path (`mdl grunt` builds the mounted checkout only):
   `docker run --rm -v ~/dev/moodle-502:/app -v $PWD/../..:/app/public/local/ivblocks -w /app node:22-bookworm npx grunt amd --root=public/local/ivblocks`.
2. A directory with two links, `plugin` to this worktree and `fixtures` to the paste branch's
   `tests/fixtures/paste`, served on port 8790: `python3 -I spike/serve.py <that directory>`.
3. Open a flexbook item's edit modal, then in the console: load `http://localhost:8790/plugin/spike/inject.js` with
   a script tag and run `await ivSpike.mount()`. `ivSpike.paste(await ivSpike.fixture('word/…'))` pastes a fixture;
   `ivSpike.editor` is the editor. Cancel the modal afterwards: saving would hand ProseMirror JSON to a server that
   expects Editor.js.
4. Server side: copy `classes/local/pm_document.php` and `spike/spike-cli.php` into a stack's webserver container
   under `/tmp/ivspike/`, then `docker exec -i -e MOODLE_ROOT=/var/www/html <stack>-webserver-1 php
   /tmp/ivspike/spike-cli.php convert < editorjs.json` (or `pm < prosemirror.json`).
