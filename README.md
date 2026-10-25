moodle-local_ivblocks
=====================

[![Moodle Plugin CI](https://github.com/uaiblaine/moodle-local_ivblocks/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/uaiblaine/moodle-local_ivblocks/actions/workflows/ci.yml?query=branch%3Amain)

A block editor content type for Flexbook: interactions written with Editor.js, rendered by Moodle.

Authors write an interaction as a sequence of blocks in the Flexbook interaction editor. The document
is stored as JSON with the interaction, its images in Moodle's file storage beside the interaction. The
learner sees HTML rendered on the server, so Moodle filters, the mobile app embed and backups work as
they do for the rich text type. The editor runs only for authors; learners load no editor code, and the
interactive blocks work without any script.

**Status: BETA.**


Blocks
------

- **Text**: paragraph and heading (levels 2 to 4), with bold, italic, underline, highlight, inline code
  and links inside the text.
- **List**: ordered or unordered, nested up to three levels.
- **Image**: uploaded, pasted, dropped, or chosen with "Image from Moodle files", which opens Moodle's
  file picker with every repository the site enables, filtered to images and copied into the
  interaction. Caption, border, background, stretch, and an alternative text in the block's menu.
- **Quote**, **delimiter**, **table** (up to 50 rows by 12 columns, optional heading row) and
  **warning**.
- **Embed**: YouTube and Vimeo videos only, framed from the video's link.
- **Accordion**: titled panels that open and close; consecutive panels form one accordion (up to 30),
  optionally with one panel open at a time.
- **Reveal**: a question and a button that shows a hidden answer.
- **Flip card**: a card with a front and a back; consecutive cards form a grid (up to 24).

Pasting from Microsoft Word or Excel keeps what was copied: headings (one level down, so Word's
Heading 1 becomes the editor's top heading), paragraphs with bold, italic, underline, highlight and
links, Word's bulleted and numbered lists with their nesting and numbering, quote styles, and tables
with their heading row (a table over 50 rows is split, columns over 12 are left out). Comments are
dropped, footnotes follow the pasted text, and the images the clipboard carries are uploaded like a
dropped image; the editor says what it could not copy. Pasted into a field of the accordion, reveal or
flip card, or into a table cell, the content comes in as lines of text.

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

In a Flexbook activity, open the interactions editor, add an interaction and choose
"Block editor". Type text, press Tab or the plus button for the block menu, and paste, drop or pick an
image. Saving moves the images from your draft area into the interaction, and deletes those the
document no longer uses.

Drag a block by its handle (the "⋮⋮" beside it) to move it, with the mouse or a finger; "Move up" and
"Move down" in the block's menu do the same from the keyboard. The switch beside the modal's close button
gives the editor the whole screen, and the editor remembers the choice in your browser.

Markdown works too. Typed at the start of a paragraph, `# ` or `## ` makes a heading, `- ` or `1. ` a
list, `> ` a quote and `---` a divider; `**bold**`, `*italic*` and `` `code` `` format text as you type
the closing mark. Markdown pasted as plain text becomes blocks, and "Import Markdown" in the "/" menu (or
in the toolbar at full screen) converts a longer text or a `.md` file read in your browser. Images are
not imported: each one becomes a place to choose its file from Moodle files, because an interaction shows
only its own files. Whatever is pasted or imported stays within the editor's limits (500 blocks, tables of
50 rows by 12 columns, lists three levels deep), and the editor says what it left out.

Documents written with the earlier Editor.js version of this plugin open and are converted when they are
edited. To convert them all at once, run the optional command-line script as the web server user:

    php local/ivblocks/cli/migrate.php --dry-run          # report what would change
    php local/ivblocks/cli/migrate.php --execute          # convert
    php local/ivblocks/cli/migrate.php --execute --courseid=2 --cmid=15

(on Moodle 5.1 and later the plugin is under `public/local/ivblocks`). Each document is checked like a
save: images whose file is not in the interaction's own area are dropped, and files no longer used are
deleted. Converted documents are skipped, so the script can run again safely.


Data stored
-----------

The plugin has no database tables, capabilities or settings of its own; it relies on `mod_flexbook`'s.

- The document is stored as JSON in the interaction's row, `flexbook_items.content`, cleaned on save
  and again when it is rendered.
- Its images are stored in the `mod_flexbook` file area `content`, under the interaction's id. Like any
  uploaded file, each records the user who uploaded it. Their backup, restore, deletion and privacy
  handling are `mod_flexbook`'s.

The plugin itself stores no personal data. Embedded YouTube and Vimeo videos load from those services,
which then receive the learner's IP address and browser details.


Third-party libraries
---------------------

Editor.js and its official tools are bundled as their published UMD builds in `amd/src/libraries`,
and listed in `thirdpartylibs.xml`:

| Library | Version | Licence |
|---|---|---|
| @editorjs/editorjs | 2.31.7 | Apache-2.0 |
| @editorjs/header | 2.8.9 | MIT |
| @editorjs/list | 2.0.9 | MIT |
| @editorjs/image | 2.10.3 | MIT |
| @editorjs/quote | 2.7.6 | MIT |
| @editorjs/delimiter | 1.4.2 | MIT |
| @editorjs/table | 2.4.6 | MIT |
| @editorjs/warning | 1.4.1 | MIT |
| @editorjs/embed | 2.8.0 | MIT |
| @editorjs/marker | 1.4.0 | MIT |
| @editorjs/inline-code | 1.5.2 | MIT |
| @editorjs/underline | 1.2.1 | MIT |


License
-------

This plugin is licensed under the [GNU GPL v3 or later](http://www.gnu.org/copyleft/gpl.html).

Copyright: 2026 Anderson Blaine
