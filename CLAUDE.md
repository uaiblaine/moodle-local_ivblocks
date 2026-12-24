# Claude instructions for `local_ivblocks`

This file is auto-loaded as context whenever Claude works in this plugin's
directory tree. **Fleet-wide standards live in `~/dev/CLAUDE.md`** (coding
style, CI gates, lang-string rules, the `mdl` environment, git rules) — do not
repeat them here. This file keeps only what is true for this plugin, as rules
with a one-line reason each; keep it under ~250 lines, because every session
and every subagent pays for it on every cache write. Measurements, incidents
and the long version of a gotcha go to `docs/` (export-ignored) with a pointer
from the rule.

Plugin context: a Moodle **local** plugin ("Block editor content type") that adds a content type
to `mod_flexbook`: an interaction written in a Tiptap 3 (ProseMirror) block editor, stored as ProseMirror
JSON in `flexbook_items.content`, its images in `mod_flexbook/content/<item id>`, and rendered on the server
through Mustache partials. Rows of the Editor.js line (0.3 and earlier, a `blocks` list) are converted
wherever they are read; `cli/migrate.php` converts them all at once, optionally.
It owns no tables and stores no personal data. It registers through `local_ivblocks_fbplugin()`
only (no video player), and its `main` extends `\ivplugin_richtext\main` like the other `local_iv*`
types. Supports Moodle **4.5 through 5.3** (`$plugin->requires = 2024100700`,
`$plugin->supported = [405, 503]`). CI is the fleet workflow through `uaiblaine/moodle-workflows`,
one job per supported branch in `.github/workflows/ci.yml`, with `IV_READ_TOKEN` for the two private
dependencies — **update those jobs when `supported` changes**. Mounted on **m405, m502 and m503** (explicit
`plugins.conf` line; `auto` once it is released). Test items: m502 item 4 (flexbook cmid 465); m405 and m503
course "IV blocks S6" (cmid 15 and 215). The next plan is `docs/PLAN-v4.md` (colour, emoji, a table of contents
and maths, answered 2026-10-26, not started); `docs/PLAN-v3.md` is the Tiptap port with its "as built" notes; the earlier ones (`PLAN-v1`, `-v2`, `-markdown`, `-paste`, `-dragdrop`) and `docs/SPIKE.md`
describe the Editor.js line. Libraries and their build: `docs/VENDOR.md`.

## Agent orchestration budget (fleet rule, repeated here on purpose)

Section 6 of `~/dev/CLAUDE.md` (`moodle-dev/CLAUDE.fleet.md`) is the authority and says why.
This short copy reaches sessions that do not load that file: cloud sessions and checkouts
outside `~/dev`. Every subagent gets the model and effort of its role from its agent
definition, and none runs on the session model.

| Role | model | effort | agent |
|---|---|---|---|
| Mechanical sweeps, greps, renames, counts, log reading | `haiku` | `medium` | `fleet-sweeper` |
| Checklists against evidence (handoff counts, spec lines against a sweep log, lang lockstep) | `haiku` | `high` | `fleet-checker` |
| Readers, measurers, graders | `sonnet` | `medium` | `fleet-reader` |
| Refuters and verifiers of a blocking finding | `sonnet` | `high` | `fleet-verifier` |
| Well-scoped implementation (established cause, settled design, written recipe) | `sonnet` | `medium` | `fleet-fixer` |
| Non-trivial implementation (open design, several files, long tasks) | `opus` | `medium`, `high` for tier 3 | `fleet-implementer` |
| Consolidators, critics, estimators, ADR and documentation drafters | `opus` | `medium` | `fleet-synthesist` |

- Launch the `Agent` tool with `subagent_type: "fleet-*"`; the definition carries the role's
  model and effort (`mdl claude-setup` installs them). Where they are not installed, pass
  `model` and `effort`. Aliases only; never `fable`; raise an implementer to `high` for a tier-3
  change (SQL, upgrade steps, privacy, web services, authentication, capabilities, file serving),
  to `xhigh` only for a long-horizon task whose prompt says why; never `xhigh`/`max` on Sonnet or
  Haiku.
- No long command inside a subagent: `mdl ci --matrix`, `mdl mutate` and Behat run from the
  main session in a background Bash command; a subagent runs the fast gate its prompt names and
  reports the command with its counts.
- Workflows only on the user's opt-in, every `agent()` with `agentType: 'fleet-*'`, under 10
  agents. Advisor off by default.
- Check once, in proportion: the tests of what you changed once, the tier's gate once on the
  final head, no benchmark or re-run of a passing test unless asked. Checks a rule requires
  (refusal tests, mutation sweep) stay, and a tier-3 change or a bug that is hard to reproduce
  gets as much checking as it needs.
- Do what was asked; list other work worth doing at the end and leave it alone. The same defect
  at a sibling is part of the fix.
- Think independently: another agent's finding or objection is a claim to check against the
  source, not an order, and only the owner authorises a commit, a push or a merge.

## Commands

```sh
mdl ci moodle-local_ivblocks --matrix   # every leg in ci.yml, before any push
mdl phpunit m502 local_ivblocks           # targeted tests
mdl behat m502 @local_ivblocks            # Behat smoke tests
mdl grunt m502 local/ivblocks           # rebuild amd/build (commit with src); needs a mount
tests/js/run.sh                         # the jsdom harnesses of the editor, against amd/build (tests/js/README.md)
docker run --rm -v "$PWD:/p" -w /p/vendor/tiptap node:22-bookworm node schema.mjs --check   # schema dump fresh
mdl purge m502                           # after PHP changes that affect output
```

In a Claude Code cloud session none of `mdl`, the stacks or `~/dev/CLAUDE.md` exist. The cloud
environment's setup script (`moodle-dev/cloud/setup.sh`) installs `moodle-plugin-ci` and the `mpci`
runner instead: `mpci` runs every gate on the highest branch in `ci.yml`, `mpci --branch <branch>`
another one, `mpci --reuse --only phpunit --filter <test>` iterates. It cannot run Behat, PHP 8.4 or
MariaDB, so the owner runs `mdl ci moodle-local_ivblocks --matrix --behat` before merging: push a branch, open
the pull request, leave the merge to them. If `which mpci` prints nothing, the session was resumed on
a container that skipped the setup script: attach `moodle-dev` and run `bash cloud/setup.sh` from it.
See `moodle-dev/cloud/README.md`.

## Code layout

```
classes/main.php            content type: properties and the server render (get_content)
classes/fbform.php          flexbook modal form: draft area, save, normalise; editor_limits() feeds data-limits
classes/local/document.php  the document model: decode (Editor.js converted), normalise, encode, template context, pruning
classes/local/editor_strings.php  every text the editor shows, passed in the holder's data-toolconfig
classes/local/embed.php     the embed allow-list (six services), the player URL rebuilt from an id, the frames' permissions
classes/local/migration.php the optional Editor.js -> ProseMirror conversion of cli/migrate.php (PLAN-v3 D3)
amd/src/fbmain.js           mounts the editor in the modal; image upload; the held submit
amd/src/editor/editor.js    mount(): the Tiptap editor and its interface, wired from the modules beside it
amd/src/editor/schema.js    the schema-bearing extensions; nodes.js our nodes' views and commands
amd/src/editor/             slash.js "/" menu, bubble.js selection toolbar, handles.js "+" and grip, tablebar.js,
                            toolbar.js (full screen, Escape), commands.js, limits.js caps, ui.js controls,
                            emoji.js the emoji grid, math.js formula views, popover, preview and input rules
amd/src/editor/paste.js     every paste and the Markdown import, fitted to the caps (fit.js); officepaste.js, markdown.js
amd/src/paste/              the editor-independent Office cleaner (office.js; filters.js ports Gutenberg, GPL)
amd/src/libraries/          the vendored Tiptap bundles (thirdpartylibs.xml, docs/VENDOR.md)
vendor/tiptap/              the bundles' recipe (lockfile, build.mjs, schema.mjs); export-ignored
templates/content.mustache  learner render; node.mustache one node, recursive; editor.mustache the holder
tests/js/                   jsdom harnesses of the editor (ui, nodes, paste), the page (animate) and the form (form); export-ignored
tests/fixtures/paste/       Office clipboard captures and their trees (expected-pm/); export-ignored
mutations/                  mdl mutate spec of the document guards (export-ignored)
```

## Versions

`$plugin->version` is a date-based number (`YYYYMMDDXX`) while the plugin ships one branch for
every Moodle version it supports. When it splits into one branch per Moodle version, each branch
numbers itself in the namespace of its Moodle version (`20241007XX` for 4.5, `20251006XX` for 5.1,
`20260420XX` for 5.2), starting at its `$plugin->requires` value and counting up on that branch
alone, because moodle.org needs a different number for each Moodle-specific release. The rule and
its consequences for upgrade steps and cherry-picks are in the fleet file (`~/dev/CLAUDE.md`,
"Versioning / upgrade discipline").

## Architecture gotchas

- **Never trust the editor's JSON.** `document::normalise()` on save keeps only known nodes, marks and
  attributes, and `export_for_template()` cleans or escapes every value again on render, because a row
  can arrive without the form (duplicate, import, restore, mod_flexbook's services).
- **A node type exists in three places that must agree**: the editor's schema (`editor/schema.js`), the
  server's allow-list in `document.php` and the renderer (`export_for_template()` plus `node.mustache`).
  `tests/local/schema_lockstep_test.php` compares `tests/fixtures/schema.json`, dumped from `amd/build` by
  `vendor/tiptap/schema.mjs`, with the allow-list: re-dump after a schema change (`--check` says when it is stale).
- **`normalise()` is idempotent on the tree**: `export_for_template()` normalises the stored row again, so a
  rule that changes an already-normalised value breaks the page. Render tests render `normalise()` output, and
  the PHPUnit suite asserts `normalise(normalise(x)) === normalise(x)`.
- **`clean_text()` runs on inline HTML only** (`document::clean_inline()`), never over the rendered output: it
  removes `details`, `summary`, `figure` and `iframe`. Structure comes from node types, never from a stored string.
- **JSON slashes stay unescaped** (`document::encode()`): the draft and pluginfile URL rewriting is a
  substring match, and `\/` hides every URL from it.
- **An image survives only if its file is in this item's own area**, checked after
  `file_save_draft_area_files()`: that is the recorded fact, not the URL the browser sent.
- **The form reads the stored document from the row**, not from the posted `content` argument,
  which is the client's copy of the item list.
- **The read path converts Editor.js rows forever** (`document::decode()` -> `from_editorjs()`): restored
  backups and service-written rows have no other way in. Never remove it with the editor.
- **The editor's caps are the server's**: `editor/limits.js` holds them in one `filterTransaction`, with the
  numbers `fbform::editor_limits()` passes in `data-limits`; `fit.js` fits a paste or an import to them. A cap
  changed in `document.php` reaches the editor that way, never as a literal in JS.
- **The editor modules import no core module**: what needs Moodle (upload, toasts, the file picker, strings)
  comes in as options from `fbmain.js`, so the jsdom harnesses and `schema.mjs` can load them alone. Every
  visible text comes from `editor_strings::tool_config()`.
- **Moodle's lazy AMD import returns the module value, not a namespace**: the bundles' factories return a
  plain object, and a lazy caller reads `module.X || module.default.X` (`editor/markdown.js`).
- **BubbleMenu attaches its element only when it shows**: a measure taken at refresh sees no layout. The
  selection toolbar measures itself with a ResizeObserver on its own element (`editor/bubble.js`).
- **After a server validation error, flexbook calls `onEditFormLoaded` before core replaces the modal body**:
  the holder found at once is the old, mounted one; `fbmain.js` waits for a fresh holder (`freshHolder()`).
- **Escape never reaches the modal from the editor** (`toolbar.js` `escapeGuard()`): the modal would close
  and drop the unsaved edits. A menu closes on its own Escape and stops it.
- **The modal serialises the form synchronously, and uploads are asynchronous**: the submit is held on
  `SUBMIT_BUTTON_PRESSED` until `settled()`, then resubmitted by hand. Core's form object outlives its modal and would
  submit a closed form, so the held submit first checks that its field is still in the page.
- **A pasted or dropped file from elsewhere is taken out on its way in** (`editor/paste.js` `withoutForeign()`, on
  ProseMirror's `transformPasted`, the one step a paste and a drop share), because the save would drop it without a word;
  what still gets past it the save counts in `filesnotkept`, which `fbmain.js` says. That listener is a capturing one:
  mod_flexbook's own stops the event.
- **Files pasted from another open form are copied by `fbform::copy_pasted_files()`, before core sees the text**: core's
  `file_merge_draft_areas()` keeps the file already held under the same name, so the document showed the wrong picture,
  and throws when the other draft area is gone.
- **An embed's frame permissions are `embed::frame()`** on the page and in the editor, and are set before the frame's `src`.
- **Nothing in the form may carry the plain `error` class, or `aria-invalid` without a message**: core's modal form refuses
  to submit while either is there, and only focuses the field. Use `ui.js` `errorLine()`.
- **An entrance animation's threshold is per block** (`animate.js` `thresholdOf()`): with one fixed share, a block several
  times taller than the player never plays and stays hidden.
- **The staff rule of the link preview service is mod_flexbook's** (`local\coursestaff`), copied only for the frozen
  mod_flexbook of 4.5 to 5.2, which has none; drop the copy with those branches.
- **The grunt cap in `ci.yml` equals the number of vendored files** ("File ignored" warnings): 2 today.
- **The embed's player URL is rebuilt in `normalise()` only**, and the render frames the normalised `embed`.
- **Core's file picker keeps the focus target of its first show** (one instance per client id) and its
  focus lock still holds when the pick callback runs: give it the holder as target and retry focusing on
  the next frames (`editor/images.js`). Details: `docs/PLAN-v2.md`, S3.
- **Image types come from `document::image_types()`**, never a literal list: Moodle 4.5 has no webp file type,
  and a file of a type core does not know is stored as `document/unknown` and dropped at save.
- **Errors shown while the modal form is open go through `core/toast`**: the page's notification area is
  behind the modal.
- **Mustache example contexts must not contain `}}`**: the template comment ends at the first one, the
  lint reports unparsable JSON and the rest of the comment leaks into the render.
- **`version.php` is bumped once per release, never in a stage commit**: a stage of a plan is a local commit
  on the release branch; the release commit carries the bump, the CHANGELOG section and `amd/build`.

## Testing notes

- 4.5 is supported: test metadata stays in `@covers` docblocks, not attributes.
- Tests that need a flexbook activity need `mod_flexbook` and `mod_interactivevideo` installed;
  `mdl ci` pulls both from `plugins.conf`.
- The editor's own logic is pinned by `tests/js/` (jsdom, against `amd/build`: rebuild first); Behat stays a
  thin pass through the real editor. Selenium cannot start a native drag: the drag step dispatches the events.

## When in doubt

Follow the patterns in existing files. The codebase is internally
consistent — if a new file feels like it matches no existing shape,
re-examine the approach.
