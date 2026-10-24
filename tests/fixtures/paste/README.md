# Clipboard fixtures for pasting from Word and Excel

What a browser receives when an author pastes from Office, kept to test the paste converter
(`amd/src/paste.js`) against real payloads. The plan and the baseline are in `docs/PLAN-paste.md`.
This directory is export-ignored: it is development data, not part of the plugin package.

## word/

| Files | Source |
|---|---|
| `*.word2016.html` | Word 2016 on Windows, pasted in Chrome: the clipboard's `text/html` |
| `*.safari.word2016.html` | Word 2016 on macOS, pasted in Safari: the `text/html` Safari hands the page |
| `*.word2016.rtf` | The `text/rtf` Chrome exposes beside the HTML of the same copy (images) |
| `document-comments-footnotes.synthetic.html` | **Synthetic**: written by hand in Word 2016's clipboard structure (Windows) for what the captures lack: comments, footnotes, title, Heading 1, quote style, highlight, a sublist, a list starting at 3, a table with a bold first row and a merged row |

Every file except the synthetic one is taken unchanged from CKEditor 5's test data,
`packages/ckeditor5-paste-from-office/tests/_data/<group>/<case>/input.*` on
<https://github.com/ckeditor/ckeditor5> (master, 2026-10-23), licensed GPL-2.0-or-later. The file name
is `<group>-<case>.<variant>`; `table-cell-properties`, `bookmark-table`, `other-smart-tags` and
`page-break` come from `input.html`/`input.word.html` of their cases.

## excel/

Captured on 2026-10-23 from Microsoft Excel 16 for Mac by reading the macOS pasteboard after a copy
(`public.html` as `text/html`, `public.utf8-plain-text` as `text/plain`); `types` lists every type the
pasteboard offered, `public.png` among them.

| File | Range |
|---|---|
| `grades-formatting.mac.json` | 4 × 4: bold header row, italic, underline, number and date formats, `<` and `&` in a cell |
| `merged-breaks-link.mac.json` | 7 × 4: a merged first row holding a link, a line break in a cell, a vertical merge, a formula |
| `oversize-61x14.mac.json` | 61 × 14, over the editor's 50 × 12 table cap |

## gdocs/

Google Docs in Chrome, from the same CKEditor source: `bold-wrapper.chrome.html`
(`paste-from-google-docs/bold-wrapper/simple-text`) and `nested-ordered-lists.chrome.html`
(`paste-from-google-docs/lists/nested-ordered-lists`).

## Adding a capture

Serve the plugin root (`python3 -m http.server`), open `tests/fixtures/paste/harness.html?cleaner=0`,
click *Capture the real clipboard*, paste, and save the downloaded `capture.json` here under a name
that says the application, the platform and the browser.
