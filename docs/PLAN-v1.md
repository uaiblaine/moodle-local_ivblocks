# local_ivblocks v1 plan

The component is `local_ivblocks` (owner decision, below); the spike was built as `local_iveditorjs`
and is renamed when its code moves into the new repository (S0).

Starting point: the spike in `docs/SPIKE.md` (2026-10-22), which proved the editor in the flexbook
modal, image upload to the draft area, the `@@PLUGINFILE@@` round trip and a server render of three
blocks on m502. This plan turns it into a releasable content type. Written 2026-10-22; nothing in it
is implemented yet.

## Status (2026-10-23)

S0 to S6 are done and committed on the local `main` (no remote yet: the owner creates the GitHub
repository). S7, the manual pass, is partly done; what remains needs another stack or the Moodle App.

| Stage | Commit | Evidence |
|---|---|---|
| S0 repository, spike renamed | 642bfa8 | gates on 4.5 and 5.3 |
| S1 flexbook `draft_upload` fix | flexbook #30, d147e1e | flexbook matrix 15/15, mutation checked |
| S2 twelve vendored libraries, cap 12 | 642bfa8 | grunt exactly 12 warnings on 4.5 and 5.3 |
| S3 document model, nine blocks, pruning | ba86598 | 27 tests; sweep 12/12 on pgsql and MariaDB |
| S4 editor strings, colours, Bootstrap scan | 2fa9097 | toolbox in Portuguese on m502 |
| S5 form, fragment, duplicate, privacy, Behat | cafdcf9 | sweep 15/15 on both families |
| S6 release gate | this commit | matrix 15/15 legs, 40 tests / 416 assertions and Behat 1/1 each; security read |
| S7 manual pass | the commit after this table | m502, light and dark; see below |

Departures from the plan, each decided while building:

- **The `mod_flexbook` floor waited for the mounted checkout**: raising it to 2026102300 while that
  checkout was on another branch would have failed every local install. Done in v1.1 once it reached
  master; `fbmain.js` no longer renames pasted files.
- **Behat is one render scenario**, not the add-type-paragraph-save flow: Editor.js is a contenteditable
  that Behat cannot type into reliably, and flexbook has no steps for its interaction editor. The modal
  flow (mount, toolbox, paste an image, paste a link, save, reopen) was verified by hand on m502.
- **Embed's guard lives in `normalise()` only**: the first sweep proved a second rebuild at render held
  nothing.
- **The security read** (`security-diff-read`, a fleet-reader) found no vulnerability that held: the
  posted `id` it suspected is resolved to its owning activity by `base_form::get_target_cm()`, which
  flexbook's own `test_editing_resolves_the_owning_activity` pins. Its one real point, a YouTube id
  accepted with a trailing newline, is fixed with a test and a mutation (P).

Open, recorded rather than done:

- ~~One PHPUnit notice on 5.3 in the duplicate test~~: it was core's deprecation of `duplicate_module()`
  (MDL-86858, 5.2). Fixed in v1.1: the test uses `cmactions::duplicate()` where core has it and asserts
  that no `debugging()` was raised.
- S7 on m502 (5.2), done: a document with all nine blocks rendered in the player, light and dark
  (`data-bs-theme`). It found two defects, both fixed: the theme's own `blockquote` bar doubled the
  quote's, and in dark mode the table head, the highlight and the captions took the page's light text
  inside the player's white frame, so the document now declares its own background and text pair.
  The white frame itself is the player's (flexbook), not this plugin's.
- S7 on 4.5 and 5.3 in a browser, and the Moodle App embed: the plugin is mounted on m502 only, and the
  other stacks are shared. The matrix runs the render scenario on 4.5, 5.0, 5.1, 5.2 and 5.3.
- ~~Hardening the security read suggested~~: done in v1.1 (500 blocks, 200 items per list level, a
  delegated transaction around the save, `..` refused only as a path segment), with mutations Q to T.
  The transaction has no mutation: no test can make the save fail between the row and the pruning.
- MDL Shield: not asked (credits exhausted until the owner says otherwise).

## Scope

v1 is a **stateless** content type: teacher-authored blocks, rendered on the server, completion
"none", "manual" or "on view" exactly as the rich text type. No learner state, no grading, so the
privacy provider stays a null provider and `learner_item()` stays the identity.

Out of scope for v1, each with the reason it waits:

- Interactive blocks (accordion, reveal, flip card, inline question): each is a tool of our own in JS
  and PHP; v2, once the document model has proved itself.
- Checklist list style and anything else a learner could tick: it implies stored learner state.
- Images by URL (`uploadByUrl`): a server-side fetch, which needs the `remote_fetcher` SSRF rules.
- File attachments (`@editorjs/attaches`): its uploader posts to its own endpoint shape; v2.
- Code block: deferred by the owner; it fits the document model unchanged when it comes.
- Raw HTML block: never, it defeats the sanitising boundary.
- The video player (`mod_interactivevideo`): no `_ivplugin()` callback.

## Decisions

### D1. Vendored libraries stay one UMD file each in `amd/src/libraries/`; the grunt cap counts them (finding 4)

The failure is mechanical, measured on the spike: core's grunt expands the `amd/src/**/*.js` glob
itself and hands ESLint each file by name, ESLint answers "File ignored because of a matching ignore
pattern" for every path `thirdpartylibs.xml` put in `.eslintignore`, and the fleet cap is 0. `mdl
grunt` on a stack runs ESLint quiet and shows nothing; only `mdl ci --only grunt` does.

Decision: keep each library as its own vendored UMD file and set `grunt-max-lint-warnings` in
`ci.yml` to the number of vendored files, with the one-line reason beside it. This is the fleet's
existing answer (`local_ivquiz` and `local_ivreaction` carry `1` for one vendored file each,
`tool_imagepicker` likewise), and `mdl ci` reads the cap from `ci.yml`, so local and GitHub agree.
The cap is exact, so a real warning in our own module still fails the build. **Adding or removing a
library changes the cap in the same commit.**

Rejected:

- *One concatenated vendor file.* Moodle's `babel-plugin-add-module-to-define` names only the first
  `define()` in a file; the rest become anonymous defines in a named file and RequireJS rejects them.
- *One esbuild bundle built in the repo.* Gives a cap of 1 but adds a Node toolchain, a lockfile and a
  second build to keep reproducible, for a cosmetic number.
- *Serving the libraries from a non-AMD path.* Bypasses `requirejs.php`, so no jsrev caching and no
  cache busting on upgrade.

Provenance: every library is fetched with `npm pack <name>@<version>` (npm verifies the registry
integrity hash), and `dist/*.umd.js` is copied unchanged. `docs/VENDOR.md` records name, version,
licence and the sha512 for each, plus the recipe; `thirdpartylibs.xml` gets one entry per file. An
upgrade is a commit touching exactly those three places and `amd/build`.

v1 vendors 12 files (cap 12):

| Library | Version | Licence | Role |
|---|---|---|---|
| @editorjs/editorjs | 2.31.7 | Apache-2.0 | core |
| @editorjs/header | 2.8.9 | MIT | block |
| @editorjs/list | 2.0.9 | MIT | block |
| @editorjs/image | 2.10.3 | MIT | block |
| @editorjs/quote | 2.7.6 | MIT | block |
| @editorjs/delimiter | 1.4.2 | MIT | block |
| @editorjs/table | 2.4.6 | MIT | block |
| @editorjs/warning | 1.4.1 | MIT | block |
| @editorjs/embed | 2.8.0 | MIT | block |
| @editorjs/marker | 1.4.0 | MIT | inline |
| @editorjs/inline-code | 1.5.2 | MIT | inline |
| @editorjs/underline | 1.2.1 | MIT | inline |

Bold, italic and link are built into the core. Each tool's UMD header must be checked when it is
added: the spike's three all end in `define(<factory>)` with no dependencies, which is what the lazy
import relies on (finding 1, `classOf()`).

### D2. Fix the same-name overwrite in `mod_flexbook\draft_upload` (finding 3)

`draft_upload::store_uploaded_file()` deletes a draft file with the same path and name before
storing the new one. The only caller today, the drag-and-drop upload in `amd/src/interactions.js`,
never sends a `draftitemid`, so it always gets a fresh area and never reaches that branch; the editor
reuses one draft area for the whole form, and every pasted screenshot is `image.png`.

Fix, in a flexbook pull request of its own:

1. On a name collision, store under `$fs->get_unused_filename(...)` instead of deleting. Unreachable
   for the drag-and-drop caller, so no behaviour change there.
2. Return the stored `filename` beside `itemid` and `url`.
3. Split the method: the `$_FILES` and `is_uploaded_file()` checks stay in a thin entry point, and the
   storing moves to a method that takes a path, so PHPUnit can reach it (`is_uploaded_file()` is false
   for any file a test can create).
4. Tests: two stores of `image.png` in one draft item leave two files with distinct names and the
   first untouched; the refusal for a caller without `mod/flexbook:edit`; the refusal for a context
   that is not a flexbook module.
5. `version.php` bump and CHANGELOG entry. local_ivblocks raises its `mod_flexbook` dependency to
   that version and drops the browser-side rename (`uniqueName()` in `fbmain.js`) in the same commit.

Not changed: the endpoint keeps authorising against the posted `contextid`. It writes only into the
caller's own user draft area, so the context decides nothing but the capability check.

### D3. Editor strings come from the lang packs through one literal dictionary (finding 8)

Editor.js takes an `i18n.messages` dictionary keyed by its **English source strings**, not by ids
(sections `ui`, `toolNames`, `tools.<tool>`, `blockTunes`; about 55 keys for the v1 tool set).

- `classes/local/editor_strings.php` builds that nested array with one literal `get_string()` per key
  (fleet rule: no dynamic string ids), our ids prefixed `ed_`.
- The form prints it as JSON in a `data-i18n` attribute of the holder template; `fbmain.js` passes it
  to the editor. No extra request, and the strings follow the page language.
- `lang/en` and `lang/pt_br` in lockstep, sorted.
- Upgrade trap: a library upgrade can add or rename source strings, and the editor then shows English
  silently. `docs/VENDOR.md` carries the check (grep the new UMD files for the strings the dictionary
  lists); the PHPUnit test pins only the dictionary's own shape.

### D4. The document model: per-block schema, normalised on save, re-cleaned on render

Same split as the spike: `normalise()` on save keeps only known blocks and fields, and
`export_for_template()` cleans or escapes every value again on render. Rows can arrive without the
form (duplicate, import, restore).

| Block | Stored data | Render rule |
|---|---|---|
| paragraph | `text` | inline HTML, cleaned |
| header | `text`, `level` 2-4 (clamped) | `h2`-`h4` with a smaller visual class |
| list | `style` ordered or unordered, nested `items[].content` | nested `ol` or `ul`; depth capped at 3; `checklist` coerced to unordered |
| image | `file.url`, `caption`, three flags | file must exist in the item's area **and** be png, jpeg, gif or webp (stored mimetype, not the name); `figure` and `figcaption` |
| quote | `text`, `caption`, `alignment` left or center | `blockquote` and `figcaption` |
| delimiter | none | `hr` |
| table | `withHeadings`, `content` rows of cells | `table`, with a `thead` from the first row when flagged; capped at 50 rows by 12 columns; cells cleaned |
| warning | `title`, `message` | callout (`alert alert-warning`, explicit text colour); `role="note"` |
| embed | `service`, `source`, `caption` | iframe built on the server from the service and the id parsed from `source`; the stored `embed` URL is discarded |

Inline markup: `clean_text()` keeps `b`, `i`, `u`, `code`, `a` and drops `javascript:` links
(measured on m502), but **it drops `mark`**, which is what the Marker tool writes. `clean_inline()`
rewrites `<mark class="cdx-marker">` to `<span class="local-ivblocks-mark">` before cleaning;
`span` keeps its class.

Embed allow-list for v1: YouTube (`youtube-nocookie.com/embed/<id>`) and Vimeo
(`player.vimeo.com/video/<id>`), ids matched against a strict pattern. The editor's `embed` tool is
configured with the same two services, so an author cannot create a block the server will drop.

JSON stays `JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE` (finding 5).

### D5. Saving prunes the files the document no longer references

`file_save_draft_area_files()` keeps every file in the draft area, so an image deleted from the
document stays in `mod_flexbook/content/<item>` for good: backed up, copied and downloadable. After
the normalise step, delete files in the item's area that no image block names. This is safe because
the area is keyed by the item id, and only this item writes it.

### D6. The form

Spike behaviour kept: the stored document is read from the row (finding 6); submit held until
`editor.save()` resolves (finding 2); one submit handler per modal across validation re-renders.

Added:

- The holder fills the form width (finding 9).
- Light and dark: the libraries inject fixed colours (white popovers, grey hovers). Override them
  under `.local-ivblocks-editor` with the fleet's fallback-chained tokens, qualified with the plugin
  class (plugin CSS loads before the theme's).
- Bootstrap: only classes present in both 4.5's bridge and 5.x (`alert`, `table`, `img-fluid`,
  `text-muted`). A copy of `local_dimensions`' scanning test enforces it.

### D7. Repository and branches

One `main` branch supporting `[405, 503]`, the same model as `mod_flexbook` and the `local_iv*`
types it depends on. Branch per version only when a branch needs different code. The repo starts
private, from the fleet template.

CI: the fleet `ci.yml` via `uaiblaine/moodle-workflows`, `plugin-dependencies` naming
`mod_interactivevideo` and `mod_flexbook`, `IV_READ_TOKEN` as in the other `local_iv*` repos, and
the grunt cap from D1.

## Stages

Each stage ends green on its own gates before the next starts. Commits only when the owner says so.

| Stage | Content | Done when |
|---|---|---|
| S0 | Private repo `moodle-local_ivblocks` from the template; spike code moved in and renamed to `local_ivblocks`; `.moodle-plugin-ci.yml`, `CHANGELOG.md`, `CLAUDE.md` | `mdl ci --only phplint,phpcs,phpdoc,validate,mustache` green |
| S1 | flexbook `draft_upload` fix (D2), its own flexbook PR | flexbook PHPUnit green on 405 and 503; mutation of the collision branch reddens a test |
| S2 | All 12 libraries vendored (D1), `docs/VENDOR.md`, cap 12 | `mdl ci --only grunt` green on 405 and 503; `amd/build` committed with sources |
| S3 | Document model for the nine blocks (D4) and pruning (D5) | PHPUnit per block, hostile inputs included; mutation sweep of every guard, pgsql and MariaDB |
| S4 | Form, i18n (D3), CSS (D6), floor raised to the S1 flexbook version | editor in pt_br on m502; light and dark checked in the browser |
| S5 | Integration tests and Behat smoke | listed below, green |
| S6 | Release gate | `mdl ci --matrix --behat`; `security-diff-read` over the diff (file serving and uploads); MDL Shield only if the owner posts it |
| S7 | Manual pass | 4.5 and 5.3 in the browser, Moodle App embed, a backup restored on another stack |

## Tests

PHPUnit, metadata in docblocks while 4.5 is supported:

- `document_test` (exists): one data-provider row per block with valid input, plus hostile rows:
  script tags, `javascript:` links, event attributes, unknown block types, over-deep lists,
  over-large tables, a forged embed URL, a non-image file in the area, an image of another item,
  escaped-slash JSON.
- `inline_test`: the `mark` translation, and that `clean_inline()` keeps exactly the tags D4 lists.
- `embed_test`: each allowed service rebuilt from `source`; every other host and any id with a
  character outside the pattern dropped.
- `fbform_test`: a full dynamic-form submission with two draft files, one referenced: the referenced
  file moves, the other is pruned, and the stored JSON has `@@PLUGINFILE@@`. Plus: an edit submission
  reads the row, not the posted `content`; a form opened against another activity's item is refused.
- `render_test`: through `flexbook_output_fragment_getcontent()`, so the projection and filters are
  in the path; the pluginfile URL is the item's.
- `copy_restore_test`: `mod_flexbook_duplicate` and a backup/restore round trip each carry the image
  file and keep the document rendering.
- `editor_strings_test`: every dictionary leaf is a non-empty string in both languages.
- `bootstrap_compat_test`: copied from `local_dimensions`.
- `privacy/provider_test`: `component_is_compliant()`.

Behat: one smoke feature. Add the content type in the modal, type a paragraph, save, see it in the
preview and in `view.php`. Uploads stay in PHPUnit, because Behat cannot paste a file into
Editor.js.

Mutation spec (`mutations/`): the image-ownership check, the mimetype check, the embed rebuild, the
inline cleaning, the list depth cap, pruning, and the read-from-row in the form. Each needs a named
test that reddens; sweep with `--fast` on both database families, before the commit that adds the
gates.

## Owner decisions (2026-10-23)

1. Component name: **`local_ivblocks`**, which does not name the library, so a later engine swap keeps
   the component, its settings and the stored items.
2. Code block: **not in v1**. Twelve vendored libraries, cap 12.
3. Embed services: **YouTube and Vimeo** only.
4. Repository: **private, a fleet plugin** (`uaiblaine/moodle-local_ivblocks`), CI through the
   moodle-workflows fork with `IV_READ_TOKEN`; not in the paid-type catalogue.
