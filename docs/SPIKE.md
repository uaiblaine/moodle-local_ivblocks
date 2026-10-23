# Spike: Editor.js as a mod_flexbook content type (2026-10-22)

Question: can Editor.js run inside the flexbook edit modal, upload images into the Moodle draft area,
and have its document rendered on the server? Answer: yes, end to end, on m502 (Moodle 5.2.4).

## What was built

- `local_iveditorjs`, a `local_iv*` content type registered through `local_iveditorjs_fbplugin()` only
  (no video player support). `main` extends `\ivplugin_richtext\main`.
- Editor.js 2.31.7 (Apache-2.0), Header 2.8.9 and Image 2.10.3 (MIT), vendored as their UMD builds in
  `amd/src/libraries/`, fetched with `npm pack` (registry integrity checked) and listed in
  `thirdpartylibs.xml`. Grunt builds them into named AMD modules unchanged.
- Three blocks: paragraph, header (levels 2-4), image.
- Storage: the JSON document in `flexbook_items.content`; images in `mod_flexbook/content/<item id>`,
  the rich text area, so backup, copy, deletion and `flexbook_pluginfile()` already cover them.

## Verified in the browser (m502, activity cmid 465)

1. The editor mounts in the modal form; the block toolbox and its filter input work inside the
   modal's focus trap.
2. A pasted image goes to `/mod/flexbook/draftupload.php` and lands in the user's draft area.
3. Saving rewrites the draft URL to `@@PLUGINFILE@@/<name>`; the file is in the item's area.
4. Reopening the item: `file_prepare_draft_area()` turns `@@PLUGINFILE@@` back into a draft URL in the
   JSON and the image loads; a second save round-trips cleanly.
5. Learner view renders server-side HTML (`templates/content.mustache`) with a pluginfile URL, and
   caption/alt escaping is correct (`<`, `>`, `&`).

PHPUnit `tests/local/document_test.php`: 3 tests, 12 assertions, green (one PHPUnit deprecation, the
docblock `@covers` kept for 4.5). `mdl ci --branch MOODLE_502_STABLE`: phplint, phpcs, phpdoc,
validate, mustache, phpunit OK; grunt FAILED only on the three vendored files (finding 4).

## Findings

1. **Moodle's lazy AMD import hands back the module value, not a namespace.** `import()` of a vendored
   UMD library resolves to the class itself, so `.default` is undefined. `classOf()` in `fbmain.js`.
2. **The modal serialises the form synchronously; `editor.save()` is a promise.** Cancel
   `SUBMIT_BUTTON_PRESSED`, await `save()`, write the hidden field, call `form.submitFormAjax()`.
   Works on the 5.2 modalform; the event is also cancellable on 4.5 (checked in source, not run).
3. **`draftupload.php` deletes a file of the same name before storing the new one.** Pasted screenshots
   are all `image.png`, so the second paste would empty the first block. The spike renames in the
   browser; the real fix belongs in `mod_flexbook\draft_upload` (`get_unused_filename()`).
4. **Vendored libraries in `amd/src` fail the zero-warning grunt gate under `mdl ci`.** ESLint reports
   "File ignored because of a matching ignore pattern" for each `thirdpartylibs.xml` entry it is
   handed explicitly, and the cap is 0. `mdl grunt` on the stack does not show it. Needs a decision
   (location outside `amd/src` with a loader, or a runner flag) before a real release.
5. **JSON slashes must stay unescaped.** The draft/pluginfile rewriting is a substring match;
   `document::encode()` uses `JSON_UNESCAPED_SLASHES`.
6. **The form reads the stored document from the row, not from the posted `content` argument**
   (base_form's `contentform` is the client's copy of the item list).
7. **An image survives normalisation only if its file exists in the item's own area**, checked after
   `file_save_draft_area_files()`: foreign draft URLs, external URLs and `javascript:` all drop.
8. **Editor UI strings are English** (toolbox "Text", "Heading", "Image", "Caption"): Editor.js `i18n`
   must be fed from lang strings; not done.
9. **The static form element sizes to its content**; the holder needs an explicit width (styles.css).
10. URL images (`uploadByUrl`) are refused on purpose: fetching them is a server-side request that
    needs the SSRF rules of `remote_fetcher`.

## Not done

i18n, more block types, interactive blocks, 4.5 and 5.3 runs, dark mode, accessibility review,
Behat, backup/restore and copy tests, mobile app embed, cleanup of unreferenced files in the area.

## Environment changes made for the spike (all uncommitted)

- `moodle-dev/plugins.conf`: one line mounting this plugin on m502 only; `compose/local.m502.yml`
  regenerated; m502 brought up, upgraded (installed this plugin plus pending upgrades of six mounted
  plugins), PHPUnit re-initialised.
- m502 `mod_flexbook/enablecontenttypes` gained `local_iveditorjs`.
- One test interaction (item id 4, "Spike editor.js") in flexbook cmid 465 on m502.
