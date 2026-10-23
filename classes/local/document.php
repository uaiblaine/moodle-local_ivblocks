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
 * and fields this class knows, and render() escapes or cleans every value again, because a row can
 * reach the renderer without passing through the form (an import, a restore, a direct write).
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

    /** @var string The prefix an image URL must carry once file_save_draft_area_files() has run. */
    private const PLUGINFILE_PREFIX = '@@PLUGINFILE@@/';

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
     * An image survives only when its URL names a file that exists in this interaction's own area, which
     * is the recorded fact; a draft URL left over from another user, an external URL or a deleted file
     * all drop the block rather than rendering something the area does not hold.
     *
     * @param array $document A decoded document.
     * @param int $contextid The module context the interaction belongs to, or 0 to skip the file check.
     * @param int $itemid The interaction id, or 0 to skip the file check.
     * @return array The normalised document.
     */
    public static function normalise(array $document, int $contextid = 0, int $itemid = 0): array {
        $blocks = [];
        foreach ($document['blocks'] as $block) {
            if (!is_array($block) || !isset($block['type']) || !isset($block['data']) || !is_array($block['data'])) {
                continue;
            }
            $data = $block['data'];
            $id = clean_param((string) ($block['id'] ?? ''), PARAM_ALPHANUMEXT);
            switch ($block['type']) {
                case 'paragraph':
                    $text = (string) ($data['text'] ?? '');
                    if (trim($text) === '') {
                        continue 2;
                    }
                    $blocks[] = ['id' => $id, 'type' => 'paragraph', 'data' => ['text' => $text]];
                    break;
                case 'header':
                    $blocks[] = [
                        'id' => $id,
                        'type' => 'header',
                        'data' => [
                            'text' => (string) ($data['text'] ?? ''),
                            'level' => self::clamp_level((int) ($data['level'] ?? 2)),
                        ],
                    ];
                    break;
                case 'image':
                    $url = (string) ($data['file']['url'] ?? '');
                    if (!self::is_own_file($url, $contextid, $itemid)) {
                        continue 2;
                    }
                    $blocks[] = [
                        'id' => $id,
                        'type' => 'image',
                        'data' => [
                            'file' => ['url' => $url],
                            'caption' => (string) ($data['caption'] ?? ''),
                            'withBorder' => !empty($data['withBorder']),
                            'withBackground' => !empty($data['withBackground']),
                            'stretched' => !empty($data['stretched']),
                        ],
                    ];
                    break;
            }
        }
        return [
            'time' => (int) ($document['time'] ?? 0),
            'blocks' => $blocks,
            'version' => clean_param((string) ($document['version'] ?? ''), PARAM_NOTAGS),
        ];
    }

    /**
     * The template context for a document, every value safe for the template's double stashes
     * except the cleaned inline HTML, which the template prints raw.
     *
     * @param array $document A decoded document.
     * @param int $contextid The module context id, for pluginfile URLs.
     * @param int $itemid The interaction id, for pluginfile URLs.
     * @return array Template context.
     */
    public static function export_for_template(array $document, int $contextid, int $itemid): array {
        global $CFG;
        require_once($CFG->libdir . '/filelib.php');

        $blocks = [];
        foreach (self::normalise($document)['blocks'] as $block) {
            $data = $block['data'];
            switch ($block['type']) {
                case 'paragraph':
                    $blocks[] = ['isparagraph' => true, 'html' => self::clean_inline($data['text'])];
                    break;
                case 'header':
                    $blocks[] = [
                        'isheader' => true,
                        'h' . $data['level'] => true,
                        'html' => self::clean_inline($data['text']),
                    ];
                    break;
                case 'image':
                    if (strpos($data['file']['url'], self::PLUGINFILE_PREFIX) !== 0) {
                        break;
                    }
                    $caption = self::clean_inline($data['caption']);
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
                        'alt' => trim(html_entity_decode(strip_tags($caption), ENT_QUOTES, 'UTF-8')),
                        'captionhtml' => $caption,
                        'hascaption' => trim(strip_tags($caption)) !== '',
                        'withborder' => $data['withBorder'],
                        'withbackground' => $data['withBackground'],
                        'stretched' => $data['stretched'],
                    ];
                    break;
            }
        }
        return ['blocks' => $blocks, 'hasblocks' => !empty($blocks)];
    }

    /**
     * Clean the inline markup Editor.js stores in a text field.
     *
     * The editor's own sanitizer runs only in the author's browser, so this is the boundary.
     *
     * @param string $html Inline HTML from a block.
     * @return string Cleaned HTML.
     */
    public static function clean_inline(string $html): string {
        return clean_text($html, FORMAT_HTML);
    }

    /**
     * Clamp a heading level into the offered range.
     *
     * @param int $level The submitted level.
     * @return int A level from HEADER_LEVELS.
     */
    private static function clamp_level(int $level): int {
        return max(min(self::HEADER_LEVELS), min(max(self::HEADER_LEVELS), $level));
    }

    /**
     * Whether an image URL names a file in this interaction's area.
     *
     * With no context or item the check is structural only, which is what render() needs: by then the
     * row was normalised on save, and a missing file simply fails to load.
     *
     * @param string $url The URL from the image block.
     * @param int $contextid The module context id, or 0.
     * @param int $itemid The interaction id, or 0.
     * @return bool
     */
    private static function is_own_file(string $url, int $contextid, int $itemid): bool {
        if (strpos($url, self::PLUGINFILE_PREFIX) !== 0) {
            return false;
        }
        if ($contextid <= 0 || $itemid <= 0) {
            return true;
        }
        $relative = rawurldecode(substr($url, strlen(self::PLUGINFILE_PREFIX)));
        $slash = strrpos($relative, '/');
        $filepath = $slash === false ? '/' : '/' . substr($relative, 0, $slash) . '/';
        $filename = $slash === false ? $relative : substr($relative, $slash + 1);
        return get_file_storage()->file_exists($contextid, self::COMPONENT, self::FILEAREA, $itemid, $filepath, $filename);
    }
}
