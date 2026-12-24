# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## Unreleased

### Changed

- Release zips and GitHub downloads now carry `lang/pt_br`, with every other language in the
  repository: many sites install straight from GitHub. The package for the Moodle plugins
  directory stays English-only and is built apart.
- **Link preview:** the service answers only a teacher who is still active in the course, as mod_flexbook's own editing
  pages do: a role left behind by a suspended or ended enrolment no longer counts.
- **Link preview:** the other site's TLS certificate is verified. On a server without a CA bundle, or behind a proxy that
  signs traffic with its own authority, https previews fail until the server trusts that authority.
- The README names the six services an embed may load from, with their hosts, and what each receives.

### Added

- **The block's menu from the keyboard:** Ctrl+/ (Cmd+/ on a Mac) opens it for the block holding the caret, so an entrance
  animation can be set, changed or removed without a mouse.
- A note when Save is waiting for a file or a preview, and one when a save could not keep some of the files.

### Fixed

- **Entrance animations:** a block taller than about 6.7 times the visible part of the page never appeared to the learner.
  It now plays when 15% of what can show of it does.
- **Save while a file uploads:** closing the form while Save was waiting still saved the interaction when the upload
  ended. It no longer does.
- **Paste and drop:** pictures of a web page showed in the editor and were dropped at save without a word. A picture now
  keeps its place and asks for a file, any other file the save could not keep is left out, and the editor says so.
- **Paste from another interaction open in the editor:** a picture or file was saved as this interaction's own when both
  had one of the same name. Each is now kept, and one whose file is gone is left out and counted instead of stopping the
  save.
- **Link preview popover:** a slow answer no longer replaces the one of a newer link, nor what was typed while it was on
  its way.
- **Messages:** an empty button text and a wrong subtitle language now say what is wrong; the second blocked Save without
  a reason.
- **Embeds in the editor** are framed with the same sandbox as on the learner's page.
- **Narrow screens:** the editor and its popovers no longer force a sideways scroll on a phone, and the emoji grid draws
  the columns that fit.
- **Link preview:** a slow site no longer holds back the teacher's other requests.
- **Link preview:** the size limit for a page and for a thumbnail now also holds for a compressed answer. The
  request asks for no compression and keeps the body as sent, and an answer that arrives compressed anyway is
  refused instead of being unpacked in memory.

## 0.7.0 (2026-10-27), BETA

The link preview card (`docs/PLAN-v5.md`, D7), the one extra of v5 that reaches the network.

### Upgrading

- A web service, `local_ivblocks_link_preview`, and a cache definition, `linkpreview`, are added: run the upgrade.
- Fetching a preview sends a request from the Moodle server to the linked site and, for its image, to wherever
  the page's `og:image` points. Moodle's own HTTP security settings apply (`curlsecurityblockedhosts`, allowed
  ports, the proxy); review them before enabling the editor on a site whose server can reach internal hosts.
- No database table, no new capability: the service requires `mod/flexbook:edit` on the activity.

### Added

- **Link preview:**
  - a link shown as a card with its title, description, site name and image;
  - the editor fetches them on demand ("/bookmark" followed by a link, or the card's "Fetch preview"), and every
    field stays editable by hand;
  - the image is stored as a copy in the interaction's own file area, so learners' browsers never call the
    other site;
  - the service answers at most 30 previews a minute per user, reads only HTML pages of at most 1 MB and images
    of at most 2 MB, and never runs the page's scripts.

## 0.6.0 (2026-10-27), BETA

Cards in the spirit of Ghost's editor (`docs/PLAN-v5.md`), rebuilt as the plugin's own nodes on the same Tiptap
bundle: callout tones and emoji, a button, a gallery, file, audio and video cards, more embed providers, and
entrance animations that follow the viewport. No new library.

### Upgrading

- Stored documents need nothing. A 0.5.0 callout renders byte-identical, and a document with no animation
  renders exactly as before.
- No database change, no new setting or capability, and still no personal data.
- Audio and video play through Moodle's media filter (VideoJS by default, which keeps posters, loop and
  subtitles); with the filter off they are plain HTML5 elements.
- Uploads of documents, audio, video and WebVTT go through mod_flexbook's existing draft upload, within the
  course's maximum upload size; a video is also capped at 100 MB.

### Added

- **Callout:** a tone (information, success, warning, danger, neutral) and an emoji. Warning stays the default.
  Links inside a callout now keep their contrast in dark mode.
- **"/" descriptions:** every entry of the "/" menu carries a one-line description.
- **Button:**
  - a call to action with text, a link and an alignment, in the theme's primary colour;
  - its link follows the same rule as a text link, and a `javascript:` link is refused.
- **Gallery:**
  - two to nine images in rows of up to three;
  - each image has its own alternative text and caption, plus a caption for the gallery;
  - each image opens full size;
  - the sizes are read from the stored files, so the page does not jump while images load.
- **File card:** a document to download (PDF, Office, OpenDocument, text, CSV, ZIP), showing its name and size.
- **Audio and video cards:**
  - the types an HTML5 player plays;
  - a video can also have a cover image, loop and WebVTT subtitles in several languages.
- **Embeds:**
  - Google Slides and Google Docs (published to the web), H5P.com and GeoGebra, beside YouTube and Vimeo;
  - "/embed" followed by a link, or a link typed right after "/", inserts the embed at once.
- **Entrance animations:**
  - a top-level block can fade, slide up, slide in from the side or zoom in, once, when it first comes into
    view;
  - nothing moves for readers who ask for reduced motion, and nothing is hidden without JavaScript.

### Changed

- The "/" entry for YouTube and Vimeo is now "Embed", since it takes more services; the new video upload is
  "Video file".
- Several files dropped on the editor at once now land one after another instead of replacing each other.

## 0.5.0 (2026-10-26), BETA

Four extras for the block editor (`docs/PLAN-v4.md`): text colour, emoji, a table of contents and formulas.
None of them adds a library: each is a node or mark of the plugin's own on the Tiptap bundle as it was.

### Upgrading

- Stored documents need nothing, and a document that uses none of the extras renders exactly as before.
- No database change, no new setting or capability; the plugin still stores no personal data.
- Formulas are drawn by Moodle's MathJax filter (`filter_mathjaxloader`, on by default). Where it is off in a
  course or activity, learners see the TeX source, and the editor warns the teacher.

### Added

- Text colour, from a fixed palette (blue, red, green, grey) drawn from the theme's own colours: it follows dark
  mode, and inside a highlight it takes the colour's darker shade so the text stays readable. A colour pasted
  from Word or a web page is not kept. Colour should never carry meaning on its own.
- Emoji, as ordinary characters: a small picker of 73 from the "/" menu or the full-screen toolbar, worked by
  keyboard as well as the mouse, or the system's own picker. Nothing is loaded and nothing is translated: a
  screen reader names each one in the reader's language.
- A table of contents, one per document, from the "/" menu. The page lists the headings the learner sees on
  load (not those inside an accordion, a reveal or a flip card), nested by level, each a link to its heading;
  the editor shows the same list live. Nothing about headings is stored: the links are built on the page.
- Formulas in TeX, inline or as a block: "/Formula", the selection toolbar's "Formula", `$…$` followed by a
  space, `$$` on an empty line, or `$…$` and `$$` blocks in imported Markdown (a price such as "$5 and $10"
  stays text). The editor previews a formula with the page's MathJax where it can and shows the source where it
  cannot (on Moodle 4.5, until MathJax has loaded on the page). On save the TeX loses its delimiters and the
  commands that reach outside a formula (`\href`, `\url`, `\class`, `\style`, the `\html…` family,
  `\unicode`, `\require`, and `\csname`, which could build any of them); a formula over 2,000 characters is
  not kept.

## 0.4.0 (2026-10-25), BETA

The block editor is now built on Tiptap (ProseMirror) instead of Editor.js (`docs/PLAN-v3.md`): a "/" menu,
block handles, a selection toolbar, and blocks inside accordion panels, reveal answers, callouts and flip cards.

### Upgrading

- Stored documents need nothing: a document written by 0.3 or earlier (Editor.js) is converted wherever it is
  read (the learner's page, the edit form, backup and restore, mod_flexbook's services) and saved in the new
  format the next time it is edited.
- `cli/migrate.php` converts every stored document at once, optionally: `--dry-run` reports what would change,
  `--execute` converts, `--courseid` and `--cmid` narrow it. Each document is checked like a save (images
  outside the interaction's own area dropped, unused files deleted), one at a time; a converted document is
  skipped, so it can run again.
- The conversion keeps an image's "stretched" as "wide", and drops an image's border and background, a quote's
  alignment, a table's "stretched", a list's counter type and an embed's size.
- No database change, no new setting or capability.

### Changed

- The document is stored as ProseMirror JSON, normalised on save against an allow-list of nodes, marks and
  attributes and rendered by the plugin's own Mustache partials; the editor's schema and the server's
  allow-list are checked against each other in CI.
- Blocks are inserted from the "/" menu (typed at a line's start, filtered as you type) or the "+" handle; the
  only fixed toolbar is a small one at full screen, for undo, redo and the Markdown import.
- The callout (the former warning), an accordion panel, a reveal's answer and a flip card's back hold blocks of
  their own, up to 50 each (text, lists, images, tables, videos; not another accordion, reveal or flip card).
- An accordion is one block holding its panels, instead of consecutive panel blocks.
- The flip card turns as a native `details` element: its front (text, an image, or both) stays as a bar above
  the back once turned, and its back holds blocks.
- A table cell holds lists and images as well as text, and a bulleted list may sit under a numbered one.
- Pasting from Word, Excel and Google Docs, and Markdown pasted or imported, go through the editor's own parser
  and fit the caps: what fits goes in, in order, and the editor says what it left out (a list deeper than three
  levels brings its items up, one over 200 items continues in another, a table over 50 rows splits with its
  heading row, columns past 12 go). `#` and `##` both make a level 2 heading.
- The editor refuses a change at a cap as it happens (500 blocks, 50 in a container, 30 panels, 24 cards in a
  row), with the cap named, instead of the save cutting there.

### Added

- Block handles beside the block under the pointer: "+" adds a line with the "/" menu open, the grip drags
  the block, and clicked opens its menu (turn into, duplicate, move up, move down, delete). Alt+Up and
  Alt+Down move the current block from the keyboard.
- A selection toolbar over selected text: bold, italic, underline, strikethrough, inline code, highlight in a
  choice of colours, link (with a link popover), subscript, superscript, text alignment and "turn into";
  what does not fit the width goes under "More". Alt+F10 reaches it from the text.
- A table toolbar (rows, columns, heading row, merge and split cells), and an image's alternative text,
  caption and "wide" on the image.
- A flip card's front may hold an image, with its own alternative text when the card has no front text.
- Google Docs paste, and strikethrough, subscript and superscript from Office.

### Removed

- Editor.js 2.31.7 and its eleven official tools, with their entries in `thirdpartylibs.xml`; the editor's
  vendored code is now the two Tiptap bundles (`docs/VENDOR.md`).
- `marked` as a separate vendored file: the Markdown bundle carries its own (17.0.6).
- An image's border and background, a quote's alignment, a table's "stretched", a list's counter type and an
  embed's size, which the theme now decides.

## 0.3.0 (2026-10-24), BETA

Markdown in the block editor, pasting from Word and Excel, and moving blocks by dragging.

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
