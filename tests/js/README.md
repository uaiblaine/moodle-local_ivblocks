# jsdom harnesses of the block editor

Headless checks of the Tiptap editor's own logic, the part no PHPUnit test reaches and Behat checks only thinly:

| Harness | What it checks |
|---|---|
| `ui.mjs` | the "/" menu and its ranking (with the pt_br labels of `lang/pt_br`), the selection and table toolbars, the block handles and the grip's menu, the menu's shortcut and the keyboard move, the link, button and link preview popovers, Escape kept from the modal, the full-screen toolbar |
| `nodes.mjs` | the accordion, reveal, callout and flip card in the editor, the flip card's faces and front image, the block caps of `amd/src/editor/limits.js`, the media cards, the embeds' frames against `tests/fixtures/embed-frames.json` |
| `paste.mjs` | Office paste (every fixture of `tests/fixtures/paste` into its tree in `expected-pm/`), Markdown shortcuts, paste and import, the caps on paste (`amd/src/editor/fit.js`), and files the save cannot keep, pasted or dropped |
| `animate.mjs` | the learner page's entrance animations (`amd/src/animate.js`, PLAN-v5 D11) with a stubbed IntersectionObserver and matchMedia: armed, shown once on entering the viewport, however tall the block, never armed under reduced motion or without the observer, armed once per root; and that `styles.css` hides a block only under the armed class |
| `form.mjs` | the edit form's module (`amd/src/fbmain.js`) with core's modules and modal stubbed: the submit held while a file uploads, cancelled with the modal, which pasted files a save can keep, and the note on files a save did not keep |

`item4.json` is item 4 of the m502 stack in ProseMirror JSON: the document holding every block type of the 0.3 line
(`tests/fixtures/editorjs-item4.json`), converted. `ui.mjs` and `nodes.mjs` check that it opens with no content error.

They load **`amd/build`**, not `amd/src`, with a small AMD loader under jsdom, so rebuild after an edit
(`mdl grunt <stack> local/ivblocks` on a stack that mounts the checkout, or core's grunt as `docs/VENDOR.md` shows)
before running them. This directory is development only and export-ignored.

## Run

There is no Node on the host; `run.sh` runs them in `node:22-bookworm`, from any directory:

```sh
tests/js/run.sh                 # ui, nodes, paste, animate and form
tests/js/run.sh ui              # one of them
```

which is:

```sh
docker run --rm -v "$PWD:/p" -v local_ivblocks_jsdom:/p/tests/js/node_modules -w /p/tests/js \
    -e NPM_CONFIG_UPDATE_NOTIFIER=false node:22-bookworm \
    sh -c 'npm ci --no-audit --no-fund --loglevel=error && node ui.mjs && node nodes.mjs && node paste.mjs && node animate.mjs && node form.mjs'
```

from the plugin root. jsdom (`package.json`, exact version, and its lockfile) is installed into the Docker volume
`local_ivblocks_jsdom`, mounted over `node_modules`, so the plugin tree holds no `node_modules` of its own; `run.sh`
runs `npm ci` again only when the lockfile changed. Each harness prints one `ok` or `FAIL` line per check and ends
with `N passed, M failed`; it exits 1 when a check fails and 2 when the harness itself breaks.

## Regenerating the paste trees

```sh
tests/js/run.sh paste --write
```

writes `tests/fixtures/paste/expected-pm/<group>-<fixture>.json` from the pipeline instead of comparing with it, one
file per fixture: `doc` is `editor.getJSON()` once the images are uploaded, `html` the cleaned HTML the editor's
parser read, `note` what the editor told the author, `uploads` the files it uploaded. Read the diff by eye before
committing it: `tests/local/paste_fixtures_test.php` (the server keeps each tree whole) and the Behat step "the paste
converter turns every fixture into its expected blocks" (the cleaned HTML in a real browser) then check against it.
A new fixture needs `--write` once to get its tree.
