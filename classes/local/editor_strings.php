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
    /** @var string Where the editor writes a note's number (amd/src/editor/paste.js noteOf()). */
    public const COUNT = '{count}';

    /** @var int The largest Markdown file the import reads, in bytes: amd/src/editor/markdown.js FILE_MAX, which must agree. */
    public const MARKDOWN_FILE_MAX = 2097152;

    /**
     * Every text the editor shows, in the current language, by the part of the editor that shows it.
     *
     * - label, placeholder and help: the editor's accessible name, the text of its empty line, and the keyboard
     *   help its description reads out (amd/src/editor/editor.js);
     * - slash: the "/" menu and its entries (amd/src/editor/slash.js), whose keys are the ids of commands.js SLASH_ITEMS,
     *   each with its one-line description under `<id>Desc`;
     * - selection and link: the toolbar over selected text and its link popover (amd/src/editor/bubble.js);
     * - prompt: the video popover;
     * - block: the block handles and the grip's menu (amd/src/editor/handles.js);
     * - table: the toolbar of a selected cell (amd/src/editor/tablebar.js), with the server's caps in its texts;
     * - limits: what the editor says when it refuses a change at one of the server's block caps
     *   (amd/src/editor/limits.js), keyed by the cap's name in fbform::editor_limits(), its number in the text;
     * - full: the small toolbar shown at full screen (amd/src/editor/toolbar.js);
     * - nodes and image: the controls of our node views (amd/src/editor/nodes.js, amd/src/editor/gallery.js); a gallery's
     *   images reuse the image section's alternative text and caption;
     * - media: the file, audio and video cards (amd/src/editor/media.js), and what the editor says when it refuses a file
     *   of a type the card does not keep or past the context's upload limit (a video's is the smaller of that limit and
     *   document::VIDEO_MAX_BYTES), each limit in core's display_size() in its text;
     * - bookmark: the bookmark card and its popover (amd/src/editor/bookmark.js), and what the author is told when the
     *   link preview service refuses (its rate limit, a host the site blocks, any other failure);
     * - markdown: the Markdown import dialogue (amd/src/editor/markdown.js);
     * - paste: the note on what a paste or an import left out or changed (amd/src/editor/paste.js NOTICES), each text
     *   with `{count}` where the editor puts its number, and the server's caps in it;
     * - emoji: the picker's group name and its help line (the characters are in amd/src/editor/emoji.js, with no names);
     * - math: the formula popover and node views (amd/src/editor/math.js), and what the teacher is told about the learner's
     *   page (PLAN-v4, D5): `filter` is whether Moodle's MathJax filter is active in the activity's context, which
     *   resolves the site's, the category's and the course's settings, and `filterSettings` the URL of the filter
     *   settings of that context for a user who may change them there, false for any other;
     * - highlights: the highlight colours the editor offers, exactly document::HIGHLIGHT_COLOURS, each with
     *   the value the mark stores and its name;
     * - textColours: the text colours the editor offers, exactly document::TEXT_COLOURS, each with its name (the
     *   palette name the mark stores) and its label;
     * - callouttones: the callout tones the editor offers, exactly document::CALLOUT_TONES, each with its name and label;
     * - animations: the entrance animations the grip's menu offers, exactly document::ANIMATIONS, each with its name and
     *   label (the menu's "None" is block.animateNone);
     * - frames: the permissions of each embed service's frame, embed::frame(), for the editor's preview
     *   (amd/src/editor/nodes.js embedView()).
     *
     * @param \context $context The activity's module context, whose filters and capabilities the `math` section reads.
     * @return array Section => key => text; highlights is a list of ['name', 'color', 'label'], textColours and
     *     callouttones and animations lists of ['name', 'label']; math.filter is a bool and math.filterSettings a URL or false;
     *     frames is service => ['sandbox', 'allow', 'fullscreen'].
     */
    public static function tool_config(\context $context): array {
        $highlights = [];
        foreach (document::HIGHLIGHT_COLOURS as $name => $color) {
            $highlights[] = ['name' => $name, 'color' => $color, 'label' => self::colour_name($name)];
        }
        $textcolours = [];
        foreach (document::TEXT_COLOURS as $name) {
            $textcolours[] = ['name' => $name, 'label' => self::colour_name($name)];
        }
        $callouttones = [];
        foreach (document::CALLOUT_TONES as $name) {
            $callouttones[] = ['name' => $name, 'label' => self::tone_name($name)];
        }
        $animations = [];
        foreach (document::ANIMATIONS as $name) {
            $animations[] = ['name' => $name, 'label' => self::animation_name($name)];
        }
        $frames = [];
        foreach (embed::SERVICES as $service) {
            $frames[$service] = embed::frame($service);
        }
        return [
            'label' => self::str('content'),
            'placeholder' => self::str('placeholder'),
            'help' => self::str('ed_editorhelp'),
            'slash' => [
                'label' => self::str('ed_slashlabel'),
                'empty' => self::str('ed_nothingfound'),
                'paragraph' => self::str('ed_tooltext'),
                'heading2' => self::str('ed_heading2'),
                'heading3' => self::str('ed_heading3'),
                'heading4' => self::str('ed_heading4'),
                'bulletList' => self::str('ed_toolunorderedlist'),
                'orderedList' => self::str('ed_toolorderedlist'),
                'quote' => self::str('ed_toolquote'),
                'divider' => self::str('ed_tooldelimiter'),
                'toc' => self::str('ed_tooltoc'),
                'table' => self::str('ed_tooltable'),
                'image' => self::str('ed_toolimage'),
                'gallery' => self::str('ed_toolgallery'),
                'file' => self::str('ed_toolfile'),
                'audio' => self::str('ed_toolaudio'),
                'video' => self::str('ed_toolvideo'),
                'moodleImage' => self::str('ed_toolmoodleimage'),
                'embed' => self::str('ed_toolembed'),
                'bookmark' => self::str('ed_toolbookmark'),
                'math' => self::str('ed_toolmath'),
                'accordion' => self::str('ed_toolaccordion'),
                'reveal' => self::str('ed_toolreveal'),
                'flipcard' => self::str('ed_toolflipcard'),
                'callout' => self::str('ed_toolwarning'),
                'button' => self::str('ed_toolbutton'),
                'emoji' => self::str('ed_toolemoji'),
                'markdown' => self::str('ed_markdownimport'),
                'paragraphDesc' => self::str('ed_slashdesc_paragraph'),
                'heading2Desc' => self::str('ed_slashdesc_heading2'),
                'heading3Desc' => self::str('ed_slashdesc_heading3'),
                'heading4Desc' => self::str('ed_slashdesc_heading4'),
                'bulletListDesc' => self::str('ed_slashdesc_bulletlist'),
                'orderedListDesc' => self::str('ed_slashdesc_orderedlist'),
                'quoteDesc' => self::str('ed_slashdesc_quote'),
                'dividerDesc' => self::str('ed_slashdesc_divider'),
                'tocDesc' => self::str('ed_slashdesc_toc'),
                'tableDesc' => self::str('ed_slashdesc_table'),
                'imageDesc' => self::str('ed_slashdesc_image'),
                'galleryDesc' => self::str('ed_slashdesc_gallery'),
                'fileDesc' => self::str('ed_slashdesc_file'),
                'audioDesc' => self::str('ed_slashdesc_audio'),
                'videoDesc' => self::str('ed_slashdesc_video'),
                'moodleImageDesc' => self::str('ed_slashdesc_moodleimage'),
                'embedDesc' => self::str('ed_slashdesc_embed'),
                'bookmarkDesc' => self::str('ed_slashdesc_bookmark'),
                'mathDesc' => self::str('ed_slashdesc_math'),
                'accordionDesc' => self::str('ed_slashdesc_accordion'),
                'revealDesc' => self::str('ed_slashdesc_reveal'),
                'flipcardDesc' => self::str('ed_slashdesc_flipcard'),
                'calloutDesc' => self::str('ed_slashdesc_callout'),
                'buttonDesc' => self::str('ed_slashdesc_button'),
                'emojiDesc' => self::str('ed_slashdesc_emoji'),
                'markdownDesc' => self::str('ed_slashdesc_markdown'),
            ],
            'selection' => [
                'label' => self::str('ed_formatting'),
                'bold' => self::str('ed_toolbold'),
                'italic' => self::str('ed_toolitalic'),
                'underline' => self::str('ed_toolunderline'),
                'strike' => self::str('ed_toolstrike'),
                'code' => self::str('ed_toolinlinecode'),
                'highlight' => self::str('ed_toolmarker'),
                'highlightNone' => self::str('ed_highlightnone'),
                'textColor' => self::str('ed_textcolour'),
                'textColorNone' => self::str('ed_textcolournone'),
                'link' => self::str('ed_toollink'),
                'math' => self::str('ed_mathinline'),
                'subscript' => self::str('ed_subscript'),
                'superscript' => self::str('ed_superscript'),
                'alignLeft' => self::str('ed_alignleft'),
                'alignCenter' => self::str('ed_aligncenter'),
                'alignRight' => self::str('ed_alignright'),
                'alignJustify' => self::str('ed_alignjustify'),
                'more' => self::str('ed_more'),
                'turnInto' => self::str('ed_convertto'),
            ],
            'link' => [
                'add' => self::str('ed_linkadd'),
                'edit' => self::str('ed_toollink'),
                'url' => self::str('ed_linkurl'),
                'remove' => self::str('ed_linkremove'),
                'invalid' => self::str('ed_linkinvalid'),
                'ok' => get_string('ok'),
                'cancel' => get_string('cancel'),
            ],
            'prompt' => [
                'embed' => self::str('ed_embedurl'),
                'embedHelp' => self::str('ed_embedhelp'),
                'embedInvalid' => self::str('ed_embedinvalid'),
                'ok' => get_string('ok'),
                'cancel' => get_string('cancel'),
            ],
            'block' => [
                'label' => self::str('ed_blockmenu'),
                'insert' => self::str('ed_insertbelow'),
                'grip' => self::str('ed_blockgrip'),
                'turnInto' => self::str('ed_convertto'),
                'duplicate' => self::str('ed_duplicate'),
                'moveUp' => self::str('ed_moveup'),
                'moveDown' => self::str('ed_movedown'),
                'delete' => self::str('ed_delete'),
                'animate' => self::str('ed_animate'),
                'animateNone' => self::str('ed_animatenone'),
            ],
            'table' => [
                'label' => self::str('ed_tooltable'),
                'addRowAbove' => self::str('ed_tableaddrowabove'),
                'addRowBelow' => self::str('ed_tableaddrowbelow'),
                'addColumnLeft' => self::str('ed_tableaddcolumnleft'),
                'addColumnRight' => self::str('ed_tableaddcolumnright'),
                'deleteRow' => self::str('ed_tabledeleterow'),
                'deleteColumn' => self::str('ed_tabledeletecolumn'),
                'headerRow' => self::str('ed_tableheaderrow'),
                'merge' => self::str('ed_tablemerge'),
                'split' => self::str('ed_tablesplit'),
                'delete' => self::str('ed_tabledelete'),
                'maxRows' => get_string('ed_tablemaxrows', 'local_ivblocks', document::TABLE_MAX_ROWS),
                'maxColumns' => get_string('ed_tablemaxcolumns', 'local_ivblocks', document::TABLE_MAX_COLS),
            ],
            'limits' => [
                'maxBlocks' => get_string('ed_limitblocks', 'local_ivblocks', document::MAX_BLOCKS),
                'containerBlocks' => get_string('ed_limitcontainer', 'local_ivblocks', document::CONTAINER_MAX_BLOCKS),
                'accordionPanels' => get_string('ed_limitpanels', 'local_ivblocks', document::ACCORDION_MAX_PANELS),
                'flipcardRun' => get_string('ed_limitflipcards', 'local_ivblocks', document::FLIPCARD_RUN_MAX),
                'toc' => self::str('ed_limittoc'),
                'mathLength' => get_string('ed_mathtoolong', 'local_ivblocks', document::MATH_MAX),
                'gallery' => get_string('ed_limitgallery', 'local_ivblocks', document::GALLERY_MAX),
            ],
            'full' => [
                'label' => self::str('ed_fulltoolbar'),
                'undo' => self::str('ed_undo'),
                'redo' => self::str('ed_redo'),
                'emoji' => self::str('ed_toolemoji'),
                'markdown' => self::str('ed_markdownimport'),
            ],
            'nodes' => [
                'delete' => self::str('ed_delete'),
                'callout' => self::str('ed_toolwarning'),
                'calloutTitle' => self::str('ed_warningtitle'),
                'calloutBody' => self::str('ed_warningmessage'),
                'calloutTone' => self::str('ed_callouttone'),
                'calloutEmoji' => self::str('ed_calloutemoji'),
                'calloutEmojiNone' => self::str('ed_calloutemojinone'),
                'button' => self::str('ed_toolbutton'),
                'buttonText' => self::str('ed_buttontext'),
                'buttonUrl' => self::str('ed_buttonurl'),
                'buttonEmpty' => self::str('ed_buttontextempty'),
                'buttonInvalid' => self::str('ed_linkinvalid'),
                'buttonAlign' => self::str('ed_buttonalign'),
                'buttonAlignLeft' => self::str('ed_buttonalignleft'),
                'buttonAlignCenter' => self::str('ed_buttonaligncenter'),
                'ok' => get_string('ok'),
                'cancel' => get_string('cancel'),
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
                'front' => self::str('ed_front'),
                'back' => self::str('ed_back'),
                'imageUpload' => self::str('ed_imageupload'),
                'moodleImage' => self::str('ed_toolmoodleimage'),
                'embed' => self::str('ed_toolembed'),
                'toc' => self::str('ed_tooltoc'),
                'tocEmpty' => self::str('ed_tocempty'),
                'gallery' => self::str('ed_toolgallery'),
                'galleryAdd' => self::str('ed_galleryadd'),
                'galleryRemove' => self::str('ed_galleryremove'),
                'galleryMoveLeft' => self::str('ed_gallerymoveleft'),
                'galleryMoveRight' => self::str('ed_gallerymoveright'),
                'galleryCaption' => self::str('ed_gallerycaption'),
            ],
            'media' => self::media($context),
            'bookmark' => [
                'bookmark' => self::str('ed_toolbookmark'),
                'url' => self::str('ed_linkurl'),
                'fetch' => self::str('ed_bookmarkfetch'),
                'title' => self::str('ed_bookmarktitle'),
                'description' => self::str('ed_bookmarkdescription'),
                'publisher' => self::str('ed_bookmarkpublisher'),
                'thumbRemove' => self::str('ed_bookmarkthumbremove'),
                'invalid' => self::str('ed_bookmarkinvalid'),
                'rateLimit' => self::str('ed_bookmarkratelimit'),
                'blocked' => self::str('ed_bookmarkblocked'),
                'failed' => self::str('ed_bookmarkfailed'),
                'ok' => get_string('ok'),
                'cancel' => get_string('cancel'),
                'delete' => self::str('ed_delete'),
            ],
            'image' => [
                'image' => self::str('ed_toolimage'),
                'alt' => self::str('ed_imagealt'),
                'caption' => self::str('ed_imagecaption'),
                'wide' => self::str('ed_imagestretch'),
                'replace' => self::str('ed_imagereplace'),
                'pending' => self::str('ed_imagepending'),
            ],
            'markdown' => [
                'title' => self::str('ed_markdownimport'),
                'text' => self::str('ed_markdowntext'),
                'placeholder' => self::str('ed_markdownplaceholder'),
                'file' => self::str('ed_markdownopen'),
                'convert' => self::str('ed_markdownconvert'),
                'cancel' => get_string('cancel'),
                'empty' => self::str('ed_markdownempty'),
                'fileError' => self::str('ed_markdownfileerror'),
                'fileTooLarge' => get_string('ed_markdownfiletoolarge', 'local_ivblocks', display_size(self::MARKDOWN_FILE_MAX)),
            ],
            'paste' => [
                'imagesSkipped' => get_string('ed_pasteimagesskipped', 'local_ivblocks', self::COUNT),
                'imagesPending' => get_string('ed_pasteimagespending', 'local_ivblocks', self::COUNT),
                'imagesForeign' => get_string('ed_pasteimagesforeign', 'local_ivblocks', self::COUNT),
                'filesForeign' => get_string('ed_pastefilesforeign', 'local_ivblocks', self::COUNT),
                'blocksDropped' => get_string('ed_pasteblocksdropped', 'local_ivblocks', self::COUNT),
                'columnsDropped' => get_string(
                    'ed_pastecolumnsdropped',
                    'local_ivblocks',
                    (object) ['count' => self::COUNT, 'max' => document::TABLE_MAX_COLS]
                ),
                'tablesSplit' => get_string('ed_pastetablesplit', 'local_ivblocks', document::TABLE_MAX_ROWS),
                'listsSplit' => get_string('ed_pastelistsplit', 'local_ivblocks', document::LIST_MAX_ITEMS),
                'listsFlattened' => get_string('ed_pastelistflattened', 'local_ivblocks', document::LIST_MAX_DEPTH),
            ],
            'emoji' => [
                'grid' => self::str('ed_emojigrid'),
                'help' => self::str('ed_emojihelp'),
            ],
            'math' => self::math($context),
            'highlights' => $highlights,
            'textColours' => $textcolours,
            'callouttones' => $callouttones,
            'animations' => $animations,
            'frames' => $frames,
        ];
    }

    /**
     * The section of the file, audio and video cards.
     *
     * @param \context $context The activity's module context, whose upload limit (document::upload_max_bytes()) the
     *     refusals name.
     * @return array Key => text.
     */
    private static function media(\context $context): array {
        $max = document::upload_max_bytes((int) $context->id);
        $videomax = $max > 0 ? min($max, document::VIDEO_MAX_BYTES) : document::VIDEO_MAX_BYTES;
        return [
            'file' => self::str('ed_toolfile'),
            'audio' => self::str('ed_toolaudio'),
            'video' => self::str('ed_toolvideo'),
            'title' => self::str('ed_filetitle'),
            'caption' => self::str('ed_filecaption'),
            'videoCaption' => self::str('ed_imagecaption'),
            'loop' => self::str('ed_videoloop'),
            'poster' => self::str('ed_videoposter'),
            'posterRemove' => self::str('ed_videoposterremove'),
            'tracks' => self::str('ed_videotracks'),
            'trackAdd' => self::str('ed_videotrackadd'),
            'trackLang' => self::str('ed_videotracklang'),
            'trackLangInvalid' => self::str('ed_videotracklanginvalid'),
            'trackLabel' => self::str('ed_videotracklabel'),
            'trackRemove' => self::str('ed_videotrackremove'),
            'type' => self::str('ed_filetype'),
            'tooLarge' => get_string('ed_filetoolarge', 'local_ivblocks', display_size($max)),
            'videoTooLarge' => get_string('ed_filetoolarge', 'local_ivblocks', display_size($videomax)),
        ];
    }

    /**
     * The formula section: its texts, and what the learner's page will do with a formula in this context.
     *
     * The flag is read when the form opens: a filter switched on meanwhile shows at the next open.
     *
     * @param \context $context The activity's module context.
     * @return array Key => text, with `filter` (bool) and `filterSettings` (a URL, or false).
     */
    private static function math(\context $context): array {
        $settings = new \moodle_url('/filter/manage.php', ['contextid' => $context->id]);
        return [
            'block' => self::str('ed_toolmath'),
            'inline' => self::str('ed_mathinline'),
            'tex' => self::str('ed_mathtex'),
            'preview' => self::str('ed_mathpreview'),
            'noPreview' => self::str('ed_mathnopreview'),
            'help' => self::str('ed_mathhelp'),
            'filterOff' => self::str('ed_mathfilteroff'),
            'settings' => self::str('ed_mathfiltersettings'),
            'ok' => get_string('ok'),
            'cancel' => get_string('cancel'),
            'filter' => array_key_exists('mathjaxloader', filter_get_active_in_context($context)),
            'filterSettings' => has_capability('moodle/filter:manage', $context) ? $settings->out(false) : false,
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
     * The name of a callout tone; a literal string id per tone, since ids are never built.
     *
     * @param string $name A member of document::CALLOUT_TONES.
     * @return string
     */
    public static function tone_name(string $name): string {
        return match ($name) {
            'info' => self::str('ed_callouttoneinfo'),
            'success' => self::str('ed_callouttonesuccess'),
            'warning' => self::str('ed_callouttonewarning'),
            'danger' => self::str('ed_callouttonedanger'),
            'neutral' => self::str('ed_callouttoneneutral'),
            default => $name,
        };
    }

    /**
     * The name of an entrance animation; a literal string id per animation, since ids are never built.
     *
     * @param string $name A member of document::ANIMATIONS.
     * @return string
     */
    public static function animation_name(string $name): string {
        return match ($name) {
            'fade' => self::str('ed_animatefade'),
            'slide-up' => self::str('ed_animateslideup'),
            'slide-side' => self::str('ed_animateslideside'),
            'zoom' => self::str('ed_animatezoom'),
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
