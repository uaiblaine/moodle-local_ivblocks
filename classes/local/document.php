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
 * An Editor.js document: normalised on save, rendered on the server for the learner.
 *
 * The browser's save() output is never trusted as it stands. normalise() keeps only the block types
 * and fields this class knows, and export_for_template() cleans or escapes every value again, because a
 * row can reach the renderer without passing through the form (an import, a restore, a direct write).
 * The block types are those of the tools amd/src/fbmain.js registers; a type added there needs a case
 * here, or the editor offers a block that every save drops.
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

    /** @var int[] Heading levels offered by the editor; anything else is clamped into this range. */
    public const HEADER_LEVELS = [2, 3, 4];

    /** @var int Deepest list nesting kept; the editor's list tool is configured with the same maxLevel. */
    public const LIST_MAX_DEPTH = 3;

    /** @var int Blocks kept in a document; the editor has no limit, and every block costs a render. */
    public const MAX_BLOCKS = 500;

    /** @var int Items kept at each level of a list, for the same reason. */
    public const LIST_MAX_ITEMS = 200;

    /** @var int Rows kept in a table; the table tool has no limit of its own, so this is the only one. */
    public const TABLE_MAX_ROWS = 50;

    /** @var int Columns kept in a table, for the same reason. */
    public const TABLE_MAX_COLS = 12;

    /**
     * @var int[] Block type => consecutive blocks kept in one group. Each panel and each card is a block of
     * its own, and export_for_template() groups a run of them; blocks beyond the limit drop.
     */
    public const GROUP_LIMITS = ['accordion' => 30, 'flipcard' => 24];

    /** @var int Characters kept in an image's alternative text. */
    public const IMAGE_ALT_MAX = 250;

    /** @var int Characters kept in a reveal's button label. */
    public const REVEAL_LABEL_MAX = 100;

    /**
     * @var string[] Image types an image block may show, read from the stored file's mimetype, which core
     * assigns from the extension; it keeps SVG and other types out, not a renamed file's content.
     */
    public const IMAGE_MIMETYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'];

    /** @var string[] Counter types of an ordered list, mapped to the `type` attribute of `ol`. */
    private const COUNTER_TYPES = [
        'numeric' => '1',
        'lower-roman' => 'i',
        'upper-roman' => 'I',
        'lower-alpha' => 'a',
        'upper-alpha' => 'A',
    ];

    /** @var string Stands for `<mark ...>` while clean_stored() runs the purifier: private-use characters, never markup. */
    private const MARK_OPEN = "\u{E000}mark\u{E001}";

    /** @var string Stands for `</mark>` while clean_stored() runs the purifier. */
    private const MARK_CLOSE = "\u{E000}/mark\u{E001}";

    /** @var string The prefix an image URL must carry once file_save_draft_area_files() has run. */
    private const PLUGINFILE_PREFIX = '@@PLUGINFILE@@/';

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
        $types = [];
        foreach ($filetypes ?? \core_filetypes::get_types() as $extension => $info) {
            $mimetype = $info['type'] ?? '';
            if (in_array($mimetype, self::IMAGE_MIMETYPES, true)) {
                $types[$mimetype][] = '.' . $extension;
            }
        }
        return $types;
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
     * Decode stored or submitted JSON into a document with a blocks list.
     *
     * @param string|null $json The JSON.
     * @return array|null The document, or null when the text is not an Editor.js document.
     */
    public static function decode(?string $json): ?array {
        if ($json === null || trim($json) === '') {
            return null;
        }
        $document = json_decode($json, true);
        if (!is_array($document) || !isset($document['blocks']) || !is_array($document['blocks'])) {
            return null;
        }
        return $document;
    }

    /**
     * Keep only the blocks and fields this content type understands.
     *
     * An image survives only when its URL names a file that exists in this interaction's own area, is a
     * copy rather than a reference to a repository file, and is one of IMAGE_MIMETYPES, which is the
     * recorded fact; a draft URL left over from another user, an external URL, a deleted file, a reference
     * or a renamed non-image all drop the block rather than rendering something the area does not hold.
     *
     * @param array $document A decoded document.
     * @param int $contextid The module context the interaction belongs to, or 0 to skip the file check.
     * @param int $itemid The interaction id, or 0 to skip the file check.
     * @param bool $cleanhtml Whether to clean the inline markup (clean_stored()); export_for_template() passes false,
     *     since it cleans every value for the page anyway.
     * @return array The normalised document.
     */
    public static function normalise(array $document, int $contextid = 0, int $itemid = 0, bool $cleanhtml = true): array {
        $blocks = [];
        $lasttype = null;
        $run = 0;
        foreach (array_slice($document['blocks'], 0, self::MAX_BLOCKS) as $block) {
            if (!is_array($block) || !is_string($block['type'] ?? null) || !is_array($block['data'] ?? null)) {
                continue;
            }
            $data = self::normalise_data($block['type'], $block['data'], $contextid, $itemid, $cleanhtml);
            if ($data === null) {
                continue;
            }
            // A run is counted over the kept blocks, which are the ones export_for_template() groups.
            $limit = self::GROUP_LIMITS[$block['type']] ?? 0;
            if ($limit > 0) {
                $run = $lasttype === $block['type'] ? $run + 1 : 1;
                if ($run > $limit) {
                    continue;
                }
            }
            $lasttype = $block['type'];
            $kept = [
                'id' => clean_param((string) ($block['id'] ?? ''), PARAM_ALPHANUMEXT),
                'type' => $block['type'],
                'data' => $data,
            ];
            // The image tool has no alternative text; our tune (amd/src/tools/imagealt.js) keeps it with the block.
            $alt = $block['type'] === 'image'
                ? self::plain_field($block['tunes']['imageAlt']['text'] ?? '', self::IMAGE_ALT_MAX)
                : '';
            if ($alt !== '') {
                $kept['tunes'] = ['imageAlt' => ['text' => $alt]];
            }
            $blocks[] = $kept;
        }
        return [
            'time' => (int) ($document['time'] ?? 0),
            'blocks' => $blocks,
            'version' => clean_param((string) ($document['version'] ?? ''), PARAM_NOTAGS),
        ];
    }

    /**
     * The stored data of one block, or null to drop it.
     *
     * @param string $type The block type.
     * @param array $data The block data as submitted.
     * @param int $contextid The module context id, or 0 to skip the file check.
     * @param int $itemid The interaction id, or 0 to skip the file check.
     * @param bool $cleanhtml Whether to clean the inline markup.
     * @return array|null
     */
    private static function normalise_data(string $type, array $data, int $contextid, int $itemid, bool $cleanhtml): ?array {
        switch ($type) {
            case 'paragraph':
                $text = self::html($data['text'] ?? '', $cleanhtml);
                return trim($text) === '' ? null : ['text' => $text];
            case 'header':
                return [
                    'text' => self::html($data['text'] ?? '', $cleanhtml),
                    'level' => max(min(self::HEADER_LEVELS), min(max(self::HEADER_LEVELS), (int) ($data['level'] ?? 2))),
                ];
            case 'list':
                $items = self::normalise_list_items($data['items'] ?? [], 1, $cleanhtml);
                if (!$items) {
                    return null;
                }
                $ordered = ($data['style'] ?? '') === 'ordered';
                $meta = [];
                if ($ordered) {
                    $meta['start'] = max(1, (int) ($data['meta']['start'] ?? 1));
                    $counter = (string) ($data['meta']['counterType'] ?? 'numeric');
                    $meta['counterType'] = isset(self::COUNTER_TYPES[$counter]) ? $counter : 'numeric';
                }
                // A checklist is learner state the plugin does not store; it is kept as a plain list.
                return ['style' => $ordered ? 'ordered' : 'unordered', 'meta' => $meta, 'items' => $items];
            case 'image':
                $url = self::text($data['file']['url'] ?? '');
                if (!self::is_own_image($url, $contextid, $itemid)) {
                    return null;
                }
                return [
                    'file' => ['url' => $url],
                    'caption' => self::html($data['caption'] ?? '', $cleanhtml),
                    'withBorder' => !empty($data['withBorder']),
                    'withBackground' => !empty($data['withBackground']),
                    'stretched' => !empty($data['stretched']),
                ];
            case 'quote':
                $text = self::html($data['text'] ?? '', $cleanhtml);
                if (trim($text) === '') {
                    return null;
                }
                return [
                    'text' => $text,
                    'caption' => self::html($data['caption'] ?? '', $cleanhtml),
                    'alignment' => ($data['alignment'] ?? '') === 'center' ? 'center' : 'left',
                ];
            case 'delimiter':
                return [];
            case 'table':
                $rows = [];
                $content = is_array($data['content'] ?? null) ? $data['content'] : [];
                foreach (array_slice($content, 0, self::TABLE_MAX_ROWS) as $row) {
                    if (!is_array($row)) {
                        continue;
                    }
                    $cells = array_values(array_slice($row, 0, self::TABLE_MAX_COLS));
                    $rows[] = array_map(fn($cell): string => self::html($cell, $cleanhtml), $cells);
                }
                if (!$rows) {
                    return null;
                }
                return [
                    'withHeadings' => !empty($data['withHeadings']),
                    'stretched' => !empty($data['stretched']),
                    'content' => $rows,
                ];
            case 'warning':
                $title = self::html($data['title'] ?? '', $cleanhtml);
                $message = self::html($data['message'] ?? '', $cleanhtml);
                if (trim($title) === '' && trim($message) === '') {
                    return null;
                }
                return ['title' => $title, 'message' => $message];
            case 'embed':
                $service = self::text($data['service'] ?? '');
                $source = self::text($data['source'] ?? '');
                $id = in_array($service, embed::SERVICES, true) ? embed::video_id($service, $source) : null;
                if ($id === null) {
                    return null;
                }
                // The editor shows its preview from `embed`, and the render frames it: always rebuilt here from
                // the parsed id, never taken from the editor, and export_for_template() normalises before it renders.
                return [
                    'service' => $service,
                    'source' => $source,
                    'embed' => embed::player_url($service, $id),
                    // The page frames every embed at 16:9; width and height only round-trip for the editor's preview.
                    'width' => max(1, min(4096, (int) ($data['width'] ?? 580))),
                    'height' => max(1, min(4096, (int) ($data['height'] ?? 320))),
                    'caption' => self::html($data['caption'] ?? '', $cleanhtml),
                ];
            case 'accordion':
                $title = self::html($data['title'] ?? '', $cleanhtml);
                if (trim($title) === '') {
                    return null;
                }
                // The group reads `exclusive` from its first panel only; the editor writes it to every panel.
                return [
                    'title' => $title,
                    'body' => self::html($data['body'] ?? '', $cleanhtml),
                    'open' => !empty($data['open']),
                    'exclusive' => !empty($data['exclusive']),
                ];
            case 'reveal':
                $body = self::html($data['body'] ?? '', $cleanhtml);
                if (trim($body) === '') {
                    return null;
                }
                // The label is text, never markup: it becomes the button (see plain_field()).
                return [
                    'prompt' => self::html($data['prompt'] ?? '', $cleanhtml),
                    'label' => self::plain_field($data['label'] ?? '', self::REVEAL_LABEL_MAX),
                    'body' => $body,
                ];
            case 'flipcard':
                $front = self::html($data['front'] ?? '', $cleanhtml);
                $back = self::html($data['back'] ?? '', $cleanhtml);
                if (trim($front) === '' || trim($back) === '') {
                    return null;
                }
                return ['front' => $front, 'back' => $back];
        }
        return null;
    }

    /**
     * The items of a list, nested no deeper than LIST_MAX_DEPTH.
     *
     * Accepts the list tool's item objects and, for documents saved by its 1.x line, bare strings.
     *
     * @param mixed $items The submitted items.
     * @param int $depth The depth of these items, 1 for the top level.
     * @param bool $cleanhtml Whether to clean the inline markup.
     * @return array Items as ['content' => string, 'items' => array].
     */
    private static function normalise_list_items($items, int $depth, bool $cleanhtml): array {
        if (!is_array($items)) {
            return [];
        }
        $result = [];
        foreach (array_slice($items, 0, self::LIST_MAX_ITEMS) as $item) {
            $content = is_array($item) ? self::html($item['content'] ?? '', $cleanhtml) : self::html($item, $cleanhtml);
            $children = (is_array($item) && $depth < self::LIST_MAX_DEPTH)
                ? self::normalise_list_items($item['items'] ?? [], $depth + 1, $cleanhtml)
                : [];
            if (trim($content) === '' && !$children) {
                continue;
            }
            $result[] = ['content' => $content, 'items' => $children];
        }
        return $result;
    }

    /**
     * The template context for a document, every value safe for the template's double stashes except
     * the fields named *html, which hold inline markup passed through clean_inline() and are printed raw.
     *
     * Consecutive accordion panels become one accordion and consecutive flip cards one grid; any other
     * block between two of them starts a new group. An exclusive accordion's `name` joins its `<details>`
     * elements into one group, so it is unique per group and carries the item id, because several
     * interactions can share a page.
     *
     * @param array $document A decoded document.
     * @param int $contextid The module context id, for pluginfile URLs.
     * @param int $itemid The interaction id, for pluginfile URLs and accordion group names.
     * @return array Template context.
     */
    public static function export_for_template(array $document, int $contextid, int $itemid): array {
        global $CFG;
        require_once($CFG->libdir . '/filelib.php');

        $blocks = [];
        $groups = 0;
        foreach (self::normalise($document, 0, 0, false)['blocks'] as $block) {
            $data = $block['data'];
            $previous = $blocks ? count($blocks) - 1 : null;
            switch ($block['type']) {
                case 'paragraph':
                    $blocks[] = ['isparagraph' => true, 'html' => self::clean_inline($data['text'])];
                    break;
                case 'header':
                    $blocks[] = ['isheader' => true, 'h' . $data['level'] => true, 'html' => self::clean_inline($data['text'])];
                    break;
                case 'list':
                    $ordered = $data['style'] === 'ordered';
                    $blocks[] = [
                        'islist' => true,
                        'list' => [
                            'ordered' => $ordered,
                            'start' => $ordered && $data['meta']['start'] > 1 ? $data['meta']['start'] : false,
                            'type' => $ordered ? self::COUNTER_TYPES[$data['meta']['counterType']] : false,
                            'items' => self::export_list_items(
                                $data['items'],
                                $ordered,
                                $ordered ? self::COUNTER_TYPES[$data['meta']['counterType']] : false
                            ),
                        ],
                    ];
                    break;
                case 'image':
                    $caption = self::clean_inline($data['caption']);
                    // Stored escaped; the template escapes the plain text once. Without one, the caption stands in.
                    $alt = html_entity_decode($block['tunes']['imageAlt']['text'] ?? '', ENT_QUOTES | ENT_HTML5, 'UTF-8');
                    $blocks[] = [
                        'isimage' => true,
                        'url' => file_rewrite_pluginfile_urls(
                            $data['file']['url'],
                            'pluginfile.php',
                            $contextid,
                            self::COMPONENT,
                            self::FILEAREA,
                            $itemid
                        ),
                        'alt' => $alt !== '' ? $alt : self::plain($caption),
                        'captionhtml' => $caption,
                        'hascaption' => self::plain($caption) !== '',
                        'withborder' => $data['withBorder'],
                        'withbackground' => $data['withBackground'],
                        'stretched' => $data['stretched'],
                    ];
                    break;
                case 'quote':
                    $caption = self::clean_inline($data['caption']);
                    $blocks[] = [
                        'isquote' => true,
                        'html' => self::clean_inline($data['text']),
                        'captionhtml' => $caption,
                        'hascaption' => self::plain($caption) !== '',
                        'centered' => $data['alignment'] === 'center',
                    ];
                    break;
                case 'delimiter':
                    $blocks[] = ['isdelimiter' => true];
                    break;
                case 'table':
                    $rows = array_map(function (array $row): array {
                        return ['cells' => array_map(fn(string $cell): array => ['html' => self::clean_inline($cell)], $row)];
                    }, $data['content']);
                    $head = $data['withHeadings'] ? array_shift($rows) : null;
                    $blocks[] = [
                        'istable' => true,
                        'hashead' => $head !== null,
                        'head' => $head,
                        'rows' => $rows,
                        'stretched' => $data['stretched'],
                    ];
                    break;
                case 'warning':
                    $title = self::clean_inline($data['title']);
                    $blocks[] = [
                        'iswarning' => true,
                        'titlehtml' => $title,
                        'hastitle' => self::plain($title) !== '',
                        'html' => self::clean_inline($data['message']),
                    ];
                    break;
                case 'embed':
                    // The normalise() above dropped any link it could not parse and rebuilt `embed` from it.
                    $caption = self::clean_inline($data['caption']);
                    $plaincaption = self::plain($caption);
                    $blocks[] = [
                        'isembed' => true,
                        'src' => $data['embed'],
                        'title' => $plaincaption !== '' ? $plaincaption : embed::service_name($data['service']),
                        'captionhtml' => $caption,
                        'hascaption' => $plaincaption !== '',
                    ];
                    break;
                case 'accordion':
                    if ($previous === null || empty($blocks[$previous]['isaccordion'])) {
                        // A new group: its first panel decides whether one open panel closes the others.
                        $groups++;
                        $name = $data['exclusive'] ? 'local-ivblocks-' . $itemid . '-' . $groups : false;
                        $blocks[] = ['isaccordion' => true, 'name' => $name, 'panels' => []];
                        $previous = count($blocks) - 1;
                    }
                    $blocks[$previous]['panels'][] = [
                        'titlehtml' => self::clean_inline($data['title']),
                        'html' => self::clean_inline($data['body']),
                        'open' => $data['open'],
                        'name' => $blocks[$previous]['name'],
                    ];
                    break;
                case 'reveal':
                    $prompt = self::clean_inline($data['prompt']);
                    // Stored escaped; the template escapes the plain text once.
                    $label = html_entity_decode($data['label'], ENT_QUOTES | ENT_HTML5, 'UTF-8');
                    $blocks[] = [
                        'isreveal' => true,
                        'prompthtml' => $prompt,
                        'hasprompt' => self::plain($prompt) !== '',
                        'label' => $label !== '' ? $label : get_string('revealdefaultlabel', 'local_ivblocks'),
                        'html' => self::clean_inline($data['body']),
                    ];
                    break;
                case 'flipcard':
                    if ($previous === null || empty($blocks[$previous]['isflipcards'])) {
                        $blocks[] = ['isflipcards' => true, 'cards' => []];
                        $previous = count($blocks) - 1;
                    }
                    $blocks[$previous]['cards'][] = [
                        'fronthtml' => self::clean_inline($data['front']),
                        'backhtml' => self::clean_inline($data['back']),
                    ];
                    break;
            }
        }
        return ['blocks' => $blocks, 'hasblocks' => !empty($blocks)];
    }

    /**
     * The template context of list items, recursively.
     *
     * Nested lists take their parent's style and counter type, as the list tool draws them, and never
     * a start. start and type are always present, false when unused: the partial is recursive, and
     * Mustache looks a missing key up in the enclosing list.
     *
     * @param array $items Normalised list items.
     * @param bool $ordered Whether the list is ordered.
     * @param string|false $type The `ol` type attribute, or false.
     * @return array Items as ['html' => string, 'haschildren' => bool, 'sublist' => array].
     */
    private static function export_list_items(array $items, bool $ordered, $type): array {
        return array_map(function (array $item) use ($ordered, $type): array {
            $exported = ['html' => self::clean_inline($item['content']), 'haschildren' => !empty($item['items'])];
            if ($exported['haschildren']) {
                $exported['sublist'] = [
                    'ordered' => $ordered,
                    'start' => false,
                    'type' => $type,
                    'items' => self::export_list_items($item['items'], $ordered, $type),
                ];
            }
            return $exported;
        }, $items);
    }

    /**
     * The files of the item's area that the document's image blocks name.
     *
     * @param array $document A normalised document.
     * @return string[] Paths as filepath . filename, e.g. "/image.png".
     */
    public static function referenced_files(array $document): array {
        $paths = [];
        foreach ($document['blocks'] as $block) {
            if ($block['type'] === 'image') {
                $path = self::file_path($block['data']['file']['url']);
                if ($path !== null) {
                    $paths[] = $path[0] . $path[1];
                }
            }
        }
        return array_values(array_unique($paths));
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
     * @return int The number of files deleted.
     */
    public static function prune_files(array $document, int $contextid, int $itemid): int {
        $keep = array_flip(self::referenced_files($document));
        $deleted = 0;
        $fs = get_file_storage();
        foreach ($fs->get_area_files($contextid, self::COMPONENT, self::FILEAREA, $itemid, 'id', false) as $file) {
            if (!isset($keep[$file->get_filepath() . $file->get_filename()])) {
                $file->delete();
                $deleted++;
            }
        }
        return $deleted;
    }

    /**
     * Clean the inline markup of a text field for storage, keeping what the editor needs to open it again.
     *
     * Editor.js and this plugin's tools put a stored field back into the page with innerHTML when an
     * author opens the interaction, so the stored markup is the boundary for every later editor, not only
     * for the learner's page: a document can reach the row without the form (mod_flexbook's
     * create_interaction and quick_edit services store `content` as sent). Moodle's purifier drops `mark`,
     * the Marker tool's highlight, so it passes the purifier as a private-use token and comes back as the
     * tool writes it; a stray token only ever becomes a bare `mark` tag.
     *
     * @param string $html Inline HTML from a block.
     * @return string Cleaned HTML, with `<mark class="cdx-marker">` kept.
     */
    public static function clean_stored(string $html): string {
        if (strpbrk($html, '<&') === false) {
            return $html;
        }
        $html = preg_replace('~<mark\b[^>]*>~i', self::MARK_OPEN, $html);
        $html = preg_replace('~</mark\s*>~i', self::MARK_CLOSE, $html);
        $html = clean_text($html, FORMAT_HTML);
        return str_replace([self::MARK_OPEN, self::MARK_CLOSE], ['<mark class="cdx-marker">', '</mark>'], $html);
    }

    /**
     * Clean the inline markup Editor.js stores in a text field.
     *
     * The editor's own sanitizer runs only in the author's browser, so this is the boundary. Moodle's
     * purifier drops `mark`, which is what the Marker tool writes, so it becomes a span with a class
     * first; `span` keeps its class through clean_text().
     *
     * @param string $html Inline HTML from a block.
     * @return string Cleaned HTML.
     */
    public static function clean_inline(string $html): string {
        $html = preg_replace('~<mark\b[^>]*>~i', '<span class="local-ivblocks-mark">', $html);
        $html = preg_replace('~</mark\s*>~i', '</span>', $html);
        return clean_text($html, FORMAT_HTML);
    }

    /**
     * The plain text of cleaned inline markup, decoded, for attributes and emptiness checks.
     *
     * @param string $html Cleaned inline HTML.
     * @return string
     */
    private static function plain(string $html): string {
        return trim(html_entity_decode(strip_tags($html), ENT_QUOTES, 'UTF-8'));
    }

    /**
     * A plain-text field (a reveal label, an image's alternative text) in its stored form: tags dropped,
     * trimmed to $max characters, escaped.
     *
     * The editor sends these escaped (Editor.js sanitises every saved value as HTML) and they are stored
     * escaped, which keeps normalise() idempotent: export_for_template() normalises the stored row again, and
     * strip_tags() would eat a `<ok>` of plain text on that second pass.
     *
     * @param mixed $value The submitted value.
     * @param int $max Characters kept.
     * @return string
     */
    private static function plain_field($value, int $max): string {
        $text = html_entity_decode(strip_tags(self::text($value)), ENT_QUOTES | ENT_HTML5, 'UTF-8');
        return htmlspecialchars(\core_text::substr(trim($text), 0, $max), ENT_QUOTES, 'UTF-8');
    }

    /**
     * A submitted inline-markup field as a string, cleaned for storage when asked.
     *
     * @param mixed $value The submitted value.
     * @param bool $clean Whether to run clean_stored().
     * @return string
     */
    private static function html($value, bool $clean): string {
        $text = self::text($value);
        return $clean ? self::clean_stored($text) : $text;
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
     * @param string $url The URL from an image block.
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
     * Whether an image URL names an image file in this interaction's area.
     *
     * With no context or item the check is structural only, which is what export_for_template() needs: by
     * then the row was normalised on save, and a missing file simply fails to load.
     *
     * @param string $url The URL from the image block.
     * @param int $contextid The module context id, or 0.
     * @param int $itemid The interaction id, or 0.
     * @return bool
     */
    private static function is_own_image(string $url, int $contextid, int $itemid): bool {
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
        return $file !== false && !$file->is_external_file() && in_array($file->get_mimetype(), self::IMAGE_MIMETYPES, true);
    }
}
