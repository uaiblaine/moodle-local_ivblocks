moodle-local_ivblocks
=====================

[![Moodle Plugin CI](https://github.com/uaiblaine/moodle-local_ivblocks/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/uaiblaine/moodle-local_ivblocks/actions/workflows/ci.yml?query=branch%3Amain)

A block editor content type for Flexbook: interactions written with Editor.js, rendered by Moodle.

Authors write an interaction as a sequence of blocks (paragraphs, headings and images in this early
version) in the Flexbook interaction editor. The document is stored as JSON with the interaction,
its images in Moodle's file storage beside the interaction, and the learner sees HTML rendered on
the server, so Moodle filters, the mobile app embed and backups work as they do for the rich text
type. The editor runs only for authors; learners load no editor code.

**Status: early development (ALPHA).** The plan to version 1 is `docs/PLAN-v1.md`.


Requirements
------------

- Moodle 4.5 or later (tested up to Moodle 5.3)
- `mod_flexbook` 2026102100 or later
- `mod_interactivevideo` 2026100100 or later, which also provides `ivplugin_richtext`


Installation
------------

Install the plugin like any other plugin to folder `/local/ivblocks`.

See http://docs.moodle.org/en/Installing_plugins for details on installing
Moodle plugins.

After installation, enable the content type in Flexbook's content type settings if the site keeps
an explicit list there (`mod_flexbook | enablecontenttypes`).


Usage
-----

In a Flexbook activity, open the interactions editor, add an interaction and choose
"Block editor". Type text, press Tab or the plus button for the block menu, and paste or pick an
image to upload it. Saving moves the images from your draft area into the interaction.

Markdown works too. Typed at the start of a paragraph, `# ` makes a heading, `- ` or `1. ` a list,
`> ` a quote and `---` then Enter a delimiter; `**bold**`, `*italic*` and `` `code` `` format text as
you type the closing mark. Markdown pasted as plain text becomes blocks, and "Markdown" in the block
menu converts a longer text or a `.md` file read in your browser. Images are not imported: each one
becomes a button to choose its file from Moodle files, because an interaction shows only its own files.


Privacy
-------

The plugin stores no personal data. Documents and their images belong to the Flexbook interaction
and are covered by `mod_flexbook`'s own privacy provider, backup and deletion.


Third-party libraries
---------------------

Editor.js and its official tools, and the Markdown parser marked, are bundled as their published UMD
builds, listed in `thirdpartylibs.xml` with their versions and licences (Apache-2.0 for the Editor.js
core, MIT for the tools and marked).


License
-------

This plugin is licensed under the [GNU GPL v3 or later](http://www.gnu.org/copyleft/gpl.html).

Copyright: 2026 Anderson Blaine
