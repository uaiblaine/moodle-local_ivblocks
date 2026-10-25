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
 * The editor modules (amd/src/editor/) import no core module, so every text they show reaches them in the
 * tool config, which the form prints in the holder's data-toolconfig attribute (templates/editor.mustache)
 * and local_ivblocks/fbmain hands to the editor. The messages fbmain shows itself it reads with core/str.
 *
 * @package    local_ivblocks
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
class editor_strings {
    /**
     * Every text the editor shows, in the current language, by the part of the editor that shows it.
     *
     * - label and placeholder: the editor's accessible name and the text of its empty line;
     * - toolbar: the fixed toolbar's buttons (amd/src/editor/toolbar.js);
     * - prompt: the link and video prompts;
     * - nodes and image: the controls of our node views (amd/src/editor/nodes.js);
     * - highlights: the highlight colours the editor offers, exactly document::HIGHLIGHT_COLOURS, each with
     *   the value the mark stores and its name.
     *
     * @return array Section => key => text; highlights is a list of ['name', 'color', 'label'].
     */
    public static function tool_config(): array {
        $highlights = [];
        foreach (document::HIGHLIGHT_COLOURS as $name => $color) {
            $highlights[] = ['name' => $name, 'color' => $color, 'label' => self::colour_name($name)];
        }
        return [
            'label' => self::str('content'),
            'placeholder' => self::str('placeholder'),
            'toolbar' => [
                'label' => self::str('ed_formatting'),
                'heading' => self::str('ed_toolheading'),
                'paragraph' => self::str('ed_tooltext'),
                'heading2' => self::str('ed_heading2'),
                'heading3' => self::str('ed_heading3'),
                'heading4' => self::str('ed_heading4'),
                'bold' => self::str('ed_toolbold'),
                'italic' => self::str('ed_toolitalic'),
                'highlight' => self::str('ed_toolmarker'),
                'highlightNone' => self::str('ed_highlightnone'),
                'link' => self::str('ed_toollink'),
                'bulletList' => self::str('ed_toolunorderedlist'),
                'orderedList' => self::str('ed_toolorderedlist'),
                'image' => self::str('ed_toolimage'),
                'moodleImage' => self::str('ed_toolmoodleimage'),
                'table' => self::str('ed_tooltable'),
                'embed' => self::str('ed_toolembed'),
                'accordion' => self::str('ed_toolaccordion'),
                'reveal' => self::str('ed_toolreveal'),
                'flipcard' => self::str('ed_toolflipcard'),
                'callout' => self::str('ed_toolwarning'),
            ],
            'prompt' => [
                'link' => self::str('ed_linkadd'),
                'embed' => self::str('ed_embedurl'),
                'embedInvalid' => self::str('ed_embedinvalid'),
                'ok' => get_string('ok'),
                'cancel' => get_string('cancel'),
            ],
            'nodes' => [
                'delete' => self::str('ed_delete'),
                'callout' => self::str('ed_toolwarning'),
                'calloutTitle' => self::str('ed_warningtitle'),
                'calloutBody' => self::str('ed_warningmessage'),
                'accordion' => self::str('ed_toolaccordion'),
                'exclusive' => self::str('ed_accordionexclusive'),
                'addPanel' => self::str('ed_accordionaddpanel'),
                'panel' => self::str('ed_accordionpanel'),
                'panelOpen' => self::str('ed_accordionopen'),
                'panelTitle' => self::str('ed_accordiontitle'),
                'panelBody' => self::str('ed_accordionbody'),
                'reveal' => self::str('ed_toolreveal'),
                'revealLabel' => self::str('ed_reveallabel'),
                'revealDefaultLabel' => self::str('revealdefaultlabel'),
                'revealPrompt' => self::str('ed_revealprompt'),
                'revealBody' => self::str('ed_revealbody'),
                'flipcard' => self::str('ed_toolflipcard'),
                'flipcardFront' => self::str('ed_flipcardfront'),
                'flipcardBack' => self::str('ed_flipcardback'),
                'flipcardImage' => self::str('ed_flipcardimage'),
                'imageUpload' => self::str('ed_imageupload'),
                'moodleImage' => self::str('ed_toolmoodleimage'),
                'embed' => self::str('ed_toolembed'),
            ],
            'image' => [
                'image' => self::str('ed_toolimage'),
                'alt' => self::str('ed_imagealt'),
                'caption' => self::str('ed_imagecaption'),
                'wide' => self::str('ed_imagestretch'),
            ],
            'highlights' => $highlights,
        ];
    }

    /**
     * The name of a highlight colour; a literal string id per colour, since ids are never built.
     *
     * @param string $name A key of document::HIGHLIGHT_COLOURS.
     * @return string
     */
    public static function colour_name(string $name): string {
        return match ($name) {
            'yellow' => self::str('ed_highlightyellow'),
            'green' => self::str('ed_highlightgreen'),
            'blue' => self::str('ed_highlightblue'),
            'red' => self::str('ed_highlightred'),
            'grey' => self::str('ed_highlightgrey'),
            default => $name,
        };
    }

    /**
     * A string of this plugin.
     *
     * @param string $id The string id.
     * @return string
     */
    private static function str(string $id): string {
        return get_string($id, 'local_ivblocks');
    }
}
