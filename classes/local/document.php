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
 * A ProseMirror document: converted from Editor.js when stored that way, normalised on save, rendered on
 * the server for the learner.
 *
 * The editor's JSON is never trusted as it stands. normalise() walks the tree against an allow-list of
 * node types, their content and their attributes, and applies the caps; export_for_template() normalises
 * the stored row again and cleans or escapes every value, because a row can reach the renderer without
 * the form (a duplicate, an import, a restore, mod_flexbook's services). No field holds markup: text
 * nodes are plain text, and the learner markup is built from node and mark types.
 *
 * A node type lives in three places that must agree: amd/src/editor/schema.js (the editor), NODE_ATTRS
 * and MARK_ATTRS with the code below (the server), and templates/node.mustache (the render).
 * tests/local/schema_lockstep_test.php compares the first two through tests/fixtures/schema.json.
 *
 * @package    local_ivblocks
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
class document {
    /** @var string The file component every image of an interaction lives in. */
    public const COMPONENT = 'mod_flexbook';

    /** @var string The file area, shared with ivplugin_richtext so backup, copy and deletion already cover it. */
    public const FILEAREA = 'content';

    /** @var int[] Heading levels offered by the editor; any other level is stored as 2. */
    public const HEADER_LEVELS = [2, 3, 4];

    /** @var int Deepest list nesting kept, a bulleted list under a numbered one included. */
    public const LIST_MAX_DEPTH = 3;

    /**
     * @var int Blocks kept in a document. A block counts where it sits in the document, an ivBody or a
     * blockquote; the blocks of a list item or a table cell belong to their list or table, which have caps
     * of their own, so a full table still counts as one block.
     */
    public const MAX_BLOCKS = 500;

    /** @var int Blocks kept in one ivBody, blockquote, list item or table cell, counted within MAX_BLOCKS where they count. */
    public const CONTAINER_MAX_BLOCKS = 50;

    /** @var int Items kept at each level of a list. */
    public const LIST_MAX_ITEMS = 200;

    /** @var int Rows kept in a table. */
    public const TABLE_MAX_ROWS = 50;

    /** @var int Columns kept in a table row, a cell counting its colspan. */
    public const TABLE_MAX_COLS = 12;

    /** @var int Panels kept in an accordion. */
    public const ACCORDION_MAX_PANELS = 30;

    /** @var int Consecutive flip cards kept, which the learner page draws as one grid. */
    public const FLIPCARD_RUN_MAX = 24;

    /**
     * @var int Nodes kept in a whole document, every kind counted. The caps above leave nesting open (a table
     * in a table cell, a quote in a quote), so this bounds the tree and the render whatever the shape.
     */
    public const MAX_NODES = 20000;

    /** @var int Deepest node kept, the document's children at depth 1. */
    public const MAX_DEPTH = 20;

    /** @var int Characters kept in an image's alternative text. */
    public const IMAGE_ALT_MAX = 250;

    /** @var int Characters kept in a reveal's button label. */
    public const REVEAL_LABEL_MAX = 100;

    /**
     * @var int Characters kept in a button card's text. A label can be cut and still be a label, unlike a formula;
     * the editor holds the same cap through data-limits (fbform::editor_limits(), `buttonText`).
     */
    public const BUTTON_TEXT_MAX = 100;

    /** @var string[] The alignments of a button card; the first is the default and is never stored. */
    public const BUTTON_ALIGNMENTS = ['left', 'center'];

    /**
     * @var int Images kept in a gallery, in order: the rest are cut. The editor holds the same cap through data-limits
     * (fbform::editor_limits(), `gallery`).
     */
    public const GALLERY_MAX = 9;

    /**
     * @var int Images a gallery needs: one left with fewer becomes an image block (one image) or goes (none). The editor
     * reads it through data-limits (`galleryMin`) to insert an image block when one file is chosen.
     */
    public const GALLERY_MIN = 2;

    /** @var int Images in one row of a gallery at render, Koenig's MAX_PER_ROW (gallery_rows()). */
    private const GALLERY_ROW_MAX = 3;

    /**
     * @var string[] The document types a file card keeps (PLAN-v5, D5, owner answer 5): PDF, Word, Excel, PowerPoint,
     * OpenDocument text, spreadsheet and presentation, plain text, CSV and ZIP, as core's file types name their
     * mimetypes on 4.5 to 5.3. A file is checked by its stored mimetype (is_own_file()), which core assigns from the
     * extension at upload; an extension core does not know is typed from the content, and the result decides.
     */
    public const FILE_TYPES = [
        'application/pdf',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/vnd.ms-excel',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'application/vnd.ms-powerpoint',
        'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        'application/vnd.oasis.opendocument.text',
        'application/vnd.oasis.opendocument.spreadsheet',
        'application/vnd.oasis.opendocument.presentation',
        'text/plain',
        'text/csv',
        'application/zip',
    ];

    /**
     * @var string Core's file type group whose mimetypes an audio card keeps (PLAN-v5, D6): the types an HTML5
     * audio element plays, not web_audio's (the same list today, kept on the same rule as video).
     */
    public const AUDIO_GROUP = 'html_audio';

    /**
     * @var string Core's file type group whose mimetypes a video card keeps (PLAN-v5, D6): html_video, the types an
     * HTML5 video element plays (mp4, m4v, ogv, webm), not web_video, which also admits mpeg, f4v and ts that no
     * browser plays in a video element.
     */
    public const VIDEO_GROUP = 'html_video';

    /**
     * @var string[] The mimetypes of a video's subtitle track: WebVTT, which core types as text/vtt from `.vtt` on 4.5,
     * 5.2 and 5.3 alike.
     */
    public const TRACK_MIMETYPES = ['text/vtt'];

    /** @var int Characters of a file card's title and of an audio card's title. */
    public const MEDIA_TITLE_MAX = 200;

    /** @var int Characters of a file card's caption. */
    public const FILE_CAPTION_MAX = 250;

    /**
     * @var int Bytes a video may hold, below the site's and the course's maxbytes (owner answer 6): a large video weighs
     * on every backup of the course. The editor refuses a larger file through data-limits (`videoBytes`).
     */
    public const VIDEO_MAX_BYTES = 100 * 1024 * 1024;

    /** @var int Subtitle tracks kept on a video, in order; the editor reads it through data-limits (`videoTracks`). */
    public const VIDEO_TRACKS_MAX = 10;

    /** @var int Characters of a subtitle track's label. */
    public const TRACK_LABEL_MAX = 50;

    /**
     * @var string A subtitle track's language: a BCP 47 tag of the simple shape, "en", "pt-BR", "zh-Hant". D keeps `$`
     * from matching before a final newline. amd/src/editor/media.js LANG_PATTERN marks a field that fails it.
     */
    public const TRACK_LANG_PATTERN = '/^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/D';

    /**
     * @var int Characters of a bookmark card's title (PLAN-v5, D7). The link preview service cuts what it reads from a
     * page to the same cap (local\link_preview), and the editor holds it through data-limits (`bookmarkTitle`).
     */
    public const BOOKMARK_TITLE_MAX = 200;

    /** @var int Characters of a bookmark card's description; data-limits `bookmarkDescription`. */
    public const BOOKMARK_DESCRIPTION_MAX = 300;

    /** @var int Characters of a bookmark card's publisher (the site's name); data-limits `bookmarkPublisher`. */
    public const BOOKMARK_PUBLISHER_MAX = 100;

    /**
     * @var int Characters a formula's TeX may hold (inlineMath, blockMath), counted after tex() has cleaned it. A longer
     * formula is dropped whole, never cut: a truncated formula is a wrong formula. The editor holds the same cap
     * (fbform::editor_limits(), `mathLength`), so only a document written without it reaches this one.
     */
    public const MATH_MAX = 2000;

    /**
     * @var string[] Image types an image may show, read from the stored file's mimetype, which core assigns
     * from the extension; it keeps SVG and other types out, not a renamed file's content.
     */
    public const IMAGE_MIMETYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'];

    /** @var string[] Text alignments a paragraph or a heading may carry (the editor's TextAlign types). */
    public const TEXT_ALIGNMENTS = ['left', 'center', 'right', 'justify'];

    /**
     * @var string[] The highlight colours: name => the hex value the editor stores in the mark's `color`.
     *
     * A fixed palette, not any hex: the page draws each one through a class and the theme's subtle tokens
     * (styles.css, .local-ivblocks-mark-<name>), so a highlight follows the theme and dark mode, and no style
     * attribute is ever built from stored data. The values are Bootstrap 5's subtle backgrounds, the
     * fallbacks of those tokens. A highlight with no colour, or with one not listed, is the plain highlight.
     */
    public const HIGHLIGHT_COLOURS = [
        'yellow' => '#fff3cd',
        'green' => '#d1e7dd',
        'blue' => '#cff4fc',
        'red' => '#f8d7da',
        'grey' => '#e2e3e5',
    ];

    /**
     * @var string[] The text colours, by name: the page draws each one through a class and the theme's tokens
     * (styles.css, .local-ivblocks-color-<name>), so the colour follows the theme and dark mode, and no style
     * attribute is ever built from stored data. A name, never a hex value: the mark stores the name, and a
     * `textColor` with a name not listed is dropped.
     */
    public const TEXT_COLOURS = ['blue', 'red', 'green', 'grey'];

    /**
     * @var string[] The callout tones, the first being no choice at all: `warning` is what a callout stored before
     * tones existed is, so it is the default and is never stored. A tone is a name; the page draws it through a
     * Bootstrap alert class from CALLOUT_CLASSES, never from the stored string. Keep in step with the editor
     * (editor_strings::tool_config() `callouttones`).
     */
    public const CALLOUT_TONES = ['info', 'success', 'warning', 'danger', 'neutral'];

    /** @var string The tone of a callout that names none, or one not listed. */
    public const CALLOUT_DEFAULT_TONE = 'warning';

    /**
     * @var int Bytes kept for a callout's emoji, after it is cut to its first grapheme cluster. The longest
     * sequences Unicode lists (a couple with skin tones) take 35 bytes; the cap stops a cluster of endless
     * combining marks.
     */
    public const CALLOUT_EMOJI_MAX_BYTES = 64;

    /** @var int ICU's UCHAR_EXTENDED_PICTOGRAPHIC, which PHP's IntlChar names no constant for (emoji()). */
    private const ICU_EXTENDED_PICTOGRAPHIC = 64;

    /**
     * @var string[] Tone => the classes of the callout's box. The warning keeps the class of the box it always was,
     * so a theme's rules for it still match; the other tones carry the callout classes. The alert class pairs the
     * background and the text colour itself, on Bootstrap 4 and 5.
     */
    private const CALLOUT_CLASSES = [
        'info' => 'local-ivblocks-callout local-ivblocks-callout-info alert alert-info',
        'success' => 'local-ivblocks-callout local-ivblocks-callout-success alert alert-success',
        'warning' => 'local-ivblocks-warning alert alert-warning',
        'danger' => 'local-ivblocks-callout local-ivblocks-callout-danger alert alert-danger',
        'neutral' => 'local-ivblocks-callout local-ivblocks-callout-neutral alert alert-secondary',
    ];

    /**
     * @var string[] The entrance animations a block at the document's top level may carry (PLAN-v5, D11). None is no
     * choice at all, so nothing is stored for it. A name is a name: the page draws it through ANIMATION_CLASSES, never
     * from the stored string. Keep in step with the editor (editor_strings::tool_config() `animations`) and styles.css.
     */
    public const ANIMATIONS = ['fade', 'slide-up', 'slide-side', 'zoom'];

    /**
     * @var string[] The attributes the editor puts on every type that may sit at the document's top level, on top of
     * its NODE_ATTRS (amd/src/editor/entrance.js, a global attribute). They are kept on top-level blocks only
     * (top_level_attrs()): a block in a container moves with its container.
     */
    public const GLOBAL_ATTRS = ['animate'];

    /**
     * @var string[] Animation => the classes of the wrapper the learner's page draws around the block. amd/src/animate.js
     * arms the ones it finds, and styles.css hides an armed one until it enters the viewport.
     */
    private const ANIMATION_CLASSES = [
        'fade' => 'local-ivblocks-anim local-ivblocks-anim-fade',
        'slide-up' => 'local-ivblocks-anim local-ivblocks-anim-slide-up',
        'slide-side' => 'local-ivblocks-anim local-ivblocks-anim-slide-side',
        'zoom' => 'local-ivblocks-anim local-ivblocks-anim-zoom',
    ];

    /**
     * @var array Every node type a stored document may hold => the attributes kept on it. The schema's other
     * attributes are dropped; schema_lockstep_test names them. Keep in step with amd/src/editor/schema.js.
     */
    public const NODE_ATTRS = [
        'doc' => [],
        'paragraph' => ['textAlign'],
        'heading' => ['level', 'textAlign'],
        'text' => [],
        'hardBreak' => [],
        'bulletList' => [],
        'orderedList' => ['start'],
        'listItem' => [],
        'blockquote' => [],
        'horizontalRule' => [],
        'image' => ['src', 'alt', 'caption', 'wide'],
        'embed' => ['service', 'id', 'caption'],
        'table' => [],
        'tableRow' => [],
        'tableCell' => ['colspan', 'rowspan'],
        'tableHeader' => ['colspan', 'rowspan'],
        'callout' => ['tone', 'emoji'],
        'accordion' => ['exclusive'],
        'accordionPanel' => ['open'],
        'reveal' => ['label'],
        'flipcard' => [],
        'ivTitle' => [],
        'ivBody' => [],
        'tableOfContents' => [],
        'button' => ['text', 'url', 'align'],
        'gallery' => ['images', 'caption'],
        'file' => ['src', 'title', 'caption', 'name', 'size'],
        'audio' => ['src', 'title'],
        'video' => ['src', 'poster', 'caption', 'loop', 'tracks'],
        'bookmark' => ['url', 'title', 'description', 'publisher', 'thumbnail'],
        'inlineMath' => ['latex'],
        'blockMath' => ['latex'],
    ];

    /**
     * @var array Every mark type => the attributes kept on it, in the editor schema's mark order. A text
     * node's marks are stored in this order, as ProseMirror's Node.check() requires.
     */
    public const MARK_ATTRS = [
        'link' => ['href'],
        'bold' => [],
        'code' => [],
        'italic' => [],
        'strike' => [],
        'underline' => [],
        'highlight' => ['color'],
        'textColor' => ['color'],
        'subscript' => [],
        'superscript' => [],
    ];

    /** @var string[] Block nodes (the schema's `block` group): they sit in the document, an ivBody, a quote, an item or a cell. */
    public const BLOCK_TYPES = ['paragraph', 'heading', 'bulletList', 'orderedList', 'blockquote', 'horizontalRule', 'image',
        'embed', 'table', 'blockMath', 'button', 'gallery', 'file', 'audio', 'video', 'bookmark'];

    /**
     * @var string[] The nodes holding an ivBody. They sit in the document only, since an ivBody holds blocks and
     * never another container: the nesting is one level deep by construction (the schema's `container` group).
     */
    public const CONTAINER_TYPES = ['callout', 'accordion', 'reveal', 'flipcard'];

    /**
     * @var string[] The table of contents (the schema's `toc` group). Like a container it sits in the document
     * only, never in an ivBody, a list item, a table cell or a quote; unlike one it holds nothing: the entries
     * are the document's own headings, listed at render.
     */
    public const TOC_TYPES = ['tableOfContents'];

    /** @var int Tables of contents kept in a document: the first one in order, the others are dropped. */
    public const TOC_MAX = 1;

    /**
     * @var string[] The nodes whose headings a table of contents leaves out: their body sits in a closed
     * `details`, and whether a browser opens one for a fragment link varies. The headings still take their
     * number in the anchors.
     */
    private const TOC_HIDDEN_IN = ['accordion', 'reveal', 'flipcard'];

    /** @var string[] Mark type => the element it renders as; link, highlight and textColor are built apart. */
    private const MARK_TAGS = ['bold' => 'strong', 'code' => 'code', 'italic' => 'em', 'strike' => 's', 'underline' => 'u',
        'subscript' => 'sub', 'superscript' => 'sup'];

    /** @var string[] Editor.js inline element => the mark it becomes. */
    private const EDITORJS_MARKS = ['b' => 'bold', 'strong' => 'bold', 'i' => 'italic', 'em' => 'italic', 'u' => 'underline',
        's' => 'strike', 'strike' => 'strike', 'del' => 'strike', 'code' => 'code', 'mark' => 'highlight', 'sub' => 'subscript',
        'sup' => 'superscript'];

    /** @var string[] Elements whose content is never text of the document (a script's source, a style sheet). */
    private const EDITORJS_SKIPPED = ['script', 'style', 'template', 'noscript', 'textarea', 'iframe', 'object'];

    /**
     * @var string[] The template flags of a rendered node. Every node context carries all of them, because
     * node.mustache is recursive and Mustache looks a missing key up in the enclosing node: a paragraph in a
     * quote would otherwise find `isblockquote` and render the quote again.
     */
    private const RENDER_FLAGS = ['isparagraph', 'isheading', 'isbulletlist', 'isorderedlist', 'isblockquote',
        'ishorizontalrule', 'isimage', 'isembed', 'istable', 'iscallout', 'isaccordion', 'isreveal', 'isflipcards', 'istoc',
        'ismath', 'isbutton', 'isgallery', 'isfile', 'isaudio', 'isvideo', 'isbookmark'];

    /** @var string Opens a highlight while clean_inline() runs the purifier: private-use characters, never text. */
    private const MARK_OPEN = "\u{E000}mark";

    /** @var string Ends a highlight's opening token, after its colour name. */
    private const MARK_END = "\u{E001}";

    /** @var string Stands for `</mark>` while clean_inline() runs the purifier. */
    private const MARK_CLOSE = "\u{E000}/mark\u{E001}";

    /** @var string Opens a text colour while clean_inline() runs the purifier; the colour name follows, then MARK_END. */
    private const COLOUR_OPEN = "\u{E000}color-";

    /** @var string Stands for the `</span>` of a text colour while clean_inline() runs the purifier. */
    private const COLOUR_CLOSE = "\u{E000}/color\u{E001}";

    /**
     * @var string Opens an inline formula while clean_inline() runs the purifier. Its word is neither the highlight's
     * (`mark`) nor the colour's (`color-`), so no pattern of theirs reads it.
     */
    private const MATH_OPEN = "\u{E000}math\u{E001}";

    /** @var string Stands for the `</span>` of an inline formula while clean_inline() runs the purifier. */
    private const MATH_CLOSE = "\u{E000}/math\u{E001}";

    /**
     * @var string[] The TeX tokens tex() drops. The delimiter control symbols and a bare `$` would end the delimiters the
     * render writes around the formula; a lone backslash (one at the very end) would escape the closing one. The
     * control words reach outside the formula (links, classes, styles, HTML, extensions to load): MathJax's safe mode
     * filters them too, but a site's mathjaxconfig can turn it off on 4.5. Their arguments stay, as harmless math text.
     * `\csname` and `\endcsname` go too: they build a control word out of plain letters when the TeX is expanded, so
     * `\csname href\endcsname` would rebuild a dropped word that no token of the scan ever spelled.
     */
    private const TEX_DROPPED = ['\\(', '\\)', '\\[', '\\]', '$', '\\', '\\href', '\\url', '\\class', '\\cssId', '\\style',
        '\\html', '\\htmlClass', '\\htmlStyle', '\\htmlId', '\\htmlData', '\\data', '\\unicode', '\\require', '\\csname',
        '\\endcsname'];

    /** @var string The prefix an image URL must carry once file_save_draft_area_files() has run. */
    private const PLUGINFILE_PREFIX = '@@PLUGINFILE@@/';

    /**
     * @var array The running normalise(): kept blocks, nodes and tables of contents so far, the file check's context
     * and item, whether link targets go through the purifier, and the context's upload limit once a file card, an audio
     * or a video asked for it (run_max_bytes()). A node that is dropped gives its counts back, so the counts follow the
     * kept tree, and a second normalise() of the result makes the same decisions.
     */
    private static array $run = ['blocks' => 0, 'nodes' => 0, 'tocs' => 0, 'contextid' => 0, 'itemid' => 0, 'clean' => true,
        'maxbytes' => null];

    /** @var array The running export_for_template(): its context, item and accordion count. */
    private static array $render = ['contextid' => 0, 'itemid' => 0, 'accordions' => 0];

    /**
     * The image types this site can store as images: the IMAGE_MIMETYPES that core's file types know.
     *
     * A stored file's mimetype comes from its extension through core's file types, and a type core does not
     * know is stored as `document/unknown`, which is_own_image() refuses. Moodle 4.5 has no webp type (5.0
     * added it), so a webp there would be dropped from the document at save; the editor and the file picker
     * offer only these types, and the editor refuses any other upload with a message. A webp type an
     * administrator adds on 4.5 counts like a core one.
     *
     * @param array|null $filetypes Core's file types as \core_filetypes::get_types() returns them; null reads them.
     * @return array Mimetype => its extensions with the leading dot, e.g. 'image/png' => ['.png'].
     */
    public static function image_types(?array $filetypes = null): array {
        return self::types_of(self::IMAGE_MIMETYPES, $filetypes);
    }

    /**
     * The extensions the editor offers and accepts for each card that holds a file other than an image (PLAN-v5, D5
     * and D6): the extensions core's file types map to the mimetypes the server keeps, so the editor refuses what a save
     * would drop. Core types a stored file from its extension, which is why the editor checks the name and the server
     * the stored mimetype.
     *
     * @param array|null $filetypes Core's file types as \core_filetypes::get_types() returns them; null reads them.
     * @return array 'file', 'audio', 'video' and 'track' => their extensions with the leading dot, e.g. '.pdf'.
     */
    public static function media_types(?array $filetypes = null): array {
        $extensions = fn(array $mimetypes): array => array_merge([], ...array_values(self::types_of($mimetypes, $filetypes)));
        return [
            'file' => $extensions(self::FILE_TYPES),
            'audio' => $extensions(self::group_mimetypes(self::AUDIO_GROUP)),
            'video' => $extensions(self::group_mimetypes(self::VIDEO_GROUP)),
            'track' => $extensions(self::TRACK_MIMETYPES),
        ];
    }

    /**
     * The mimetypes of one of core's file type groups (html_audio, html_video), each once.
     *
     * @param string $group The group.
     * @return string[]
     */
    public static function group_mimetypes(string $group): array {
        global $CFG;
        require_once($CFG->libdir . '/filelib.php');
        return array_values(array_unique(file_get_typegroup('type', $group)));
    }

    /**
     * The extensions core's file types map to each of some mimetypes.
     *
     * @param string[] $mimetypes The mimetypes.
     * @param array|null $filetypes Core's file types as \core_filetypes::get_types() returns them; null reads them.
     * @return array Mimetype => its extensions with the leading dot, for the mimetypes core knows.
     */
    private static function types_of(array $mimetypes, ?array $filetypes): array {
        $types = [];
        foreach ($filetypes ?? \core_filetypes::get_types() as $extension => $info) {
            $mimetype = $info['type'] ?? '';
            if (in_array($mimetype, $mimetypes, true)) {
                $types[$mimetype][] = '.' . $extension;
            }
        }
        return $types;
    }

    /**
     * The largest file a file card, an audio or a video of a context may hold: the smaller of the site's and the
     * course's maxbytes that is set, 0 when neither is. These are the settings an administrator and a teacher chose,
     * the recorded limit; PHP's own upload limits are the upload endpoint's business (upload_max_bytes()).
     *
     * @param int $contextid The module context id.
     * @return int Bytes, or 0 for no limit.
     */
    public static function max_bytes(int $contextid): int {
        global $CFG;
        $limits = array_filter(
            [(int) ($CFG->maxbytes ?? 0), self::course_max_bytes($contextid)],
            fn(int $bytes): bool => $bytes > 0
        );
        return $limits ? min($limits) : 0;
    }

    /**
     * The largest file mod_flexbook's draft upload accepts in a context: core's get_max_upload_file_size() over the
     * site's and the course's maxbytes, PHP's limits included, as mod_flexbook\draft_upload::store_file() reads it. The
     * editor refuses a larger file before it uploads (data-limits `maxBytes`); it is never above max_bytes().
     *
     * @param int $contextid The module context id.
     * @return int Bytes.
     */
    public static function upload_max_bytes(int $contextid): int {
        global $CFG;
        return (int) get_max_upload_file_size((int) ($CFG->maxbytes ?? 0), self::course_max_bytes($contextid));
    }

    /**
     * The maxbytes setting of a context's course, 0 when there is none.
     *
     * @param int $contextid The context id.
     * @return int
     */
    private static function course_max_bytes(int $contextid): int {
        global $DB;
        $context = \context::instance_by_id($contextid, IGNORE_MISSING);
        $course = $context ? $context->get_course_context(false) : false;
        return $course ? (int) $DB->get_field('course', 'maxbytes', ['id' => $course->instanceid]) : 0;
    }

    /**
     * Encode a document for storage.
     *
     * Slashes stay unescaped on purpose: file_save_draft_area_files() and file_rewrite_pluginfile_urls()
     * match URLs as plain substrings, and json_encode()'s default "\/" hides every URL from both.
     *
     * @param array $document A normalised document.
     * @return string JSON.
     */
    public static function encode(array $document): string {
        return json_encode($document, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    }

    /**
     * Decode stored or submitted JSON into a ProseMirror document, converting an Editor.js one.
     *
     * This is the migration's read path (PLAN-v3, D3): rows stored by the Editor.js line, restored from old
     * backups or written by mod_flexbook's services in that shape are converted here, wherever they are
     * read, and the first save stores the new shape. The result is not normalised yet.
     *
     * @param string|null $json The JSON.
     * @return array|null The document, or null when the text is neither shape.
     */
    public static function decode(?string $json): ?array {
        if ($json === null || trim($json) === '') {
            return null;
        }
        $document = json_decode($json, true);
        if (!is_array($document)) {
            return null;
        }
        if (isset($document['blocks']) && is_array($document['blocks'])) {
            return self::from_editorjs($document);
        }
        return ($document['type'] ?? null) === 'doc' ? $document : null;
    }

    /**
     * Whether a normalised document has nothing to show.
     *
     * @param array $document A normalised document.
     * @return bool
     */
    public static function is_empty(array $document): bool {
        return empty($document['content']);
    }

    /**
     * Keep only the nodes, marks and attributes this content type understands, within its caps.
     *
     * An image survives only when its URL names a file that exists in this interaction's own area, is a
     * copy rather than a reference to a repository file, and is one of IMAGE_MIMETYPES, which is the
     * recorded fact; a draft URL left over from another user, an external URL, a deleted file, a reference
     * or a renamed non-image all drop the image rather than rendering something the area does not hold.
     *
     * Empty paragraphs and headings drop where blocks are counted (the document, an ivBody, a blockquote);
     * a container that needs a block gets an empty paragraph instead. The result normalises to itself.
     *
     * @param array $document A decoded document.
     * @param int $contextid The module context the interaction belongs to, or 0 to skip the file check.
     * @param int $itemid The interaction id, or 0 to skip the file check.
     * @param bool $clean Whether link targets go through the purifier (link_href()); export_for_template() passes
     *     false, since clean_inline() runs the purifier over the whole inline markup anyway.
     * @return array The normalised document.
     */
    public static function normalise(array $document, int $contextid = 0, int $itemid = 0, bool $clean = true): array {
        self::$run = ['blocks' => 0, 'nodes' => 0, 'tocs' => 0, 'contextid' => $contextid, 'itemid' => $itemid, 'clean' => $clean,
            'maxbytes' => null];
        $content = ($document['type'] ?? null) === 'doc' ? self::blocks($document['content'] ?? null, 'doc', 1, 0) : [];
        return ['type' => 'doc', 'content' => $content];
    }

    /**
     * The blocks of one container, normalised and capped.
     *
     * @param mixed $nodes The submitted children.
     * @param string $where 'doc', 'body' (an ivBody), 'quote', 'item' (a list item) or 'cell'.
     * @param int $depth The depth of these children.
     * @param int $lists How many lists enclose them.
     * @return array
     */
    private static function blocks($nodes, string $where, int $depth, int $lists): array {
        $kept = [];
        $cards = 0;
        $counted = $where === 'doc' || $where === 'body' || $where === 'quote';
        $max = $where === 'doc' ? self::MAX_BLOCKS : self::CONTAINER_MAX_BLOCKS;
        foreach (self::nodes($nodes) as $node) {
            if (count($kept) >= $max || ($counted && self::$run['blocks'] >= self::MAX_BLOCKS)) {
                break;
            }
            $type = self::type_of($node);
            $atdocument = in_array($type, array_merge(self::CONTAINER_TYPES, self::TOC_TYPES), true);
            if ($atdocument ? $where !== 'doc' : !in_array($type, self::BLOCK_TYPES, true)) {
                continue;
            }
            if (in_array($type, self::TOC_TYPES, true) && self::$run['tocs'] >= self::TOC_MAX) {
                continue;
            }
            if ($type === 'flipcard' && $cards >= self::FLIPCARD_RUN_MAX) {
                continue;
            }
            $saved = self::$run;
            $block = self::block($node, $type, $depth, $lists);
            if ($block === null || ($counted && self::is_blank($block))) {
                self::restore($saved);
                continue;
            }
            if ($where === 'doc') {
                $block = self::top_level_attrs($block, self::attrs($node));
            }
            // A run is counted over the kept nodes, which are the ones export_for_template() groups.
            $cards = $type === 'flipcard' ? $cards + 1 : 0;
            if ($counted) {
                self::$run['blocks']++;
            }
            if (in_array($type, self::TOC_TYPES, true)) {
                self::$run['tocs']++;
            }
            $kept[] = $block;
        }
        return $kept;
    }

    /**
     * A top-level block with the global attributes it keeps (GLOBAL_ATTRS): its entrance animation when the name is
     * one of ANIMATIONS. Called for the document's own blocks only, so a block below the top level never keeps one.
     *
     * @param array $block The normalised block.
     * @param array $attrs The submitted attributes.
     * @return array
     */
    private static function top_level_attrs(array $block, array $attrs): array {
        $animate = self::text($attrs['animate'] ?? null);
        if (in_array($animate, self::ANIMATIONS, true)) {
            $block['attrs']['animate'] = $animate;
        }
        return $block;
    }

    /**
     * One block, normalised, or null to drop it.
     *
     * @param array $node The submitted node.
     * @param string $type Its type, one of BLOCK_TYPES, CONTAINER_TYPES or TOC_TYPES.
     * @param int $depth Its depth.
     * @param int $lists How many lists enclose it.
     * @return array|null
     */
    private static function block(array $node, string $type, int $depth, int $lists): ?array {
        if ($depth > self::MAX_DEPTH || !self::enter()) {
            return null;
        }
        $attrs = self::attrs($node);
        switch ($type) {
            case 'paragraph':
                $out = ['type' => 'paragraph'];
                $align = self::alignment($attrs);
                if ($align !== null) {
                    $out['attrs'] = ['textAlign' => $align];
                }
                return self::with_inline($out, $node);
            case 'heading':
                $level = $attrs['level'] ?? null;
                $out = ['type' => 'heading', 'attrs' => ['level' => in_array($level, self::HEADER_LEVELS, true) ? $level : 2]];
                $align = self::alignment($attrs);
                if ($align !== null) {
                    $out['attrs']['textAlign'] = $align;
                }
                return self::with_inline($out, $node);
            case 'bulletList':
            case 'orderedList':
                return self::list($node, $type, $depth, $lists);
            case 'blockquote':
                $content = self::blocks($node['content'] ?? null, 'quote', $depth + 1, $lists);
                return $content ? ['type' => 'blockquote', 'content' => $content] : null;
            case 'horizontalRule':
                return ['type' => 'horizontalRule'];
            case 'tableOfContents':
                return ['type' => 'tableOfContents'];
            case 'blockMath':
                $latex = self::tex($attrs['latex'] ?? null);
                return $latex === null ? null : ['type' => 'blockMath', 'attrs' => ['latex' => $latex]];
            case 'button':
                return self::button($attrs);
            case 'gallery':
                return self::gallery($attrs);
            case 'file':
                return self::file_card($attrs);
            case 'audio':
                return self::audio($attrs);
            case 'video':
                return self::video($attrs);
            case 'bookmark':
                return self::bookmark($attrs);
            case 'image':
                $src = self::text($attrs['src'] ?? null);
                if (!self::is_own_image($src, self::$run['contextid'], self::$run['itemid'])) {
                    return null;
                }
                return ['type' => 'image', 'attrs' => [
                    'src' => $src,
                    'alt' => self::plain_field($attrs['alt'] ?? null, self::IMAGE_ALT_MAX),
                    'caption' => self::plain_field($attrs['caption'] ?? null, 0),
                    'wide' => ($attrs['wide'] ?? false) === true,
                ]];
            case 'embed':
                // Only the service and the id are kept: the player URL is rebuilt from them on render.
                $service = self::text($attrs['service'] ?? null);
                $id = self::text($attrs['id'] ?? null);
                if (!embed::is_video_id($service, $id)) {
                    return null;
                }
                return ['type' => 'embed', 'attrs' => [
                    'service' => $service,
                    'id' => $id,
                    'caption' => self::plain_field($attrs['caption'] ?? null, 0),
                ]];
            case 'table':
                return self::table($node, $depth, $lists);
            case 'accordion':
                return self::accordion($node, $attrs, $depth);
            case 'callout':
            case 'reveal':
            case 'flipcard':
                return self::titled($node, $type, $attrs, $depth);
        }
        return null;
    }

    /**
     * A button card: its text, cleaned and cut to BUTTON_TEXT_MAX, and its target by the rule of a link mark's href.
     * Either one empty after cleaning drops the card, since a button without a label or a destination does nothing.
     * Only a centred card stores its alignment, so the default normalises to itself.
     *
     * The target is purified on render too (link_href()'s second argument): nothing runs the purifier over a button's
     * markup afterwards, as clean_inline() does over a link inside text.
     *
     * @param array $attrs The submitted attributes.
     * @return array|null The node, or null to drop it.
     */
    private static function button(array $attrs): ?array {
        // Trimmed again after the cut: a cut inside a run of spaces would leave one at the end, and a second
        // normalise() would change it.
        $text = trim(\core_text::substr(trim(self::clean_stored(self::text($attrs['text'] ?? null))), 0, self::BUTTON_TEXT_MAX));
        $url = self::link_href(self::text($attrs['url'] ?? null), true);
        if ($text === '' || $url === null) {
            return null;
        }
        $out = ['text' => $text, 'url' => $url];
        $align = self::text($attrs['align'] ?? null);
        if (in_array($align, self::BUTTON_ALIGNMENTS, true) && $align !== self::BUTTON_ALIGNMENTS[0]) {
            $out['align'] = $align;
        }
        return ['type' => 'button', 'attrs' => $out];
    }

    /**
     * A gallery: its images in order, each kept by the rules of an image block, at most GALLERY_MAX of them, and its
     * caption as plain text.
     *
     * Each image passes the own-file check of an image block (is_own_image()) and gets its alternative text and caption
     * rules; one that fails is dropped and the next takes its place, so the cut at GALLERY_MAX counts kept images. Each
     * kept image counts as a node toward MAX_NODES besides the gallery's own: the gallery is one block, but every image
     * is a file looked up at save and an `img` drawn at render, which MAX_NODES bounds for image blocks too.
     *
     * A gallery left with one image becomes an image block holding that image's source, alternative text and caption;
     * the gallery's own caption is dropped then, since the image keeps its own. A gallery left with none goes.
     *
     * @param array $attrs The submitted attributes.
     * @return array|null The gallery, an image block, or null to drop it.
     */
    private static function gallery(array $attrs): ?array {
        $images = [];
        foreach (self::nodes($attrs['images'] ?? null) as $image) {
            if (count($images) >= self::GALLERY_MAX) {
                break;
            }
            $kept = self::gallery_image($image);
            if ($kept === null) {
                continue;
            }
            if (!self::enter()) {
                break;
            }
            $images[] = $kept;
        }
        if (!$images) {
            return null;
        }
        if (count($images) < self::GALLERY_MIN) {
            // The image is the one node block() counted for the gallery: its own count is given back.
            self::$run['nodes']--;
            return ['type' => 'image', 'attrs' => [
                'src' => $images[0]['src'],
                'alt' => $images[0]['alt'],
                'caption' => $images[0]['caption'],
                'wide' => false,
            ]];
        }
        return ['type' => 'gallery', 'attrs' => [
            'images' => $images,
            'caption' => self::plain_field($attrs['caption'] ?? null, 0),
        ]];
    }

    /**
     * One image of a gallery, or null to drop it: its source by the own-file check of an image block, its alternative
     * text and caption by an image block's rules, and its intrinsic size.
     *
     * The size is the recorded fact where there is one: with the item's context, the file's own (stored_file's
     * get_imageinfo()), whatever the client sent. Without it (export_for_template(), the structural check) the stored
     * width and height are kept when both are positive integers, so a second pass keeps what the save read. A file whose
     * size cannot be read stores none, and the page then draws the image without reserving its proportions.
     *
     * @param array $image The submitted image: src, alt, caption, width, height.
     * @return array|null src, alt, caption, then width and height together or neither.
     */
    private static function gallery_image(array $image): ?array {
        $src = self::text($image['src'] ?? null);
        $file = null;
        if (!self::is_own_image($src, self::$run['contextid'], self::$run['itemid'], $file)) {
            return null;
        }
        $out = [
            'src' => $src,
            'alt' => self::plain_field($image['alt'] ?? null, self::IMAGE_ALT_MAX),
            'caption' => self::plain_field($image['caption'] ?? null, 0),
        ];
        $size = $file instanceof \stored_file ? self::stored_size($file) : self::kept_size($image);
        if ($size !== null) {
            $out['width'] = $size[0];
            $out['height'] = $size[1];
        }
        return $out;
    }

    /**
     * The intrinsic size of a stored image, or null when it cannot be read.
     *
     * @param \stored_file $file The image's file.
     * @return int[]|null [width, height].
     */
    private static function stored_size(\stored_file $file): ?array {
        $info = $file->get_imageinfo();
        $width = is_array($info) ? ($info['width'] ?? 0) : 0;
        $height = is_array($info) ? ($info['height'] ?? 0) : 0;
        return is_int($width) && is_int($height) && $width > 0 && $height > 0 ? [$width, $height] : null;
    }

    /**
     * A stored size kept as it is: both values positive integers, or none.
     *
     * @param array $image The image's values.
     * @return int[]|null [width, height].
     */
    private static function kept_size(array $image): ?array {
        $width = $image['width'] ?? null;
        $height = $image['height'] ?? null;
        return is_int($width) && is_int($height) && $width > 0 && $height > 0 ? [$width, $height] : null;
    }

    /**
     * A file card (PLAN-v5, D5): one document of the item's area to download, with a title and a caption as plain text,
     * and the file's name and size.
     *
     * The file passes the own-file check with FILE_TYPES as its types, within the context's maxbytes (is_own_media()).
     * The name and the size are the recorded fact: at save, the stored file's own, whatever the client sent. Without the
     * file (export_for_template(), the structural check) the stored values are kept when the name is a non-empty string
     * and the size a non-negative integer, each on its own, so a second pass keeps what the save read.
     *
     * @param array $attrs The submitted attributes.
     * @return array|null The node, or null to drop it.
     */
    private static function file_card(array $attrs): ?array {
        $src = self::text($attrs['src'] ?? null);
        $file = null;
        if (!self::is_own_media($src, self::FILE_TYPES, 0, $file)) {
            return null;
        }
        $out = [
            'src' => $src,
            'title' => self::plain_field($attrs['title'] ?? null, self::MEDIA_TITLE_MAX),
            'caption' => self::plain_field($attrs['caption'] ?? null, self::FILE_CAPTION_MAX),
        ];
        $name = $file instanceof \stored_file ? $file->get_filename() : ($attrs['name'] ?? null);
        $size = $file instanceof \stored_file ? (int) $file->get_filesize() : ($attrs['size'] ?? null);
        if (is_string($name) && $name !== '') {
            $out['name'] = $name;
        }
        if (is_int($size) && $size >= 0) {
            $out['size'] = $size;
        }
        return ['type' => 'file', 'attrs' => $out];
    }

    /**
     * An audio card (PLAN-v5, D6): one file of the item's area in core's html_audio group, within the context's maxbytes,
     * and a title as plain text.
     *
     * @param array $attrs The submitted attributes.
     * @return array|null The node, or null to drop it.
     */
    private static function audio(array $attrs): ?array {
        $src = self::text($attrs['src'] ?? null);
        if (!self::is_own_media($src, self::group_mimetypes(self::AUDIO_GROUP), 0)) {
            return null;
        }
        return ['type' => 'audio', 'attrs' => [
            'src' => $src,
            'title' => self::plain_field($attrs['title'] ?? null, self::MEDIA_TITLE_MAX),
        ]];
    }

    /**
     * A video card (PLAN-v5, D6 and owner answer 6): one file of the item's area in core's html_video group, within
     * VIDEO_MAX_BYTES and the context's maxbytes, with a poster image, a caption, `loop` and its WebVTT subtitle tracks.
     *
     * The poster is optional and passes an image block's own-file check; one that fails is dropped alone ('' stored),
     * as a track that fails is (video_track()). At most VIDEO_TRACKS_MAX tracks are kept, in order, the cut counting
     * kept tracks; each counts as a node toward MAX_NODES, a file looked up at save as a gallery's images are.
     *
     * The intrinsic size is not stored: core reads the size of an image (stored_file::get_imageinfo()), never of a video,
     * and the page's player sizes the video itself.
     *
     * @param array $attrs The submitted attributes.
     * @return array|null The node, or null to drop it.
     */
    private static function video(array $attrs): ?array {
        $src = self::text($attrs['src'] ?? null);
        if (!self::is_own_media($src, self::group_mimetypes(self::VIDEO_GROUP), self::VIDEO_MAX_BYTES)) {
            return null;
        }
        $poster = self::text($attrs['poster'] ?? null);
        if ($poster !== '' && !self::is_own_image($poster, self::$run['contextid'], self::$run['itemid'])) {
            $poster = '';
        }
        $tracks = [];
        foreach (self::nodes($attrs['tracks'] ?? null) as $track) {
            if (count($tracks) >= self::VIDEO_TRACKS_MAX) {
                break;
            }
            $kept = self::video_track($track);
            if ($kept === null) {
                continue;
            }
            if (!self::enter()) {
                break;
            }
            $tracks[] = $kept;
        }
        return ['type' => 'video', 'attrs' => [
            'src' => $src,
            'poster' => $poster,
            'caption' => self::plain_field($attrs['caption'] ?? null, 0),
            'loop' => ($attrs['loop'] ?? false) === true,
            'tracks' => $tracks,
        ]];
    }

    /**
     * One subtitle track of a video, or null to drop it: a WebVTT file of the item's area (TRACK_MIMETYPES, within the
     * context's maxbytes), a language tag of TRACK_LANG_PATTERN taken as it is, and a label as plain text.
     *
     * @param array $track The submitted track: src, lang, label.
     * @return array|null src, lang, label.
     */
    private static function video_track(array $track): ?array {
        $lang = self::text($track['lang'] ?? null);
        if (preg_match(self::TRACK_LANG_PATTERN, $lang) !== 1) {
            return null;
        }
        $src = self::text($track['src'] ?? null);
        if (!self::is_own_media($src, self::TRACK_MIMETYPES, 0)) {
            return null;
        }
        return ['src' => $src, 'lang' => $lang, 'label' => self::plain_field($track['label'] ?? null, self::TRACK_LABEL_MAX)];
    }

    /**
     * A bookmark card (PLAN-v5, D7): a link drawn as a card with the page's title, description, publisher and an optional
     * thumbnail, as the link preview service read them or the author wrote them.
     *
     * The link takes the rule of a button's (link_href(), purified on render too), narrowed to web links with a host:
     * a card is a preview of a page, so a mailto: or a relative link drops it, as an empty one does. The texts are plain
     * fields cut to their caps, and trimmed again after the cut so a second pass changes nothing. The thumbnail is a copy
     * in the item's area (owner answer 7), never a hotlink: it passes an image block's own-file check, and one that fails
     * is dropped alone ('' stored), as a video's poster is.
     *
     * @param array $attrs The submitted attributes.
     * @return array|null The node, or null to drop it.
     */
    private static function bookmark(array $attrs): ?array {
        $url = self::link_href(self::text($attrs['url'] ?? null), true);
        if ($url === null || !self::is_web_url($url)) {
            return null;
        }
        $thumbnail = self::text($attrs['thumbnail'] ?? null);
        if ($thumbnail !== '' && !self::is_own_image($thumbnail, self::$run['contextid'], self::$run['itemid'])) {
            $thumbnail = '';
        }
        return ['type' => 'bookmark', 'attrs' => [
            'url' => $url,
            'title' => trim(self::plain_field($attrs['title'] ?? null, self::BOOKMARK_TITLE_MAX)),
            'description' => trim(self::plain_field($attrs['description'] ?? null, self::BOOKMARK_DESCRIPTION_MAX)),
            'publisher' => trim(self::plain_field($attrs['publisher'] ?? null, self::BOOKMARK_PUBLISHER_MAX)),
            'thumbnail' => $thumbnail,
        ]];
    }

    /**
     * Whether a link is a web address with a host: http or https, whatever the case of the scheme, and something
     * between the `//` and the path.
     *
     * @param string $url The link.
     * @return bool
     */
    public static function is_web_url(string $url): bool {
        if (preg_match('~^https?://~i', $url) !== 1) {
            return false;
        }
        $host = parse_url($url, PHP_URL_HOST);
        return is_string($host) && $host !== '';
    }

    /**
     * A paragraph or heading with its inline content.
     *
     * @param array $out The node so far.
     * @param array $node The submitted node.
     * @return array
     */
    private static function with_inline(array $out, array $node): array {
        $content = self::inline($node['content'] ?? null, false);
        if ($content) {
            $out['content'] = $content;
        }
        return $out;
    }

    /**
     * A list, nested no deeper than LIST_MAX_DEPTH, or null when it has no item left.
     *
     * @param array $node The submitted list.
     * @param string $type bulletList or orderedList.
     * @param int $depth Its depth.
     * @param int $lists How many lists enclose it.
     * @return array|null
     */
    private static function list(array $node, string $type, int $depth, int $lists): ?array {
        if ($lists >= self::LIST_MAX_DEPTH) {
            return null;
        }
        $items = [];
        foreach (self::nodes($node['content'] ?? null) as $item) {
            if (count($items) >= self::LIST_MAX_ITEMS) {
                break;
            }
            if (self::type_of($item) !== 'listItem') {
                continue;
            }
            $saved = self::$run;
            $kept = self::list_item($item, $depth + 1, $lists + 1);
            if ($kept === null) {
                self::restore($saved);
                continue;
            }
            $items[] = $kept;
        }
        if (!$items) {
            return null;
        }
        $out = ['type' => $type];
        // The counter type of Editor.js (and the schema's `type`) is not kept: the theme numbers lists.
        $start = self::positive(self::attrs($node)['start'] ?? 1);
        if ($type === 'orderedList' && $start > 1) {
            $out['attrs'] = ['start' => min($start, 9999)];
        }
        $out['content'] = $items;
        return $out;
    }

    /**
     * A list item: a paragraph first, then blocks; null when it holds nothing.
     *
     * @param array $item The submitted item.
     * @param int $depth Its depth.
     * @param int $lists How many lists enclose it, its own included.
     * @return array|null
     */
    private static function list_item(array $item, int $depth, int $lists): ?array {
        if ($depth > self::MAX_DEPTH || !self::enter()) {
            return null;
        }
        $children = self::nodes($item['content'] ?? null);
        // The first paragraph is made before the other children, so a second pass counts in the same order.
        if (self::type_of($children[0] ?? null) === 'paragraph') {
            $first = self::block(array_shift($children), 'paragraph', $depth + 1, $lists);
        } else {
            $first = self::empty_paragraph();
        }
        if ($first === null) {
            return null;
        }
        $rest = self::blocks($children, 'item', $depth + 1, $lists);
        if (!$rest && self::is_blank($first)) {
            return null;
        }
        return ['type' => 'listItem', 'content' => array_merge([$first], array_slice($rest, 0, self::CONTAINER_MAX_BLOCKS - 1))];
    }

    /**
     * A table capped at TABLE_MAX_ROWS by TABLE_MAX_COLS, or null when no row with a cell is left.
     *
     * @param array $node The submitted table.
     * @param int $depth Its depth.
     * @param int $lists How many lists enclose it.
     * @return array|null
     */
    private static function table(array $node, int $depth, int $lists): ?array {
        $rows = [];
        foreach (self::nodes($node['content'] ?? null) as $row) {
            if (count($rows) >= self::TABLE_MAX_ROWS) {
                break;
            }
            if (self::type_of($row) !== 'tableRow') {
                continue;
            }
            $saved = self::$run;
            if (!self::enter()) {
                break;
            }
            $cells = [];
            $columns = 0;
            foreach (self::nodes($row['content'] ?? null) as $cell) {
                $type = self::type_of($cell);
                if ($type !== 'tableCell' && $type !== 'tableHeader') {
                    continue;
                }
                if ($columns >= self::TABLE_MAX_COLS) {
                    break;
                }
                $kept = self::cell(
                    $cell,
                    $type,
                    self::TABLE_MAX_COLS - $columns,
                    self::TABLE_MAX_ROWS - count($rows),
                    $depth + 2,
                    $lists
                );
                if ($kept === null) {
                    break;
                }
                $columns += $kept['attrs']['colspan'] ?? 1;
                $cells[] = $kept;
            }
            if (!$cells) {
                self::restore($saved);
                continue;
            }
            $rows[] = ['type' => 'tableRow', 'content' => $cells];
        }
        return $rows ? ['type' => 'table', 'content' => $rows] : null;
    }

    /**
     * A table cell, its spans clipped to the room left in the table; null when the node cap is reached.
     *
     * @param array $cell The submitted cell.
     * @param string $type tableCell or tableHeader.
     * @param int $columns Columns left in the row.
     * @param int $rows Rows left in the table, this one included.
     * @param int $depth Its depth.
     * @param int $lists How many lists enclose the table.
     * @return array|null
     */
    private static function cell(array $cell, string $type, int $columns, int $rows, int $depth, int $lists): ?array {
        $saved = self::$run;
        if ($depth > self::MAX_DEPTH || !self::enter()) {
            return null;
        }
        $attrs = self::attrs($cell);
        $out = ['type' => $type];
        $colspan = min(self::positive($attrs['colspan'] ?? 1), $columns);
        $rowspan = min(self::positive($attrs['rowspan'] ?? 1), $rows);
        if ($colspan > 1) {
            $out['attrs']['colspan'] = $colspan;
        }
        if ($rowspan > 1) {
            $out['attrs']['rowspan'] = $rowspan;
        }
        $content = self::blocks($cell['content'] ?? null, 'cell', $depth + 1, $lists);
        if (!$content) {
            $paragraph = self::empty_paragraph();
            if ($paragraph === null) {
                self::restore($saved);
                return null;
            }
            $content = [$paragraph];
        }
        $out['content'] = $content;
        return $out;
    }

    /**
     * An accordion of at most ACCORDION_MAX_PANELS panels, each with a title; null when none is left.
     *
     * @param array $node The submitted accordion.
     * @param array $attrs Its attributes.
     * @param int $depth Its depth.
     * @return array|null
     */
    private static function accordion(array $node, array $attrs, int $depth): ?array {
        $panels = [];
        foreach (self::nodes($node['content'] ?? null) as $panel) {
            if (count($panels) >= self::ACCORDION_MAX_PANELS) {
                break;
            }
            if (self::type_of($panel) !== 'accordionPanel') {
                continue;
            }
            $saved = self::$run;
            $parts = self::enter() ? self::parts($panel, false, $depth + 1) : null;
            // A panel is found by its title: one without is dropped, whatever its body holds.
            if ($parts === null || !$parts['hastitle']) {
                self::restore($saved);
                continue;
            }
            $open = (self::attrs($panel)['open'] ?? false) === true;
            $panels[] = ['type' => 'accordionPanel', 'attrs' => ['open' => $open], 'content' => $parts['content']];
        }
        if (!$panels) {
            return null;
        }
        return ['type' => 'accordion', 'attrs' => ['exclusive' => ($attrs['exclusive'] ?? false) === true], 'content' => $panels];
    }

    /**
     * A callout, reveal or flip card: its title and body, and a flip card's front image; null when it has
     * nothing to show.
     *
     * A callout needs a title or a body; a reveal needs an answer; a flip card needs a front (text or image) and
     * a back.
     *
     * @param array $node The submitted node.
     * @param string $type callout, reveal or flipcard.
     * @param array $attrs Its attributes.
     * @param int $depth Its depth.
     * @return array|null
     */
    private static function titled(array $node, string $type, array $attrs, int $depth): ?array {
        $parts = self::parts($node, $type === 'flipcard', $depth);
        if ($parts === null) {
            return null;
        }
        $keep = $type === 'callout' ? ($parts['hastitle'] || $parts['hasbody'])
            : ($parts['hasbody'] && ($type === 'reveal' || $parts['hastitle'] || $parts['hasimage']));
        if (!$keep) {
            return null;
        }
        $out = ['type' => $type];
        if ($type === 'callout') {
            // Only what differs from the default is stored, so a callout of 0.5.0 normalises to itself.
            $own = self::callout_attrs($attrs);
            if ($own) {
                $out['attrs'] = $own;
            }
        }
        if ($type === 'reveal') {
            // The label is text, never markup: it becomes the button's text.
            $out['attrs'] = ['label' => self::plain_field($attrs['label'] ?? null, self::REVEAL_LABEL_MAX)];
        }
        $out['content'] = $parts['content'];
        return $out;
    }

    /**
     * A callout's attributes that differ from the default: its tone when it is not the default, its emoji when it has one.
     *
     * @param array $attrs The submitted attributes.
     * @return array
     */
    private static function callout_attrs(array $attrs): array {
        $out = [];
        $tone = \core_text::strtolower(trim(self::text($attrs['tone'] ?? null)));
        if (in_array($tone, self::CALLOUT_TONES, true) && $tone !== self::CALLOUT_DEFAULT_TONE) {
            $out['tone'] = $tone;
        }
        $emoji = self::emoji($attrs['emoji'] ?? null);
        if ($emoji !== '') {
            $out['emoji'] = $emoji;
        }
        return $out;
    }

    /**
     * One emoji from a submitted value: the first grapheme cluster of the cleaned, trimmed text, kept only when it
     * is a picture (it holds an Extended_Pictographic character), a flag (two regional indicators) or a keycap,
     * and at most CALLOUT_EMOJI_MAX_BYTES long. Anything else is the empty string.
     *
     * @param mixed $value The submitted value.
     * @return string
     */
    private static function emoji($value): string {
        $text = trim(self::clean_stored(self::text($value)));
        if ($text === '') {
            return '';
        }
        $first = grapheme_extract($text, 1);
        if (!is_string($first) || $first === '' || strlen($first) > self::CALLOUT_EMOJI_MAX_BYTES) {
            return '';
        }
        // A flag is two regional indicators and a keycap a digit, # or * with U+20E3; neither needs a Unicode property.
        if (preg_match('/^[\x{1F1E6}-\x{1F1FF}]{2}$|^[0-9#*]\x{FE0F}?\x{20E3}$/u', $first) === 1) {
            return $first;
        }
        // Extended_Pictographic through ICU, not PCRE: \p{Extended_Pictographic} needs PCRE2 10.40, which PHP 8.1
        // does not bundle (the 4.5 leg on 8.1 failed to compile it). PHP defines no IntlChar constant for the
        // property, so its ICU number, UCHAR_EXTENDED_PICTOGRAPHIC, is spelled here.
        foreach (preg_split('//u', $first, -1, PREG_SPLIT_NO_EMPTY) as $char) {
            if (\IntlChar::hasBinaryProperty(\IntlChar::ord($char), self::ICU_EXTENDED_PICTOGRAPHIC)) {
                return $first;
            }
        }
        return '';
    }

    /**
     * The ivTitle, the optional front image and the ivBody of a node, rebuilt in that order whatever order
     * they came in; a missing part is made empty.
     *
     * @param array $node The submitted node.
     * @param bool $image Whether an image may sit between the title and the body (a flip card's front).
     * @param int $depth The node's depth.
     * @return array|null ['content' => nodes, 'hastitle' => bool, 'hasbody' => bool, 'hasimage' => bool], or null
     *     when the node cap is reached.
     */
    private static function parts(array $node, bool $image, int $depth): ?array {
        $found = [];
        foreach (self::nodes($node['content'] ?? null) as $child) {
            $type = self::type_of($child);
            if (($type === 'ivTitle' || $type === 'ivBody' || ($type === 'image' && $image)) && !isset($found[$type])) {
                $found[$type] = $child;
            }
        }
        if (!self::enter()) {
            return null;
        }
        $title = ['type' => 'ivTitle'];
        $text = self::inline($found['ivTitle']['content'] ?? null, true);
        if ($text) {
            $title['content'] = $text;
        }
        $content = [$title];
        $picture = null;
        if (isset($found['image'])) {
            $saved = self::$run;
            $picture = self::block($found['image'], 'image', $depth + 1, 0);
            if ($picture === null) {
                self::restore($saved);
            } else {
                $content[] = $picture;
            }
        }
        if (!self::enter()) {
            return null;
        }
        $blocks = self::blocks($found['ivBody']['content'] ?? null, 'body', $depth + 2, 0);
        $hasbody = !empty($blocks);
        if (!$hasbody) {
            $blocks = [self::empty_paragraph()];
            if ($blocks[0] === null) {
                return null;
            }
        }
        $content[] = ['type' => 'ivBody', 'content' => $blocks];
        return [
            'content' => $content,
            'hastitle' => trim(self::plain_text($title)) !== '',
            'hasbody' => $hasbody,
            'hasimage' => $picture !== null,
        ];
    }

    /**
     * Inline content: text nodes with their marks, hard breaks and inline formulas.
     *
     * Adjacent text nodes with the same marks are merged, as the editor does, so the result is one spelling. A
     * formula carries no mark (the schema's marks: ''), and a title holds neither a break nor a formula.
     *
     * @param mixed $nodes The submitted inline nodes.
     * @param bool $title Whether this is an ivTitle, which holds text only, without marks (the schema's marks: '').
     * @return array
     */
    private static function inline($nodes, bool $title): array {
        $out = [];
        foreach (self::nodes($nodes) as $node) {
            $type = self::type_of($node);
            if ($type === 'hardBreak' && !$title) {
                if (!self::enter()) {
                    break;
                }
                $out[] = ['type' => 'hardBreak'];
                continue;
            }
            if ($type === 'inlineMath' && !$title) {
                $latex = self::tex(self::attrs($node)['latex'] ?? null);
                if ($latex === null) {
                    continue;
                }
                if (!self::enter()) {
                    break;
                }
                $out[] = ['type' => 'inlineMath', 'attrs' => ['latex' => $latex]];
                continue;
            }
            if ($type !== 'text') {
                continue;
            }
            $text = self::clean_stored(self::text($node['text'] ?? null));
            if ($text === '') {
                continue;
            }
            $marks = $title ? [] : self::marks($node['marks'] ?? null);
            $last = count($out) - 1;
            if ($last >= 0 && $out[$last]['type'] === 'text' && ($out[$last]['marks'] ?? []) === $marks) {
                $out[$last]['text'] .= $text;
                continue;
            }
            if (!self::enter()) {
                break;
            }
            $out[] = $marks ? ['type' => 'text', 'text' => $text, 'marks' => $marks] : ['type' => 'text', 'text' => $text];
        }
        return $out;
    }

    /**
     * The marks of a text node: known ones only, one of each type, in schema order, with valid attributes.
     *
     * Inline code excludes every other mark (the schema's excludes: "_"), so it stands alone when present.
     *
     * @param mixed $marks The submitted marks.
     * @return array
     */
    private static function marks($marks): array {
        $kept = [];
        foreach (self::nodes($marks) as $mark) {
            // The first mark of a type wins; an unknown type is never read, since only MARK_ATTRS's are collected below.
            $type = self::type_of($mark);
            if (isset($kept[$type])) {
                continue;
            }
            $attrs = self::attrs($mark);
            if ($type === 'link') {
                $href = self::link_href(self::text($attrs['href'] ?? null));
                if ($href !== null) {
                    $kept['link'] = ['type' => 'link', 'attrs' => ['href' => $href]];
                }
                continue;
            }
            if ($type === 'highlight') {
                $color = strtolower(self::text($attrs['color'] ?? null));
                $kept['highlight'] = in_array($color, self::HIGHLIGHT_COLOURS, true)
                    ? ['type' => 'highlight', 'attrs' => ['color' => $color]]
                    : ['type' => 'highlight'];
                continue;
            }
            if ($type === 'textColor') {
                // A colour mark without a listed colour means nothing: it is dropped, not kept bare.
                $color = strtolower(self::text($attrs['color'] ?? null));
                if (in_array($color, self::TEXT_COLOURS, true)) {
                    $kept['textColor'] = ['type' => 'textColor', 'attrs' => ['color' => $color]];
                }
                continue;
            }
            $kept[$type] = ['type' => $type];
        }
        if (isset($kept['code'])) {
            return [$kept['code']];
        }
        $ordered = [];
        foreach (array_keys(self::MARK_ATTRS) as $type) {
            if (isset($kept[$type])) {
                $ordered[] = $kept[$type];
            }
        }
        return $ordered;
    }

    /**
     * A link target as the purifier keeps it, or null when it keeps none.
     *
     * The same rule as the Editor.js line, whose stored anchors went through clean_text(): the schemes of
     * Moodle's purifier (http, https, mailto, ftp and a few others; never javascript or data), and relative
     * links. The purifier's spelling is stored, which it keeps on a second pass. On render (`$clean` false)
     * the target is kept as it is, because clean_inline() purifies the whole inline markup; the highlight tokens
     * (U+E000, U+E001) are removed in both cases, since clean_inline() would expand them inside the attribute.
     *
     * @param string $href The submitted target.
     * @param bool $purify Whether to run the purifier on render as well, for a target nothing else purifies (a button's).
     * @return string|null
     */
    private static function link_href(string $href, bool $purify = false): ?string {
        // The highlight tokens of clean_inline() have no place in an attribute value: left in, they would expand
        // into a `mark` element inside href="...".
        $href = trim((string) preg_replace('~[\x{E000}\x{E001}]~u', '', $href));
        if ($href === '' || strlen($href) > 2048) {
            return null;
        }
        if (!$purify && !self::$run['clean']) {
            return $href;
        }
        $cleaned = clean_text('<a href="' . htmlspecialchars($href, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8') . '">x</a>', FORMAT_HTML);
        if (!preg_match('~^<a href="([^"]*)"~', $cleaned, $match)) {
            return null;
        }
        $kept = html_entity_decode($match[1], ENT_QUOTES | ENT_HTML5, 'UTF-8');
        return $kept === '' ? null : $kept;
    }

    /**
     * A formula's TeX as it is stored, or null to drop the formula.
     *
     * The text is cleaned as any stored text (clean_stored()) and trimmed, then read token by token: a backslash
     * starts a control word (a backslash and ASCII letters) or a control symbol (a backslash and any one character,
     * such as `\(`, `\\` or `\$`), and every other character is a token of its own. The tokens of TEX_DROPPED go,
     * and the whitespace left at either end. `\\(` is a line break and a parenthesis, so it stays.
     *
     * The scan only removes tokens, so a second pass finds nothing more to remove, with two cares: a dropped token
     * between a control word and a letter leaves a space, or the word would swallow the letters and become another
     * one (`\h$ref` would read `\href`); and the trailing whitespace goes by tokens, so a control space (`\ `) at
     * the end goes whole instead of leaving a lone backslash.
     *
     * Empty TeX drops the formula. TeX longer than MATH_MAX characters drops it too, rather than keeping a part:
     * a truncated formula is a wrong formula, and the editor never lets a longer one through.
     *
     * @param mixed $value The submitted `latex` attribute.
     * @return string|null
     */
    private static function tex($value): ?string {
        preg_match_all('~\\\\(?:[A-Za-z]+|.)|.~su', trim(self::clean_stored(self::text($value))), $matches);
        $kept = [];
        $dropped = false;
        foreach ($matches[0] as $token) {
            if (in_array($token, self::TEX_DROPPED, true)) {
                $dropped = true;
                continue;
            }
            $last = $kept ? $kept[count($kept) - 1] : '';
            if ($dropped && preg_match('~^\\\\[A-Za-z]~', $last) && preg_match('~^[A-Za-z]~', $token)) {
                $kept[] = ' ';
            }
            $dropped = false;
            $kept[] = $token;
        }
        while ($kept && preg_match('~^\\\\?\s$~u', $kept[count($kept) - 1])) {
            array_pop($kept);
        }
        while ($kept && preg_match('~^\s$~u', $kept[0])) {
            array_shift($kept);
        }
        $tex = implode('', $kept);
        if ($tex === '' || \core_text::strlen($tex) > self::MATH_MAX) {
            return null;
        }
        return $tex;
    }

    /**
     * Clean a text node's text, or a plain-text attribute, for storage.
     *
     * Text is never markup in this model: the render escapes it, and the editor puts it back as text. What is
     * removed is what has no place in text at all: invalid UTF-8, control characters other than tab and newline,
     * and the two private-use characters clean_inline() uses as highlight tokens, so stored text can never forge
     * a `mark` element on the page.
     *
     * @param string $text The text.
     * @return string
     */
    public static function clean_stored(string $text): string {
        if ($text === '') {
            return '';
        }
        $text = fix_utf8($text);
        return (string) preg_replace('~[\x00-\x08\x0B\x0C\x0E-\x1F\x7F\x{E000}\x{E001}]~u', '', $text);
    }

    /**
     * Clean the inline markup of one text block for the page.
     *
     * The structure around it (details, summary, figure, iframe) comes from the template and never reaches the
     * purifier, which would remove it. Moodle's purifier drops `mark` and `rel`: a highlight passes it as a
     * private-use token and comes back as a `mark` with its colour's class, a text colour and an inline formula
     * come back as their spans, and every link gets rel="noopener" afterwards, when the only anchors left are the
     * ones built from link marks.
     *
     * @param string $html Inline HTML built by inline_html().
     * @return string Cleaned HTML.
     */
    public static function clean_inline(string $html): string {
        $html = clean_text($html, FORMAT_HTML);
        $html = preg_replace_callback(
            '~' . self::MARK_OPEN . '(?:-([a-z]+))?' . self::MARK_END . '~u',
            function (array $match): string {
                $colour = $match[1] ?? '';
                $class = isset(self::HIGHLIGHT_COLOURS[$colour]) ? ' local-ivblocks-mark-' . $colour : '';
                return '<mark class="local-ivblocks-mark' . $class . '">';
            },
            $html
        );
        $html = str_replace(self::MARK_CLOSE, '</mark>', $html);
        // The class comes from the list, never from the captured text; an unlisted name keeps the span balanced.
        $html = preg_replace_callback(
            '~' . self::COLOUR_OPEN . '([a-z]+)' . self::MARK_END . '~u',
            function (array $match): string {
                $class = in_array($match[1], self::TEXT_COLOURS, true) ? ' local-ivblocks-color-' . $match[1] : '';
                return '<span class="local-ivblocks-color' . $class . '">';
            },
            $html
        );
        $html = str_replace(self::COLOUR_CLOSE, '</span>', $html);
        // An inline formula: `nolink` keeps the glossary's and the activity names' links out of its TeX.
        $html = str_replace(self::MATH_OPEN, '<span class="local-ivblocks-math nolink">', $html);
        $html = str_replace(self::MATH_CLOSE, '</span>', $html);
        return str_replace('<a href="', '<a rel="noopener" href="', $html);
    }

    /**
     * The template context for a document: a list of node contexts for templates/node.mustache.
     *
     * Every value is escaped by the template except the fields named html, which hold inline markup passed
     * through clean_inline() and are printed raw. Consecutive flip cards become one grid. An exclusive
     * accordion's `name` joins its `<details>` elements into one group, so it is unique per accordion and
     * carries the item id, because several interactions can share a page.
     *
     * A document with a table of contents gets an anchor on every heading, `ivb-<item id>-h<n>`, where n counts
     * all the document's headings in order, and the table lists those that show on load (anchored()). A
     * document without one writes no id at all, so its page is the one it always was.
     *
     * @param array $document A decoded document.
     * @param int $contextid The module context id, for pluginfile URLs.
     * @param int $itemid The interaction id, for pluginfile URLs and accordion group names.
     * @return array Template context.
     */
    public static function export_for_template(array $document, int $contextid, int $itemid): array {
        global $CFG;
        require_once($CFG->libdir . '/filelib.php');

        $normalised = self::normalise($document, 0, 0, false);
        $content = $normalised['content'];
        $entries = [];
        if (in_array('tableOfContents', array_column($content, 'type'), true)) {
            $number = 0;
            $content = self::anchored($content, $itemid, false, $number, $entries);
        }
        self::$render = ['contextid' => $contextid, 'itemid' => $itemid, 'accordions' => 0, 'toc' => self::toc_tree($entries)];
        $nodes = self::export_blocks($content, true);
        return ['hasblocks' => !empty($nodes), 'nodes' => $nodes];
    }

    /**
     * A copy of normalised blocks with an anchor on every heading, and the headings a table of contents lists.
     *
     * The anchor is `ivb-<item id>-h<n>`, n counting every heading of the document in order, the listed ones and
     * those inside an accordion, a reveal or a flip card alike (TOC_HIDDEN_IN), which stay out of the list. Both
     * the anchors and the list come from this one walk, so a link and its target can never drift apart.
     *
     * @param array $nodes Normalised nodes.
     * @param int $itemid The interaction id, which keeps the anchors of several interactions on a page apart.
     * @param bool $hidden Whether the nodes sit in a closed container.
     * @param int $number The headings counted so far, advanced here.
     * @param array $entries The listed headings so far, each ['level', 'text', 'anchor'], appended to here.
     * @return array The nodes, each heading carrying its `anchor` attribute.
     */
    private static function anchored(array $nodes, int $itemid, bool $hidden, int &$number, array &$entries): array {
        foreach ($nodes as $i => $node) {
            if ($node['type'] === 'heading') {
                $number++;
                $anchor = 'ivb-' . $itemid . '-h' . $number;
                $nodes[$i]['attrs']['anchor'] = $anchor;
                $text = trim(self::plain_text($node));
                if (!$hidden && $text !== '') {
                    $entries[] = ['level' => $node['attrs']['level'], 'text' => $text, 'anchor' => $anchor];
                }
            } else if (!empty($node['content']) && $node['type'] !== 'text') {
                $inside = $hidden || in_array($node['type'], self::TOC_HIDDEN_IN, true);
                $nodes[$i]['content'] = self::anchored($node['content'], $itemid, $inside, $number, $entries);
            }
        }
        return $nodes;
    }

    /**
     * The listed headings as the nested entries of the table's template.
     *
     * A heading nests under the nearest heading before it of a lower level. One with no such heading (an H3 before
     * any H2, an H4 straight after an H2) goes to the deepest open level above it, or to the top. Every entry
     * carries every key, because the template is recursive and Mustache looks a missing key up in the parent.
     *
     * @param array $entries What anchored() collected.
     * @return array Entries: ['text', 'anchor', 'haschildren', 'entries' => the entries nested under it].
     */
    private static function toc_tree(array $entries): array {
        $root = ['entries' => []];
        $open = [];
        foreach ($entries as $entry) {
            while ($open && $open[count($open) - 1]['level'] >= $entry['level']) {
                array_pop($open);
            }
            $parent = $open ? $open[count($open) - 1]['path'] : [];
            $siblings = &$root['entries'];
            foreach ($parent as $index) {
                $siblings = &$siblings[$index]['entries'];
            }
            $siblings[] = ['text' => $entry['text'], 'anchor' => $entry['anchor'], 'haschildren' => false, 'entries' => []];
            $path = array_merge($parent, [count($siblings) - 1]);
            unset($siblings);
            $open[] = ['level' => $entry['level'], 'path' => $path];
        }
        $flag = function (array $list) use (&$flag): array {
            return array_map(function (array $entry) use (&$flag): array {
                $entry['haschildren'] = !empty($entry['entries']);
                $entry['entries'] = $flag($entry['entries']);
                return $entry;
            }, $list);
        };
        return $flag($root['entries']);
    }

    /**
     * The contexts of a sequence of blocks, consecutive flip cards grouped.
     *
     * The document's own blocks (`$top`) each carry `animclasses`, the classes of the wrapper content.mustache draws
     * around an animated block, or false. A run of flip cards is one grid, so the group carries false and each card its
     * own classes, drawn on the card itself: a wrapper around the grid would animate the cards as one, and one around a
     * card would take it out of the grid.
     *
     * @param array $blocks Normalised blocks.
     * @param bool $top Whether they are the document's own blocks.
     * @return array
     */
    private static function export_blocks(array $blocks, bool $top = false): array {
        $out = [];
        $apart = false;
        foreach ($blocks as $block) {
            if ($block['type'] === 'tableOfContents') {
                // A table with nothing to list renders nothing; it still ends a run of flip cards, as in normalise().
                $apart = empty(self::$render['toc']);
                if (!$apart) {
                    $out[] = self::animated(self::export_node($block), $block, $top);
                }
                continue;
            }
            if ($block['type'] === 'flipcard') {
                $last = count($out) - 1;
                if ($apart || $last < 0 || !$out[$last]['isflipcards']) {
                    $apart = false;
                    $out[] = self::animated(self::context('isflipcards', ['cards' => []]), [], $top);
                    $last++;
                }
                $out[$last]['cards'][] = self::animated(self::export_card($block), $block, $top);
                continue;
            }
            $out[] = self::animated(self::export_node($block), $block, $top);
        }
        return $out;
    }

    /**
     * A context with the classes of its block's entrance animation, for a block of the document's own; other contexts
     * are left as they are.
     *
     * @param array $context The block's context.
     * @param array $block The normalised block.
     * @param bool $top Whether it is one of the document's own blocks.
     * @return array
     */
    private static function animated(array $context, array $block, bool $top): array {
        if ($top) {
            $context['animclasses'] = self::animation_classes($block);
        }
        return $context;
    }

    /**
     * The classes of a block's entrance animation, looked up in ANIMATION_CLASSES by the stored name, or false when it
     * has none or names one not listed.
     *
     * @param array $block A normalised block.
     * @return string|false
     */
    private static function animation_classes(array $block) {
        return self::ANIMATION_CLASSES[$block['attrs']['animate'] ?? ''] ?? false;
    }

    /**
     * The context of one normalised block.
     *
     * @param array $node The block.
     * @return array
     */
    private static function export_node(array $node): array {
        $attrs = $node['attrs'] ?? [];
        $content = $node['content'] ?? [];
        switch ($node['type']) {
            case 'paragraph':
                return self::context('isparagraph', [
                    'html' => self::clean_inline(self::inline_html($content)),
                    'align' => $attrs['textAlign'] ?? false,
                ]);
            case 'heading':
                return self::context('isheading', [
                    'html' => self::clean_inline(self::inline_html($content)),
                    'align' => $attrs['textAlign'] ?? false,
                    'h2' => $attrs['level'] === 2,
                    'h3' => $attrs['level'] === 3,
                    'h4' => $attrs['level'] === 4,
                    'anchor' => $attrs['anchor'] ?? false,
                ]);
            case 'tableOfContents':
                $id = 'ivb-' . self::$render['itemid'] . '-toc';
                return self::context('istoc', [
                    'tocid' => $id,
                    'toctitle' => get_string('toclabel', 'local_ivblocks'),
                    'entries' => self::$render['toc'],
                ]);
            case 'bulletList':
            case 'orderedList':
                $ordered = $node['type'] === 'orderedList';
                return self::context($ordered ? 'isorderedlist' : 'isbulletlist', [
                    'start' => $ordered && !empty($attrs['start']) ? $attrs['start'] : false,
                    'items' => array_map(fn(array $item): array => ['children' => self::export_blocks($item['content'])], $content),
                ]);
            case 'blockquote':
                return self::context('isblockquote', ['children' => self::export_blocks($content)]);
            case 'horizontalRule':
                return self::context('ishorizontalrule', []);
            case 'blockMath':
                // The template writes the delimiters around the escaped TeX; the filter does the rest in format_text().
                return self::context('ismath', ['latex' => $attrs['latex']]);
            case 'image':
                $caption = $attrs['caption'];
                return self::context('isimage', [
                    'url' => self::file_url($attrs['src']),
                    // Without an alternative text, the caption stands in, as it did in the Editor.js line.
                    'alt' => $attrs['alt'] !== '' ? $attrs['alt'] : $caption,
                    'caption' => $caption,
                    'hascaption' => $caption !== '',
                    'wide' => $attrs['wide'],
                ]);
            case 'embed':
                $caption = $attrs['caption'];
                $frame = embed::frame($attrs['service']);
                return self::context('isembed', [
                    'src' => embed::player_url($attrs['service'], $attrs['id']),
                    'embedservice' => $attrs['service'],
                    'sandbox' => $frame['sandbox'],
                    'allow' => $frame['allow'],
                    'fullscreen' => $frame['fullscreen'],
                    'title' => $caption !== '' ? $caption : embed::service_name($attrs['service']),
                    'caption' => $caption,
                    'hascaption' => $caption !== '',
                ]);
            case 'button':
                return self::context('isbutton', [
                    'text' => $attrs['text'],
                    'url' => $attrs['url'],
                    'align' => $attrs['align'] ?? self::BUTTON_ALIGNMENTS[0],
                ]);
            case 'gallery':
                return self::export_gallery($attrs);
            case 'file':
                return self::export_file($attrs);
            case 'audio':
                return self::context('isaudio', [
                    'url' => self::file_url($attrs['src']),
                    'audiotitle' => $attrs['title'],
                    'hasaudiotitle' => $attrs['title'] !== '',
                ]);
            case 'video':
                return self::export_video($attrs);
            case 'bookmark':
                return self::export_bookmark($attrs);
            case 'table':
                return self::export_table($content);
            case 'callout':
                $title = self::plain_text($content[0]);
                return self::context('iscallout', [
                    'calloutclasses' => self::CALLOUT_CLASSES[$attrs['tone'] ?? self::CALLOUT_DEFAULT_TONE],
                    'emoji' => $attrs['emoji'] ?? '',
                    'hasemoji' => ($attrs['emoji'] ?? '') !== '',
                    'title' => $title,
                    'hastitle' => trim($title) !== '',
                    'children' => self::export_blocks(end($content)['content']),
                ]);
            case 'accordion':
                self::$render['accordions']++;
                $name = $attrs['exclusive']
                    ? 'local-ivblocks-' . self::$render['itemid'] . '-' . self::$render['accordions']
                    : false;
                return self::context('isaccordion', [
                    'panels' => array_map(fn(array $panel): array => [
                        'title' => self::plain_text($panel['content'][0]),
                        'open' => $panel['attrs']['open'],
                        'name' => $name,
                        'children' => self::export_blocks($panel['content'][1]['content']),
                    ], $content),
                ]);
            case 'reveal':
                $prompt = self::plain_text($content[0]);
                return self::context('isreveal', [
                    'prompt' => $prompt,
                    'hasprompt' => trim($prompt) !== '',
                    'label' => $attrs['label'] !== '' ? $attrs['label'] : get_string('revealdefaultlabel', 'local_ivblocks'),
                    'children' => self::export_blocks(end($content)['content']),
                ]);
        }
        return self::context('isparagraph', ['html' => '', 'align' => false]);
    }

    /**
     * The context of a table: a first row of header cells becomes its head.
     *
     * @param array $rows Normalised rows.
     * @return array
     */
    private static function export_table(array $rows): array {
        $exported = array_map(function (array $row): array {
            return ['cells' => array_map(function (array $cell): array {
                $header = $cell['type'] === 'tableHeader';
                return [
                    'isheader' => $header,
                    'scope' => $header ? 'row' : false,
                    'colspan' => $cell['attrs']['colspan'] ?? false,
                    'rowspan' => $cell['attrs']['rowspan'] ?? false,
                    'children' => self::export_blocks($cell['content']),
                ];
            }, $row['content'])];
        }, $rows);
        $types = array_unique(array_column($rows[0]['content'], 'type'));
        $head = false;
        if ($types === ['tableHeader']) {
            $head = array_shift($exported);
            foreach ($head['cells'] as $i => $cell) {
                $head['cells'][$i]['scope'] = 'col';
            }
        }
        return self::context('istable', ['hashead' => $head !== false, 'head' => $head, 'rows' => $exported]);
    }

    /**
     * The context of a gallery: its images in the rows of gallery_rows(), in order, and its caption.
     *
     * Each image is a link to the image itself, the same pluginfile URL, with no target and no script. An image with an
     * alternative text names its link through it; one without has an empty alt, and the link is named by the image's
     * caption, or else by "Open image n of total". The width and height are the stored intrinsic size (false when none),
     * written as the img's attributes, from which the browser reserves the image's proportions: no style attribute is built
     * from stored data. Every image context carries every key the template reads, since Mustache looks a missing one up
     * in the gallery's context.
     *
     * @param array $attrs The normalised gallery's attributes.
     * @return array
     */
    private static function export_gallery(array $attrs): array {
        $images = $attrs['images'];
        $total = count($images);
        $exported = [];
        foreach ($images as $index => $image) {
            $caption = $image['caption'];
            $label = false;
            if ($image['alt'] === '') {
                $label = $caption !== '' ? $caption
                    : get_string('galleryopenimage', 'local_ivblocks', (object) ['n' => $index + 1, 'total' => $total]);
            }
            $exported[] = [
                'url' => self::file_url($image['src']),
                'alt' => $image['alt'],
                'label' => $label,
                'width' => $image['width'] ?? false,
                'height' => $image['height'] ?? false,
                'caption' => $caption,
                'hascaption' => $caption !== '',
            ];
        }
        $rows = [];
        $offset = 0;
        foreach (self::gallery_rows($total) as $size) {
            $rows[] = ['images' => array_slice($exported, $offset, $size)];
            $offset += $size;
        }
        return self::context('isgallery', [
            'rows' => $rows,
            'gallerycaption' => $attrs['caption'],
            'hasgallerycaption' => $attrs['caption'] !== '',
        ]);
    }

    /**
     * The context of a file card: a download link to the file, its icon, its title (the file's name when it has none, the
     * name in its URL when a row stored without the form carries no name either), its caption and its size.
     *
     * The icon is core's for the file's extension (file_extension_icon(), a key of core's pix such as f/pdf), drawn by the
     * template's pix helper, decorative beside the text. The size is core's display_size() of the stored byte count.
     *
     * @param array $attrs The normalised file card's attributes.
     * @return array
     */
    private static function export_file(array $attrs): array {
        $name = $attrs['name'] ?? self::file_path($attrs['src'])[1];
        $caption = $attrs['caption'];
        return self::context('isfile', [
            'url' => self::file_url($attrs['src']),
            'fileicon' => file_extension_icon($name),
            'filelabel' => $attrs['title'] !== '' ? $attrs['title'] : $name,
            'filecaption' => $caption,
            'hasfilecaption' => $caption !== '',
            'filesize' => isset($attrs['size']) ? display_size($attrs['size']) : false,
        ]);
    }

    /**
     * The context of a video: its source with core's mimetype for its name, its poster, `loop`, its subtitle tracks and
     * its caption.
     *
     * The page's media filter (filter_mediaplugin, through the format_text() of main::get_content()) turns the plain
     * `video` into Moodle's player and keeps the poster, `loop` and the tracks on 4.5, 5.2 and 5.3 (main_test). Every
     * track context carries every key the template reads, under names of its own, since Mustache looks a missing one up
     * in the video's context; a track without a label is named by its language.
     *
     * @param array $attrs The normalised video's attributes.
     * @return array
     */
    private static function export_video(array $attrs): array {
        $mimetype = mimeinfo('type', self::file_path($attrs['src'])[1]);
        $caption = $attrs['caption'];
        return self::context('isvideo', [
            'url' => self::file_url($attrs['src']),
            'mimetype' => $mimetype !== 'document/unknown' ? $mimetype : false,
            'posterurl' => $attrs['poster'] !== '' ? self::file_url($attrs['poster']) : false,
            'loop' => $attrs['loop'],
            'tracks' => array_map(fn(array $track): array => [
                'trackurl' => self::file_url($track['src']),
                'tracklang' => $track['lang'],
                'tracklabel' => $track['label'] !== '' ? $track['label'] : $track['lang'],
            ], $attrs['tracks']),
            'videocaption' => $caption,
            'hasvideocaption' => $caption !== '',
        ]);
    }

    /**
     * The context of a bookmark card: the link, its title (the link itself when it has none, so the link always has a
     * name), its description and publisher, and its thumbnail's pluginfile URL or false. The thumbnail is decorative
     * (an empty alt): the title beside it names the link.
     *
     * @param array $attrs The normalised bookmark's attributes.
     * @return array
     */
    private static function export_bookmark(array $attrs): array {
        return self::context('isbookmark', [
            'bookmarkurl' => $attrs['url'],
            'bookmarktitle' => $attrs['title'] !== '' ? $attrs['title'] : $attrs['url'],
            'bookmarkdescription' => $attrs['description'],
            'hasbookmarkdescription' => $attrs['description'] !== '',
            'bookmarkpublisher' => $attrs['publisher'],
            'hasbookmarkpublisher' => $attrs['publisher'] !== '',
            'thumbnailurl' => $attrs['thumbnail'] !== '' ? self::file_url($attrs['thumbnail']) : false,
        ]);
    }

    /**
     * How many images each row of a gallery holds: rows of GALLERY_ROW_MAX in order, except that a count that would
     * leave one image alone in the last row (4, 7) ends in two rows of two, Koenig's rule. So 2 is [2], 4 is [2, 2],
     * 5 is [3, 2], 7 is [3, 2, 2] and 9 is [3, 3, 3].
     *
     * @param int $count The gallery's images.
     * @return int[] The images of each row.
     */
    private static function gallery_rows(int $count): array {
        $rows = array_fill(0, intdiv($count, self::GALLERY_ROW_MAX), self::GALLERY_ROW_MAX);
        $rest = $count % self::GALLERY_ROW_MAX;
        if ($rest === 1 && $count > 1) {
            $rows[count($rows) - 1] = 2;
            $rows[] = 2;
        } else if ($rest > 0) {
            $rows[] = $rest;
        }
        return $rows;
    }

    /**
     * The context of one flip card of a grid (PLAN-v3, D5).
     *
     * The front image is named by the front text when there is one, so it is then decorative (an empty alt)
     * and the card's name is not read twice; without front text, the image's own alternative text names it.
     *
     * @param array $card A normalised flip card.
     * @return array
     */
    private static function export_card(array $card): array {
        $front = self::plain_text($card['content'][0]);
        $hasfront = trim($front) !== '';
        $image = false;
        if ($card['content'][1]['type'] === 'image') {
            $attrs = $card['content'][1]['attrs'];
            $image = ['url' => self::file_url($attrs['src']), 'alt' => $hasfront ? '' : $attrs['alt']];
        }
        return [
            'front' => $front,
            'hasfront' => $hasfront,
            'image' => $image,
            'children' => self::export_blocks(end($card['content'])['content']),
        ];
    }

    /**
     * A node context: every template flag false but its own, then its values.
     *
     * @param string $flag The node's flag, one of RENDER_FLAGS.
     * @param array $values The node's values.
     * @return array
     */
    private static function context(string $flag, array $values): array {
        return array_merge(array_fill_keys(self::RENDER_FLAGS, false), [$flag => true], $values);
    }

    /**
     * The inline HTML of normalised inline content, text escaped, for clean_inline().
     *
     * An inline formula is its TeX between `\(` and `\)`, escaped, inside the formula's tokens. The spaces inside
     * the delimiters keep a trailing backslash of the TeX from escaping the closing one.
     *
     * @param array $content Text nodes, hard breaks and inline formulas.
     * @return string
     */
    private static function inline_html(array $content): string {
        $html = '';
        foreach ($content as $node) {
            if ($node['type'] === 'hardBreak') {
                $html .= '<br>';
                continue;
            }
            if ($node['type'] === 'inlineMath') {
                $tex = htmlspecialchars('\\( ' . $node['attrs']['latex'] . ' \\)', ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
                $html .= self::MATH_OPEN . $tex . self::MATH_CLOSE;
                continue;
            }
            $text = htmlspecialchars($node['text'], ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
            // The first mark is the outermost, as ProseMirror's serializer nests them.
            foreach (array_reverse($node['marks'] ?? []) as $mark) {
                $text = self::wrap($mark, $text);
            }
            $html .= $text;
        }
        return $html;
    }

    /**
     * Inline HTML wrapped in one mark's element.
     *
     * @param array $mark A normalised mark.
     * @param string $html The inline HTML.
     * @return string
     */
    private static function wrap(array $mark, string $html): string {
        if ($mark['type'] === 'link') {
            $href = htmlspecialchars($mark['attrs']['href'], ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
            return '<a href="' . $href . '">' . $html . '</a>';
        }
        if ($mark['type'] === 'highlight') {
            $colour = array_search($mark['attrs']['color'] ?? '', self::HIGHLIGHT_COLOURS, true);
            return self::MARK_OPEN . ($colour === false ? '' : '-' . $colour) . self::MARK_END . $html . self::MARK_CLOSE;
        }
        if ($mark['type'] === 'textColor') {
            return self::COLOUR_OPEN . $mark['attrs']['color'] . self::MARK_END . $html . self::COLOUR_CLOSE;
        }
        $tag = self::MARK_TAGS[$mark['type']];
        return "<{$tag}>{$html}</{$tag}>";
    }

    /**
     * The URL a file of the item's area is served at: mod_flexbook's pluginfile route, which serves it with
     * send_stored_file() (X-Sendfile where the site has it).
     *
     * @param string $src The stored @@PLUGINFILE@@ URL.
     * @return string
     */
    private static function file_url(string $src): string {
        return file_rewrite_pluginfile_urls(
            $src,
            'pluginfile.php',
            self::$render['contextid'],
            self::COMPONENT,
            self::FILEAREA,
            self::$render['itemid']
        );
    }

    /**
     * The files of the item's area that the document's nodes name (image_sources()), nested ones included.
     *
     * @param array $document A normalised document.
     * @return string[] Paths as filepath . filename, e.g. "/image.png".
     */
    public static function referenced_files(array $document): array {
        $paths = [];
        foreach (self::image_sources($document) as $src) {
            $path = self::file_path($src);
            if ($path !== null) {
                $paths[] = $path[0] . $path[1];
            }
        }
        return array_values(array_unique($paths));
    }

    /**
     * The `src` of every file a tree names, nested ones included: an image's, a gallery's images', a file card's, an
     * audio's, a video's with its poster and its subtitle tracks, and a bookmark's thumbnail. referenced_files() names the
     * files a save keeps by it, so a file missing here would be pruned from the area; cli/migrate.php counts the images
     * of an Editor.js row, which holds no other file, kept or dropped by it, and a save the files it did not keep
     * (fbform::process_dynamic_submission()), which reads the posted tree before it is normalised.
     *
     * @param array $node A node, a document included; anything in it that is not of the right type counts as nothing.
     * @return string[]
     */
    public static function image_sources(array $node): array {
        $type = $node['type'] ?? '';
        if ($type === 'image') {
            return [self::text($node['attrs']['src'] ?? null)];
        }
        if ($type === 'gallery') {
            $images = self::nodes($node['attrs']['images'] ?? null);
            return array_map(fn(array $image): string => self::text($image['src'] ?? null), $images);
        }
        if ($type === 'file' || $type === 'audio') {
            return [self::text($node['attrs']['src'] ?? null)];
        }
        if ($type === 'video') {
            $sources = [self::text($node['attrs']['src'] ?? null), self::text($node['attrs']['poster'] ?? null)];
            foreach (self::nodes($node['attrs']['tracks'] ?? null) as $track) {
                $sources[] = self::text($track['src'] ?? null);
            }
            // A video without a poster stores an empty one, which names no file.
            return array_values(array_filter($sources, fn(string $src): bool => $src !== ''));
        }
        if ($type === 'bookmark') {
            $thumbnail = self::text($node['attrs']['thumbnail'] ?? null);
            return $thumbnail !== '' ? [$thumbnail] : [];
        }
        $sources = [];
        foreach (self::nodes($node['content'] ?? null) as $child) {
            array_push($sources, ...self::image_sources($child));
        }
        return $sources;
    }

    /**
     * Delete the files of the item's area that the document no longer names.
     *
     * file_save_draft_area_files() keeps every file of the draft area, so an image removed from the
     * document would stay in the area for good: backed up, copied and served. The area is keyed by the
     * item id and only this item writes it, so anything it does not name is an orphan.
     *
     * @param array $document The normalised document as stored.
     * @param int $contextid The module context id.
     * @param int $itemid The interaction id.
     * @param string[] $also Further paths (filepath . filename) to keep, as referenced_files() gives them.
     * @return int The number of files deleted.
     */
    public static function prune_files(array $document, int $contextid, int $itemid, array $also = []): int {
        $deleted = 0;
        foreach (self::orphan_files($document, $contextid, $itemid, $also) as $file) {
            $file->delete();
            $deleted++;
        }
        return $deleted;
    }

    /**
     * The files of the item's area that a document does not name: what prune_files() deletes, and what a dry run of
     * cli/migrate.php counts without deleting.
     *
     * @param array $document The normalised document.
     * @param int $contextid The module context id.
     * @param int $itemid The interaction id.
     * @param string[] $also Further paths (filepath . filename) to keep, as referenced_files() gives them.
     * @return \stored_file[]
     */
    public static function orphan_files(array $document, int $contextid, int $itemid, array $also = []): array {
        $keep = array_flip(array_merge(self::referenced_files($document), $also));
        $orphans = [];
        $fs = get_file_storage();
        foreach ($fs->get_area_files($contextid, self::COMPONENT, self::FILEAREA, $itemid, 'id', false) as $file) {
            if (!isset($keep[$file->get_filepath() . $file->get_filename()])) {
                $orphans[] = $file;
            }
        }
        return $orphans;
    }

    /**
     * Convert a stored Editor.js document into a ProseMirror one (PLAN-v3, D3); normalise() comes after.
     *
     * - Inline HTML becomes text nodes with marks; titles, captions, alternative texts and labels become text.
     * - A warning becomes a callout, and a quote's caption a last paragraph of the quote.
     * - Consecutive accordion blocks become one accordion, as the Editor.js render grouped them, exclusive when
     *   the first panel was.
     * - A flip card's front becomes its ivTitle, and its back an ivBody holding one paragraph.
     * - An image's "stretched" becomes `wide`. Dropped, by the owner's answer: image border and background,
     *   quote alignment, table "stretched", list counter type and embed size.
     *
     * Every field is read defensively, because a row in this shape can come from anywhere a stored row can.
     *
     * @param array $editorjs The decoded Editor.js document.
     * @return array The ProseMirror document, not normalised.
     */
    public static function from_editorjs(array $editorjs): array {
        $content = [];
        $accordion = null;
        foreach (array_slice(self::nodes($editorjs['blocks'] ?? null), 0, self::MAX_BLOCKS) as $block) {
            $type = self::type_of($block);
            $data = is_array($block['data'] ?? null) ? $block['data'] : [];
            if ($type !== 'accordion' && $accordion !== null) {
                $content[] = $accordion;
                $accordion = null;
            }
            $node = null;
            switch ($type) {
                case 'paragraph':
                    $node = ['type' => 'paragraph', 'content' => self::html_inline($data['text'] ?? null)];
                    break;
                case 'header':
                    $level = $data['level'] ?? 2;
                    $node = ['type' => 'heading', 'attrs' => ['level' => is_numeric($level) ? (int) $level : 2],
                        'content' => self::html_inline($data['text'] ?? null)];
                    break;
                case 'list':
                    $start = self::positive($data['meta']['start'] ?? 1);
                    $node = self::editorjs_list($data['items'] ?? null, ($data['style'] ?? '') === 'ordered', $start, 1);
                    break;
                case 'image':
                    $node = ['type' => 'image', 'attrs' => [
                        'src' => self::text($data['file']['url'] ?? null),
                        'alt' => self::html_plain($block['tunes']['imageAlt']['text'] ?? null),
                        'caption' => self::html_plain($data['caption'] ?? null),
                        'wide' => !empty($data['stretched']),
                    ]];
                    break;
                case 'quote':
                    $quote = [['type' => 'paragraph', 'content' => self::html_inline($data['text'] ?? null)]];
                    $caption = self::html_plain($data['caption'] ?? null);
                    if ($caption !== '') {
                        $quote[] = ['type' => 'paragraph', 'content' => [['type' => 'text', 'text' => "\u{2014} " . $caption]]];
                    }
                    $node = ['type' => 'blockquote', 'content' => $quote];
                    break;
                case 'delimiter':
                    $node = ['type' => 'horizontalRule'];
                    break;
                case 'table':
                    $node = self::editorjs_table($data);
                    break;
                case 'warning':
                    $node = self::editorjs_titled('callout', $data['title'] ?? null, $data['message'] ?? null);
                    break;
                case 'embed':
                    $service = self::text($data['service'] ?? null);
                    $id = in_array($service, embed::SERVICES, true)
                        ? embed::video_id($service, self::text($data['source'] ?? null))
                        : null;
                    $node = ['type' => 'embed', 'attrs' => [
                        'service' => $service,
                        'id' => (string) $id,
                        'caption' => self::html_plain($data['caption'] ?? null),
                    ]];
                    break;
                case 'accordion':
                    $accordion = $accordion ?? ['type' => 'accordion', 'attrs' => ['exclusive' => !empty($data['exclusive'])],
                        'content' => []];
                    $panel = self::editorjs_titled('accordionPanel', $data['title'] ?? null, $data['body'] ?? null);
                    $panel['attrs'] = ['open' => !empty($data['open'])];
                    $accordion['content'][] = $panel;
                    break;
                case 'reveal':
                    $node = self::editorjs_titled('reveal', $data['prompt'] ?? null, $data['body'] ?? null);
                    $node['attrs'] = ['label' => self::html_plain($data['label'] ?? null)];
                    break;
                case 'flipcard':
                    $node = self::editorjs_titled('flipcard', $data['front'] ?? null, $data['back'] ?? null);
                    break;
            }
            if ($node !== null) {
                $content[] = $node;
            }
        }
        if ($accordion !== null) {
            $content[] = $accordion;
        }
        return ['type' => 'doc', 'content' => $content];
    }

    /**
     * A title + body node from two Editor.js fields: the title as text, the body as one paragraph.
     *
     * @param string $type The node type.
     * @param mixed $title The title's inline HTML.
     * @param mixed $body The body's inline HTML.
     * @return array
     */
    private static function editorjs_titled(string $type, $title, $body): array {
        $text = self::html_plain($title);
        return ['type' => $type, 'content' => [
            ['type' => 'ivTitle', 'content' => $text === '' ? [] : [['type' => 'text', 'text' => $text]]],
            ['type' => 'ivBody', 'content' => [['type' => 'paragraph', 'content' => self::html_inline($body)]]],
        ]];
    }

    /**
     * A list from Editor.js list items: the nested items of list 2.x, or the strings of list 1.x.
     *
     * Nested lists take their parent's style, as the list tool draws them. A checklist is a bulleted list.
     *
     * @param mixed $items The items.
     * @param bool $ordered Whether it is numbered.
     * @param int $start The first number.
     * @param int $depth The list's depth, 1 at the top.
     * @return array
     */
    private static function editorjs_list($items, bool $ordered, int $start, int $depth): array {
        $out = [];
        foreach (self::nodes($items, true) as $item) {
            $text = is_array($item) ? ($item['content'] ?? null) : $item;
            $children = [['type' => 'paragraph', 'content' => self::html_inline($text)]];
            if (is_array($item) && !empty($item['items']) && $depth < self::LIST_MAX_DEPTH) {
                $children[] = self::editorjs_list($item['items'], $ordered, 1, $depth + 1);
            }
            $out[] = ['type' => 'listItem', 'content' => $children];
        }
        $list = ['type' => $ordered ? 'orderedList' : 'bulletList', 'content' => $out];
        if ($ordered && $start > 1) {
            $list['attrs'] = ['start' => $start];
        }
        return $list;
    }

    /**
     * A table from Editor.js rows of inline HTML cells; the first row is a row of header cells when flagged.
     *
     * @param array $data The table block's data.
     * @return array
     */
    private static function editorjs_table(array $data): array {
        $rows = [];
        foreach (self::nodes($data['content'] ?? null) as $index => $row) {
            $type = !empty($data['withHeadings']) && $index === 0 ? 'tableHeader' : 'tableCell';
            $cells = [];
            foreach (self::nodes($row, true) as $cell) {
                $cells[] = ['type' => $type, 'content' => [['type' => 'paragraph', 'content' => self::html_inline($cell)]]];
            }
            $rows[] = ['type' => 'tableRow', 'content' => $cells];
        }
        return ['type' => 'table', 'content' => $rows];
    }

    /**
     * Editor.js inline HTML as ProseMirror inline nodes: text with marks, and hard breaks.
     *
     * @param mixed $html The inline HTML.
     * @return array
     */
    private static function html_inline($html): array {
        $html = self::text($html);
        if (trim($html) === '') {
            return [];
        }
        $dom = new \DOMDocument();
        $errors = libxml_use_internal_errors(true);
        $dom->loadHTML(
            '<?xml encoding="utf-8"?><div>' . $html . '</div>',
            LIBXML_HTML_NOIMPLIED | LIBXML_HTML_NODEFDTD | LIBXML_NONET
        );
        libxml_clear_errors();
        libxml_use_internal_errors($errors);
        $out = [];
        $root = $dom->getElementsByTagName('div')->item(0);
        if ($root !== null) {
            self::walk($root, [], $out);
        }
        return $out;
    }

    /**
     * Collect the text under an element with the marks of its ancestors.
     *
     * HTML whitespace collapses as the browser drew it, so a run of spaces or a newline in the source is one space.
     *
     * @param \DOMNode $element The element.
     * @param array $marks The marks in force.
     * @param array $out The inline nodes, appended to.
     * @return void
     */
    private static function walk(\DOMNode $element, array $marks, array &$out): void {
        foreach ($element->childNodes as $child) {
            if ($child instanceof \DOMText) {
                $text = preg_replace('~[ \t\n\r\f]+~', ' ', $child->data);
                if ($text !== '') {
                    $out[] = $marks ? ['type' => 'text', 'text' => $text, 'marks' => $marks] : ['type' => 'text', 'text' => $text];
                }
                continue;
            }
            if (!$child instanceof \DOMElement) {
                continue;
            }
            $tag = strtolower($child->tagName);
            if ($tag === 'br') {
                $out[] = ['type' => 'hardBreak'];
                continue;
            }
            if (in_array($tag, self::EDITORJS_SKIPPED, true)) {
                continue;
            }
            $inner = $marks;
            if (isset(self::EDITORJS_MARKS[$tag])) {
                $inner[] = ['type' => self::EDITORJS_MARKS[$tag]];
            } else if ($tag === 'a') {
                $inner[] = ['type' => 'link', 'attrs' => ['href' => $child->getAttribute('href')]];
            }
            self::walk($child, $inner, $out);
        }
    }

    /**
     * The plain text of an Editor.js inline HTML field, entities decoded, a line break as a space.
     *
     * @param mixed $html The inline HTML.
     * @return string
     */
    private static function html_plain($html): string {
        $html = preg_replace('~<br\s*/?>~i', ' ', self::text($html));
        return trim(html_entity_decode(strip_tags($html), ENT_QUOTES | ENT_HTML5, 'UTF-8'));
    }

    /**
     * Count one more kept node, or refuse it when the document is full.
     *
     * @return bool Whether the node may be kept.
     */
    private static function enter(): bool {
        if (self::$run['nodes'] >= self::MAX_NODES) {
            return false;
        }
        self::$run['nodes']++;
        return true;
    }

    /**
     * Give back the counts of a node that is dropped after all.
     *
     * @param array $saved The state before the node.
     * @return void
     */
    private static function restore(array $saved): void {
        self::$run['blocks'] = $saved['blocks'];
        self::$run['nodes'] = $saved['nodes'];
    }

    /**
     * An empty paragraph, for a container that needs a block; null when the document is full.
     *
     * @return array|null
     */
    private static function empty_paragraph(): ?array {
        return self::enter() ? ['type' => 'paragraph'] : null;
    }

    /**
     * Whether a normalised block is a paragraph or a heading with no visible text and no formula.
     *
     * @param array $block The block.
     * @return bool
     */
    private static function is_blank(array $block): bool {
        if ($block['type'] !== 'paragraph' && $block['type'] !== 'heading') {
            return false;
        }
        $formulas = in_array('inlineMath', array_column($block['content'] ?? [], 'type'), true);
        return !$formulas && trim(self::plain_text($block)) === '';
    }

    /**
     * The text of a normalised node's inline content.
     *
     * @param array $node The node.
     * @return string
     */
    private static function plain_text(array $node): string {
        return implode('', array_map(fn(array $child): string => $child['text'] ?? '', $node['content'] ?? []));
    }

    /**
     * A paragraph's or heading's text alignment, or null for none.
     *
     * @param array $attrs The node's attributes.
     * @return string|null
     */
    private static function alignment(array $attrs): ?string {
        $align = $attrs['textAlign'] ?? null;
        return in_array($align, self::TEXT_ALIGNMENTS, true) ? $align : null;
    }

    /**
     * A plain-text attribute in its stored form: cleaned as text, trimmed, cut to $max characters (0: no cap).
     *
     * @param mixed $value The submitted value.
     * @param int $max Characters kept, or 0.
     * @return string
     */
    private static function plain_field($value, int $max): string {
        $text = trim(self::clean_stored(self::text($value)));
        return $max > 0 ? \core_text::substr($text, 0, $max) : $text;
    }

    /**
     * A submitted node's attributes, or none.
     *
     * @param array $node The node.
     * @return array
     */
    private static function attrs(array $node): array {
        return is_array($node['attrs'] ?? null) ? $node['attrs'] : [];
    }

    /**
     * The type of a submitted node or mark, or the empty string.
     *
     * @param mixed $node The node.
     * @return string
     */
    private static function type_of($node): string {
        return is_array($node) && is_string($node['type'] ?? null) ? $node['type'] : '';
    }

    /**
     * The members of a submitted list: arrays only, unless scalars are asked for too.
     *
     * @param mixed $value The submitted value.
     * @param bool $scalars Whether to keep scalar members (Editor.js 1.x list items, table cells).
     * @return array
     */
    private static function nodes($value, bool $scalars = false): array {
        if (!is_array($value)) {
            return [];
        }
        return array_values(array_filter($value, fn($member): bool => is_array($member) || ($scalars && is_scalar($member))));
    }

    /**
     * A positive integer from a submitted value, 1 for anything else.
     *
     * @param mixed $value The submitted value.
     * @return int
     */
    private static function positive($value): int {
        $number = is_int($value) ? $value : (is_string($value) && ctype_digit($value) ? (int) $value : 1);
        return max(1, $number);
    }

    /**
     * A submitted scalar as a string; anything else as the empty string.
     *
     * @param mixed $value The submitted value.
     * @return string
     */
    private static function text($value): string {
        return is_string($value) ? $value : (is_int($value) || is_float($value) ? (string) $value : '');
    }

    /**
     * The file path and name an @@PLUGINFILE@@ URL names.
     *
     * @param string $url The URL from an image.
     * @return array|null [filepath, filename], or null when the URL is not a pluginfile URL.
     */
    private static function file_path(string $url): ?array {
        if (strpos($url, self::PLUGINFILE_PREFIX) !== 0) {
            return null;
        }
        $relative = rawurldecode(substr($url, strlen(self::PLUGINFILE_PREFIX)));
        // A segment of `.` or `..` would step out of the item's path; a name merely containing dots is fine.
        if ($relative === '' || array_intersect(explode('/', $relative), ['.', '..'])) {
            return null;
        }
        $slash = strrpos($relative, '/');
        $filepath = $slash === false ? '/' : '/' . substr($relative, 0, $slash) . '/';
        $filename = $slash === false ? $relative : substr($relative, $slash + 1);
        return $filename === '' ? null : [$filepath, $filename];
    }

    /**
     * Whether an image URL names an image file in this interaction's area: the own-file check with IMAGE_MIMETYPES as
     * its types.
     *
     * @param string $url The URL from the image.
     * @param int $contextid The module context id, or 0.
     * @param int $itemid The interaction id, or 0.
     * @param \stored_file|false|null $file Set to the file the check looked up (false when there is none), which is the
     *     image's file when the check passes; left null when the check is structural only.
     * @return bool
     */
    private static function is_own_image(string $url, int $contextid, int $itemid, &$file = null): bool {
        return self::is_own_file($url, $contextid, $itemid, self::IMAGE_MIMETYPES, $file);
    }

    /**
     * Whether a URL names a file of the running normalise()'s item area (is_own_file()), and, when the file was looked
     * up, whether it fits the context's maxbytes and a cap of the card's own: the check of a file card, an audio, a
     * video and a subtitle track.
     *
     * @param string $url The URL from the node.
     * @param string[] $mimetypes The stored mimetypes the node accepts.
     * @param int $cap Bytes the node may hold besides the context's maxbytes (VIDEO_MAX_BYTES), or 0 for none.
     * @param \stored_file|false|null $file Set as is_own_file() sets it.
     * @return bool
     */
    private static function is_own_media(string $url, array $mimetypes, int $cap, &$file = null): bool {
        if (!self::is_own_file($url, self::$run['contextid'], self::$run['itemid'], $mimetypes, $file)) {
            return false;
        }
        if (!$file instanceof \stored_file) {
            return true;
        }
        $limits = array_filter([$cap, self::run_max_bytes()], fn(int $bytes): bool => $bytes > 0);
        return !$limits || $file->get_filesize() <= min($limits);
    }

    /**
     * The upload limit of the running normalise()'s context (max_bytes()), read once per run.
     *
     * @return int Bytes, or 0 for no limit.
     */
    private static function run_max_bytes(): int {
        if (self::$run['maxbytes'] === null) {
            self::$run['maxbytes'] = self::max_bytes(self::$run['contextid']);
        }
        return self::$run['maxbytes'];
    }

    /**
     * Whether a URL names a file in this interaction's area whose stored mimetype is one of a node's types.
     *
     * The mimetype is the one core stored with the file, never a guess from the URL: core sets it from the extension at
     * upload, from the content when the extension is unknown, and keeps what a caller gave it, so a renamed file is what
     * its record says. With no context or item the check is structural only, which is what export_for_template() needs:
     * by then the row was normalised on save, and a missing file simply fails to load.
     *
     * @param string $url The URL from the node.
     * @param int $contextid The module context id, or 0.
     * @param int $itemid The interaction id, or 0.
     * @param string[] $mimetypes The stored mimetypes the node accepts.
     * @param \stored_file|false|null $file Set to the file the check looked up (false when there is none), which is the
     *     node's file when the check passes; left null when the check is structural only.
     * @return bool
     */
    private static function is_own_file(string $url, int $contextid, int $itemid, array $mimetypes, &$file = null): bool {
        $path = self::file_path($url);
        if ($path === null) {
            return false;
        }
        if ($contextid <= 0 || $itemid <= 0) {
            return true;
        }
        $file = get_file_storage()->get_file($contextid, self::COMPONENT, self::FILEAREA, $itemid, $path[0], $path[1]);
        // A reference to a repository file is not a copy: the file picker asks for copies only (FILE_INTERNAL), but
        // that option lives in the browser, and a request to repository_ajax.php can bring a reference instead.
        return $file !== false && !$file->is_external_file() && in_array($file->get_mimetype(), $mimetypes, true);
    }
}
