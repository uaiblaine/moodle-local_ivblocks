moodle-local_ivblocks
=====================

[![Moodle Plugin CI](https://github.com/uaiblaine/moodle-local_ivblocks/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/uaiblaine/moodle-local_ivblocks/actions/workflows/ci.yml?query=branch%3Amain)

A block editor content type for Flexbook: interactions written in a block editor built on Tiptap
(ProseMirror), rendered by Moodle.

Authors write an interaction as a sequence of blocks in the Flexbook interaction editor. The document
is stored as JSON with the interaction, its images in Moodle's file storage beside the interaction. The
learner sees HTML rendered on the server, so Moodle filters, the mobile app embed and backups work as
they do for the rich text type. The editor runs only for authors; learners load no editor code, and the
interactive blocks work without any script.

**Status: BETA.**


Blocks
------

- **Text**: paragraph and heading (levels 2 to 4), aligned left, centre, right or justified, with bold,
  italic, underline, strikethrough, highlight in a choice of colours, text colour, inline code, subscript, superscript
  and links inside the text. Text colour is a fixed palette (blue, red, green, grey) drawn from the theme's own
  colours, so it follows dark mode; colour should never carry meaning on its own.
- **List**: bulleted or numbered, and a bulleted list may sit under a numbered one, nested up to three
  levels.
- **Image**: uploaded, pasted, dropped, or chosen with "Image from Moodle files", which opens Moodle's
  file picker with every repository the site enables, filtered to images and copied into the
  interaction. Alternative text, caption, and "wide" to take the page's width.
- **Quote**, **divider**, **table** (up to 50 rows by 12 columns, an optional heading row, merged cells;
  a cell holds lists and images as well as text) and **callout**.
- **Embed**: YouTube and Vimeo videos, Google Slides and Google Docs files published to the web, H5P.com content and
  GeoGebra materials, framed from their link; no other site.
- **Link preview** ("Link preview" in the "/" menu, or type `/bookmark` and a web address): a link to a web page shown
  as a card with the page's title, description, site name and image. "Fetch preview" reads them from the page through
  the plugin's web service, and every field stays editable by hand. The image is copied into the interaction, so
  learners' browsers never call the other site; the link itself opens the page.
- **Accordion**: titled panels that open and close (up to 30), optionally with one panel open at a time.
- **Reveal**: a question and a button that shows a hidden answer.
- **Flip card**: a front of text, an image or both (the image's alternative text is the front text, or a
  field of its own when there is none) and a back; consecutive cards form a grid (up to 24).
- **Table of contents** ("Table of contents" in the "/" menu): one per document, at the top level. It lists the
  level 2 to 4 headings that show on load as nested links, built from the document when it is shown, so nothing
  about the headings is stored. Headings inside an accordion, a reveal or a flip card are left out of it.
- **Formula** ("Formula (TeX)" in the "/" menu for a formula on a line of its own; "Formula" in the selection
  toolbar turns the selected text into one inside the line; or type `$x^2$` and a space, or `$$` on an empty
  line): the document stores the TeX, up to 2,000 characters, and the learner's page draws it with Moodle's MathJax
  filter ("MathJax" under Site administration > Plugins > Filters). The plugin adds no library. With the filter off
  in a course or an activity, learners see the TeX source between its delimiters instead, and the editor warns the
  teacher: a note when the first formula goes in, a warning in the formula's editor with a link to the activity's
  filter settings for a teacher who may change them, and a dashed outline on every formula. The editor previews a
  formula through the same filter; on Moodle 4.5 the preview appears only once MathJax is on the page, and until
  then the formula shows as its TeX source.

The callout, an accordion panel, a reveal's answer and a flip card's back each hold blocks of their own
(text, lists, images, tables, videos), up to 50, though not another accordion, reveal or flip card. A
document holds up to 500 blocks, nested ones counted.


The editor
----------

- **The "/" menu**: type "/" at the start of a line, or after a space, for the list of blocks; type on to
  filter it ("/tab", "/h2"), and Enter inserts. "Import Markdown" is in it too.
- **The block handles**: beside the block under the pointer, "+" adds a line below it with the "/" menu
  open, and the grip drags the block to another place, with the mouse or a finger. Clicked, the grip opens
  the block's menu: turn into another kind, duplicate, move up, move down, delete, and an entrance animation for a
  block that is not inside another. From the keyboard, Ctrl+/ (Cmd+/ on a Mac) opens the same menu for the block
  holding the caret, or for the container around it, and Alt+Up and Alt+Down move the current block.
- **The selection toolbar**: selected text gets a toolbar with its formatting, the link, alignment and
  "turn into"; what does not fit goes under "More". Alt+F10 moves to it from the text, Escape back.
- **Tables** get a toolbar of their own for rows, columns, the heading row and merging; an accordion its
  options and "Add panel"; an image its alternative text, caption and "wide".
- **Markdown**: typed at the start of a paragraph, `# ` or `## ` makes a heading, `- ` or `1. ` a list,
  `> ` a quote and `---` a divider; `**bold**`, `*italic*` and `` `code` `` format text as you type the
  closing mark. Markdown pasted as plain text becomes blocks, and "Import Markdown" (in the "/" menu, or in
  the toolbar at full screen) converts a longer text or a `.md` file read in your browser. Images are not
  imported: each one becomes a place to choose its file from Moodle files, because an interaction shows
  only its own files.
- **Emoji** are ordinary characters, inserted from a small picker ("Emoji" in the "/" menu, or in the toolbar at
  full screen) or from the system's own, with nothing to load.
- **Paste from Word, Excel and Google Docs** keeps what was copied: headings (one level down, so Word's
  Heading 1 becomes the editor's top heading), paragraphs with their formatting and links, Word's bulleted
  and numbered lists with their nesting and numbering, quote styles, and tables with their heading row.
  Comments are dropped, footnotes follow the pasted text, and the images the clipboard carries are
  uploaded like a dropped image.
- **Paste from a web page** keeps the text. An interaction shows only its own files, so an image keeps its place and its
  alternative text and asks for a file, and the editor says how many. What you copy from another interaction open in
  the editor comes with its files, also when this interaction has a different file of the same name.
- **Save waits** for a file still uploading or a link preview still being fetched, and says so beside the button;
  closing the form meanwhile leaves the interaction unsaved. A save that could not keep a file says that too.
- **The limits** hold everywhere: whatever is typed, pasted, dropped or imported stays within the caps
  above (and a list over 200 items continues in another, a table over 50 rows is split with its heading
  row, columns over 12 are left out), and the editor says what it left out or why it refused a change.
- **Full screen**: the switch beside the modal's close button gives the editor the whole screen, with a
  small toolbar for undo, redo, emoji and the Markdown import; the editor remembers the choice in your browser.

Images can be PNG, JPEG, GIF or WebP, never SVG. Moodle 4.5 has no WebP file type, so the editor
refuses WebP there, with a message, unless the site adds that file type.


Requirements
------------

- Moodle 4.5 or later (tested up to Moodle 5.3)
- `mod_flexbook` 2026102300 or later (https://github.com/uaiblaine/moodle-mod_flexbook)
- `mod_interactivevideo` 2026100100 or later, which also provides `ivplugin_richtext`


Installation
------------

Install `mod_interactivevideo` and `mod_flexbook` first, then this plugin to folder `/local/ivblocks`.

See http://docs.moodle.org/en/Installing_plugins for details on installing
Moodle plugins.

After installation, enable the content type in Flexbook's content type settings if the site keeps
an explicit list there (`mod_flexbook | enablecontenttypes`).


Usage
-----

In a Flexbook activity, open the interactions editor, add an interaction and choose "Block editor".
Type text, type "/" or press the "+" handle for the block menu, and paste, drop or pick an image. Saving
moves the images from your draft area into the interaction, and deletes those the document no longer uses.

Documents written with an earlier version of this plugin (0.3 and before, whose editor was Editor.js)
open, render and are converted when they are read, and are saved in the current format the next time
they are edited; nothing has to be done. To convert them all at once, run the optional command-line
script as the web server user:

    php local/ivblocks/cli/migrate.php --dry-run          # report what would change
    php local/ivblocks/cli/migrate.php --execute          # convert
    php local/ivblocks/cli/migrate.php --execute --courseid=2 --cmid=15

(on Moodle 5.1 and later the plugin is under `public/local/ivblocks`). Each document is checked like a
save: images whose file is not in the interaction's own area are dropped, and files no longer used are
deleted. Converted documents are skipped, so the script can run again safely. The conversion keeps an
image's "stretched" as "wide", and drops an image's border and background, a quote's alignment, a table's
"stretched", a list's counter type and an embed's size, which the theme now decides.


Data stored
-----------

The plugin has no database tables, capabilities or settings of its own; it relies on `mod_flexbook`'s.

- The document is stored as ProseMirror JSON (a tree of typed nodes) in the interaction's row,
  `flexbook_items.content`, cleaned on save and again when it is rendered. A row still in the earlier
  Editor.js shape (a `blocks` list) is converted wherever it is read, and stored converted when it is
  next saved or by `cli/migrate.php`.
- Its images are stored in the `mod_flexbook` file area `content`, under the interaction's id. Like any
  uploaded file, each records the user who uploaded it. Their backup, restore, deletion and privacy
  handling are `mod_flexbook`'s.

- The link preview's rate limit keeps, in the Moodle cache definition `linkpreview` (an application cache), the times
  of each user's previews within the last minute, keyed by the user id. Entries expire after two minutes; nothing else
  is kept per user.

The plugin itself stores no personal data. An embed loads in the learner's browser from the service that hosts it, which
then receives the learner's IP address and browser details; the author's browser loads it in the editor too:

- YouTube (`www.youtube-nocookie.com`) and Vimeo (`player.vimeo.com`);
- Google Slides and Google Docs (`docs.google.com`);
- H5P (the author's own site under `h5p.com`);
- GeoGebra (`www.geogebra.org`).

The link preview makes requests from the Moodle server to the page a teacher names, and to that page's image: the
other site sees the server's address, never the teacher's or a learner's. The requests go through Moodle's own HTTP
client, so the site's blocked hosts and allowed ports apply (Site administration > General > Security > HTTP
security), with a 5-second timeout, at most three redirects, 1 MB of page and 2 MB of image. The other site's TLS
certificate is verified: on a server without a CA bundle, or behind a proxy that signs traffic with its own authority,
every https preview fails with "The preview could not be fetched" until the server trusts that authority.


Web services
------------

- `local_ivblocks_link_preview` (AJAX, read): the title, description, site name and image of a web page, for the
  editor's link preview card. It answers only a user who may edit the Flexbook activity (`mod/flexbook:edit`) and
  has an active enrolment in its course (or views it without one, as a manager does), never a guest, at most 30
  times a minute per user, and copies the image into that user's own draft area for the edit form. It logs nothing
  of its own beyond core's web service log.


Third-party libraries
---------------------

The editor is two bundles in `amd/src/libraries`, built from exact-pinned npm packages (the recipe is in
the repository's `vendor/tiptap`, not in the release package) and listed package by package in
`thirdpartylibs.xml`. `tiptap.js` loads only when the edit form opens; `tiptapmarkdown.js` only when
Markdown is first pasted or imported.

| Library | Version | Licence | Bundle |
|---|---|---|---|
| @tiptap/core, @tiptap/starter-kit, @tiptap/suggestion, @tiptap/extensions and 27 `@tiptap/extension-*` packages | 3.32.0 | MIT | `tiptap.js` |
| prosemirror-model | 1.25.12 | MIT | `tiptap.js` |
| prosemirror-state | 1.4.4 | MIT | `tiptap.js` |
| prosemirror-view | 1.42.7 | MIT | `tiptap.js` |
| prosemirror-transform | 1.12.4 | MIT | `tiptap.js` |
| prosemirror-commands | 1.7.2 | MIT | `tiptap.js` |
| prosemirror-keymap | 1.2.3 | MIT | `tiptap.js` |
| prosemirror-history | 1.5.1 | MIT | `tiptap.js` |
| prosemirror-schema-list | 1.5.1 | MIT | `tiptap.js` |
| prosemirror-tables | 1.8.5 | MIT | `tiptap.js` |
| prosemirror-dropcursor | 1.8.4 | MIT | `tiptap.js` |
| prosemirror-gapcursor | 1.4.1 | MIT | `tiptap.js` |
| @floating-ui/core, @floating-ui/dom | 1.8.0 | MIT | `tiptap.js` |
| @floating-ui/utils | 0.2.12 | MIT | `tiptap.js` |
| linkifyjs | 4.4.0 | MIT | `tiptap.js` |
| orderedmap | 2.1.1 | MIT | `tiptap.js` |
| rope-sequence | 1.3.4 | MIT | `tiptap.js` |
| w3c-keyname | 2.2.8 | MIT | `tiptap.js` |
| @tiptap/markdown | 3.32.0 | MIT | `tiptapmarkdown.js` |
| marked | 17.0.6 | MIT | `tiptapmarkdown.js` |


License
-------

This plugin is licensed under the [GNU GPL v3 or later](http://www.gnu.org/copyleft/gpl.html).

Copyright: 2026 Anderson Blaine
