# Drag-and-drop reordering of blocks: plan

Authors move a block today only through the "Move up" and "Move down" tunes, one step per click. This plan
adds moving a block with the mouse (or a finger) by its toolbar handle "⋮⋮". It was written on 2026-10-23
on top of the full-screen editor (branch `editor-fullscreen`, 13cd033), because the full-screen switch is
part of what must keep working; the owner agreed to it the same day (answers at the end).

## What was surveyed

Facts from a reading of the vendored Editor.js 2.31.7 (`amd/src/libraries/editorjs.js`), the npm
registry and GitHub on 2026-10-23, and one check in the browser on m502 (flexbook cmid 465, item 4).

### Editor.js 2.31.7 itself: no block dragging to enable

- The "⋮⋮" handle is the block-tunes toggler (`.ce-toolbar__settings-btn`). Its only behaviour is a
  `mousedown` listener (capture, `stopPropagation()`) that opens the tunes popover of the hovered block.
  It has no `draggable` attribute, and nothing in the build sets one. Its tooltip is "Click to tune"
  plus the shortcut; the dictionary still carries "or drag to move" (our `ed_ordragtomove`), which no
  code reads.
- The `DragNDrop` module handles only content dropped onto the editor: on `drop` (capture, on the
  holder) it puts the caret in the target block and passes the `DataTransfer` to the paste module, so
  files become image blocks and text is inserted. If a text selection inside the editor was dragged, it
  first runs `execCommand('delete')` on it. `BlockEvents` marks the hovered block `ce-block--drop-target`
  on `dragover`.
- Block dragging is upstream issue codex-team/editor.js#838 (open since 2019). Two pull requests
  implement it in core, #2285 (2023) and #2929 (2025); neither is merged. Using one means a patched
  build, which `docs/VENDOR.md` rules out (one package, one file, unchanged).
- The API needed by any implementation exists: `blocks.move(toIndex, fromIndex)` (`toIndex` is the
  final index), `blocks.getBlockByIndex()`, `blocks.getBlocksCount()`, `toolbar.toggleBlockSettings(false)`,
  and the block tool hook `moved(event)`, which Editor.js calls on the moved block for every move,
  tunes included.
- Trap for every caller: `blocks.getBlockByIndex(-1)` returns the **last** block, not nothing
  (`BlockManager.getBlockByIndex()` maps -1 to the end). `accordion.js` `rendered()` calls it with
  `index - 1`, so a new panel inserted first copies the "one panel open at a time" option from the last
  block when that block is a panel.

### The candidates

| | `editorjs-drag-drop` (kommitters) | `editorjs-dnd` (ozimmortal) | Our own module |
|---|---|---|---|
| Who points to it | the Editor.js team's own list (editor-js/awesome-editorjs) | nobody | — |
| Licence | MIT, LICENSE in the package | MIT in package.json, no LICENSE file in the package or the repository | GPL v3 (ours) |
| Maintenance | 1.1.16, 2024-09-13; 212 stars; open issues include multiple editors on a page (#147), caret after a drag (#161), read-only toggling (#162) | 0.2.1, 2026-09-06, a month old; 3 stars | ours |
| Compatibility with 2.31 | built for 2.x; the toggler and the API it uses are unchanged in 2.31 | built against 2.31.6 | written against 2.31.7 |
| Size | 8.2 KB (`dist/bundle.js`, CSS injected by style-loader) | 4.4 KB | about 6 KB of source |
| A build we can vendor | yes: UMD, `define([],t)` (an empty dependency list, to be checked against the "no dependency list" rule) | no: ESM, CJS and an IIFE global; vendoring means wrapping it, which is an edit | not vendored |
| Grunt "File ignored" cap | 12 → 13, plus a `thirdpartylibs.xml` entry and a `docs/VENDOR.md` row | same | unchanged (12): ESLint lints it as our code |
| `@editorjs/drag-drop` | does not exist on npm (404), nor any other `@editorjs` package for it | | |

How both libraries work: they set `draggable="true"` on the toggler and use the browser's HTML5
drag-and-drop. On `drop` they take the closest `.ce-block` of the drop target and call `blocks.move()`.
Both have the same defects in this plugin:

- **Nested editors (v3).** They look the toggler up with `holder.querySelector('.ce-toolbar__settings-btn')`,
  the first one in document order. A v3 panel's nested editor lives inside the parent's blocks, before
  the parent's toolbar, so the library can bind to a nested editor's handle. On drop, the closest
  `.ce-block` of a target inside a nested editor is a nested block, and its index among its siblings
  is used as an index of the parent: the parent's block lands at the wrong place. kommitters listens to
  `drop` on the whole `document`.
- **Core still sees the drag.** The block drag runs through core's `DragNDrop`: on drop it moves the
  caret and, when a text selection was active when the drag started, deletes that text. Neither library
  calls `dataTransfer.setData()`, which Firefox needs to start a drag at all.
- **Styling.** Inline `border-top` / `border-bottom` with literal colours (`#aaa`, `#7c00f0`); editorjs-dnd
  injects a global stylesheet that overrides core's drop-target rule on every editor of the page.
- **editorjs-dnd** never resets the dragged block's index after a drop, so the next file dropped onto
  the editor moves that block again.

### In a Moodle modal and at full screen

- **Focus lock**: core's modal traps Tab focus; neither a pointer drag nor an HTML5 drag moves focus, so
  it does not interfere. The tunes popover the handle opens on `mousedown` must be closed when a drag
  starts.
- **Flexbook's draggable modal**: `mod_flexbook/type/base` makes the modal a jQuery UI draggable with
  `handle: ".modal-header"`; a press inside the body is not a handle, so it never starts a modal drag.
- **Escape** closes a Moodle modal; an Escape that cancels a block drag must not reach it.
- **Scrolling**: in the modal the scrolling element is `.modal-body` (measured on m502: 3,413 px of
  content in 576 px). A drag must scroll it when the pointer nears its top or bottom edge, or a block
  cannot travel further than one screen.
- **Full screen** (`fullscreen.js`) changes only the dialogue's size; the same scrolling element and the
  same toolbar, in the wide layout instead of the narrow one.
- **Automation**: the in-app browser's drag dispatches mouse and pointer events but never starts an
  HTML5 drag (measured: `mousedown` on the toggler arrives, no `dragstart`, though core does not cancel
  the `mousedown`). Behat's Selenium drag (`I drag ... and I drop it in ...`) is likewise a pointer
  sequence. An HTML5 implementation can only be checked by hand; a pointer one can be checked by both.

## Decisions

### D1. Our own module on pointer events, no vendored library

`amd/src/dragdrop.js`, about 200 lines, informed by kommitters' approach (the toggler is the handle,
`blocks.move()` does the move) but on pointer events instead of HTML5 drag-and-drop:

- `pointerdown` on **this editor's** toggler (the one whose `.codex-editor` is the holder's own child)
  records the hovered block. Nothing happens until the pointer has moved 5 px, so a click still opens the
  tunes exactly as today.
- Past the threshold the drag starts: the tunes popover closes (`toolbar.toggleBlockSettings(false)`),
  the dragged block is dimmed, the editor's toolbar is hidden, text selection is off, and the cursor is
  "grabbing".
- On `pointermove` the drop position is computed from the pointer's height against **this editor's own
  blocks** (`blocks.getBlockByIndex(i).holder`), so a pointer over a v3 nested editor resolves to the
  parent block that contains it. A line is drawn before or after the target block; no line where the drop
  would change nothing.
- On `pointerup`, `blocks.move(to, from)`. `Escape` (kept from the modal) and `pointercancel` cancel.
- Near the top or bottom edge of the scrolling ancestor, it scrolls.

Why: blocks can only ever move inside the editor that owns the handle, by construction (the brief's
rule for nested editors); core's `DragNDrop` never sees a block drag, so file drops, text drops and the
image upload stay exactly as they are; it works with a finger (`touch-action: none` on the handle) and in
Firefox; the line uses the theme's tokens; it can be tested in Behat and in the in-app browser; and
there is no vendored file, no licence entry and no cap change. The cost is ~200 lines that are ours to
maintain, against an 8 KB library that would need all of the above worked around from outside.

Not chosen: kommitters (the defects above; fixing them means editing a vendored file), editorjs-dnd (no
UMD build, no licence file, the stale-index bug), a core pull request (a patched build).

### D2. One line in `fbmain.js`

`fbmain.js` imports `addBlockDragging` and calls it once with the editor and its holder after the editor
is created. The module waits for `editor.isReady` itself. A v3 nested editor gets dragging with the same
call on its own holder, inside v3's factory; that is left to the v3 branch.

### D3. A moved accordion panel joins the accordion it lands in

`accordion.js` gains the `moved()` hook: after a move (by drag or by the tunes, which do not resync
today either), a panel takes the "one panel open at a time" option of the accordion it now belongs to,
from the panel before it, or from the panel after it when it is first. Its old accordion keeps its
option, because every panel carries the same value. `rendered()` stops reading index -1 (the trap above).

Not covered: moving a non-panel block out from between two accordions merges them, and the second part
keeps its own option in the editor, while the learner page uses the first panel's. Deleting that block
does the same today. Left as a follow-up unless you want it here.

### D4. The handle's tooltip says it drags

The handle's tooltip becomes "Click to tune or drag to move" (pt_br "Clique para ajustar ou arraste para
mover"), the wording Editor.js itself proposes in #838, through our existing `ed_clicktotune` string.
`ed_ordragtomove` stays in the dictionary for a later Editor.js that reads it.

### D5. Keyboard and touch keep their alternatives

The "Move up" / "Move down" tunes stay, unchanged: they are the keyboard path, and the only one for
assistive technology. No new keyboard shortcut.

## Stages

Each stage is one local commit with `[skip ci]`; nothing is pushed until you say so.

- **S0** — this plan, after your answers.
- **S1** — `amd/src/dragdrop.js`, its CSS in `styles.css`, the `fbmain.js` line, `amd/build`, version bump,
  `CHANGELOG.md`, the tooltip strings (D4) in `lang/en` and `lang/pt_br`.
- **S2** — `accordion.js` `moved()` and the index -1 guard (D3).
- **S3** — a Behat scenario: drag the second block above the first, save, and find the new order on the
  learner page; plus the browser pass and the fast gates (`mdl grunt m502 local/ivblocks`,
  `mdl ci moodle-local_ivblocks --only phpcs,phpdoc,grunt,mustache,phpunit`).

## Verification

In the browser, on m502 (5.2, Bootstrap 5) and m405 (4.5, Bootstrap 4), in the normal modal and at full
screen:

- moving plain blocks up and down, including past one screen (scrolling);
- moving an accordion panel within its accordion and into another one, then checking the option on the
  learner page;
- a click on the handle still opens the tunes, and "Move up" / "Move down" still move;
- an image file dropped onto the editor still uploads and becomes an image block;
- Escape cancels a drag and leaves the modal open.

The stacks serve `~/dev/moodle-local_ivblocks`, the checkout the v3 session is editing (uncommitted
work on `plan-v3`), so this branch is not on any stack. Two ways to check it, your choice:

- **(a) Injection, no shared state touched** (recommended): in my own browser tab, before opening the
  editor, load this branch's built modules into the page's RequireJS (the editor library wrapped to call
  `addBlockDragging`, and the new `accordion`), plus the CSS. It runs the exact build output on the real
  modal of each stack; what it does not exercise is the `fbmain.js` line itself and the new tooltip text,
  which come from the mounted files. Those two are re-checked when the branch reaches the mounted checkout.
- **(b) A window on the mount**: the v3 session commits or sets its work aside, the mounted checkout moves
  to this branch for the pass, and back afterwards. Exact, but it interrupts v3.

## Owner answers (2026-10-23)

1. D1: our own module on pointer events. Agreed.
2. D3: the "two accordions merged by moving the block between them" case is a follow-up.
3. D4: the handle's tooltip becomes "Click to tune or drag to move".
4. Verification: (a), by injection.

## Status (2026-10-24)

S0-S3 done on branch `dragdrop`, committed locally, not pushed.

- **Browser, by injection** (verification (a)): this branch's `dragdrop` and `accordion` builds and its CSS,
  loaded into the page's RequireJS before the editor opened, on m502 (5.2, cmid 465 item 4, with the v3
  session's uncommitted nested editors present) and m405 (4.5, cmid 15, "Blocos S6"). Checked: a real mouse
  drag up and down, in the modal and at full screen; a click on the handle still opens the tunes and
  "Move up" still moves; the drop line and the dimmed block (Bootstrap 4 and 5 tokens); the modal body
  scrolls at its edge (663 px in 1.5 s); Escape cancels and leaves the modal open, while Escape without a
  drag closes it (the control); an image file dropped onto the editor still uploads; a parent block dropped
  over a nested editor lands in the parent, a nested block dragged out of its editor stays in it, and the
  parent never enters its drag state; a panel moved next to, or first in, an accordion without the option
  loses it; a panel added first keeps the option off while the last block is a panel with it on.
  Not exercised by injection: the `fbmain.js` line itself and the new tooltip text, which come from the
  mounted files; re-check both when the branch reaches the mounted checkout.
- **Behat** (`tests/behat/dragdrop.feature`): a real WebDriver drag of the first block onto the third,
  saved and read back on the learner's page. 3 scenarios / 46 steps green on 4.5, 5.1 and 5.3
  (`mdl ci ... --only behat --behat`). Mutation: with the drag disabled in `dragdrop.js` the scenario
  fails at its last step ("Beta paragraph" does not appear before "Alpha paragraph").
- **Fast gates**: `mdl ci moodle-local_ivblocks-dragdrop --only phpcs,phpdoc,grunt,mustache,phpunit`
  all OK (PHPUnit 64 tests / 2,188 assertions; grunt cap still 12).

Found on the way, outside this plugin:

- mod_flexbook's generator leaves a generated interaction out of `{flexbook}.sequence`, so the editor's
  list never shows it (uaiblaine/moodle-mod_flexbook#32, open). The scenario puts its interaction in the
  sequence itself (`behat_local_ivblocks`); drop that step once #32 is the dependency's floor.
- mod_flexbook's player templates use Bootstrap 4's `sr-only` (`messagetitle`, `canvas/*`), which Behat's
  deprecated-styles check refuses on 5.x, so no scenario can log in onto the player page there.
- The flexbook item menu's Edit entry cannot be clicked by WebDriver ("element not interactable")
  although it is displayed and on top; the scenario opens it by script.
- Follow-up from D3: two accordions joined by moving the block between them keep their own options in the
  editor.
