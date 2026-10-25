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
$string['content'] = 'Content';
$string['contenterror'] = 'The stored content does not fit the editor, so it was not opened. Close this form without saving to keep the content as it is.';
$string['ed_accordionaddpanel'] = 'Add panel';
$string['ed_accordionbody'] = 'Panel content';
$string['ed_accordionexclusive'] = 'One panel open at a time';
$string['ed_accordionopen'] = 'Open when the page loads';
$string['ed_accordionpanel'] = 'Panel';
$string['ed_accordiontitle'] = 'Panel title';
$string['ed_convertto'] = 'Convert to';
$string['ed_delete'] = 'Delete';
$string['ed_embedinvalid'] = 'This link is not a YouTube or Vimeo video.';
$string['ed_embedurl'] = 'YouTube or Vimeo link';
$string['ed_flipcardback'] = 'Back of the card';
$string['ed_flipcardfront'] = 'Front of the card';
$string['ed_flipcardimage'] = 'Front image';
$string['ed_formatting'] = 'Formatting';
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
$string['ed_imagealthelp'] = 'Describe the image for someone who cannot see it. When this is empty, the caption is used.';
$string['ed_imagecaption'] = 'Caption';
$string['ed_imagestretch'] = 'Stretch image';
$string['ed_imageupload'] = 'Upload an image';
$string['ed_linkadd'] = 'Add a link';
$string['ed_markdownconvert'] = 'Convert to blocks';
$string['ed_markdownopen'] = 'Open a Markdown file';
$string['ed_markdownplaceholder'] = 'Paste or type Markdown here';
$string['ed_movedown'] = 'Move down';
$string['ed_moveup'] = 'Move up';
$string['ed_nothingfound'] = 'Nothing found';
$string['ed_revealbody'] = 'Hidden answer';
$string['ed_reveallabel'] = 'Button label';
$string['ed_revealprompt'] = 'Question or prompt (optional)';
$string['ed_tableaddcolumnleft'] = 'Add column to the left';
$string['ed_tableaddcolumnright'] = 'Add column to the right';
$string['ed_tableaddrowabove'] = 'Add row above';
$string['ed_tableaddrowbelow'] = 'Add row below';
$string['ed_tabledeletecolumn'] = 'Delete column';
$string['ed_tabledeleterow'] = 'Delete row';
$string['ed_tablewithheadings'] = 'With headings';
$string['ed_tablewithoutheadings'] = 'Without headings';
$string['ed_toolaccordion'] = 'Accordion';
$string['ed_toolbold'] = 'Bold';
$string['ed_tooldelimiter'] = 'Delimiter';
$string['ed_toolembed'] = 'Video';
$string['ed_toolflipcard'] = 'Flip card';
$string['ed_toolheading'] = 'Heading';
$string['ed_toolimage'] = 'Image';
$string['ed_toolinlinecode'] = 'Inline code';
$string['ed_toolitalic'] = 'Italic';
$string['ed_toollink'] = 'Link';
$string['ed_toolmarkdown'] = 'Markdown';
$string['ed_toolmarker'] = 'Highlight';
$string['ed_toolmoodleimage'] = 'Image from Moodle files';
$string['ed_toolorderedlist'] = 'Numbered list';
$string['ed_toolquote'] = 'Quote';
$string['ed_toolreveal'] = 'Reveal';
$string['ed_tooltable'] = 'Table';
$string['ed_tooltext'] = 'Text';
$string['ed_toolunderline'] = 'Underline';
$string['ed_toolunorderedlist'] = 'Bulleted list';
$string['ed_toolwarning'] = 'Callout';
$string['ed_warningmessage'] = 'Message';
$string['ed_warningtitle'] = 'Title';
$string['emptydocument'] = 'Add at least one block.';
$string['fullscreenenter'] = 'Expand to full screen';
$string['fullscreenexit'] = 'Exit full screen';
$string['imagetypeunsupported'] = 'This site cannot keep {$a->type} images. Use one of these types: {$a->allowed}.';
$string['imageuploadfailed'] = 'The image could not be uploaded: {$a}';
$string['insertfailed'] = 'The content could not be inserted here.';
$string['markdowncut'] = 'Part of the Markdown was left out: a document keeps at most 500 blocks, a list level 200 items and a table 50 rows by 12 columns.';
$string['markdownfileerror'] = 'The file could not be read as text.';
$string['markdownimages'] = 'Images are not imported from Markdown. Images found: {$a}; each one is now a button to choose its file from Moodle files.';
$string['nokeptblocks'] = 'None of the blocks could be kept: an image whose file is missing, or a block with no content, is dropped.';
$string['pasteblocksdropped'] = 'The pasted content was cut short: a document holds at most 500 blocks, and {$a} more would not fit.';
$string['pastecolumnsdropped'] = 'A pasted table had more columns than a table can hold (12); the last {$a} were left out.';
$string['pasteimagesskipped'] = 'Images that could not be copied from the pasted content: {$a}. Add them with the image button.';
$string['pastetablesplit'] = 'A pasted table had more than 50 rows, so it was split into several tables, each with its heading row.';
$string['placeholder'] = 'Type text, or insert blocks from the toolbar';
$string['pluginname'] = 'Block editor content type';
$string['privacy:metadata'] = 'The block editor content type stores no personal data; documents are kept with the Flexbook interaction.';
$string['revealdefaultlabel'] = 'Show answer';
