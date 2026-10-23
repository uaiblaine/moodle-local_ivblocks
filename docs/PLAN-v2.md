# local_ivblocks v2 plan

v2 adds three interactive blocks that store no learner state (accordion, reveal, flip card) and lets
authors insert images from Moodle's file picker. Written 2026-10-23 on top of v1.1 (`main` c303c5c);
nothing in it is implemented yet. The v1 plan (`docs/PLAN-v1.md`) and its rules still hold: every block
is normalised on save and cleaned again on render, a tool exists in three places that must agree
(`fbmain.js`, `document::normalise_data()`, `export_for_template()` plus the template), and every guard
gets a mutation.

## Status

- **Pre (fleet catch-up)**: done, 11258ce. The readiness template did not skip declared third-party code;
  our copy does, and the template fix is proposed as its own task in moodle-dev.
- **S0 (file picker spike)**: done on m502 (5.2). The launcher tool opens core's picker over the flexbook
  modal (seven repositories, images only, `FILE_INTERNAL`); a picked file lands in the form's draft area,
  the launcher becomes an image block, and the save stores `@@PLUGINFILE@@/<name>` with the file in the
  item's area. Findings:
  - **The picker's templates were lost.** `initialise_filepicker()` queues `M.core_filepicker.set_templates()`
    through `$PAGE->requires`, and that call runs when the form arrives, before `core_filepicker` is loaded,
    so `show()` failed in `render()`. The templates now travel in the options and `fbmain.js` registers
    them after `Y.use('core_filepicker')`.
  - **Focus after the pick lands on a neighbouring block**, not the new image. Cosmetic; S3 moves it.
  - The 404 in the console is Tiny's `help/js/i18n/keynav/pt.js` (the flexbook form carries a Tiny editor),
    not ours.
  - Not run on 4.5 or 5.3: the plugin is mounted on m502 only. `editor_tiny/utils.js` opens the picker the
    same way on 4.5 and 5.3, so the risk left is styling, which S6 checks.
- **S1 (document model, render, learner CSS)**: done. `accordion`, `reveal` and `flipcard` are normalised
  in `document::normalise_data()`, run-limited in `normalise()` (`GROUP_LIMITS`, counted over the kept
  blocks) and grouped in `export_for_template()`. Departures from the plan:
  - **A flip card keeps both faces inside its `<summary>`**, not the back after it: the summary is the only
    part of a `<details>` that toggles it, so with the back outside it a learner could not turn the card
    back by clicking it. The face turned away is `visibility: hidden`, which also keeps it out of the
    button's accessible name.
  - The exclusive group name is `local-ivblocks-<item id>-<group number>`: unique per group within a
    document and across the interactions of one page.
  - Several open panels stored in an exclusive group need no rule of ours: the browser keeps the first
    and closes the others as it inserts them (measured in Chrome 152).
  - The reveal label is capped at 100 characters (`REVEAL_LABEL_MAX`).
- **S2 (editor tools)**: done, checked in the browser on m502 (5.2). `amd/src/tools/accordion.js`,
  `reveal.js` and `flipcard.js` share `fields.js` (an inline-text field where Enter inserts a `<br>`, and
  a one-line input). Panels, a reveal and a card were created, edited and saved; the stored row and the
  learner's page were read back. Departures and findings:
  - **Toolbox titles come from the tool config**, not from the `toolNames` dictionary (D7):
    `editor_strings_test` requires every dictionary source string to exist in the vendored builds, and
    our tools' titles do not.
  - **The reveal label is sent and stored escaped.** Editor.js runs every saved field through its HTML
    sanitizer, which dropped `<ok>` from a typed label, so the tool escapes the text before saving. The
    server first stored it as plain text, and the page then lost the `<ok>`: `export_for_template()`
    normalises the stored row again, and `strip_tags()` ate it on that second pass. Stored escaped, the
    normalisation is idempotent; the template escapes the decoded text once. The render test now renders
    the stored (normalised) form, which is what reddens that mutation.
  - The "one panel open at a time" tune writes the run of consecutive panels, and a panel added right
    after another copies its value, so the tune shows the group's state on every panel.
  - Editor.js truncates long tune titles in its popover (pt_br shows "Aberto ao carregar a ...").
  - Enter in the label input does nothing (it would submit the modal form); Tab moves between a
    block's fields.
- **S3 (file picker tool)**: done. `fbform_test::test_file_picker_options` pins `FILE_INTERNAL`, the five
  image extensions (no SVG), the module context, the templates and that every offered repository can
  return a copy; four mutations (AO-AR). Checked on m502: a recent file picked, the focus on the new
  image's caption, the file in the item's area after the save. The focus problem had three causes:
  - **The picker is created once per client id** and keeps the focus target of its first show; on close it
    focuses that element, the launcher's button, which the image has replaced. The target is now the
    editor's holder.
  - **Core's focus lock** (`core/local/aria/focuslock`) still holds focus inside the picker when the
    callback runs, so `focus()` and `caret.setToBlock()` on the new caption do nothing. The launcher retries
    on the next frames until the caption holds the focus (about a second at most).
  - **Editor.js adds an empty paragraph after a toolbox block without inputs**, and the launcher is one;
    that paragraph stays after the image and was where focus landed. It is never saved (an empty
    paragraph is dropped), so it is left alone.
  - A picked file whose name is already in the draft area opens core's "overwrite or rename" dialog, which
    works unchanged.
  - **Moodle 4.5 has no webp file type** (5.1 added it): the picker leaves webp out there, and a webp
    uploaded through the Image tool was stored as `document/unknown`, so the save dropped its block without
    a word. Fixed after S3: `document::image_types()` keeps the `IMAGE_MIMETYPES` core's file types know (a
    webp type an administrator adds on 4.5 counts); the Image tool offers only those, the picker filters by
    them, and an upload of any other type (a paste or a drop brings any image) is refused with a toast
    naming the types the site keeps. Upload errors now show as core toasts, which sit above the modal; the
    page's notification area is behind it. Checked on m502 with a pasted BMP (no request was sent).
- **S4 (Behat)**: done. `render.feature` gains a scenario in which a student opens a panel, opens the
  second panel of the same exclusive accordion (the first closes), reveals an answer through the default
  button label and turns a card (its back shows, its front hides). Each "should not see" follows a step
  where the same text was hidden or shown the other way, so it proves the change. `mdl ci --behat
  --keep-logs` on 4.5 and 5.3: 2 scenarios, 32 steps, all passed, counted from the log.
- **S5 (release gate)**: version 2026102306, release `0.2.0-dev`, still ALPHA until S6. The
  `security-diff-read` pass over `c303c5c...HEAD` found one gap: `FILE_INTERNAL` and the accepted types are
  options the browser sends to `repository_ajax.php`, so a crafted request can bring a reference to a
  repository file into the draft area, and the save checked only the mimetype. `document::is_own_image()`
  now refuses an external file, so the block drops and `prune_files()` deletes the reference
  (`test_image_reference_is_refused`, mutation AU). Passing `return_types` to the save as well would be a
  second guard no test can tell apart, so it is not added. The reveal label's escaping and every triple
  stash were read as symmetric and cleaned.
  `mdl ci --matrix --behat --keep-logs` on the final code: all 15 legs passed (4.5 to 5.3, pgsql and
  MariaDB), 59 tests and 2 scenarios in each leg log, no `: FAILED`; mutation spec 47 gates, every one red
  on pgsql and on MariaDB. Left for S6: the manual pass on 4.5 and 5.3 and in dark mode, and the Moodle App.
- **S6 (manual pass)**: done on m502 (5.2, light and dark), m405 (4.5) and m503 (5.3); the plugin is now
  mounted on all three (`plugins.conf`). Learner page through `embed.php` and the editor through
  "Add > Block editor" on each.
  - **5.2 dark mode** (the theme's `data-bs-theme="dark"`; the theme ignores the system preference):
    panels, the answer, the cards and the editor fields all declare their own text and background, and
    read well. An image with a transparent background and dark lines (a signature) vanishes on the dark
    page; the image block's "With background" option is the author's remedy.
  - **4.5**: the render matches 5.2 (exclusive accordion, button-styled reveal, two cards in a row with
    `gap`). The editor was stuck at its 20rem minimum: on 4.5 a static form element is a flex item of
    `.felement`, so it shrank to its content. Fixed with
    `.felement > .form-control-static:has(> .local-ivblocks-editor) { flex: 1 1 100% }`. The editor then
    created and saved an accordion and a reveal (default label "Show answer"), the image types it was
    handed were GIF, JPEG and PNG (no webp), and the file picker opened with the site's seven repositories.
  - **5.3** (theme_dimensions): the render matched after the theme served the new sheet (the first load
    after a purge serves the previous one). On a narrow screen the toolbox is Editor.js's bottom sheet,
    and a flip card's faces stack. A card was created and saved, and the file picker opened; a launcher
    left without a pick was dropped at save.
  - Seen, not changed: on 4.5 the quote's text sits indented from its bar (the theme's `blockquote`
    margin); a seeded item created with the flexbook generator (`advanced` null) did not show in the
    authoring list until the list cache was rebuilt.
  - **Not done: the Moodle App.** No app container was running, and signing in to the app needs the
    owner's password.

## Scope

In v2:

- **Accordion**: titled panels that open and close; consecutive panels form one accordion.
- **Reveal**: a prompt, a button and a hidden answer the learner shows on demand.
- **Flip card**: a card with a front and a back; consecutive cards form a grid.
- **Images from Moodle**: a toolbox entry that opens Moodle's file picker (upload, private files, server
  files, recent files and whatever repositories the site enables) and inserts the chosen image as a
  normal image block.

Out of v2, each with its reason:

- **Anything that records what a learner opened, flipped or answered**: that is learner state, which
  brings a table or `flexbook_log` rows, a privacy provider with real data, backup of user data and
  completion rules. Completion stays "none", "manual" or "on view".
- **Images, lists, tables or embeds inside a panel, an answer or a card**: see D2.
- **Quizzes and graded blocks**: flexbook already has question types; they need the server-graded item
  contract (`docs/server-graded-items.md` in mod_flexbook).

## Decisions

### D1. Our own tools, not community ones

The community tools solve the accordion two ways, both with a different storage model from v1's:

| Tool | Version | Licence | Model |
|---|---|---|---|
| `editorjs-collapsible-block` | 1.0.1 (2025-09) | MIT | a block "owns the next N blocks" (`blockCount`) |
| `editorjs-toggle-block` | 0.3.16 (2024-04) | MIT | children tied to the toggle by uuid; adds its own keyboard model (Tab/Shift+Tab) and a uuid dependency |
| `editorjs-spoiler` | 1.1.0 (2024-11) | MIT | a titled block holding a whole Editor.js document of its own (`content` is nested saved data) |

There is no flip card tool. Our own tools are small (a render, a save, a validate and a toolbox entry each, the
Editor.js tool API), use the editor's own inline toolbar and translations, add no library and no grunt
cap, and their data is exactly what `document::normalise()` validates.

Decision: three tools of our own in `amd/src/tools/`, one ES module each.

### D2. Text inside, not blocks inside

Editor.js 2.x stores a flat list of blocks and has no API for a block inside a block; both community
tools fake nesting on top of the flat list, and every move, delete or paste can break the grouping. v2
keeps every field of the new blocks to **inline text with line breaks** (bold, italic, underline,
highlight, inline code, link), cleaned by `document::clean_inline()` like every other text.

Considered for a later version, both of which would allow any block in a panel:

- **A nested document per block** (the spoiler's model): the panel's body is a saved Editor.js document,
  edited by an editor instance inside the block. The server side is the easy half, since
  `document::normalise()` and the render can recurse with a depth limit. The cost is in the browser: one
  more editor instance per panel, the image uploader and translations wired into each, and toolbars
  nested inside toolbars.
- **"Owns the next N blocks"**: the render groups the N blocks after each panel, and `normalise()`
  clamps N to the blocks that exist. The grouping then depends on order and count, and an author moving
  one block silently moves it in or out of a panel.

If authors ask for rich panels after v2, the nested document is the better of the two: its structure is
explicit in the data rather than inferred from order.

### D3. Consecutive blocks form a group, decided on the server

There is one block per panel and one block per card. `export_for_template()` groups consecutive
`accordion` blocks into one accordion and consecutive `flipcard` blocks into one grid. Authors add,
reorder and delete panels with the editor's own controls (plus button, move up and down, delete), with
no list editing inside a tool. A delimiter, or any other block, between two panels starts a new group.

### D4. The learner's page needs no JavaScript: `<details>` and `<summary>`

All three blocks render as native disclosure elements. The browser opens and closes them; keyboard,
screen readers, find-in-page, printing and the Moodle App web view all work with no script, and none of
Bootstrap's collapse component (whose data attributes differ between 4.5 and 5.x) is involved.

- Accordion panel: `<details class="local-ivblocks-panel"><summary>title</summary>body</details>`. An
  accordion where one panel open closes the others uses `<details name="...">`, a per-group name built
  on the server. Browsers without exclusive groups simply allow several open panels.
- Reveal: the prompt as a paragraph, then `<details><summary>button label</summary>answer</details>`,
  with the summary styled as a button.
- Flip card: `<details class="local-ivblocks-flipcard"><summary>front</summary>back</details>`, with a
  CSS turn on `[open]` that `prefers-reduced-motion` replaces with an instant swap. The grid is
  `flex: 1 1 45%` with a rem `min-width` (fleet CSS rule), so a narrow screen shows one card per row.

`format_text()` still runs over the whole render, so filters (MathJax, glossary) work inside panels.

### D5. Stored data and limits

| Block | Stored data | Limits |
|---|---|---|
| `accordion` | `title`, `body`, `open` (starts open), `exclusive` (one panel open at a time) | 30 consecutive panels per group |
| `reveal` | `prompt`, `label` (plain text, default from a lang string), `body` | |
| `flipcard` | `front`, `back` | 24 consecutive cards per group |

`exclusive` is an option per accordion, off by default, and the group takes it from its **first**
panel: each panel is its own block, so a setting of the whole accordion has to live on one of them. The
editor shows it as a block tune ("One panel open at a time") on every panel and writes the change to
every panel of the group, so moving panels never splits the setting; the server still reads only the
first panel's value.

`label` is plain text (escaped, never markup), because it becomes a button. It starts as the lang
string "Show answer" ("Mostrar resposta") and the author may change it per block; an empty label falls
back to that string at render. Every other field is inline
HTML cleaned on render. An empty title, front, back or answer drops the block, like an empty quote in v1.
A group limit drops the panels beyond it, the way the table limit drops rows.

### D6. Images from Moodle: a launcher tool that becomes an image block

The Image tool's own "Select an image" button opens the browser's file dialog, and its build offers no
hook to replace that. v2 adds one more toolbox entry, "Image from Moodle files", whose tool does one
thing when it is created:

1. It opens core's file picker with the options the form prepared: `initialise_filepicker()` with
   `accepted_types` the four image types, `return_types` `FILE_INTERNAL` only, `itemid` the form's
   blocks draft area and the module context. That is the same call `lib/form/editor.php` makes for
   Tiny, and `initialise_filepicker()` registers the picker's templates through `$PAGE->requires`,
   which the dynamic form's fragment carries to the modal.
2. In the browser, `Y.use('core_filepicker', ...)` then `M.core_filepicker.show(Y, options)`, as
   `editor_tiny/utils.js` `displayFilepicker()` does (identical on 4.5 and 5.3); core declares the
   `core_filepicker` module on every page (`page_requirements_manager`).
3. The picker copies the chosen file into the draft area and returns its draft URL. The tool then
   replaces itself with an `image` block holding that URL: `api.blocks.insert('image', {file: {url}},
   {}, index, true, true)`. The bundled build's signature is `insert(type, data, config, index,
   needToFocus, replace, id)`. Cancelling the picker deletes the launcher block.

The picker offers every repository the site enables, filtered to images by `accepted_types`, as Tiny's
image dialogue does: the administrator decides what appears, in one place for both editors.

Nothing changes on the server: the image is an ordinary image block, and the save moves it into the
item's area, checks its type and prunes. `FILE_INTERNAL` keeps out references and external links, which
the own-file check would drop anyway.

**This is the riskiest part of v2** (a YUI dialogue opened over a Bootstrap modal, focus handling
between the two, z-index, and the picker's templates arriving through a fragment), so it is spiked first.

### D7. Strings

The new tools are ours, so they take their interface text from their own config, filled from lang
strings by `editor_strings::tool_config()`. The toolbox names go through the existing `toolNames`
section of the dictionary. About 20 strings, en and pt_br in lockstep.

### D8. Editor-side look

The tools draw a simple editable version of each block (a title field over a body field; a prompt, a
label and an answer; a front and a back side by side), styled under `.local-ivblocks-editor` with the
same tokens as the learner render, so authors see the structure without the interaction.

## Stages

| Stage | Content | Done when |
|---|---|---|
| Pre | Fleet catch-up from the rules added after v1: `LICENSE` beside `COPYING.txt`, `/lang/pt_br export-ignore`, `tests/marketplace_readiness_test.php` from `moodle-dev/templates/tests/` | the readiness test green on 4.5 and 5.3; the release zip holds no `lang/pt_br` |
| S0 | File picker spike on m502: launcher tool, picker over the modal, insert-and-replace | a picked image saves like an uploaded one on m502; focus returns to the editor; the same on 4.5 and 5.3, or a stated gap |
| S1 | Document model for the three blocks, grouping, limits; templates and learner CSS | PHPUnit per block with hostile inputs; mutation of every guard, pgsql and MariaDB |
| S2 | The three editor tools, editor CSS, strings | blocks created, edited, moved and deleted in the browser on m502; pt_br toolbox |
| S3 | The file picker tool, from the spike | picker tool PHPUnit (the form's options) and a browser check |
| S4 | Behat: a student opens a panel, shows an answer and turns a card | the scenario green on 4.5 and 5.3 |
| S5 | Release gate | `mdl ci --matrix --behat`; `security-diff-read`; version bump and CHANGELOG |
| S6 | Manual pass | m502 light and dark; 4.5 and 5.3 if the stacks are free; the Moodle App if available |

## Tests

- `document_test`: each block's fields, an empty required field drops it, `label` escaped not cleaned,
  group limits, grouping across a delimiter, the exclusive group name unique per group and per document.
- Render tests: `<details>` and `<summary>` structure, `name` only on exclusive groups, `open` only
  where stored.
- `editor_strings_test`: the new strings in both packs (the vendored-build check does not apply to our
  own tools).
- `fbform_test`: the form's file picker options (`FILE_INTERNAL` only, the four image types, the blocks
  draft item and the module context).
- `bootstrap_compat_test` already scans the new templates.
- Behat: `render.feature` gains panels, a reveal and cards, and clicks each summary.
- Mutation spec: grouping, limits, the drop rules, the `label` escaping, the exclusive name, the file
  picker's `return_types`.

## Owner decisions (2026-10-23)

1. Exclusive accordions: **an option per accordion**, off by default (D5).
2. Flip card: **text only in v2**; an image on the front is a later version.
3. Reveal button: **a default label the author may change** per block (D5).
4. File picker: **every repository the site enables**, filtered to images (D6).
