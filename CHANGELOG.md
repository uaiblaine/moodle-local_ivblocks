# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## Unreleased

Version 0.3.0-dev: Markdown in the block editor (`docs/PLAN-markdown.md`), pasting from Word and Excel
(`docs/PLAN-paste.md`) and moving blocks by dragging (`docs/PLAN-dragdrop.md`).

### Added

- Pasting from Microsoft Word or Excel gives blocks instead of Office markup: Word's headings (one level
  down), lists (nesting, numbering, start number and counter type), quote styles and tables (merged cells
  spread out, heading row found, over 50 rows split, over 12 columns cut), Excel's ranges as tables with
  their bold, italic and underline, highlights as the Marker, and the images the clipboard carries
  uploaded like a dropped image. Comments are dropped, footnotes follow the text, and the picture of the
  selection Excel and Word put beside it is no longer pasted instead of the content. The author is told
  what was left out.
- The editor's modal has a full-screen switch beside its close button; the choice is remembered in the
  browser, and at full screen the editor's text column widens.
- Markdown typing shortcuts at the start of a paragraph: `# ` to `#### ` make a heading, `- `, `* ` or
  `1. ` a list, `> ` a quote, and `---` then Enter a delimiter. In text, `**bold**`, `*italic*`,
  `_italic_` and `` `code` `` format as the closing mark is typed.
- Markdown pasted as plain text, from a text or code editor, becomes blocks after the caret's block; inline
  Markdown alone becomes formatting at the caret. Rich text (Word, Google Docs, web pages) and plain text
  without Markdown paste as before.
- "Markdown" in the block menu: a text area where Markdown is pasted, typed or read from a `.md` file
  (read in the browser, never uploaded) and converted into paragraph, heading (levels 2 to 4), list,
  quote, delimiter and table blocks, with bold, italic, inline code and links inside text. A code block
  becomes a paragraph of inline code; HTML in Markdown stays text; each image becomes the "Image from
  Moodle files" button with its Markdown beside it, because a document shows only files of its own item.
  What does not fit (500 blocks, 200 items in a list level, tables of 50 rows by 12 columns) is left out
  with a message.
- `marked` 18.1.1 (MIT), a Markdown parser, vendored unchanged as `amd/src/libraries/marked.js` for the
  Markdown paste and import of `docs/PLAN-markdown.md`; it loads only when a paste or an import needs it.
- A block can be moved by dragging its handle (the "⋮⋮" beside it, whose tooltip now says so), with the
  mouse or a finger; a line shows where it will land, the editor scrolls near its edges, and Escape
  cancels. A click on the handle still opens the block's tunes, and "Move up" / "Move down" stay.

### Fixed

- An accordion panel moved next to another accordion's panel, by dragging or by "Move up" / "Move down",
  takes that accordion's "one panel open at a time" option, as a panel added there does; a panel added
  first in the editor no longer copies the option from the last block.

## 0.2.0 (2026-10-23), BETA

The first release: the v1 content type and the v2 blocks (accordion, reveal, flip card) with Moodle's
file picker, after a review against the plugins directory guidelines and Moodle's coding, security,
privacy and accessibility checklists.

### Changed

- Upload errors that come back as an error page (a file too large for the web server, an expired session)
  show the plugin's message instead of the Image tool's generic one.
- A save in which no block could be kept (for example only images whose files are missing) is refused
  with a message instead of storing an empty interaction.
- Embedded videos are framed in a sandbox (scripts, presentation and popups only).
- The editor's own fields are announced as text boxes, with their names, to screen readers.
- Every text field of a document is cleaned when it is saved, keeping the Marker's highlight, and a
  stored document is cleaned again before the editor opens it: a document written without the edit form
  (mod_flexbook's services) can no longer put script into another author's editor.
- Code comments reviewed against Moodle's guidance and the code they describe; six that contradicted
  the code were corrected.
- The release package carries `LICENSE` beside `COPYING.txt` and English strings only: `lang/pt_br`
  stays in git and reaches sites through AMOS.
- Requires mod_flexbook 2026102300, which stores a repeated file name in the draft area under a unique
  one; the editor no longer renames pasted files itself.
- A document keeps at most 500 blocks and a list level at most 200 items.
- The save runs in one transaction, from the interaction's row to the pruning of its files.
- The editor offers and accepts only the image types the site can store: on Moodle 4.5, which has no webp
  file type, a webp image is refused with a message instead of being dropped at save. Upload errors show
  above the edit form.
- On Moodle 4.5 the editor fills the form row: a static form element there is a flex item that shrank
  to the editor's minimum width.
- An image block whose file is a reference to a repository file, not a copy, is dropped at save: the
  file picker asks for copies only, but that option lives in the browser.
- A file name that merely contains two dots (`v1..final.png`) is accepted; only a `.` or `..` path
  segment is refused.

### Added

- Alternative text for images, in the image block's menu; without one, the caption is the alt text.
- Each side of a flip card names itself to screen readers ("Front of the card", "Back of the card").
- Accordion, reveal and flip card blocks in the learner render: native `<details>` elements that need
  no JavaScript, consecutive panels grouped into one accordion (at most 30, optionally one panel open at
  a time) and consecutive cards into one grid (at most 24). In the block menu: "Accordion panel" (with
  the options "Open when the page loads" and "One panel open at a time", the latter written to the
  whole accordion), "Reveal" and "Flip card". A reveal's button label is plain text, stored escaped.
- "Image from Moodle files" in the block menu: it opens Moodle's file picker (every repository the site
  enables, images only) and inserts the chosen file as an ordinary image block, with the focus on its
  caption.
- A Flexbook content type written with Editor.js: paragraph, heading and image blocks, images in
  Moodle's draft area and then in the interaction's file area, rendered on the server. Carried over
  from the `local_iveditorjs` spike (`docs/SPIKE.md`) under the component name `local_ivblocks`.
- The twelve Editor.js packages of v1 (core, header, list, image, quote, delimiter, table, warning,
  embed, marker, inline code, underline) as unchanged UMD builds in `amd/src/libraries/`, with their
  npm integrity and sha256 in `docs/VENDOR.md` and one `thirdpartylibs.xml` entry each.
- The v1 blocks: paragraph, heading (levels 2 to 4), list (ordered or unordered, nested up to three
  levels), image, quote, delimiter, table (up to 50 rows by 12 columns, optional heading row), warning
  and embed (YouTube and Vimeo only, the player URL always rebuilt on the server from the link), with
  bold, italic, underline, highlight, inline code and link inside text. Each block is normalised on save
  and cleaned again when it is rendered; a checklist becomes a plain list. Images must be PNG, JPEG, GIF
  or WebP files in the interaction's own area, and a save deletes the files the document no longer
  uses.
- The editor's interface in the site's language: every string Editor.js and its tools show is a lang
  string of this plugin (English and Brazilian Portuguese), passed to the editor as its i18n dictionary.
  A test fails when a library upgrade renames one of them.
- Colours that follow the theme: the editor's surfaces declare their text colour with their background,
  and the warning callout keeps Bootstrap's own pair in dark mode.
- The rendered document declares its own background and text colour, so tables, the highlight and
  captions stay readable in dark mode inside the player's white frame, and a quote shows one bar
  whatever the theme gives `blockquote`.
