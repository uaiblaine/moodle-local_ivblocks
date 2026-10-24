# Plan: Markdown in the block editor

Authors write Markdown in the Editor.js editor and get the plugin's native blocks, in two ways:

- **Typing shortcuts**: `# ` at the start of a paragraph turns it into a heading, `- ` into a list,
  `**bold**` into bold text, and so on, as the author types.
- **Paste and import**: a Markdown text pasted into the editor, or imported from a `.md` file, becomes
  paragraph, header, list, quote, delimiter and table blocks.

Nothing changes on the server: every block still goes through `document::normalise()` and the render
path as it does today. The converter produces only block types and data shapes the editor already
saves, so the server cannot tell a converted block from a typed one.

## 1. Survey

Editor.js 2.31.7 with header 2.8.9, list 2.0.9 (the `items: [{content, meta, items}]` shape), quote
2.7.6 and table 2.4.6. Checked 2026-10-23 on the npm registry and GitHub.

| Candidate | Licence | Last release | What it is | Verdict |
|---|---|---|---|---|
| `editorjs-markdown-parser` (stejul) | MIT | repository archived, last push 2020-11 | Import/export tool over remark 13 | Not on npm under that name; archived; emits the list 1.x shape (bare strings) and its own UI |
| `editorjs-md-parser` 0.0.3 | none declared in `package.json` | 2023-04 | Fork of the above as a webpack bundle with css-loader and style-loader | No licence field, stale, 250 KB, old list shape, inline formatting "work in progress" |
| `@vingeray/editorjs-markdown-converter` 0.1.2 | MIT | 2023-05 | Converter over unified 10 / remark 14 | ESM only, five unified packages to bundle, stale, unknown list shape |
| Markdown shortcut plugins for Editor.js | | | | None published: the registry and the web turn up shortcut ("autoformat") features for CKEditor 5 and Froala only |
| `marked` 18.1.1 | MIT | 2026-10-12, monthly releases | CommonMark + GFM parser with a public lexer (`marked.lexer()` returns a token tree) | **Chosen** |
| `markdown-it` 15.0.3 | MIT | 2026-10 | CommonMark parser; tokens are a flat open/close stream | Fine, but 100 KB minified against 48 KB unminified, and the flat stream needs a stack to rebuild nesting |

`marked` ships `lib/marked.umd.js` (48 KB before Moodle's minifier), a UMD build that calls
`define("marked", f)`. Moodle's babel plugin replaces a module's own name with
`local_ivblocks/libraries/marked` (`.grunt/babel-plugin-add-module-to-define.js`), so it builds like the
other vendored files; loaded through an emulated AMD `define()`, the module value is an object with
`lexer()`, `Lexer` and `marked`. It has no dependencies.

**Choice**: vendor `marked` 18.1.1 unchanged as `amd/src/libraries/marked.js`, and write our own
token-to-block mapping. The Editor.js converters are stale and emit data shapes our tools no longer
read; the mapping is the part that has to match our tools, and it is small. The shortcuts are our
own code: there is nothing to vendor.

`marked` is loaded lazily, only when a paste or an import needs it; the shortcuts do not use it.

## 2. Mapping

### Blocks (paste and import)

| Markdown | Block | Notes |
|---|---|---|
| Paragraph | `paragraph` | Soft line breaks become spaces, hard breaks (`  \n`, `\`) `<br>` |
| `#` to `######` | `header` | Levels 2, 3, 4 only (decision D2) |
| `-`, `*`, `+` list | `list`, `unordered` | Nesting kept to depth 3, deeper items join their level-3 ancestor's list |
| `1.` list | `list`, `ordered` | `meta.start` from the first number, `counterType: numeric` |
| GFM task list `- [ ]` | `list`, `unordered` | The checkbox is dropped: the plugin offers no checklists |
| `> quote` | `quote` | Its paragraphs joined with `<br>`; a nested block inside a quote becomes text |
| `---`, `***`, `___` | `delimiter` | |
| GFM table | `table` | `withHeadings: true`; capped (decision D4) |
| Fenced or indented code | `paragraph` | Each line as inline code, joined with `<br>` (decision D3) |
| Image `![alt](url)` | none | Decision D5 |
| Raw HTML block | `paragraph` of its text, escaped | Out of scope: shown as literal text, never as markup |

Each top-level item of a list becomes one item; a paragraph inside a loose list item is its content.
At most 500 blocks reach the editor, counting the blocks already in it (`document::MAX_BLOCKS`), and a
list level keeps 200 items (`LIST_MAX_ITEMS`); what is cut is announced in a toast.

### Inline

| Markdown | Markup | Editor.js tool |
|---|---|---|
| `**b**`, `__b__` | `<b>` | bold |
| `*i*`, `_i_` | `<i>` | italic |
| `` `c` `` | `<code class="inline-code">` | inlineCode |
| `[t](url)`, `<url>`, bare URL (GFM) | `<a href>` | link; only `http:`, `https:` and `mailto:` URLs, any other keeps its text only |
| `~~s~~` | text | there is no strikethrough tool, and the sanitizer would drop `<s>` |
| Inline HTML (`<b>`) | escaped text | out of scope |
| Image inside a paragraph | its alt text is dropped, decision D5 | |

Every text is HTML-escaped by the converter itself; nothing `marked` renders is used, so no raw HTML
reaches the editor from the converter.

### Typing shortcuts

Only in a `paragraph` block, at its start, when the space that completes the marker is typed:

| Typed | Becomes |
|---|---|
| `# `, `## `, `### `, `#### ` | header (D2 levels); the rest of the paragraph is kept as its text |
| `- `, `* `, `+ ` | unordered list with the paragraph's text as its first item |
| `1. ` (any number), `1) ` | ordered list starting at that number |
| `> ` | quote |
| `---`, `***`, `___` then Enter | delimiter, and a new empty paragraph after it |

Inline, in any of Editor.js's own text blocks (paragraph, header, list item, quote, table cell), when
the closing character is typed: `**b**` bold, `*i*` or `_i_` italic, `` `c` `` inline code. The
shortcuts do not run in our own tools' fields (accordion, reveal, flip card): those keep their own
Enter handling and a narrow markup set. Undo is Editor.js's: none, so the shortcut is the only one
that converts; an author who wants a literal `# ` types the space first and the `#` after it.

## 3. Out of scope

- HTML inside Markdown: escaped and shown as text, never kept as markup.
- Footnotes (`[^1]`): not parsed (`marked` has no footnote extension by default), kept as text.
- Task lists: become plain lists; the plugin offers no checklists.
- Strikethrough, highlight (`==x==`), definition lists, math, front matter: their text stays.
- Exporting the document as Markdown.
- The accordion, reveal and flip card blocks: Markdown has no syntax for them.

## 4. Decisions for the owner

- **D1. Paste: who owns the `paste` listener.** The Word/Excel session ("ivblocks: colar do Word e do
  Excel no Editor.js") reworks paste handling at the same time. Proposal: two independent handlers,
  disjoint by what the clipboard holds. Markdown acts only when the clipboard's `text/plain` parses into
  something other than plain paragraphs **and** its `text/html` is absent or carries no structure of
  its own (a code editor's `<div><span>` copy). Office or Google Docs HTML, and any HTML with headings,
  lists or tables, is left alone for the other handler or Editor.js. The Markdown code lives in
  `amd/src/markdown.js`; `fbmain.js` gains one call. If the owner prefers one dispatcher, the other
  session owns it and calls the exported `isPlainHtml()` and `insertMarkdown()` (`markdown.js`) and `isMarkdown()` (`mdconvert.js`).
- **D2. Heading levels.** The editor offers H2 to H4. Proposal: `#` and `##` become H2, `###` H3, `####`
  and deeper H4 (clamp), so a typed `## ` gives the H2 an author expects. Alternative: shift by one
  (`#` H2, `##` H3, `###`+ H4).
- **D3. Code blocks.** There is no code block type, and adding one changes `normalise()`, the template
  and the tests. Proposal: a fenced block becomes one paragraph of inline-code lines joined with
  `<br>`, leading spaces kept as `&nbsp;`. Alternative: vendor `@editorjs/code` and add a `code` block
  type in a later plan.
- **D4. Tables over 50 rows × 12 columns.** The server keeps the first 50 rows and 12 columns and drops
  the rest without a word. Proposal: the converter applies the same cap and says in a toast how many
  rows or columns were cut. Alternative: split a long table into several tables of 50 rows, each
  repeating the heading row.
- **D5. Images.** The server keeps only files in the item's own area, so a Markdown image URL can never
  survive a save. Proposal: each image becomes the "Image from Moodle files" launcher block at its
  place, not opened automatically, with the alt text and URL shown as a hint; the author picks the file
  or leaves it, and an unused launcher is never saved. One toast says how many images need a file.
  Alternative: drop images and say so in the toast.
- **D6. Import UI.** Proposal: a toolbox entry "Markdown" (a launcher like the file picker one) that
  opens a textarea inside the block, with a "Convert" button and a "Choose a .md file" button that reads
  the file locally (FileReader, nothing uploaded); converting replaces the launcher with the blocks.
- **D7. Browser check on m502.** The stacks mount `~/dev/moodle-local_ivblocks`, which is on the v3
  session's branch with uncommitted work, and fleet practice is not to copy branch files into a live
  checkout. Proposal: the converter and the shortcuts are checked in a standalone page that loads the
  same vendored builds (Editor.js 2.31.7 and every tool), and the m502 pass happens when the owner puts
  the branch in the mounted checkout (or after the merge).

### Agreed (owner, 2026-10-23)

D1 two handlers, D3 inline-code paragraph, D5 picker launcher, D7 standalone page now and m502 later,
as proposed. D2 (clamp), D4 (cap with a toast) and D6 (launcher with a textarea) follow the proposals.

## 5. Stages

Each stage is one local commit with its `amd/build`, a `version.php` bump and a `CHANGELOG.md` line.

- **M0. Vendor `marked`.** `amd/src/libraries/marked.js` unchanged from the tarball, its
  `thirdpartylibs.xml` entry, its row in `docs/VENDOR.md` (integrity and sha256), and the grunt cap in
  `ci.yml` from 12 to 13 on every job.
- **M1. Converter and import.** `amd/src/mdconvert.js`: `tokensToBlocks(tokens, capacity)` (tokens to
  block data, the caps, the image launchers), with no imports so it runs outside Moodle too;
  `amd/src/markdown.js`: `insertMarkdown(api, text, index, replace)`. The "Markdown" launcher tool
  (`amd/src/tools/markdownimport.js`) registered in `fbmain.js`; its strings through
  `editor_strings::tool_config()` and both lang files. `tools/moodleimage.js` learns not to open the
  picker when it is created by the converter (D5).
- **M2. Paste.** The paste handler of D1, in `markdown.js`.
- **M3. Typing shortcuts.** `amd/src/mdshortcuts.js`, attached with the paste handler by
  `markdown.js`'s `attachMarkdown()`, which `fbmain.js` calls once the editor is ready.
- **M4. Verification and docs.** README section, CHANGELOG, the browser checks of D7, the fast gates
  (`mdl grunt m502 local/ivblocks`, `mdl ci moodle-local_ivblocks --only phpcs,phpdoc,grunt,mustache,phpunit`).

## 6. Risks

- **Editor.js's own paste** runs in the bubbling phase on the redactor; the Markdown handler listens in
  the capture phase on the holder and stops the event only when it converts.
- **The sanitizer** drops any tag a tool does not declare: the converter emits only `b`, `i`, `a[href]`,
  `code.inline-code` and `br`, which the paragraph, header, list, quote and table tools all accept
  through the inline tools.
- **A `marked` upgrade** can change token shapes: the mapping reads only `type`, `depth`, `ordered`,
  `start`, `items`, `tokens`, `text`, `href`, `header`, `rows` and `lang`, and `docs/VENDOR.md` says to
  re-run the conversion checks after an upgrade.

## 7. Outcome

| Stage | Commit | Evidence |
|---|---|---|
| Plan | f62a44d | D1, D3, D5, D7 chosen by the owner; D2, D4, D6 as proposed |
| M0 marked 18.1.1 | 51baceb | `grunt amd` rebuilt only `libraries/marked`; the 12 other builds byte-identical |
| M1 converter, import | 3a32950 | `document_test::test_markdown_conversion_is_kept` over real converter output |
| M2 paste | d7c4584 | standalone page: Markdown and a code editor's copy convert; plain text, a bare URL and Word HTML reach Editor.js |
| M3 shortcuts | a529342 | standalone page, typed key by key: H2, lists (start 3), quote, delimiter, bold, italic, code |

### Checked in the standalone page

A page loading `amd/build` through RequireJS with Editor.js 2.31.7 and every vendored tool, `core/*`
stubbed (`core/str` returns the string id, `core/toast` logs), in Chrome:

- Typing, key by key: `## ` then text gives an H2 with the text; `- ` and `3. ` lists; `> ` a quote with
  the caret in its text, not its caption; `---` Enter a delimiter and a new paragraph; `**bold**`,
  `_it_`, `` `x<y` `` format, the next character lands outside the element, and the stored text is
  `<b>bold</b> an <i>it</i>!` with no `&nbsp;`; `snake_case_` and `2 * 3 *` stay as typed.
- Paste: a full Markdown document gives header, paragraph with bold and link, nested and ordered lists,
  quote, delimiter, table, code paragraph, and one image launcher with its toast; a code editor's
  `<div><span>` copy converts; Word HTML, two plain paragraphs and a YouTube URL reach Editor.js;
  inline-only Markdown is inserted at the caret. 600 headings stop at 500 blocks with the toast.
- Import launcher: focused on insertion; a 56-row table is cut to 50 rows with the toast; a `.md` file
  with accents is read through the file input and converted.

### Not checked

- The m502 pass in the real modal form (D7): the stacks mount the v3 session's checkout. To run when
  the branch is in the mounted checkout or merged: open `/mod/flexbook/interactions.php?id=465`, item 4,
  Edit; type the shortcuts, paste a Markdown file's text, use "Markdown" in the block menu, save, and
  check the learner render.
- Safari and Firefox: the shortcuts rely on `beforeinput` and on the caret rules measured in Chrome.
