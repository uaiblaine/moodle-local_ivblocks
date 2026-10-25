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
to `mod_flexbook`: an interaction written in Editor.js blocks, stored as JSON in
`flexbook_items.content`, its images in `mod_flexbook/content/<item id>`, and rendered on the server.
It owns no tables and stores no personal data. It registers through `local_ivblocks_fbplugin()`
only (no video player), and its `main` extends `\ivplugin_richtext\main` like the other `local_iv*`
types. Supports Moodle **4.5 through 5.3** (`$plugin->requires = 2024100700`,
`$plugin->supported = [405, 503]`). CI is the fleet workflow through `uaiblaine/moodle-workflows`,
one job per supported branch in `.github/workflows/ci.yml`, with `IV_READ_TOKEN` for the two private
dependencies — **update those jobs when `supported` changes**. Mounted on **m405, m502 and m503** (explicit `plugins.conf` line; `auto` once it is released). Test
items: m502 item 4 (flexbook cmid 465); m405 and m503 course "IV blocks S6" (cmid 15 and 215). Plans:
`docs/PLAN-v1.md`, `docs/PLAN-v2.md`, `docs/PLAN-markdown.md`; what the spike proved: `docs/SPIKE.md`.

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
| Non-trivial implementation (open design, several files, long tasks) | `opus` | `high` | `fleet-implementer` |
| Consolidators, critics, estimators, ADR and documentation drafters | `opus` | `high` | `fleet-synthesist` |

- Launch the `Agent` tool with `subagent_type: "fleet-*"`; it has no `effort` parameter, so
  the role's effort comes from that definition (`mdl claude-setup` installs them). Where they
  are not installed, pass `model`. Aliases only; never `fable`; `xhigh` only for a long-horizon
  implementer whose prompt says why; never `xhigh`/`max` on Sonnet or Haiku.
- No long command inside a subagent: `mdl ci --matrix`, `mdl mutate` and Behat run from the
  main session in a background Bash command; a subagent runs the fast gate its prompt names and
  reports the command with its counts.
- Workflows only on the user's opt-in, every `agent()` with `agentType: 'fleet-*'`, under 10
  agents. Advisor off by default.

## Commands

```sh
mdl ci moodle-local_ivblocks --matrix   # every leg in ci.yml, before any push
mdl phpunit m501 local_ivblocks           # targeted tests
mdl behat m501 @local_ivblocks            # Behat smoke tests
mdl grunt m502 local/ivblocks           # rebuild amd/build (commit with src); needs a mount
mdl purge m501                           # after PHP changes that affect output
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
classes/fbform.php          flexbook modal form: draft area, save, normalise
classes/local/document.php  the document model: decode, normalise, encode, template context, pruning
classes/local/embed.php     the embed allow-list (YouTube, Vimeo) and the player URL rebuilt from an id
amd/src/fbmain.js           mounts Editor.js in the modal; image upload; submit hold
amd/src/editor/paste.js     every paste and the Markdown import, fitted to the caps (fit.js); officepaste.js, markdown.js
amd/src/paste/              the editor-independent Office cleaner (office.js; filters.js ports Gutenberg, GPL)
classes/local/migration.php the optional Editor.js -> ProseMirror conversion of cli/migrate.php (PLAN-v3 D3)
amd/src/tools/              this plugin's own tools: accordion, reveal, flip card, the file picker launcher
amd/src/libraries/          vendored Editor.js UMD builds and the Tiptap bundles (thirdpartylibs.xml, docs/VENDOR.md)
amd/src/editor/schema.js    v3: the editor's schema-bearing extensions; vendor/tiptap/schema.mjs dumps them
vendor/tiptap/              v3: the Tiptap bundles' recipe (lockfile, build.mjs); export-ignored
templates/content.mustache  learner render (list.mustache: nested lists, recursive); editor.mustache the holder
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

- **Never trust the editor's JSON.** `document::normalise()` on save keeps only known blocks and
  fields, and `export_for_template()` cleans or escapes every value again on render, because a row
  can arrive without the form (duplicate, import, restore). Editor.js sanitises only in the browser.
- **JSON slashes stay unescaped** (`document::encode()`): the draft and pluginfile URL rewriting is a
  substring match, and `\/` hides every URL from it.
- **An image survives only if its file is in this item's own area**, checked after
  `file_save_draft_area_files()`: that is the recorded fact, not the URL the browser sent.
- **The form reads the stored document from the row**, not from the posted `content` argument,
  which is the client's copy of the item list.
- **Moodle's lazy AMD import returns the module value, not a namespace**: use `classOf()` in
  `fbmain.js`, never `.default` alone.
- **The modal serialises the form synchronously and `editor.save()` is a promise**: the submit is
  held on `SUBMIT_BUTTON_PRESSED` and resubmitted by hand.
- **The grunt cap in `ci.yml` equals the number of vendored files** ("File ignored" warnings).
- **A block type exists in three places that must agree**: the tool registered in `fbmain.js`, its case
  in `document::normalise_data()` and its branch in `export_for_template()` plus the template. A tool
  without a case offers a block that every save drops.
- **The embed's player URL is rebuilt in `normalise()` only**, and the render frames the normalised
  `embed`; `export_for_template()` normalises first, so a second rebuild at render was redundant and the
  mutation sweep proved it held nothing.
- **`normalise()` must be idempotent**: `export_for_template()` normalises the stored row again, so a
  rule that changes an already-normalised value breaks the page (the reveal label lost `<ok>` to a second
  `strip_tags()`; it is stored escaped now). Render tests render `document::normalise()` output.
- **Editor.js runs every saved field through its HTML sanitizer**, plain-text ones included: a tool with a
  plain-text field escapes it before saving, or anything shaped like a tag is dropped.
- **Core's file picker keeps the focus target of its first show** (one instance per client id) and its
  focus lock still holds when the pick callback runs: give it the holder as target and retry focusing on
  the next frames (`tools/moodleimage.js`). Details: `docs/PLAN-v2.md`, S3.
- **Image types come from `document::image_types()`**, never a literal list: Moodle 4.5 has no webp file type,
  and a file of a type core does not know is stored as `document/unknown` and dropped at save.
- **Errors shown while the modal form is open go through `core/toast`**: the page's notification area is
  behind the modal.
- **Our own tools take their text from `editor_strings::tool_config()`**, not from the i18n dictionary,
  whose source strings must exist in the vendored builds.
- **Mustache example contexts must not contain `}}`**: the template comment ends at the first one, the
  lint reports unparsable JSON and the rest of the comment leaks into the render.

## Testing notes

- 4.5 is supported: test metadata stays in `@covers` docblocks, not attributes.
- Tests that need a flexbook activity need `mod_flexbook` and `mod_interactivevideo` installed;
  `mdl ci` pulls both from `plugins.conf`.

## When in doubt

Follow the patterns in existing files. The codebase is internally
consistent — if a new file feels like it matches no existing shape,
re-examine the approach.
