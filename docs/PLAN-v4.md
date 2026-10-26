# local_ivblocks v4 plan: the editor's extras

v4 plans the five extras that PLAN-v3's owner answer 4 left for later:
1. text colour;
2. emoji;
3. a table of contents;
4. mentions of users;
5. maths (TeX, drawn by Moodle's MathJax filter).

It was written on 2026-10-26, on top of `main` 2c32c28 (0.4.0 BETA, release `v0.4-r1`). Nothing is implemented.
The owner answered every question the same day (at the end): mentions are out of v4, so v4 builds four extras,
colour, emoji, the table of contents and maths, and ships them as 0.5.0. S1 to S5 are done on branch
`v4-extras` (2026-10-26); S6, the owner's manual pass, is open.

The rules of v1 to v3 hold:
- Never trust the editor's JSON: normalise on save, and clean or escape again on render.
- `normalise()` is idempotent.
- A node or mark lives in three places that agree: `editor/schema.js`, the allow-list in `document.php`, and the
  renderer (`export_for_template()` plus `node.mustache`). `schema_lockstep_test` holds them together through
  `tests/fixtures/schema.json`.
- The caps are the server's and reach the editor in `data-limits`.
- No editor module imports a core module; what needs Moodle comes in as an option from `fbmain.js`.
- Every visible text comes from `editor_strings::tool_config()`, in en and pt_br together.
- `version.php` is bumped once per release, never in a stage.
- Every guard gets a mutation.

## Evidence

Measured for this plan on 2026-10-26. Each figure names how it was taken.

**Packages** (`npm view @tiptap/<pkg>@3.32.0`, and each installed package's `LICENSE.md`). Every candidate exists at
3.32.0, the bundle's version, which is also the latest 3.x. None is Pro: each `package.json` says MIT, and each npm
tarball carries the repository's MIT `LICENSE.md` ("Copyright (c) 2025, Tiptap GmbH"). The packages' own directories
in `ueberdosis/tiptap` have no licence of their own; the root one applies.

| Package | Licence | Runtime dependencies (licence) | Added to `tiptap.js`, gzip -9 |
|---|---|---|---|
| `@tiptap/extension-text-style` (holds `Color`; `extension-color` re-exports it) | MIT | none | +948 B (TextStyle + Color) |
| `@tiptap/extension-emoji` | MIT | `emoji-regex` 10.6.0 (MIT), `is-emoji-supported` 0.0.5 (MIT); its data is inlined | +68,326 B; +4,658 B with the data stubbed out |
| `@tiptap/extension-mention` | MIT | none; its peers (`@tiptap/suggestion`, core, pm) are in the bundle | +1,595 B |
| `@tiptap/extension-table-of-contents` | MIT | `uuid` 14.0.3 (MIT) | +1,880 B |
| `@tiptap/extension-mathematics` | MIT | peer `katex` 0.16–0.18 (MIT) | +78,010 B, plus KaTeX's CSS (3.5 KB gz) and 20 woff2 fonts (260 KB) |

Baseline: 167,438 B gzipped (esbuild minified, without the UMD head; VENDOR.md's 167,769 includes it). The scripts
were a scratch copy of `vendor/tiptap/`; the recipe was not touched.

What the packages do, read from their sources at 3.32.0:
- **Emoji** stores an `emoji` node with a `name` attribute, not the character. Its data (1,949 emoji, English names
  and shortcodes only) is inlined in `dist/index.js` with no switch to leave it out. 1,908 entries carry a
  `fallbackImage` on `cdn.jsdelivr.net`, drawn as an `<img>` where the browser lacks the glyph.
- **Mathematics** registers `inlineMath` and `blockMath` with one attribute, `latex`. Both import `katex` at the top
  of the module, and their only rendering hook is `katexOptions`: there is no custom renderer.
- **TableOfContents** adds two global attributes to headings, `id` and `data-toc-id`, and an appendTransaction
  plugin writes a `uuidv4()` into each. It walks `doc.descendants`, so headings inside our containers count.
- **Mention** is an inline atom `mention` with `id`, `label` (null unless set) and `mentionSuggestionChar`, built
  on the Suggestion the bundle already has.

**Moodle** (read in the 4.5, 5.2 and 5.3 checkouts):
- `filter_mathjaxloader` is turned on at install in all three (`db/install.php:32`). It loads MathJax 2.7.9 on 4.5
  (`Safe.js` in its default config) and MathJax 4.0.0 / 4.1.3 on 5.2 / 5.3, where `loader.js` forces `ui/safe`.
  Moodle sets no delimiters, so MathJax's own apply: `\( \)` inline, `\[ \]` and `$$ $$` display. The filter acts
  only when the text holds `\(`, `\[` or `$$`, and wraps each formula in `<span class="nolink">`, which keeps
  glossary and activity-name links out of it.
- 4.5 adds the MathJax script to every page whose text went through the filter; 5.2 and 5.3 configure the loader
  there and fetch MathJax on the first typeset. On all three, content inserted later is typeset when its container
  holds a `.filter_mathjaxloader_equation` element and `core_filters/events`'s `notifyFilterContentUpdated()` names
  it. On 4.5 nothing happens when `window.MathJax` is not on the page yet.
- `get_content()` already runs `format_text()` with filters over the whole rendered document
  (`classes/main.php`), so a formula in the page reaches the filter with no change there.
- `core_enrol_search_users` (`enrol/externallib.php`, the same on the three versions) is the closest core model for
  a participant search: it checks `moodle/course:viewparticipants`, takes the group mode from a module context and
  limits a viewer without `moodle/site:accessallgroups` to their own groups under separate groups, returns the
  identity fields of `\core_user\fields::get_identity_fields($context, false)` (empty without
  `moodle/site:viewuseridentity`), and leaves out guests, deleted and unconfirmed users. It keeps suspended
  enrolments.
- `delete_user()` keeps the first and last name, so `fullname()` of a deleted user still prints the real name: a
  render that must not show it has to check `deleted` itself.
- `mod_flexbook`'s restore runs `decode_text()` over `flexbook_items.content` and maps no user ids in it
  (`backup/moodle2/restore_flexbook_stepslib.php`, around line 457). It already remaps outcome ids inside
  `advanced` through `\mod_interactivevideo\local\outcome_mapping::remap_for_restore()`: a precedent for a remap.

## Scope

In v4: four extras (colour, emoji, the table of contents and maths), each optional for the author, none changing a
stored document that does not use it.

Out of v4:
- **Mentions of users** (owner answer 4): later, above all for `editor_tiptap` (D6).
- **Free colours, font families, sizes and background colours** (TextStyleKit's other parts).
- **A searchable emoji catalogue and `:shortcode:` typing** (owner answer 2).
- **A TeX editor with buttons** (Tiny's equation dialogue); the author types TeX.

## Decisions

### D1. Own nodes on MIT core parts, no new package

The bundle does not change. The four extras are our own nodes and marks on `Node`, `Mark` and `Suggestion`, which
the bundle already exports:
- **Colour:** Color would store any CSS colour, and Word's colours would arrive with every paste.
- **Emoji:** the extension costs 68 KB for English-only data, stores a name instead of the character, and draws
  images from a CDN.
- **Table of contents:** the extension writes random ids into every heading, which the server would have to keep,
  validate and make idempotent.
- **Maths:** the extension brings KaTeX: 78 KB, a stylesheet and 20 fonts, for a preview the page's MathJax can give.

What this means for the recipe:
- **`vendor/tiptap/`, `thirdpartylibs.xml` and VENDOR.md:** unchanged, and so are the bundles' sha256 values.
- **Grunt cap:** stays at 2, because no bundle file is added. Our new modules are ordinary `amd/src` files that
  ESLint reads.
- **Names:** maths keeps the extension's node names and attribute (`inlineMath`, `blockMath`, `latex`), so a later
  switch, or a Markdown `$…$` mapping, reads the same documents.

| Extra | Editor code | Bundle (`tiptap.js`, gzip) | Lazy bundle |
|---|---|---|---|
| Colour | `textColor` mark in `schema.js`; menu in `bubble.js` | 0 | no |
| Emoji | `editor/emoji.js`: a grid of characters | 0 | no (under 1 KB of characters) |
| Table of contents | `tableOfContents` node and its view in `nodes.js` | 0 | no |
| Maths | `inlineMath`, `blockMath` and their views; `editor/math.js` popover | 0 | no |

### D2. Text colour: a fixed palette on the theme's tokens

The mark is our own `textColor`, with one attribute, `color`, holding a palette **name**, not a hex value:
- **Editor:** it renders `<span data-iv-color="red" class="local-ivblocks-color-red">` and parses only
  `span[data-iv-color]`, so a Word or web paste brings no colour in. The editor draws it with the page's own
  classes, so dark mode in the editor is the page's.
- **Server:** `document::TEXT_COLOURS`, a list of names, beside `HIGHLIGHT_COLOURS`. `marks()` keeps a `textColor`
  whose name is listed and drops the mark otherwise: a colour mark without a colour means nothing. `MARK_ATTRS`
  gets `'textColor' => ['color']` in the editor's mark order (after `highlight` in `schema.js`); the lockstep test
  holds the order.
- **Render:** what the purifier keeps of a `span` does not matter, because the render does what it does for the
  highlight and passes the colour as private-use tokens (`U+E000 color-<name> U+E001` … `U+E000 /color U+E001`), expanded after
  `clean_text()`. The class comes from the list, never from the stored string, and no `style` attribute is built.
- **Contrast** (WCAG, Boost's 4.5 defaults on white, computed for this plan):

  | Colour | Token | On white | On the highlights | Dark mode (tint 40 % on `#212529`) |
  |---|---|---|---|---|
  | blue | `--bs-primary` | 5.36 | 4.01–4.84 | 6.03 |
  | red | `--bs-danger` | 5.29 | 3.96–4.77 | 5.63 |
  | green | `--bs-success` | 5.27 | 3.95–4.76 | 6.23 |
  | grey | `--bs-secondary-color` | 4.83 (gray-600) | 3.61–4.36 | 6.67 |
  | orange (`--bs-warning`) | | 1.95 | | rejected |
  | purple | `--bs-purple` | 8.51 | 6.37–7.68 | 5.01 with a literal tint, since no `-text-emphasis` token exists: not kept (owner answer 1) |

  - Each colour is a plugin token read through a fallback chain, e.g.
    `--local-ivblocks-color-red: var(--bs-danger, var(--danger, #ca3120))`.
  - Under `:root[data-bs-theme="dark"]` it moves to the colour's `-text-emphasis` token, because the base colours
    are about 2.9:1 on the dark body.
  - Inside a highlight, in either nesting, the text takes the `-text-emphasis` shade, because the subtle fills drop
    the base colours under 4.5:1. That is the fleet's pairing rule ("every fill declares its text") applied to the
    two marks.
  - 4.5 has no dark mode and no `-text-emphasis` tokens; the fallbacks are its values.
- **UI:** a "Text colour" menu button in the selection toolbar, built like the highlight menu: the palette, then
  "Default colour". The labels reuse `colour_name()`. Colour never carries meaning on its own; the README says so
  to authors.

### D3. Emoji: Unicode text and a small picker

An emoji is text. No schema change, nothing in the allow-list, nothing in the renderer:
- `clean_stored()` already keeps four-byte characters, zero-width joiners and variation selectors. A test pins a
  round trip of a ZWJ sequence through save and render on pgsql and MariaDB, and through an `ivTitle`.
- **Insert:** an "Emoji" item in the "/" menu, and a button in the full-screen toolbar.
  - Each opens a popover grid of a fixed set of about 80 characters, in groups useful in teaching: faces, hands,
    marks (✅ ❌ ⚠️ ❓), objects (💡 📌 📎 🔍 📚), arrows and stars.
  - Each button's text is the character, which screen readers name in the reader's own language, so no names ship
    and pt_br needs nothing. The grid gets roving tabindex and arrow keys, like the other menus.
- **The OS picker** (Win+. or Ctrl+Cmd+Space) works in the editor already; the help text names it.

### D4. Table of contents: a node the server fills

`tableOfContents` is an atom with no attributes, built by the server at render and by the editor's node view while
editing. Nothing about headings is stored:
- **Placement:** the document's top level only, at most one. `doc` becomes `(block | container | toc)+` with a
  `toc` group of one node. `normalise()` keeps the first and drops later ones, and drops one found anywhere else.
  The lockstep test's assertion on `doc` changes with it. `data-limits` carries `toc: 1` for `limits.js`.
- **Entries:** the headings (H2–H4) visible on load, as a nested list: at the top level and in a callout, a quote,
  a list item or a cell. Headings inside an accordion, a reveal or a flip card are left out (owner answer 3): they
  sit in a closed `details`, and whether a browser opens one on a fragment link varies. A heading with no text
  keeps its number and gets no entry. (As built in S3: the first draft named only the top level and callouts.)
- **Anchors:** derived at render, `ivb-<item id>-h<n>`, where `n` counts the document's headings in order, all of
  them. They are written only when the document has a table of contents, so other pages do not change. The item id
  keeps them unique when several interactions share a flexbook page.
  - Idempotence holds by construction, since nothing new is stored.
  - An anchor moves when a heading is added before it. The table's own links never break, because both are
    rendered from the same document on each view. Only a link copied out of the page would land on another heading
    after such an edit. Such a link probably does nothing anyway: the flexbook page loads the item's content by
    fragment after the page loads (`mod_flexbook/amd/src/type/base.js:1057`), when the browser has already looked
    for the target. S3 checks this on the three versions; stored heading ids would buy nothing until it works.
  - `scroll-margin-top` keeps the target clear of a fixed navbar.
- **Render:** `<nav class="local-ivblocks-toc" aria-label="…">` with an ordered list of links whose text is the
  heading's text without marks, escaped by the template. An empty document's table renders nothing.
- **Editor:** the node view draws the same list from `editor.state.doc` on each update and is not editable. A click
  scrolls the editor to the heading.

### D5. Maths: TeX in the document, MathJax on the page

- **Nodes.**
  - `inlineMath` (inline atom, no marks) and `blockMath` (block atom), each with `latex`.
  - Neither may sit in an `ivTitle`. `blockMath` joins `BLOCK_TYPES`, so it may sit in bodies, cells, items and
    quotes.
  - `inline()` gains a branch for `inlineMath` beside `text` and `hardBreak`. The schema sets `marks: ''` on it,
    and the lockstep test asserts it.
- **Normalise.** `latex` is plain text through `clean_stored()`, trimmed, at most `MATH_MAX` characters (proposed
  2,000, passed in `data-limits`), and a node with empty TeX is dropped. TeX is then read token by token:
  - a backslash starts a control word (`\name`) or a control symbol (`\(`, `\\`, `\$`);
  - every other character is one token.

  The scan drops the control symbols `\(`, `\)`, `\[` and `\]` and any bare `$`. They are never valid inside a
  formula, and left in, they would end the delimiters the render writes around it. `\\(` is a line break and a
  parenthesis and stays.

  It also drops the control words that reach outside the formula: `\href`, `\url`, `\class`, `\cssId`, `\style`,
  `\html`, `\data`, `\unicode` and `\require`. MathJax's safe mode already filters them, but a site's
  `mathjaxconfig` can turn it off on 4.5.

  The scan only removes tokens, so a second pass finds nothing more: idempotent.
- **Render.**
  - Inline: tokens around `\( latex \)`, with the TeX escaped by `inline_html()`, expanded after `clean_text()`
    into `<span class="local-ivblocks-math nolink">`.
  - Block: `<div class="local-ivblocks-math-block nolink">\[ {{latex}} \]</div>` from the template.
  - The spaces inside the delimiters keep a trailing backslash from escaping them. The filter does the rest in
    `format_text()`, as today.
  - With the filter off in a course or on the site, the reader sees the TeX between its delimiters. The README
    says so.
  - No library is added to the learner's page.
- **Editor preview.**
  - `fbmain.js` passes a `typesetMath(element)` option. It wraps the element in
    `.filter_mathjaxloader_equation` and calls `notifyFilterContentUpdated()`, so the node view shows the formula
    when the page's MathJax is there.
  - Otherwise it shows the TeX source in a monospace chip with a "not previewed" title: 4.5 before MathJax loaded,
    or the filter off.
  - Editing opens a popover with a text area and the live preview, with a debounce.
  - No new web service. `tiny_equation_filter` would give a server preview, but it belongs to another plugin.
- **Alerts for the teacher** (owner answer 5). The server tells the editor what the learner will see:
  `editor_strings::tool_config()` carries `math.filter`, true when `filter_mathjaxloader` is active in the
  activity's context (`filter_get_active_in_context()` holds `mathjaxloader`; it resolves the site, category and
  course settings).
  - **Always:** the formula popover says, under the TeX field, that formulas are drawn by Moodle's MathJax filter
    on the learner's page, and that the preview may be missing while editing.
  - **When the filter is off:**
    - the first formula inserted while the editor is open raises a `core/toast` warning (the modal hides the page's
      notification area) saying that learners will see the TeX source;
    - the popover shows the same warning in an `alert-warning`, with a link to the activity's filter settings
      (`filter/manage.php?contextid=`) when the teacher holds `moodle/filter:manage` there;
    - each formula in the editor carries a warning outline and the same text as its title.
  - **When the preview cannot run** (4.5 before MathJax loaded): the chip's "not previewed" title says the page
    will draw it; this is not a warning.
  - The flag is read when the form opens, so a filter switched on meanwhile shows after the next open.
- **Typing.** `$…$` followed by a space makes an `inlineMath`, and `$$` on an empty line a `blockMath`. Both are
  input rules. Markdown import maps `$…$` the same way, an addition to `editor/markdown.js`.

### D6. Mentions: deferred

Out of v4 by the owner's answer 4: mentions wait for a later version, and above all for `editor_tiptap`, Tiptap as
the editor of every Moodle text field (PLAN-v3, "Out of v3"). What this plan found stays as the starting point:
- `@tiptap/extension-mention` 3.32.0 is MIT and adds about 1.6 KB gzipped; it stores `id`, and a `label` only when
  one is set.
- `core_enrol_search_users` is the model for the search: `moodle/course:viewparticipants`, the module's group
  mode, identity fields through `get_identity_fields($context, false)`.
- Storing user ids makes the plugin a personal-data plugin: metadata, request and userlist providers, found by a
  `sql_like()` on the spelling `encode()` writes.
- `mod_flexbook`'s restore maps no user id inside `content`, so a restore to another site needs a remap hook in
  `mod_flexbook` first; `fullname()` of a deleted user still prints the name, so a render checks `deleted` itself.

### D7. The interface

| Extra | "/" menu (`commands.js` SLASH_ITEMS) | Selection toolbar | Other | New strings (en + pt_br) |
|---|---|---|---|---|
| Colour | | "Text colour" menu: palette, "Default colour" | | `ed_textcolour`, `ed_textcolournone` |
| Emoji | `emoji`, keys "emoji smiley icon" | | full-screen toolbar button; grid popover | `ed_toolemoji`, `ed_emojigrid`, `ed_emojihelp` |
| Table of contents | `toc`, keys "toc contents summary index" | | | `ed_tooltoc`, `ed_tocempty`, `toclabel` (the learner's nav label) |
| Maths | `math` (block), keys "math formula equation tex latex" | "Formula" turns the selection into `inlineMath` | popover: TeX field, preview, "not previewed", the filter notes | `ed_toolmath`, `ed_mathinline`, `ed_mathtex`, `ed_mathpreview`, `ed_mathnopreview`, `ed_mathtoolong`, `ed_mathhelp`, `ed_mathfilteroff`, `ed_mathfiltersettings` |

All of them go into `editor_strings::tool_config()` under the existing sections, with `editor_strings_test`
extended. The emoji grid and the TeX popover close on their own Escape (`escapeGuard()`).

### D8. Mutation gates

Each line breaks one guard in `mutations/gates.conf`, and the sweep runs on pgsql and MariaDB before the commit that
adds the gates, as v3 did.

| Extra | Gates |
|---|---|
| Colour | any colour name kept; the class built from the stored string instead of the list; the colour token survives `clean_stored()` |
| Emoji | a four-byte character stripped by `clean_stored()` (a test, guarding a regression of the cleaner) |
| Table of contents | a second table kept; a table kept inside an `ivBody`; the anchor without the item id; a heading inside an accordion listed |
| Maths | `latex` uncapped; a delimiter control symbol kept; the naive replace that breaks `\\(`; `\href` kept; the TeX not escaped on render; the `nolink` class missing; `math.filter` true whatever the context's filters (the alert never shows) |

## Stages

Each stage is a local commit on the release branch, with `[skip ci]` on intermediate pushes. Each "done when" includes:
- PHPUnit on the stage's tests (`mdl phpunit`);
- `tests/js/run.sh`;
- `schema.mjs --check` after a re-dump;
- the stage's gates in a sweep on both databases.

| Stage | Content | Done when |
|---|---|---|
| S1 | Text colour (D2): mark, palette, tokens and the dark and highlight pairs, menu, strings | The lockstep test passes with `textColor`. A Word paste brings no colour. Contrast is measured on m405, m502 and m503 light and dark, on white and on each highlight, at 4.5:1 or more. The colour gates go red. |
| S2 | Emoji (D3): picker, menu item, help text, round-trip tests | A ZWJ sequence survives save and render on pgsql and MariaDB. The grid works by keyboard alone. |
| S3 | Table of contents (D4): node, `doc` content, normalise rules, render, node view, limit | Render tests cover several items on one page with unique anchors, and the four gates go red. A click in the editor and on the page reaches the heading on 4.5, 5.2 and 5.3: this half moves to S5's Behat scenario and S6's manual pass, since no browser here is logged in. |
| S4 | Maths (D5): nodes, TeX scan, render, preview option, the teacher's alerts, input rules, Markdown mapping | Hostile TeX fixtures (delimiters, `\href`, `<script>`, 10 KB) normalise idempotently. A formula renders through the filter on the three versions, and the source shows with the filter off. With the filter off in a course, the toast, the popover warning and the outline show; with it on, only the help line. The preview works on 5.2 and 5.3; on 4.5 it works or falls back as described. The gates go red. |
| S5 | Release gate: Behat (one scenario per extra, through the real editor), version and CHANGELOG, `amd/build` | The PR pipeline is green on its final head, with every job done. |
| S6 | Manual pass on 4.5, 5.2 and 5.3, light and dark; a screen reader on the grid, the table of contents and the formula popover; the Moodle App (render, anchors, formulas) | Owner sign-off |

Estimate: S1 1 day, S2 1, S3 1.5, S4 2.5, S5 1. No stage adds a web service, a capability or personal data, so
`security-diff-read` covers the TeX scan and the colour tokens, and no MDL Shield review is planned.

Subagents follow fleet rule 6:
- `fleet-implementer` for S4;
- `fleet-fixer` for S1–S3 with this plan as the recipe;
- `fleet-checker` for lang lockstep and the sweep logs.

The matrix, the sweeps and Behat run in the main session.

## Owner answers (2026-10-26)

Asked in two rounds the same day; the first round answered 3 to 5, the second accepted every proposal left.

1. **Text colour:** a fixed palette of four names, blue, red, green and grey, each on the theme's token with a
   fallback and its `-text-emphasis` shade in dark mode and inside a highlight (D2). No free colour, no orange
   (1.95:1), no purple (no dark token).
2. **Emoji:** Unicode text and a picker of about 80 characters without names (D3). Not Tiptap's Emoji extension. A
   searchable catalogue and `:shortcode:` typing are for later.
3. **Table of contents:** built by the server at render, one per document at the top level (D4).
   - Headings hidden in an accordion, a reveal or a flip card are not listed.
   - Anchors are derived from the item id and the heading's place and never stored. The owner asked what changes in
     navigation when they move; D4 answers it: only a link copied out of the page, which the fragment load probably
     defeats anyway. S3 checks whether an outside link reaches a heading at all; stored ids are reconsidered only
     if it does and the owner wants such links.
4. **Mentions:** not in this version. They are for later, above all for `editor_tiptap` (D6).
5. **Maths:** accepted with its limits (the source shows with the filter off; on 4.5 the preview needs MathJax on
   the page). The teacher is alerted when TeX will not be drawn, as D5's "Alerts for the teacher" describes: a help
   line always; with the filter off in the activity, a toast at the first formula, a warning in the popover with a
   link to the filter settings for a teacher who may change them, and an outline on each formula.
6. **Release:** with mentions out, one release, 0.5.0, carries the four extras.

## Owner questions, as asked

1. **Text colour: a palette or any colour?** Proposal: four names on the theme's tokens, `-text-emphasis` in dark
   mode and inside a highlight; no free colour, which would need a sanitised `style` attribute and could not follow
   dark mode; orange fails contrast; purple passes but has no dark token: add it?
2. **Emoji: Unicode or a picker?** Proposal: Unicode text and a small picker without names, not Tiptap's Emoji
   extension (68 KB gzipped, English names only, images from a CDN).
3. **Table of contents: built by the server or kept by the editor?** Proposal: built by the server, anchors derived,
   never stored; one per document; headings in closed containers left out. Sub-questions: should anchors survive
   inserting a heading above, and should hidden headings be listed?
4. **Mentions:** who may be mentioned, which capabilities, what is stored, what the learner sees, restore, privacy
   and notifications, each with a proposal (the deferred design of D6).
5. **Maths:** TeX stored, drawn by `filter_mathjaxloader`, previewed through the filter's event, scanned on save;
   accept that the source shows with the filter off and that 4.5 previews only once MathJax is on the page?
6. **Releases:** 0.5.0 with four extras and 0.6.0 with mentions, or one release?
