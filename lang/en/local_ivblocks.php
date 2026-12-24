<?php
// This file is part of Moodle - http://moodle.org/
//
// Moodle is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.
//
// Moodle is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
// GNU General Public License for more details.
//
// You should have received a copy of the GNU General Public License
// along with Moodle.  If not, see <http://www.gnu.org/licenses/>.

/**
 * English strings for local_ivblocks.
 *
 * @package    local_ivblocks
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

$string['blockscontent'] = 'Block editor';
$string['blocksdescription'] = 'Content written in a block editor: text, images, tables, videos, accordions, reveals and flip cards.';
$string['cachedef_linkpreview'] = 'Link preview rate limit';
$string['cli_migratebadfilter'] = '--{$a} takes a course module or course id: a whole number.';
$string['cli_migratebothmodes'] = 'Choose one of --dry-run and --execute.';
$string['cli_migrateempty'] = 'Interaction {$a->id} (course module {$a->cmid}): nothing of its {$a->before} blocks survives the conversion; left as it was.';
$string['cli_migratefailed'] = 'Interaction {$a->id} (course module {$a->cmid}): FAILED and left as it was: {$a->error}';
$string['cli_migrateheadingdryrun'] = 'Block editor documents: dry run, nothing is changed (use --execute to convert)';
$string['cli_migrateheadingexecute'] = 'Block editor documents: converting';
$string['cli_migratehelp'] = 'Convert every stored Editor.js document of the block editor content type to the current format.

This is optional: a stored Editor.js document is converted whenever it is read, and saved in the current format the
next time it is edited. Run this to convert them all at once. Each document goes through the same conversion and
checks as a save: an image whose file is not in the interaction\'s own area is dropped, and files the converted
document no longer uses are deleted. Documents already converted are skipped, so a second run changes nothing. Each
document is converted on its own: one that fails is left as it was, reported, and the others go on.

Options:
  -h, --help      Show this help.
  --dry-run       Report what would be converted, and change nothing.
  --execute       Convert.
  --cmid=ID       Only the interactions of this course module.
  --courseid=ID   Only the interactions of this course.

Exactly one of --dry-run and --execute is required. The exit status is 1 when a document failed, 0 otherwise.

Example:
  php local/ivblocks/cli/migrate.php --dry-run --courseid=2';
$string['cli_migratenocontext'] = 'its course module has no context, so its images cannot be checked';
$string['cli_migraterow'] = 'Interaction {$a->id} (course module {$a->cmid}): {$a->before} Editor.js blocks, {$a->after} blocks after; images kept {$a->kept}, dropped {$a->dropped}; unused files deleted {$a->pruned}.';
$string['cli_migratesummary'] = 'Interactions read: {$a->rows}. Converted: {$a->converted}. Already converted: {$a->skipped}. Left as they were: {$a->empty} with nothing to keep, {$a->unreadable} unreadable, {$a->failed} failed. Images kept: {$a->imageskept}, dropped: {$a->imagesdropped}. Unused files deleted: {$a->pruned}.';
$string['cli_migrateunreadable'] = 'Interaction {$a->id} (course module {$a->cmid}): its content is not a document; left as it was.';
$string['content'] = 'Content';
$string['contenterror'] = 'The stored content does not fit the editor, so it was not opened. Close this form without saving to keep the content as it is.';
$string['ed_accordionaddpanel'] = 'Add panel';
$string['ed_accordionbody'] = 'Panel content';
$string['ed_accordionexclusive'] = 'One panel open at a time';
$string['ed_accordionopen'] = 'Open when the page loads';
$string['ed_accordionpanel'] = 'Panel';
$string['ed_accordiontitle'] = 'Panel title';
$string['ed_aligncenter'] = 'Centre';
$string['ed_alignjustify'] = 'Justify';
$string['ed_alignleft'] = 'Align left';
$string['ed_alignright'] = 'Align right';
$string['ed_animate'] = 'Entrance animation';
$string['ed_animatefade'] = 'Fade';
$string['ed_animatenone'] = 'None';
$string['ed_animateslideside'] = 'Slide in from the side';
$string['ed_animateslideup'] = 'Slide up';
$string['ed_animatezoom'] = 'Zoom';
$string['ed_back'] = 'Back';
$string['ed_blockgrip'] = 'Drag to move, or click for the block\'s actions';
$string['ed_blockmenu'] = 'Block actions';
$string['ed_bookmarkblocked'] = 'This site cannot be reached from Moodle.';
$string['ed_bookmarkdescription'] = 'Description';
$string['ed_bookmarkfailed'] = 'The preview could not be fetched. Fill in the fields by hand.';
$string['ed_bookmarkfetch'] = 'Fetch preview';
$string['ed_bookmarkinvalid'] = 'Use a web address (http or https).';
$string['ed_bookmarkpublisher'] = 'Site';
$string['ed_bookmarkratelimit'] = 'Too many previews in a minute. Try again shortly.';
$string['ed_bookmarkthumbremove'] = 'Remove image';
$string['ed_bookmarktitle'] = 'Title';
$string['ed_buttonalign'] = 'Alignment';
$string['ed_buttonaligncenter'] = 'Center';
$string['ed_buttonalignleft'] = 'Left';
$string['ed_buttontext'] = 'Button text';
$string['ed_buttontextempty'] = 'Write the text of the button.';
$string['ed_buttonurl'] = 'Link';
$string['ed_calloutemoji'] = 'Emoji';
$string['ed_calloutemojinone'] = 'No emoji';
$string['ed_callouttone'] = 'Tone';
$string['ed_callouttonedanger'] = 'Danger';
$string['ed_callouttoneinfo'] = 'Information';
$string['ed_callouttoneneutral'] = 'Neutral';
$string['ed_callouttonesuccess'] = 'Success';
$string['ed_callouttonewarning'] = 'Warning';
$string['ed_convertto'] = 'Turn into';
$string['ed_delete'] = 'Delete';
$string['ed_duplicate'] = 'Duplicate';
$string['ed_editorhelp'] = 'Type / to insert a block. Alt+F10 moves to the toolbar of the selected text, image or table, and Escape comes back to the text. Alt+Up and Alt+Down move the current block. Ctrl+/ (Cmd+/ on a Mac) opens the block\'s menu, with its entrance animation. Ctrl+K (Cmd+K on a Mac) edits a link.';
$string['ed_embedhelp'] = 'Paste a link from YouTube, Vimeo, Google Slides or Google Docs, H5P.com or GeoGebra. A Google Slides or Docs file must be published to the web first (File, Share, Publish to web).';
$string['ed_embedinvalid'] = 'This link is not from a supported service.';
$string['ed_embedurl'] = 'Link to embed';
$string['ed_emojigrid'] = 'Emoji';
$string['ed_emojihelp'] = 'Your system has a fuller picker: Windows key + . (full stop) on Windows, Control + Command + Space on a Mac.';
$string['ed_filecaption'] = 'Description';
$string['ed_filetitle'] = 'Title';
$string['ed_filetoolarge'] = 'The file is larger than {$a}.';
$string['ed_filetype'] = 'This type of file cannot be added here.';
$string['ed_flipcardback'] = 'Back of the card';
$string['ed_flipcardfront'] = 'Front of the card';
$string['ed_flipcardimage'] = 'Front image';
$string['ed_formatting'] = 'Formatting';
$string['ed_front'] = 'Front';
$string['ed_fulltoolbar'] = 'Editor actions';
$string['ed_galleryadd'] = 'Add images';
$string['ed_gallerycaption'] = 'Gallery caption';
$string['ed_gallerymoveleft'] = 'Move left';
$string['ed_gallerymoveright'] = 'Move right';
$string['ed_galleryremove'] = 'Remove image';
$string['ed_heading2'] = 'Heading 2';
$string['ed_heading3'] = 'Heading 3';
$string['ed_heading4'] = 'Heading 4';
$string['ed_highlightblue'] = 'Blue';
$string['ed_highlightgreen'] = 'Green';
$string['ed_highlightgrey'] = 'Grey';
$string['ed_highlightnone'] = 'No highlight';
$string['ed_highlightred'] = 'Red';
$string['ed_highlightyellow'] = 'Yellow';
$string['ed_imagealt'] = 'Alternative text';
$string['ed_imagecaption'] = 'Caption';
$string['ed_imagepending'] = 'This image has no file yet. Choose one; an image without a file is not saved.';
$string['ed_imagereplace'] = 'Replace image';
$string['ed_imagestretch'] = 'Stretch image';
$string['ed_imageupload'] = 'Upload an image';
$string['ed_insertbelow'] = 'Insert a block below';
$string['ed_limitblocks'] = 'A document holds at most {$a} blocks.';
$string['ed_limitcontainer'] = 'A panel, an answer, a callout, the back of a card, a quote, a list item or a table cell holds at most {$a} blocks.';
$string['ed_limitflipcards'] = 'Flip cards next to each other make one grid of at most {$a} cards. Put another block between two cards to start a new grid.';
$string['ed_limitgallery'] = 'A gallery holds at most {$a} images.';
$string['ed_limitpanels'] = 'An accordion holds at most {$a} panels.';
$string['ed_limittoc'] = 'A document holds one table of contents.';
$string['ed_linkadd'] = 'Add a link';
$string['ed_linkinvalid'] = 'Use a web address (http or https), an email link (mailto) or a relative link.';
$string['ed_linkremove'] = 'Remove link';
$string['ed_linkurl'] = 'Link address';
$string['ed_markdownconvert'] = 'Convert to blocks';
$string['ed_markdownempty'] = 'There is no Markdown to import: type or paste it, or open a file.';
$string['ed_markdownfileerror'] = 'The file could not be read as text.';
$string['ed_markdownfiletoolarge'] = 'The file is larger than {$a}. Import a shorter document, or paste it in parts.';
$string['ed_markdownimport'] = 'Import Markdown';
$string['ed_markdownopen'] = 'Open a Markdown file';
$string['ed_markdownplaceholder'] = 'Paste or type Markdown here';
$string['ed_markdowntext'] = 'Markdown text';
$string['ed_mathfilteroff'] = 'The MathJax filter is off in this activity: learners will see the TeX source, not the formula.';
$string['ed_mathfiltersettings'] = 'Filter settings';
$string['ed_mathhelp'] = 'Formulas are drawn on the learner\'s page by Moodle\'s MathJax filter; the preview here may be missing.';
$string['ed_mathinline'] = 'Formula';
$string['ed_mathnopreview'] = 'Not previewed here: the page draws it with MathJax.';
$string['ed_mathpreview'] = 'Preview';
$string['ed_mathtex'] = 'TeX';
$string['ed_mathtoolong'] = 'A formula holds at most {$a} characters.';
$string['ed_more'] = 'More';
$string['ed_movedown'] = 'Move down';
$string['ed_moveup'] = 'Move up';
$string['ed_nothingfound'] = 'Nothing found';
$string['ed_pasteblocksdropped'] = 'Blocks left out because the document, or the block they went into, is full: {$a}.';
$string['ed_pastecolumnsdropped'] = 'A table holds at most {$a->max} columns: the last {$a->count} columns were left out.';
$string['ed_pastefilesforeign'] = 'Files that could not be copied with the pasted content were left out: {$a}. Add them again from the "/" menu or in their block.';
$string['ed_pasteimagesforeign'] = 'Images of another page come without their file. Images found: {$a}; choose a file for each, or it is not saved.';
$string['ed_pasteimagespending'] = 'Images are not imported from Markdown. Images found: {$a}; choose a file for each, or it is not saved.';
$string['ed_pasteimagesskipped'] = 'Images that could not be copied from the pasted content: {$a}. Add them from the "/" menu.';
$string['ed_pastelistflattened'] = 'Lists nest at most {$a} levels deep: deeper items were moved up to the last level.';
$string['ed_pastelistsplit'] = 'A list holds at most {$a} items: a longer list continues in another list.';
$string['ed_pastetablesplit'] = 'A table holds at most {$a} rows: a longer table was split into several, each with its heading row.';
$string['ed_redo'] = 'Redo';
$string['ed_revealbody'] = 'Hidden answer';
$string['ed_reveallabel'] = 'Button label';
$string['ed_revealprompt'] = 'Question or prompt (optional)';
$string['ed_slashdesc_accordion'] = 'Panels that open and close';
$string['ed_slashdesc_audio'] = 'An audio file with a player';
$string['ed_slashdesc_bookmark'] = 'A link shown as a card with its title and image';
$string['ed_slashdesc_bulletlist'] = 'A list with bullets';
$string['ed_slashdesc_button'] = 'A call to action that links somewhere';
$string['ed_slashdesc_callout'] = 'A box that stands out, with a tone and an emoji';
$string['ed_slashdesc_divider'] = 'A line between two parts';
$string['ed_slashdesc_embed'] = 'YouTube, Vimeo, Google Slides and Docs, H5P, GeoGebra';
$string['ed_slashdesc_emoji'] = 'Pick an emoji from a small grid';
$string['ed_slashdesc_file'] = 'A document to download';
$string['ed_slashdesc_flipcard'] = 'A card that turns over to show its back';
$string['ed_slashdesc_gallery'] = 'Two to nine images in rows';
$string['ed_slashdesc_heading2'] = 'A large section heading';
$string['ed_slashdesc_heading3'] = 'A medium heading';
$string['ed_slashdesc_heading4'] = 'A small heading';
$string['ed_slashdesc_image'] = 'Upload a picture from your computer';
$string['ed_slashdesc_markdown'] = 'Convert Markdown text or a file into blocks';
$string['ed_slashdesc_math'] = 'A formula written in TeX';
$string['ed_slashdesc_moodleimage'] = 'Pick a picture from Moodle files';
$string['ed_slashdesc_orderedlist'] = 'A numbered list';
$string['ed_slashdesc_paragraph'] = 'Plain text';
$string['ed_slashdesc_quote'] = 'Set a passage apart as a quotation';
$string['ed_slashdesc_reveal'] = 'A hidden answer shown on a click';
$string['ed_slashdesc_table'] = 'Rows and columns';
$string['ed_slashdesc_toc'] = 'Links to the headings of this page';
$string['ed_slashdesc_video'] = 'A video file with a player and captions';
$string['ed_slashlabel'] = 'Insert a block';
$string['ed_subscript'] = 'Subscript';
$string['ed_superscript'] = 'Superscript';
$string['ed_tableaddcolumnleft'] = 'Add column to the left';
$string['ed_tableaddcolumnright'] = 'Add column to the right';
$string['ed_tableaddrowabove'] = 'Add row above';
$string['ed_tableaddrowbelow'] = 'Add row below';
$string['ed_tabledelete'] = 'Delete table';
$string['ed_tabledeletecolumn'] = 'Delete column';
$string['ed_tabledeleterow'] = 'Delete row';
$string['ed_tableheaderrow'] = 'Header row';
$string['ed_tablemaxcolumns'] = 'A table holds at most {$a} columns.';
$string['ed_tablemaxrows'] = 'A table holds at most {$a} rows.';
$string['ed_tablemerge'] = 'Merge cells';
$string['ed_tablesplit'] = 'Split cell';
$string['ed_textcolour'] = 'Text colour';
$string['ed_textcolournone'] = 'Default colour';
$string['ed_tocempty'] = 'Headings you add (levels 2 to 4) are listed here.';
$string['ed_toolaccordion'] = 'Accordion';
$string['ed_toolaudio'] = 'Audio';
$string['ed_toolbold'] = 'Bold';
$string['ed_toolbookmark'] = 'Link preview';
$string['ed_toolbutton'] = 'Button';
$string['ed_tooldelimiter'] = 'Divider';
$string['ed_toolembed'] = 'Embed';
$string['ed_toolemoji'] = 'Emoji';
$string['ed_toolfile'] = 'File';
$string['ed_toolflipcard'] = 'Flip card';
$string['ed_toolgallery'] = 'Gallery';
$string['ed_toolimage'] = 'Image';
$string['ed_toolinlinecode'] = 'Inline code';
$string['ed_toolitalic'] = 'Italic';
$string['ed_toollink'] = 'Link';
$string['ed_toolmarker'] = 'Highlight';
$string['ed_toolmath'] = 'Formula (TeX)';
$string['ed_toolmoodleimage'] = 'Image from Moodle files';
$string['ed_toolorderedlist'] = 'Numbered list';
$string['ed_toolquote'] = 'Quote';
$string['ed_toolreveal'] = 'Reveal';
$string['ed_toolstrike'] = 'Strikethrough';
$string['ed_tooltable'] = 'Table';
$string['ed_tooltext'] = 'Text';
$string['ed_tooltoc'] = 'Table of contents';
$string['ed_toolunderline'] = 'Underline';
$string['ed_toolunorderedlist'] = 'Bulleted list';
$string['ed_toolvideo'] = 'Video file';
$string['ed_toolwarning'] = 'Callout';
$string['ed_undo'] = 'Undo';
$string['ed_videoloop'] = 'Loop';
$string['ed_videoposter'] = 'Cover image';
$string['ed_videoposterremove'] = 'Remove cover image';
$string['ed_videotrackadd'] = 'Add subtitles (.vtt)';
$string['ed_videotracklabel'] = 'Label';
$string['ed_videotracklang'] = 'Language';
$string['ed_videotracklanginvalid'] = 'Use a language code such as en or pt-BR.';
$string['ed_videotrackremove'] = 'Remove subtitles';
$string['ed_videotracks'] = 'Subtitles';
$string['ed_warningmessage'] = 'Message';
$string['ed_warningtitle'] = 'Title';
$string['emptydocument'] = 'Add at least one block.';
$string['filesnotkept'] = 'The interaction was saved without some of its images or files, which could not be kept: {$a}. Edit it and add them again.';
$string['fileuploadfailed'] = 'The file could not be uploaded: {$a}';
$string['fullscreenenter'] = 'Expand to full screen';
$string['fullscreenexit'] = 'Exit full screen';
$string['galleryopenimage'] = 'Open image {$a->n} of {$a->total}';
$string['imagetypeunsupported'] = 'This site cannot keep {$a->type} images. Use one of these types: {$a->allowed}.';
$string['imageuploadfailed'] = 'The image could not be uploaded: {$a}';
$string['insertfailed'] = 'The content could not be inserted here.';
$string['nokeptblocks'] = 'None of the blocks could be kept: an image whose file is missing, or a block with no content, is dropped.';
$string['placeholder'] = 'Type / for blocks';
$string['pluginname'] = 'Block editor content type';
$string['privacy:metadata'] = 'The block editor content type stores no personal data; documents are kept with the Flexbook interaction.';
$string['revealdefaultlabel'] = 'Show answer';
$string['savewaiting'] = 'Waiting for a file or a preview. The interaction is saved when it arrives; cancel to leave it unsaved.';
$string['toclabel'] = 'Contents';
