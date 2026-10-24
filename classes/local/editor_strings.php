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

namespace local_ivblocks\local;

/**
 * The editor's interface strings, from this plugin's language packs.
 *
 * Editor.js translates by its English source strings, not by ids: its `i18n.messages` dictionary maps
 * a section path and the English text to the translation. MESSAGES lists every source string the
 * vendored builds pass through i18n (taken from amd/src/libraries, see docs/VENDOR.md), each with the
 * literal id of its lang string. A library upgrade that adds or rewords one shows it in English without
 * any error, which is why docs/VENDOR.md asks for a grep of these strings on every upgrade.
 *
 * @package    local_ivblocks
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
class editor_strings {
    /**
     * @var array Section path (dot-separated, as Editor.js nests it) => [English source string => lang string id].
     */
    public const MESSAGES = [
        'ui.blockTunes.toggler' => [
            'Click to tune' => 'ed_clicktotune',
            'or drag to move' => 'ed_ordragtomove',
        ],
        'ui.inlineToolbar.converter' => [
            'Convert to' => 'ed_convertto',
        ],
        'ui.toolbar.toolbox' => [
            'Add' => 'ed_add',
        ],
        'ui.popover' => [
            'Filter' => 'ed_filter',
            'Nothing found' => 'ed_nothingfound',
            'Convert to' => 'ed_convertto',
        ],
        'toolNames' => [
            'Text' => 'ed_tooltext',
            'Heading' => 'ed_toolheading',
            'Unordered List' => 'ed_toolunorderedlist',
            'Ordered List' => 'ed_toolorderedlist',
            'Image' => 'ed_toolimage',
            'Quote' => 'ed_toolquote',
            'Delimiter' => 'ed_tooldelimiter',
            'Table' => 'ed_tooltable',
            'Warning' => 'ed_toolwarning',
            'Link' => 'ed_toollink',
            'Bold' => 'ed_toolbold',
            'Italic' => 'ed_toolitalic',
            'Underline' => 'ed_toolunderline',
            'Marker' => 'ed_toolmarker',
            'InlineCode' => 'ed_toolinlinecode',
        ],
        'tools.header' => [
            'Heading 2' => 'ed_heading2',
            'Heading 3' => 'ed_heading3',
            'Heading 4' => 'ed_heading4',
        ],
        'tools.list' => [
            'Unordered' => 'ed_listunordered',
            'Ordered' => 'ed_listordered',
            'Checklist' => 'ed_listchecklist',
            'Start with' => 'ed_liststartwith',
            'Counter type' => 'ed_listcountertype',
            'Numeric' => 'ed_listnumeric',
            'Lower Roman' => 'ed_listlowerroman',
            'Upper Roman' => 'ed_listupperroman',
            'Lower Alpha' => 'ed_listloweralpha',
            'Upper Alpha' => 'ed_listupperalpha',
        ],
        'tools.image' => [
            'Select an Image' => 'ed_imageselect',
            'Caption' => 'ed_imagecaption',
            'Couldn’t upload image. Please try another.' => 'ed_imageuploaderror',
            'With border' => 'ed_imagewithborder',
            'Stretch image' => 'ed_imagestretch',
            'With background' => 'ed_imagewithbackground',
            'With caption' => 'ed_imagewithcaption',
        ],
        'tools.quote' => [
            'Enter a quote' => 'ed_quoteenter',
            'Enter a caption' => 'ed_entercaption',
            'Align Left' => 'ed_quotealignleft',
            'Align Center' => 'ed_quotealigncenter',
        ],
        'tools.table' => [
            'Add column to left' => 'ed_tableaddcolumnleft',
            'Add column to right' => 'ed_tableaddcolumnright',
            'Delete column' => 'ed_tabledeletecolumn',
            'Add row above' => 'ed_tableaddrowabove',
            'Add row below' => 'ed_tableaddrowbelow',
            'Delete row' => 'ed_tabledeleterow',
            'With headings' => 'ed_tablewithheadings',
            'Without headings' => 'ed_tablewithoutheadings',
            'Heading' => 'ed_tableheading',
            'Stretch' => 'ed_tablestretch',
            'Collapse' => 'ed_tablecollapse',
        ],
        'tools.embed' => [
            'Enter a caption' => 'ed_entercaption',
        ],
        'tools.link' => [
            'Add a link' => 'ed_linkadd',
        ],
        'tools.stub' => [
            'The block can not be displayed correctly.' => 'ed_stub',
        ],
        'blockTunes.delete' => [
            'Delete' => 'ed_delete',
            'Click to delete' => 'ed_clicktodelete',
        ],
        'blockTunes.moveUp' => [
            'Move up' => 'ed_moveup',
        ],
        'blockTunes.moveDown' => [
            'Move down' => 'ed_movedown',
        ],
    ];

    /**
     * The `i18n.messages` dictionary for Editor.js, in the current language.
     *
     * @return array Nested sections, each mapping an English source string to its translation.
     */
    public static function messages(): array {
        $messages = [];
        foreach (self::MESSAGES as $path => $strings) {
            $node = &$messages;
            foreach (explode('.', $path) as $section) {
                $node[$section] = $node[$section] ?? [];
                $node = &$node[$section];
            }
            foreach ($strings as $source => $id) {
                $node[$source] = get_string($id, 'local_ivblocks');
            }
            unset($node);
        }
        return $messages;
    }

    /**
     * The tool settings that take their text as configuration rather than through Editor.js i18n: the
     * warning tool's placeholders, and every text of this plugin's own tools.
     *
     * @return array Tool name => config keys and their text, in the current language.
     */
    public static function tool_config(): array {
        return [
            'warning' => [
                'titlePlaceholder' => get_string('ed_warningtitle', 'local_ivblocks'),
                'messagePlaceholder' => get_string('ed_warningmessage', 'local_ivblocks'),
            ],
            'moodleimage' => [
                'title' => get_string('ed_toolmoodleimage', 'local_ivblocks'),
                'choose' => get_string('ed_moodleimagechoose', 'local_ivblocks'),
            ],
            'accordion' => [
                'title' => get_string('ed_toolaccordion', 'local_ivblocks'),
                'titlePlaceholder' => get_string('ed_accordiontitle', 'local_ivblocks'),
                'bodyPlaceholder' => get_string('ed_accordionbody', 'local_ivblocks'),
                'open' => get_string('ed_accordionopen', 'local_ivblocks'),
                'exclusive' => get_string('ed_accordionexclusive', 'local_ivblocks'),
            ],
            'reveal' => [
                'title' => get_string('ed_toolreveal', 'local_ivblocks'),
                'promptPlaceholder' => get_string('ed_revealprompt', 'local_ivblocks'),
                'labelPlaceholder' => get_string('ed_reveallabel', 'local_ivblocks'),
                'bodyPlaceholder' => get_string('ed_revealbody', 'local_ivblocks'),
                'defaultLabel' => get_string('revealdefaultlabel', 'local_ivblocks'),
            ],
            'imageAlt' => [
                'title' => get_string('ed_imagealt', 'local_ivblocks'),
                'help' => get_string('ed_imagealthelp', 'local_ivblocks'),
            ],
            'flipcard' => [
                'title' => get_string('ed_toolflipcard', 'local_ivblocks'),
                'frontPlaceholder' => get_string('ed_flipcardfront', 'local_ivblocks'),
                'backPlaceholder' => get_string('ed_flipcardback', 'local_ivblocks'),
            ],
            'markdown' => [
                'title' => get_string('ed_toolmarkdown', 'local_ivblocks'),
                'placeholder' => get_string('ed_markdownplaceholder', 'local_ivblocks'),
                'open' => get_string('ed_markdownopen', 'local_ivblocks'),
                'convert' => get_string('ed_markdownconvert', 'local_ivblocks'),
            ],
        ];
    }
}
