# local_ivblocks v3 plan: Tiptap

v3 replaces Editor.js with Tiptap 3 (ProseMirror). The aim is the experience of Tiptap's Notion-like
template, built on MIT parts only:
- a `/` menu and a selection menu;
- `+` and drag handles;
- blocks inside accordion panels, reveal answers and callouts;
- Markdown, and paste from Word and Excel.

It was written on 2026-10-24, on top of `main` 2326a1e (2026102313, the Editor.js line with Markdown, Office
paste and drag and drop). The owner approved the direction on 2026-10-24 after trying the spike in the m502
modal. S0 to S6 are done on branch `v3-tiptap` and ship as 0.4.0 (2026-10-25, release `v0.4-r1`); S7, the owner's
manual pass, is done (2026-10-26). The plugin stays BETA for now, by the owner's choice.

The evidence is `docs/SPIKE-tiptap.md` on branch `spike-tiptap` (worktree `~/dev/moodle-local_ivblocks-tiptap`),
together with its prototype modules, the bundle build and `classes/local/pm_document.php`. This plan cites
that document instead of repeating it. The plan of the same name for Editor.js (branch `plan-v3`, and the S0
prototype in stash `8cb8096`) is superseded.

The rules of v1 and v2 hold. Never trust the editor's JSON: normalise on save, and clean or escape again on
render. `normalise()` is idempotent. A node type exists in the editor's schema, in the server's allow-list
and in the renderer, and the three agree. Every guard gets a mutation.

## Scope

In v3:

- **The editor is Tiptap**, mounted in the flexbook modal where Editor.js is today, in one release. No
  release ships both editors (SPIKE "Risks": two editors double every rule).
- **The document is ProseMirror JSON**, normalised by an allow-list and rendered by our own renderer through
  Mustache partials. Stored Editor.js documents keep working (D3).
- **Structure:**
  - an accordion panel, a reveal's answer and a callout hold blocks;
  - a table cell holds a list;
  - a bulleted list can sit under a numbered one.
- **The interaction:** a `/` menu, a selection menu, `+` and drag handles, a keyboard move, a link popover,
  image alt text and caption, table and panel controls.
- **Kept from the Editor.js line, ported:** Markdown shortcuts, Markdown paste and import; Office paste
  (Word lists, Excel tables, Google Docs); "Image from Moodle files"; YouTube and Vimeo embeds; the image
  types of `document::image_types()`.
- **Earlier owner answers that carry over** (2026-10-23, from the Editor.js PLAN-v3):
  - every plain block may go inside a panel or an answer, but no accordion, reveal or flip card;
  - 50 blocks per nested container, counted within the document's 500;
  - an image on the flip card's front only, with or without front text;
  - that image's alt text is the front text, or a field of its own when there is no text.

Out of v3:

- **Collaboration, AI and comments.** These are Tiptap Cloud services, not wanted.
- **`editor_tiptap`, Tiptap as Moodle's editor for every text field** (the spike's way b). Later and opt-in, at
  most; the spike repository `~/dev/moodle-editor_tiptap` stays local.
- **The two TinyMCE fixes** (the spike's way c): Enter leaving a `div`, and Word lists in `paste_preprocess`.
  They are a separate `tiny_*` plugin and a separate front.
- **Learner state**, as in v2.

## Decisions

### D1. One bundle, built and vendored

`amd/src/libraries/tiptap.js` is one UMD file, our build of exact-pinned npm packages:
- `spike/tiptap/` becomes `vendor/tiptap/`, holding `package.json`, `package-lock.json`, `entry.js`, `build.mjs`
  and the collaboration stubs;
- the file is vendored pre-minified, because core's grunt does not mangle names and an unminified bundle ships
  45 % larger;
- `docs/VENDOR.md` records the lockfile's integrity values and the build command, which is "one lockfile,
  one build script, reproducible" instead of today's "one package, one file";
- `thirdpartylibs.xml` lists each package with its version under the bundle's location;
- the grunt "File ignored" cap in `ci.yml` goes from 12 to 1;
- the 12 Editor.js files and their entries are removed in the same release.

The bundle loads only in the edit modal; learners get server HTML. Its size is 175 KB gzipped, or about
190 KB with the Notion-like extensions, against 117 KB for Editor.js today. Markdown (20 KB gzipped) loads on
first use.

### D2. The schema, and its lockstep with the server

| Node | Content | Notes |
|---|---|---|
| `doc` | `block+` | at most 500 blocks, nested ones counted |
| `paragraph`, `heading` (2–4) | inline | marks: bold, italic, underline, strike, code, highlight, link |
| `bulletList`, `orderedList` (`start`) | `listItem+` | mixed nesting allowed, depth at most 3 |
| `blockquote`, `horizontalRule` | | the quote's caption becomes a last paragraph (migration) |
| `image` | atom | `src` (own area only), `alt`, `caption` |
| `table` > `tableRow` > `tableHeader`/`tableCell` | `block+` in cells | `colspan`/`rowspan` kept; at most 50 rows by 12 columns |
| `embed` | atom | `{service, id}`; the player URL is rebuilt on render, as today |
| `callout` (warning) | `ivTitle` + `ivBody` | `ivBody` holds `block+` with no interactive nodes |
| `accordion` (`exclusive`) > `accordionPanel` (`open`) | `ivTitle` + `ivBody` | at most 30 panels |
| `reveal` (`label`) | `ivTitle` + `ivBody` | |
| `flipcard` | `ivTitle` + `ivBody`, front `image` | the back's markup changes (D5) |

Interactive nodes (accordion, reveal, flip card) are not allowed inside `ivBody`, so the depth is one by
construction; the schema says so with a content group. The editor uses `enableContentCheck: true` with an
error handler: content that does not fit the schema would otherwise open as an empty document, silently,
as the spike measured. A PHPUnit test compares a schema dump, generated by the build into a JSON file, with
the server's allow-list (`NODES`, marks and attributes), so a node added on one side only fails CI.

### D3. Migration of stored documents

- **Read path, permanent.** Wherever a stored row is read (render, form open, backup restore, the services),
  a document with `blocks` goes through `pm_document::from_editorjs()` first, then `normalise()`. Restored
  old backups and rows written by mod_flexbook's services keep working with no step.
- **The first save writes the new shape.** No upgrade step rewrites mod_flexbook's table.
- **A CLI script, `cli/migrate.php`, optional.** It works on a recordset of `blocks` rows, skips rows already
  converted, has a dry run that reports counts, and prunes files against the converted tree. It is for
  sites that want every row converted at once.
- **Blocks the converter loses**, owner question 2:
  - image `withBorder`, `withBackground` and `stretched`;
  - quote alignment;
  - table `stretched`;
  - list counter type;
  - embed size.

### D4. The server model

`classes/local/document.php` is rewritten around the tree, from `pm_document`:
- `normalise()` walks the tree against the allow-list of D2, and applies the caps of D2 and of the owner
  answers;
- the own-file check and file pruning recurse over every `image` node;
- `clean_stored()` cleans each text node's inline HTML, as today.

The renderer builds the learner markup with recursive Mustache partials, not PHP strings:
- `templates/node.mustache` is called from `content.mustache`, and from `ivBody` and table cells;
- `details`/`summary` render the accordion and the reveal, so the page needs no JavaScript.

`clean_text()` runs over inline HTML only, never over the whole output, because it removes `details`,
`summary`, `figure` and `iframe` (measured on 5.2). The structure always comes from node types, never from
a stored string. The PHPUnit suite and `mutations/gates.conf` are rewritten against the new model, and
`spike/hostile.json` becomes a test fixture.

### D5. Our nodes in the learner page

Accordion, reveal and callout keep today's classes and markup, with the body now a sequence of blocks.

The flip card's back cannot hold blocks inside a `summary`, which allows phrasing content only, so the card
gets new markup: a front `summary` (text and the optional image), and the back as the `details` body. It
still turns without script and stays readable with CSS off. Whether the back holds blocks or stays text is
owner question 3.

### D6. The editor UI

Tiptap is headless, so the UI is ours, in plain JavaScript (no React, which 4.5 cannot load in a plugin):
- **`/` menu:** a `listbox` with `aria-activedescendant`, filtered by typing (Suggestion).
- **Selection menu:** bold, italic, underline, strike, highlight, code, link and "turn into" (BubbleMenu),
  with a real link popover.
- **`+` and grip handles:** DragHandle with `nested: true`, its edge detection tuned. The grip opens a menu
  with duplicate, delete, turn into, move up and move down. `Alt+↑/↓` moves a block from the keyboard; the
  grip is mouse-only (`aria-hidden`), so this keyboard path is required.
- **Image controls:** alt text and caption; "Image from Moodle files" reuses `tools/moodleimage.js`'s
  picker logic.
- **Table and panel controls:** add or remove rows and columns, a header row; add a panel, open, exclusive.
- **Accessibility:** every control has a name, toolbars use a roving tabindex, menus follow the ARIA menu
  pattern, and the editor is one `role="textbox"` with a label.
- **Strings:** every visible string is a lang string in en and pt_br, passed in the tool config as today.
- **Visual:** the theme's tokens with fallbacks, dark mode on 5.2, and full screen as today.

### D7. Paste and Markdown

- **Office paste:** `amd/src/officepaste.js`, the spike's 142 lines, takes Word list paragraphs into nested
  lists, Excel's class-based styles onto cells, and H1 to H2. It also gets the editor-independent parts of
  the `paste-office` line: `filters.js` (Gutenberg's raw-handling port) and `rtf.js` for Word images. The
  rest (start numbers, a skipped list level, footnotes and comments) is decided at S5.
- **Markdown:** typing shortcuts come with StarterKit's input rules. Paste goes through `@tiptap/markdown`
  when `text/plain` has Markdown structure and the HTML beside it has none, the contract of the Markdown
  branch. The import launcher from the menu is kept.
- **Caps on paste** (table size, list depth, block count) are applied in the editor as a courtesy; the
  server applies them again on save.

S5 as built (2026-10-25):
- **One cleaner, two adapters.** `amd/src/paste/` (office.js with Gutenberg's filters ported in filters.js, rtf.js,
  styles.js, inline.js) stays editor-independent and now also reads Google Docs, strikethrough, subscript and
  superscript; `editor/officepaste.js` moves headings one level down into 2–4 and gives the clipboard's images a
  stand-in source; Tiptap's own parser reads the result (`transformPastedHTML`), and `editor/paste.js`'s
  `handlePaste` uploads the images through fbmain's `uploadImage()` before the content lands where the caret was.
  The Editor.js adapter (`paste.js`, `paste/blocks.js`, `paste/table.js`) and the vendored `marked.js` are gone.
- **Markdown** is lexed by the `marked` inside the lazy `tiptapmarkdown.js` and mapped by `editor/markdown.js`, not by
  `MarkdownManager.parse()`, which would make markup of HTML, a code block the schema lacks and external images.
  `#` and `##` type or import a level 2 heading (PLAN-markdown D2's clamp). "Import Markdown" is in the "/" menu
  and the full-screen toolbar.
- **Caps on paste and import:** what fits goes in, in order, and a note says what was left out (`editor/fit.js`);
  a paste is never refused whole unless nothing fits. A list deeper than three levels brings its items up, a list
  over 200 items continues in another, a table over 50 rows splits with its heading row (PLAN-paste Q4), and
  columns past 12 go.
- **`cli/migrate.php`** (`classes/local/migration.php`): `--dry-run` or `--execute`, `--cmid`, `--courseid`; one
  transaction per row.

S6 as built (2026-10-25):
- **Editor.js is gone**: its 12 vendored files, their `thirdpartylibs.xml` entries and VENDOR.md rows, its three
  orphan strings, the Editor.js outputs of the paste fixtures and their browser harness. The grunt cap is 2, the two
  Tiptap bundles. `document::from_editorjs()` and its tests stay: the read path and `cli/migrate.php` need them.
- **The jsdom harnesses are in the repository**, `tests/js/` (ui, nodes, paste; export-ignored), run by
  `tests/js/run.sh` in `node:22-bookworm` with jsdom in a Docker volume; `run.sh paste --write` regenerates
  `tests/fixtures/paste/expected-pm/`. `tests/fixtures/paste/capture.html` replaces the old harness's capture.
- **Behat for Tiptap**: `edit.feature` (keystrokes, a `## ` heading, an accordion from the "/" menu, saved and read
  on the learner's page), `dragdrop.feature` rewritten for the grip (the pointer hovers, the drag events are
  dispatched), `paste.feature` and its converter step on the Tiptap pipeline, and `render.feature` with one row in
  each stored shape and the flip card's new markup.
- **Checked before the PR**:
  - Behat on a CI host (5.1, PHP 8.3, pgsql) passed 6 scenarios and 97 steps. Its first run failed one: a
    Word paste at the end of a non-empty paragraph merged the heading into it. A block-first paste now lands as
    whole blocks (7e4a32f).
  - `security-diff-read` found three points, each fixed with a test and a gate:
    - a link target could carry the highlight tokens (CA);
    - `cli/migrate.php` could delete the file of an image the conversion dropped (CB);
    - `cli/migrate.php` trusted the row's `contextid` column over the course module's (CC).
  - The sweep of CA–CC and of the migration and pruning gates had every named test red, 14 of 14, on pgsql and
    MariaDB.

## Stages

| Stage | Content | Done when | Status |
|---|---|---|---|
| S0 | Build pipeline (D1): `vendor/tiptap/`, the bundle, VENDOR.md, thirdpartylibs.xml, the grunt cap, the schema dump | The bundle loads as AMD on 4.5, 5.2 and 5.3; ESLint and grunt clean; the dump file is generated | Done |
| S1 | Server model (D2, D4): normalise, caps, files, render through partials, the lockstep test; the read path of D3 with `from_editorjs()` | PHPUnit with hostile input, every v2 shape migrated and rendered, idempotence; the mutation sweep on pgsql and MariaDB with every gate reddening | Done |
| S2 | Editor core in the modal: mount, the held submit and save, image upload and draft area, embeds, our nodes in the editor, `enableContentCheck` | Item 4 on m502 opens converted, is edited and saved, and renders; a v2 document opens and saves | Done |
| S3 | UI (D6): `/` menu, selection menu, handles and grip menu, keyboard move, link popover, image and table controls, strings, dark mode, full screen | Hand pass on m502; keyboard-only pass; axe on the open modal clean | Done |
| S4 | Flip card markup and front image (D5); caps for nested containers | Rendered without script on 4.5 and 5.3; PHPUnit | Done |
| S5 | Paste and Markdown (D7) with the `paste-office` fixtures; `cli/migrate.php` | The fixtures paste into the expected trees (PHPUnit for the converter where it runs server-side, a browser check for the rest); a dry run and a real run on a copy of m502's items | Done |
| S6 | Release gate: Behat rewritten (render, edit, drag through dispatched events), `security-diff-read`, version and CHANGELOG, Editor.js removed | The PR pipeline green on its final head | Done; its Behat and pipeline run on the PR |
| S7 | Manual pass on 4.5, 5.2 and 5.3, light and dark; a real Word and Excel; the Moodle App (render only); a screen reader if available | Owner sign-off | Done (2026-10-26): signed off with no findings; on 4.5 a webp upload is refused until an administrator adds the `webp` file type (`image/webp`), as `document::image_types()` intends |

The spike estimates 12 to 17 agent-days (SPIKE "Effort to parity"). Each stage is a local commit, with
`[skip ci]` on intermediate pushes. One PR carries the whole port, and its final head runs the pipeline.

## Owner answers (2026-10-24)

All five proposals accepted:

1. Release `v0.3-r1` (BETA) from `main` first, after a manual pass on m502. v3 ships as 0.4.0.
2. The migration keeps an image's "stretched" as a `wide` attribute and drops the rest. Dropped:
   - image border and background;
   - quote alignment;
   - table "stretched";
   - list counter type;
   - embed size.
3. The flip card's back holds blocks, with the new markup of D5.
4. Extras in v3:
   - text alignment;
   - subscript and superscript;
   - highlight colours.

   The rest of the template's extras are later.
5. Blocks are inserted through the `/` menu and the `+` handle, with no fixed toolbar except a small one at
   full screen: undo, redo and Markdown import.

## Owner questions, as asked

1. **Release the Editor.js line first?** `main` (2026102313) has Markdown, Office paste and drag and drop, and
   has no release. Proposal: tag `v0.3-r1` (BETA) from it now, after a short manual pass on m502, so sites get
   those three features while the port is built. v3 then ships as 0.4.0.
2. **What the migration may drop** (D3): image border, background and "stretched"; quote alignment; table
   "stretched"; list counter type; embed size. Proposal: keep "stretched" for images as a `wide` attribute,
   and drop the rest, so the theme decides.
3. **The flip card's back:** blocks (a list, an image) or text as today? Proposal: blocks, with the new markup
   of D5.
4. **Extras from the template, on MIT parts.** Proposal for v3: text alignment, subscript and superscript,
   and highlight colours. Later, if wanted: colour, emoji, table of contents, mentions (which need a users
   web service) and math (which needs MathJax).
5. **The `/` menu and the `+` handle as the only insert paths**, with no fixed toolbar, as in the template?
   Proposal: yes, plus a small fixed toolbar at full screen for undo, redo and the Markdown import, because
   a menu that appears on demand is hard to discover for some authors.
