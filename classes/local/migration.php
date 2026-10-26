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
 * The optional migration of stored Editor.js documents to ProseMirror JSON (docs/PLAN-v3.md, D3), run by
 * cli/migrate.php for a site that wants every row converted at once.
 *
 * The read path already converts a stored Editor.js row wherever it is read, and the first save stores the new
 * shape, so this is never needed for the content to work. Each row of this content type still in the Editor.js shape
 * (a `blocks` list) goes through document::from_editorjs() and normalise(), with the file check against the item's
 * own area, exactly as a save would; the item's area is then pruned against the converted tree. A row already in the
 * new shape is skipped, so a second run converts nothing. Each row is converted in a transaction of its own: a row
 * that fails is rolled back, reported, and the run goes on. A dry run reads, converts and counts, and writes nothing.
 * A row that nothing survives in is left as it is, as a save would refuse it (fbform's `nokeptblocks`).
 *
 * @package    local_ivblocks
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
class migration {
    /** @var string The content type's name in flexbook_items.type (local_ivblocks_fbplugin()). */
    public const TYPE = 'blocks';

    /** @var bool Whether rows are written; false for a dry run. */
    private bool $execute;

    /** @var int Only rows of this course module, or 0 for every one. */
    private int $cmid;

    /** @var int Only rows of this course, or 0 for every one. */
    private int $courseid;

    /** @var callable Called with each report line. */
    private $log;

    /** @var array The run's counts. */
    private array $counts = [];

    /**
     * Constructor.
     *
     * @param bool $execute Whether rows are written; false for a dry run.
     * @param int $cmid Only rows of this course module, or 0 for every one.
     * @param int $courseid Only rows of this course, or 0 for every one.
     * @param callable|null $log Called with each report line; none when null.
     */
    public function __construct(bool $execute, int $cmid = 0, int $courseid = 0, ?callable $log = null) {
        $this->execute = $execute;
        $this->cmid = max(0, $cmid);
        $this->courseid = max(0, $courseid);
        $this->log = $log ?? function (string $line): void {
        };
    }

    /**
     * Convert, or count in a dry run, every row the filters select.
     *
     * @return array rows (read), converted (or, in a dry run, to convert), skipped (already in the new shape), empty
     *     (nothing survives), unreadable (neither shape), failed (an error, rolled back), pruned (files deleted, or
     *     to delete), imageskept and imagesdropped.
     */
    public function run(): array {
        global $DB;
        $this->counts = ['rows' => 0, 'converted' => 0, 'skipped' => 0, 'empty' => 0, 'unreadable' => 0, 'failed' => 0,
            'pruned' => 0, 'imageskept' => 0, 'imagesdropped' => 0];
        $where = 'type = :type';
        $params = ['type' => self::TYPE];
        if ($this->cmid > 0) {
            $where .= ' AND cmid = :cmid';
            $params['cmid'] = $this->cmid;
        }
        if ($this->courseid > 0) {
            $where .= ' AND courseid = :courseid';
            $params['courseid'] = $this->courseid;
        }
        $rows = $DB->get_recordset_select('flexbook_items', $where, $params, 'id', 'id, cmid, courseid, contextid, content');
        foreach ($rows as $row) {
            $this->counts['rows']++;
            $this->row($row);
        }
        $rows->close();
        return $this->counts;
    }

    /**
     * One row: skipped, reported or converted in its own transaction.
     *
     * @param \stdClass $row The row: id, cmid, courseid, contextid, content.
     */
    private function row(\stdClass $row): void {
        global $DB;
        $a = (object) ['id' => (int) $row->id, 'cmid' => (int) $row->cmid];
        $stored = json_decode((string) $row->content, true);
        if (!is_array($stored) || !isset($stored['blocks']) || !is_array($stored['blocks'])) {
            if (is_array($stored) && ($stored['type'] ?? null) === 'doc') {
                $this->counts['skipped']++;
            } else {
                $this->counts['unreadable']++;
                $this->say('cli_migrateunreadable', $a);
            }
            return;
        }
        $transaction = $DB->start_delegated_transaction();
        try {
            $result = $this->convert_row($row, $stored);
            $a->before = count($stored['blocks']);
            $a->after = count($result['document']['content']);
            $a->kept = $result['imageskept'];
            $a->dropped = $result['imagesdropped'];
            if (document::is_empty($result['document'])) {
                $this->counts['empty']++;
                $this->say('cli_migrateempty', $a);
            } else {
                $a->pruned = $this->store($row, $result['contextid'], $result['document'], $result['named']);
                $this->counts['converted']++;
                $this->counts['pruned'] += $a->pruned;
                $this->counts['imageskept'] += $a->kept;
                $this->counts['imagesdropped'] += $a->dropped;
                $this->say('cli_migraterow', $a);
            }
            $transaction->allow_commit();
        } catch (\Throwable $e) {
            try {
                $transaction->rollback($e);
            } catch (\Throwable $rethrown) {
                // The rollback throws the exception again by design; this row is reported below and the run goes on.
                unset($rethrown);
            }
            $this->counts['failed']++;
            $a->error = $e->getMessage();
            $this->say('cli_migratefailed', $a);
        }
    }

    /**
     * The converted document of one row, and its images before and after.
     *
     * A protected seam: the tests break one row through it.
     *
     * @param \stdClass $row The row.
     * @param array $editorjs Its decoded Editor.js document.
     * @return array document (normalised with the file check), contextid (of the course module), imageskept,
     *     imagesdropped, named (the files the stored document named, which the prune keeps even for a dropped image).
     * @throws \moodle_exception When the row's course module has no context: without one, normalise() would skip the
     *     file check and keep every image whatever its file.
     */
    protected function convert_row(\stdClass $row, array $editorjs): array {
        // The context comes from the course module, as the form derives it, never from the row's own column.
        $context = \context_module::instance((int) $row->cmid, IGNORE_MISSING);
        $contextid = $context ? (int) $context->id : 0;
        if ($contextid <= 0) {
            throw new \moodle_exception('cli_migratenocontext', 'local_ivblocks');
        }
        $converted = document::from_editorjs($editorjs);
        $document = document::normalise($converted, $contextid, (int) $row->id);
        $before = count(document::image_sources($converted));
        $kept = count(document::image_sources($document));
        return ['document' => $document, 'contextid' => $contextid, 'imageskept' => $kept,
            'imagesdropped' => max(0, $before - $kept), 'named' => document::referenced_files($converted)];
    }

    /**
     * Store a converted document and prune the item's area against it; in a dry run, count what would be pruned.
     *
     * @param \stdClass $row The row.
     * @param int $contextid The module context id.
     * @param array $document The normalised document.
     * @param string[] $named The files the stored document named before the conversion: never pruned.
     * @return int The files pruned, or to prune.
     */
    private function store(\stdClass $row, int $contextid, array $document, array $named): int {
        global $DB;
        if (!$this->execute) {
            return count(document::orphan_files($document, $contextid, (int) $row->id, $named));
        }
        $DB->set_field('flexbook_items', 'content', document::encode($document), ['id' => $row->id]);
        return document::prune_files($document, $contextid, (int) $row->id, $named);
    }

    /**
     * Report one line.
     *
     * @param string $identifier The lang string.
     * @param \stdClass $a Its values.
     */
    private function say(string $identifier, \stdClass $a): void {
        ($this->log)(get_string($identifier, 'local_ivblocks', $a));
    }
}
