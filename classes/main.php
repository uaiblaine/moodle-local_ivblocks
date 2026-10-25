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

namespace local_ivblocks;

use local_ivblocks\local\document;

/**
 * The block editor content type.
 *
 * Extends the rich text type, as the other local_iv* types do, for its advanced defaults, drag-and-drop
 * defaults and instance creation. Its files share the rich text file area (mod_flexbook/content/<item id>).
 *
 * @package    local_ivblocks
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
class main extends \ivplugin_richtext\main {
    /**
     * The content type's properties, as the flexbook content-type registry reads them.
     *
     * @return array
     */
    public function get_property() {
        return [
            'name' => 'blocks',
            'icon' => 'bi bi-layout-text-window-reverse',
            'title' => get_string('blockscontent', 'local_ivblocks'),
            'amdmodule' => 'local_ivblocks/fbmain',
            'class' => 'local_ivblocks\\main',
            'form' => 'local_ivblocks\\fbform',
            'hascompletion' => true,
            'hastimestamp' => true,
            'allowmultiple' => true,
            'hasreport' => true,
            'description' => get_string('blocksdescription', 'local_ivblocks'),
            'author' => 'Anderson Blaine',
            'tutorial' => '',
            'preloadstrings' => false,
            'flexbook' => true,
            'fbdescription' => get_string('blocksdescription', 'local_ivblocks'),
            'fbamdmodule' => 'local_ivblocks/fbmain',
            'fbform' => 'local_ivblocks\\fbform',
            'dndextensions' => [],
            'component' => 'local_ivblocks',
        ];
    }

    /**
     * Render the stored document for the viewer.
     *
     * A row in the Editor.js shape is converted first (document::decode()), so stored, restored and
     * service-written rows of the Editor.js line render with no upgrade step. Filters run once over the
     * whole rendered HTML, so MathJax, multimedia and glossary links work across blocks. noclean is safe
     * here because document::export_for_template() cleaned every inline markup value and the template
     * escaped every other one before format_text() sees them; the purifier would also remove the details,
     * summary, figure and iframe the structure is made of.
     *
     * @param array $arg The arguments, rebuilt from the row by flexbook_output_fragment_getcontent().
     * @return string The content.
     */
    public function get_content($arg) {
        global $OUTPUT;
        $document = document::decode($arg['content'] ?? '');
        if ($document === null) {
            return '';
        }
        $context = \context::instance_by_id((int) $arg['contextid']);
        $html = $OUTPUT->render_from_template(
            'local_ivblocks/content',
            document::export_for_template($document, (int) $arg['contextid'], (int) $arg['id'])
        );
        return format_text($html, FORMAT_HTML, [
            'noclean' => true,
            'para' => false,
            'overflowdiv' => true,
            'context' => $context,
        ]);
    }
}
