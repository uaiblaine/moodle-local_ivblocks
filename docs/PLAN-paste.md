# local_ivblocks: pasting from Word and Excel

Authors write most interactions in Word first and many tables in Excel, so a paste must arrive as the
blocks the author sees: headings, lists, tables, emphasis, links and, where the clipboard carries
them, images. Written 2026-10-23 on branch `paste-office` (from `editor-fullscreen`, 13cd033); nothing
in the editor is changed yet. The server rules stay as they are: `document::normalise()` and
`clean_stored()` clean every value on save and again on render, so the client work below is about
fidelity, never security.

## Status

- **P0 (fixtures, harness, baseline)**: done, committed locally with this plan (not pushed).
  - `tests/fixtures/paste/word/`: 40 real Word clipboard payloads (Word 2016 on Windows pasted in Chrome,
    `*.word2016.html`; Word 2016 on macOS pasted in Safari, `*.safari.word2016.html`; the RTF Chrome
    exposes beside two of them, `*.rtf`), taken from CKEditor 5's `ckeditor5-paste-from-office` test data
    (GPL-2.0-or-later), plus one synthetic payload, `document-comments-footnotes.synthetic.html`, written
    by hand in Word 2016's clipboard structure for what those captures lack: comments, footnotes, a
    title, Heading 1, a quote style, a highlight, a bulleted list with a sublist, a numbered list that
    starts at 3 with a lettered sublist, and a table with a bold first row, two paragraphs in a cell and
    a merged row. `README.md` there names the source of each file.
  - `tests/fixtures/paste/excel/`: three captures from Microsoft Excel 16 for Mac (this machine,
    2026-10-23), read straight from the macOS pasteboard: `text/html` and `text/plain` (formatting,
    merged cells, a line break in a cell, a link, a formula, a 61 × 14 range).
  - `tests/fixtures/paste/gdocs/`: two Google Docs payloads (same CKEditor source) for the optional P6.
  - `tests/fixtures/paste/harness.html`: the vendored Editor.js builds with `fbmain.js`'s tool
    configuration in a static page; it pastes a fixture into the first block through a synthetic
    `paste` event and shows what `editor.save()` returns. It also records a real paste from any browser
    as a fixture (`Capture the real clipboard`).
  - Word itself is not installed here and no Windows machine was available, so **no Word payload was
    captured in this session**; the CKEditor captures are real Word output, and the owner can add
    their own with the harness (owner step O1).
- **P1–P4 (converter and editor)**: done in one pass, because the four share one walk of the document
  (9a4c791), then split into an editor-agnostic cleaner and an Editor.js adapter (D13):
  `amd/src/paste.js` (listener, target modes, image upload, insertion, toast); the cleaner
  `amd/src/paste/office.js` (detection, clean HTML out), `filters.js` (Gutenberg-shaped DOM filters: Word
  lists, notes, comments, images), `styles.js` (style attributes, `@list` rules, Excel classes), `rtf.js`;
  the adapter `blocks.js` (levels, caps, degrading, inline lines) and `table.js`; `inline.js` (formatting
  runs, written as plain HTML or as Editor.js markup). `fbmain.js` gains an import and one call. Every
  fixture converts as the decisions say (`tests/fixtures/paste/expected/`, clean HTML and blocks).
  Findings and departures:
  - **Word's paragraph-style classes are not read as formatting**, only Excel's cell classes: Word's
    `p.MsoQuote {font-style:italic}` would italicise every quote, and a block already shows its style.
  - **Word underlines a link through an `MsoHyperlink` span**; that underline is the link's look and is
    not kept as the author's underline.
  - **RTF control words are stripped before nested groups**: `\bliptag-255728568{\*\blipuid …}89504e47`
    read the PNG signature's digits as the tag's parameter once the group was gone, and every picture
    came out one hex digit short (measured: the PNGs did not decode; after the fix both fixtures' pictures
    decode, 64×64 PNGs and a 200×305 JPEG).
  - A sublist Word keeps as a *different* list (`l0` inside `l1`, `list-continuation-after-different-list`)
    stays its own List block after the parent list: nesting it would need Word's indentation, which is
    not reliable across payloads.
  - Safari's payload of Word for the Mac drops some spaces between runs (`<b>bold</b>and`); the payload
    itself has no space there, so neither has the result.
  - `blob:` images live only in the page that received the paste; in the fixtures they are dead, so those
    fixtures show the skip path (images counted and reported).
  - Until v3 installs a listener on its nested editors, a Word paste inside a nested editor is handled by
    the parent's listener as an inline paste (lines at the caret), never as blocks of the parent.
- **P5 (verification)**: done on the 5.1 leg of `mdl ci` (worktree, Mac mini host), 2026-10-23:
  `--only phpcs,phpdoc,grunt,mustache,phpunit` all OK (PHPUnit 106 tests, 42 of them
  `paste_fixtures_test`; grunt at the 12-warning cap of the vendored files), and `--only behat --behat`
  4 scenarios / 56 steps passed: the regression over the 42 expected outputs (clean HTML and blocks) in
  Selenium's Chromium, and a Word paste through the editor, the save and the learner's page. Not done:
  the full matrix (4.5 and 5.3 legs, MariaDB), the manual pass on m502 (O2), real Word captures from the
  owner's machines (O1). The end-to-end scenario adds the item to the activity's `sequence` itself:
  mod_flexbook's interaction generator does not, and its interactions page lists only sequenced items.
- **Baseline** (Editor.js 2.31.7 as configured today, `docs/paste/baseline-2026-10-23.json`): measured in
  the harness in Chrome 152 and confirmed on m502 (item 4, three fixtures pasted into the open modal,
  same blocks, cancelled without saving).

| Content | What Editor.js keeps today |
|---|---|
| Paragraphs, bold, italic, underline, links | Kept, but Word's source line wraps stay inside the text (`Item\n2`) |
| Empty Word paragraphs (`<o:p>&nbsp;</o:p>`) | One `&nbsp;` paragraph each, stored as is (non-empty to `normalise()`) |
| Heading 1 and Heading 2 | **Both become H2**: the Header tool clamps H1 to its default level, so the hierarchy is lost |
| Title, Quote and Intense Quote styles | Plain paragraphs |
| Word lists (`mso-list` paragraphs), any style or depth | **One paragraph per item with the marker typed into the text** (`1.&nbsp;&nbsp;&nbsp; A1`, `·&nbsp;&nbsp;&nbsp;&nbsp; Bullet`), nesting lost |
| Numbered headings | H2 with the number and its padding typed in |
| Highlight | Lost |
| Strikethrough, superscript, subscript, colour, font | Lost (no inline tool; this stays so) |
| Word tables | Table block, but cell paragraphs run together (`Leiturado capítulo 2`), source whitespace kept (`Prazo\n  `), merged cells drop columns, no heading row |
| Excel tables | Table block with the displayed values; **bold header row and every class-based style lost**; a range with a merged cell came out as **an empty table** (`merged-breaks-link`); 61 × 14 kept whole in the editor, then cut to 50 × 12 by the server without a word |
| Comments | The anchor `[AB1]` stays in the text and the comment itself becomes paragraphs after a delimiter |
| Footnotes | The reference stays as a link to `#_ftn1`; the note becomes paragraphs after a delimiter |
| Bookmarks, cross-references | Empty `<a>` elements and links to `#_Toc…` stay |
| Images (Word, every variant) | **Dropped, and with them every block of `image-alternative-text`** |
| A clipboard that also carries a PNG (Excel, Word on the Mac) | **Editor.js uploads the PNG as an image block and ignores the HTML** (measured with a PNG file added to the fixture's transfer: one image, no table). Excel on the Mac put `public.png` on the pasteboard in every capture; whether each browser exposes it as a file is owner step O1 |
| Google Docs nested lists | Flattened into one level |

## Scope

In: a paste whose `text/html` comes from Word (Windows, Mac, Word for the web) or Excel, into the main
editor and, once v3 lands, into the nested editors of accordion panels and reveal answers.

- Word paragraphs, Title, Heading 1–6, Quote styles; bold, italic, underline, highlight, links.
- Word list paragraphs into List blocks: ordered or not, counter type, start number, nesting.
- Word and Excel tables into Table blocks, inside the 50 × 12 cap.
- Comments, footnotes, bookmarks, page breaks, conditional comments, `<o:p>`, `mso-*` styles.
- Images the clipboard actually carries (data or blob URLs, the RTF beside Word's HTML), uploaded like
  a dropped image; the others reported, not silently lost.

Out: pasting `.docx` files (a different feature: a converter such as mammoth on the server), equations,
text boxes and shapes, tracked-change markup beyond D10, superscript, subscript, strikethrough, colours
and fonts (no inline tool and no server support), and any change to the server rules.

## Decisions

### D1. A paste pre-processor in our own module, no vendored library

`amd/src/paste.js` (and its parts under `amd/src/paste/`) installs a `paste` listener on the editor's
holder **in the capture phase**. When the HTML is Office HTML (D2) it stops the event before Editor.js's
own listener (on the same holder, bubble phase, `paste.ts` `setCallback()`), converts the HTML into
Editor.js block data, and inserts the blocks through the editor API. Anything else falls through to
Editor.js untouched.

- **Block data, not cleaned HTML.** Rewriting Word into clean HTML and letting Editor.js's paste map it
  would still lose what the tools' `pasteConfig` cannot express: the List tool reads no start number or
  counter type and no list that Word did not write as `<ol>`/`<ul>`; the Header tool clamps H1; the
  Table tool sets no heading row and loses a whole Excel range in one measured case (the empty table:
  without its first row, a merged cell holding a link, the other six rows paste; removing only the link
  or only the merge does not help; the cause inside the tool was not traced). Building the block data
  ourselves is the only way to control those, and it keeps us independent of each tool's `onPaste`.
- **Inserted through the API, not by re-dispatching a synthetic paste.** `editor.blocks.insert()` exists
  on every editor instance, nested ones included, needs no `ClipboardEvent` constructor with a
  `clipboardData` (uneven across browsers), and lets us pick the position (D9). A paste whose result is
  inline only (one paragraph) goes in at the caret with `document.execCommand('insertHTML')`, exactly as
  Editor.js's `processInlinePaste()` does.
- **No library vendored** (amended by D13: Gutenberg's filters are the reference, adapted, not
  vendored). The candidates convert Word into HTML for their own models, not into block data:
  CKEditor 5's paste-from-office (GPL-2.0-or-later) needs CKEditor's view engine; Quill's
  `normalizeExternalHTML/msWord` (BSD-3-Clause) produces Quill's flat list format; TinyMCE moved its
  Word filter to the commercial PowerPaste. Vendoring one would add a build and a second model to keep
  in step, and still leave the block mapping to us. Our code is plain DOM work in the browser's own
  parser, no dependency, nothing in `thirdpartylibs.xml`, and its size is the size of the rules below.
  CKEditor's fixtures (and its documented list and image algorithms) are the reference we test against.
- **Per-tool `pasteConfig`/`onPaste` is not used**: the tools are vendored unchanged (`docs/VENDOR.md`),
  and a Word list is not a tag any tool could claim.

### D2. Which pastes are intercepted

Office HTML only: `urn:schemas-microsoft-com:office:word` or `:excel`, `<meta name=ProgId
content=Word.Document|Excel.Sheet>`, `class="Mso…"`, `mso-` in a style, or Word for the web's
`data-contrast`/`OutlineElement` markers (not captured yet: checked in O1). Everything else (web pages, other editors, plain text) keeps
Editor.js's behaviour. The Markdown paste of branch `markdown` (`amd/src/markdown.js`, its own
capture-phase listener) acts only on `text/plain` whose `text/html` is absent or has no structure and no
Office or Docs markers, so the two handlers never take the same paste and neither needs to know the other's
order. **Owner question Q1**: also take Google Docs and Sheets, LibreOffice and any
HTML table (P6)? The converter is written so a new source is a detection rule plus its quirks.

### D3. The PNG on Office clipboards is ignored

When the HTML is Office HTML, files on the clipboard are not uploaded: Excel and Word put a picture of
the selection there, and Editor.js uploads it instead of the content (baseline). A paste of an image
alone (no HTML, or non-Office HTML) is still Editor.js's.

### D4. Text and inline formatting

- Kept: `<b>`/`<strong>` and `font-weight` ≥ 600 → `<b>`; `<i>`/`<em>`/`font-style:italic` → `<i>`;
  `<u>`/`text-decoration:underline` → `<u>`; `font-weight:normal` cancels an outer bold (the Google
  Docs wrapper); `mso-highlight`/`background` on a span → `<mark class="cdx-marker">` (**Q2**: keep
  highlights as the Marker, or drop them?); `<a href>` with `http`, `https` or `mailto` → `<a href>`;
  `<br>`.
- Dropped, text kept: every other element, class and style; links to `#…` (bookmarks, table of contents,
  footnote and comment anchors) and to `file:`; empty anchors.
- Whitespace: line breaks inside Word's source and runs of spaces collapse to one space, as a browser
  renders them; `mso-spacerun` keeps its spaces; `&nbsp;` becomes a space unless it is the whole run.
- Empty paragraphs and page breaks are dropped.

### D5. Paragraph styles and headings

- Heading levels shift by one (**Q3**): the editor offers H2–H4 (`document::HEADER_LEVELS`), the page
  already has its own H1, and Word documents start at Heading 1. Title → H2, Heading 1 → H2,
  Heading 2 → H3, Heading 3–6 → H4. The alternative, clamping (H1 and H2 → H2), loses exactly the
  hierarchy the baseline loses.
- Quote and Intense Quote (and `<blockquote>`) → a Quote block; consecutive quote paragraphs join with
  `<br>`.
- A numbered heading keeps its number as text (`1. Objectives`): a heading cannot be a list item, and
  the number carries meaning.
- Every other paragraph style (Subtitle, Caption, Normal, …) → paragraph.

### D6. Lists

- Consecutive `mso-list` paragraphs with the same list (`lN`) form one List block; another list or any
  other paragraph ends it.
- Ordered or not, and the counter type, come from the `@list lN:levelM` rule in the payload's `<style>`
  (`mso-level-number-format`: `bullet`, `alpha-lower|upper`, `roman-lower|upper`, decimal by default);
  where the payload has no style (Word for Mac via Safari), from the marker text: a bullet glyph or a
  Symbol/Wingdings font → unordered; `1.`/`1)` → numeric; `i.`/`I.` (and longer roman numerals) →
  roman; another letter → alpha.
- The start number is read from the first item's marker (`3.` → `start: 3`, `c.` → 3), so a list Word
  continues after a paragraph keeps its numbering (`list-continuation-after-different-list`).
- Levels: an item deeper than the previous one by more than one level nests one level down
  (`multi-skip-level-deep`); deeper than 3 nests at level 3 (`LIST_MAX_DEPTH`, the tool's `maxLevel`).
- The List tool has one style and one counter type per block: the top level's win, and sublists show
  with them (a bulleted sublist under a numbered list renders numbered). Known loss; no tool supports
  mixed nesting.
- A `MsoListParagraph` paragraph without `mso-list` right after an item (Shift+Enter or an indented
  continuation) joins that item with `<br>`.
- More than 200 items (`LIST_MAX_ITEMS`) continue in a second List block with the start number carried.
- Real `<ul>`/`<ol>` in Office HTML (Word for the web) map the same way, `start` and `type` included.

### D7. Tables

- Each `<table>` → a Table block: one row per `<tr>`, cell content as inline HTML (D4), several
  paragraphs in a cell joined with `<br>`, a list in a cell as `• item` lines, a nested table as lines.
- Merged cells are unmerged: the content goes in the first cell, the cells it covered stay empty
  (`colspan` to the right, `rowspan` below).
- Heading row (`withHeadings`): `<thead>` or `<th>` in the first row, or every non-empty cell of the
  first row bold (Word's bold first row, Excel's bold header class); the bold is then removed from those
  cells, since the heading row is bold already.
- Excel: the payload's `<style>` classes (`.xl64{font-weight:700}`) are read so class-based bold, italic
  and underline survive; the displayed text is kept as Excel shows it (`8,5`, `12/03/2026`); `<br>` in a
  cell stays a line break; fully empty trailing rows and columns are dropped.
- A 1 × 1 table (one Excel cell) is not a table: its content is pasted inline.
- **Cap** (**Q4**): more than 12 columns → the first 12 kept and the author told how many were left
  out; more than 50 rows → split into consecutive Table blocks of 50 rows, the heading row repeated in
  each. The alternative is to keep the first 50 rows and say so.

### D8. Comments, footnotes and other Word structures

- Comments (**Q5**) are review notes, not content: anchors (`[AB1]`, `mso-comment-reference`) and the
  comment list are removed.
- Footnotes (**Q5**) are content the author wrote: the reference stays as text, `[1]`, and the notes
  follow the pasted content as paragraphs (`[1] Note text.`) after a Delimiter. The alternative is to
  drop both.
- Bookmarks, table-of-contents fields, smart tags, `<o:p>`, `<w:…>`, `<v:…>`, `<xml>`, `<style>`,
  conditional comments (`<!--[if …]>`, `<![if …]>`, which the parser already reads as comments) and
  `mso-list:Ignore` spans (the typed marker) are removed.
- `<hr>` outside the footnote list → Delimiter.

### D9. Where the blocks go, and fields that are not blocks

- Into a paragraph, header, quote or list: as Editor.js does it. One paragraph of result → inserted at
  the caret; several blocks → inserted after the current block, the current block replaced when it is
  an empty paragraph, the caret at the end of the last one.
- Into a field of our own tools (accordion title, reveal prompt, flip card faces, the warning's fields)
  or a table cell: everything is pasted **inline at the caret**, paragraphs joined with `<br>`, lists as
  `• item` lines, a table as one line per row. Today a multi-paragraph paste there creates new blocks
  after the accordion instead of filling the field.
- Into a native input (the reveal label, a caption input): the browser's plain-text paste, untouched.
- Blocks a target editor lacks degrade instead of failing: a nested editor without tables gets a table
  as paragraphs, one per row (D11).
- The document cap (`MAX_BLOCKS`, 500) is respected: blocks that would exceed it are not inserted, and
  the author is told.

### D10. Images

- `data:` and `blob:` sources (Word for Mac via Safari) are read in the browser and uploaded through
  the same `uploadImage()` as a dropped file, so the type check, the size limit and the error toasts
  are the existing ones; each becomes an Image block where it stood, splitting its paragraph.
- `file:` sources (Word on Windows, Word for Mac via Chrome or Firefox) are matched, in order, with the
  pictures in the RTF the clipboard carries beside the HTML (`\pict` groups with `\pngblip` or
  `\jpegblip`, outside `\nonshppict`, which repeats a picture in another format); if the counts do not
  match, none are guessed.
- `alt` text becomes the Image block's alternative text tune (`imageAlt`), cut to 250 characters.
- `http(s)` sources are not fetched (the SSRF rule behind `uploadByUrl: () => {success: 0}`), and an
  EMF/WMF picture cannot be shown by a browser: both are skipped.
- Every skipped image is counted, and the author is told how many to add with the image button.
- Tracked changes (**Q6**): insertions kept, deletions dropped (the document as it reads with changes
  accepted).

### D11. Nested editors (v3)

`installPasteCleaner(holder, editor, options)` is called once per editor, with that editor's tool names.
The listener acts only when the paste's target belongs to its own holder (the nearest registered holder
up from the target), so the main editor ignores a paste inside a nested holder, which `nested.js`
isolates from the parent only in the bubble phase. The v3 branch adds the call where it creates a
nested editor (`createEditor` in `fbmain.js`); until then the nested editors keep Editor.js's paste.

### D12. Messages

What the converter leaves out is said, never silent: images skipped, table columns cut, a table split,
the block cap reached. Through `core/toast` (the page's notification area is behind the modal), one
toast per paste, info type, lang strings in `lang/en` and `lang/pt_br`.

### D13. Gutenberg as the reference, and a cleaner any editor can use (owner, 2026-10-23)

Added after the plan was approved, at the owner's request through the coordinating session.

- **Source.** WordPress/gutenberg `packages/blocks/src/api/raw-handling/` at commit
  f6becc15d4e81fe749ce0188139715d0896d8a10, GPL-2.0-or-later (compatible with this plugin's GPL-3.0-or-later).
  Its filters are small DOM passes run deepest node first; `amd/src/paste/filters.js` keeps that shape and
  that traversal (`deepFilter()` from `utils.ts`) and adapts `head-remover.ts`, `comment-remover.ts`,
  `ms-list-ignore.ts`, `ms-list-converter.ts` and `image-corrector.ts`, each function saying which file it
  follows and what changed. Ported logic, not vendored files: nothing in `thirdpartylibs.xml` (a declared
  file is skipped by ESLint and raises the grunt cap), attribution in the code. No `@wordpress/*` runtime
  package; Gutenberg is TypeScript now, so the five filters were rewritten as plain functions.
- **Measured before adopting.** Gutenberg's `msListConverter` with `msListIgnore`, transcribed as is, over
  the 18 list fixtures: it **joins items across a skipped level into one** (`list-multi-skip-level-deep`:
  `BbbCccDddEeeFffGgg` as one item; `list-nested`: `C2D4`, with E2 and F3 lost), **merges adjacent lists**
  (the synthetic document's bulleted and numbered lists become one `ul`; `list-many-one-item`'s seven
  one-item lists become one `ol type=1`, losing I, A, a and i), **reads the first character of the text as
  the list type**, so a list continued at "3." becomes bullets, keeps no start number, and loses items of
  `list-resume-template`. Our converter had none of these. So the list converter keeps Gutenberg's walk
  (a paragraph joins the list before it, its level decides the depth) and adds a Word-list identity, the
  `@list` rule or marker for kind, counter type and start, a stack of open levels, and continuation
  paragraphs. What Gutenberg does not cover for Office (tables beyond its schema, Excel's class
  formatting, Word's comment and note lists, RTF pictures) is ours.
- **Editor-agnostic cleaner.** `cleanOffice(html, {rtf})` (`office.js`) turns Office HTML into clean,
  standard HTML: `h1`–`h6`, `p`, nested `ul`/`ol` with `type` and `start`, `blockquote`, `table` with
  `thead`/`th` for the heading row and `colspan`/`rowspan` kept, `hr`, `img` with a data or blob source,
  and `b`, `i`, `u`, `mark`, `a`, `br` inside; Word's levels and full list depth are kept. Tiptap (its
  HTML paste parser) or a TinyMCE plugin could take that HTML as it is.
- **Thin Editor.js adapter.** `htmlToBlocks(html, {tools, inline})` (`blocks.js`, `table.js`) applies this
  plugin's rules: headings one level down to H2–H4, lists to three levels and 200 items with one style
  per block, tables unmerged, trimmed and capped at 50 × 12, the inline tools' classes
  (`cdx-underline`, `cdx-marker`), degrading for a nested editor's smaller tool set, and lines for fields.
- **Tests.** Each expected output carries the clean HTML as well as the blocks, and the Behat regression
  compares both, so the cleaner's contract is pinned on its own.

## Stages

Each stage is one local commit with its tests; `amd/build` rebuilt with the source, a `version.php`
bump and a `CHANGELOG.md` line where JS ships.

1. **P1, the pipeline and text**: `paste.js` (install, detection, target modes of D9, insertion,
   messages), `paste/office.js` (D4, D5, D8 without footnote output), the call in `fbmain.js`'s
   `mountEditor()` (two lines), the harness running the converter, expected outputs for the text
   fixtures.
2. **P2, lists** (D6).
3. **P3, tables** (D7), Word and Excel, with the cap.
4. **P4, footnotes and images** (D8 footnotes, D10).
5. **P5, verification**: Behat on m502 through `mdl ci --behat` (below), the PHPUnit round trip, a
   manual pass on 4.5, 5.2 and 5.3 with real Word and Excel where the owner has them, docs.
6. **P6, optional** (Q1): Google Docs and Sheets, LibreOffice, any HTML table; an Excel range pasted into
   an existing table fills its cells from the caret.

## Tests

The fleet has no Jest; the converter is tested in a real browser and the server side in PHPUnit.

- **Expected outputs**: `tests/fixtures/paste/expected/<fixture>.json`, the block list each fixture must
  produce, reviewed by hand once (the owner can read them in the harness) and then the oracle.
- **Behat regression** (`tests/behat/paste.feature`, `@javascript`): on the item editor page, a step runs
  the converter (`local_ivblocks/paste`'s exported `convert()`, the same code the listener calls) over
  every fixture and fails with the list of fixtures whose blocks differ from the expected ones.
- **Behat end to end**: the synthetic Word document pasted into the editor through a `paste` event,
  saved, and the learner's page shows a numbered list starting at 3, a table with a heading row, the
  marker, the footnote, and no `[AB1]`.
- **PHPUnit** (`tests/local/paste_fixtures_test.php`): every expected output survives
  `document::normalise()` unchanged in kind and shape (block types, list `start`/`counterType`, table
  `withHeadings`, `<mark class="cdx-marker">`), so the server keeps what the client produces. No server
  rule changes.
- **Harness**: fast iteration, and real-clipboard captures from other browsers.
- Gates: `mdl ci moodle-local_ivblocks-paste --only phpcs,phpdoc,grunt,mustache,phpunit`, then
  `--behat` for the paste feature. The mutation sweep covers PHP guards only; the JS guards are covered
  by the Behat regression.

**Where it runs.** The stacks mount `~/dev/moodle-local_ivblocks`, which the v3 session is using on
`plan-v3`, so this branch lives in the worktree `~/dev/moodle-local_ivblocks-paste` and is not live on
m502. `mdl grunt` builds the mounted checkout, so `amd/build` here is built with the same
`node:22-bookworm` command `mdl grunt` runs, bound to this worktree. `mdl ci` and Behat run against the
worktree; a manual pass on m502 waits for the owner to choose a moment to check this branch out there
(owner step O2).

## Owner steps

- **O1**: open the harness (`python3 -m http.server` in the plugin root, then
  `tests/fixtures/paste/harness.html?cleaner=0`), click *Capture the real clipboard*, paste from Word
  (Windows or Mac) and from Excel, in Chrome, Safari and Firefox, and save the downloads in
  `tests/fixtures/paste/`. It answers which browsers expose Excel's PNG as a file and the RTF beside
  Word's HTML. This session cannot press Cmd+V in a real browser (no Accessibility permission, and it
  will not grant itself one).
- **O2**: when to take m502 for the manual pass.

## Owner decisions (2026-10-23)

The plan was approved with the recommended answers; P1–P5 go ahead, P6 waits.

- **Q1** Word and Excel only for now; Google Docs/Sheets, LibreOffice and any HTML table are P6, later.
- **Q2** A highlight becomes the Marker.
- **Q3** Headings shift one level: Title and Heading 1 → H2, Heading 2 → H3, Heading 3–6 → H4.
- **Q4** Over 50 rows, a table is split into several tables, the heading row repeated.
- **Q5** Comments are dropped; footnotes are kept at the end.
- **Q6** Tracked changes: insertions kept, deletions dropped.
