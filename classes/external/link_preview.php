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

namespace local_ivblocks\external;

use core_external\external_api;
use core_external\external_function_parameters;
use core_external\external_single_structure;
use core_external\external_value;
use local_ivblocks\local\link_preview as previewer;

/**
 * local_ivblocks_link_preview: the preview of a web page for the bookmark card of the editor (PLAN-v5, D7).
 *
 * The service makes outbound requests on a teacher's behalf, so it answers only an editor of the flexbook named by `cmid`
 * (mod/flexbook:edit in that module's context, held by somebody who enters the course as staff, never a guest), at most
 * RATE_LIMIT times a minute per user (owner answer 7), and writes the thumbnail only into the caller's own user context
 * (the draft area of $USER). The isolation is that destination, which no parameter chooses; refusing a draft item id
 * another user's draft area already holds is a guard against reusing that id, not what keeps the file out of another user's
 * area. The fetch itself, through \curl and its security helper, is \local_ivblocks\local\link_preview's.
 *
 * A refusal the author can act on (the limit, a link that is not a web address, a blocked host, a failed fetch) is an
 * answer with `ok` false and its reason, never an exception: the editor keeps the fields editable by hand. It is a read:
 * nothing is stored but the draft copy of the thumbnail, which the form's save moves or core's draft cleanup deletes, and
 * no event is triggered.
 *
 * @package    local_ivblocks
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
class link_preview extends external_api {
    /** @var int Previews a user may ask for in RATE_WINDOW seconds. */
    public const RATE_LIMIT = 30;

    /** @var int The window of the rate limit, in seconds. */
    public const RATE_WINDOW = 60;

    /**
     * The parameters.
     *
     * @return external_function_parameters
     */
    public static function execute_parameters(): external_function_parameters {
        return new external_function_parameters([
            'cmid' => new external_value(PARAM_INT, 'The course module id of the flexbook being edited'),
            'url' => new external_value(PARAM_URL, 'The web page to preview'),
            'draftitemid' => new external_value(PARAM_INT, 'The draft item of the edit form, where the thumbnail is copied'),
        ]);
    }

    /**
     * Preview a page.
     *
     * @param int $cmid The flexbook's course module id.
     * @param string $url The page.
     * @param int $draftitemid The form's draft item.
     * @return array See execute_returns().
     * @throws \moodle_exception When the caller is a guest, may not edit the flexbook, has no active enrolment in its course
     *     (nor views it without one), or names a draft item id that already exists in another user's draft area.
     */
    public static function execute(int $cmid, string $url, int $draftitemid): array {
        global $USER;
        $params = self::validate_parameters(self::execute_parameters(), [
            'cmid' => $cmid,
            'url' => $url,
            'draftitemid' => $draftitemid,
        ]);
        $cm = get_coursemodule_from_id('flexbook', $params['cmid'], 0, false, MUST_EXIST);
        $context = \context_module::instance((int) $cm->id);
        self::validate_context($context);
        if (isguestuser()) {
            throw new \moodle_exception('noguest');
        }
        self::require_editor($context);
        $usercontextid = (int) \context_user::instance((int) $USER->id)->id;
        if ($params['draftitemid'] <= 0 || self::draft_item_is_foreign($params['draftitemid'], $usercontextid)) {
            throw new \invalid_parameter_exception('The draft item is not one of the user\'s own.');
        }

        $empty = ['url' => '', 'title' => '', 'description' => '', 'publisher' => '', 'thumbnail' => ''];
        if (!self::count_request((int) $USER->id)) {
            return ['ok' => false, 'error' => 'ratelimit'] + $empty;
        }
        // Nothing below writes to the session, and a slow site would hold the user's other requests for its lock.
        \core\session\manager::write_close();
        $preview = static::previewer()->preview($params['url'], $params['draftitemid']);
        if (!$preview['ok']) {
            return ['ok' => false, 'error' => $preview['error']] + $empty;
        }
        // A bare `<` in a PARAM_TEXT value fails the whole response: the texts go through format_string() first. Filters
        // are off because the text is a remote site's: a site filter (emoticons, glossary) must not inject markup into it.
        $text = fn(string $value): string => format_string($value, true, [
            'context' => $context,
            'escape' => false,
            'filter' => false,
        ]);
        return [
            'ok' => true,
            'url' => $params['url'],
            'title' => $text($preview['title']),
            'description' => $text($preview['description']),
            'publisher' => $text($preview['publisher']),
            'thumbnail' => $preview['thumbnail'],
        ];
    }

    /**
     * The answer: an allowlist of what the editor reads.
     *
     * @return external_single_structure
     */
    public static function execute_returns(): external_single_structure {
        return new external_single_structure([
            'ok' => new external_value(PARAM_BOOL, 'Whether the page was read'),
            'error' => new external_value(
                PARAM_ALPHA,
                'Why not, when not: ratelimit, url, blocked or fetch',
                VALUE_OPTIONAL
            ),
            'url' => new external_value(PARAM_URL, 'The page, as asked for; empty when not read'),
            'title' => new external_value(PARAM_TEXT, 'The page\'s title'),
            'description' => new external_value(PARAM_TEXT, 'The page\'s description'),
            'publisher' => new external_value(PARAM_TEXT, 'The site\'s name, or its host'),
            'thumbnail' => new external_value(PARAM_URL, 'The draft URL of the thumbnail\'s copy, or empty'),
        ]);
    }

    /**
     * The previewer the service fetches with: core's \curl, with its security helper. A test subclass returns one whose
     * \curl answers from canned pages, so the whole answer, format_string() and the return allowlist included, is
     * checked without the network.
     *
     * @return previewer
     */
    protected static function previewer(): previewer {
        return new previewer();
    }

    /**
     * Require an editor of the flexbook who enters its course as staff, as mod_flexbook's own editing doors do.
     *
     * A role outlives a suspended or ended enrolment, and validate_context() lets its holder in as a temporary guest where a
     * guest method needs no password, so the capability alone would answer for them. The rule is mod_flexbook's where it
     * has one; the mod_flexbook of Moodle 4.5 to 5.2 does not, and there the same rule is applied here. (Its other half,
     * a hidden course, is refused by validate_context() already.)
     *
     * @param \context_module $context The flexbook's context, which validate_context() accepted.
     * @throws \required_capability_exception Without the capability.
     * @throws \require_login_exception Without an active way into the course.
     */
    private static function require_editor(\context_module $context): void {
        if (static::flexbook_has_staff_rule()) {
            \mod_flexbook\local\coursestaff::require_staff($context, 'mod/flexbook:edit');
            return;
        }
        require_capability('mod/flexbook:edit', $context);
        $coursecontext = $context->get_course_context();
        if (!is_viewing($coursecontext) && !is_enrolled($coursecontext, null, '', true)) {
            throw new \require_login_exception('Course is not available to this user');
        }
    }

    /**
     * Whether the installed mod_flexbook has a staff rule of its own to ask. A test subclass answers for one that has not.
     *
     * @return bool
     */
    protected static function flexbook_has_staff_rule(): bool {
        return class_exists(\mod_flexbook\local\coursestaff::class);
    }

    /**
     * Whether another user's draft area holds files under a draft item id. Draft item ids are drawn per user
     * (file_get_unused_draft_itemid()), so one in use elsewhere is not this form's. This refuses only an id that already
     * exists in another user's draft area; an unused id passes, and the thumbnail still lands in the caller's own user
     * context, which is the real isolation.
     *
     * @param int $draftitemid The draft item id.
     * @param int $usercontextid The caller's user context id.
     * @return bool
     */
    private static function draft_item_is_foreign(int $draftitemid, int $usercontextid): bool {
        global $DB;
        return $DB->record_exists_select(
            'files',
            'component = :component AND filearea = :filearea AND itemid = :itemid AND contextid <> :contextid',
            ['component' => 'user', 'filearea' => 'draft', 'itemid' => $draftitemid, 'contextid' => $usercontextid]
        );
    }

    /**
     * Count one request of a user against the rate limit, unless the limit is reached.
     *
     * The cache holds the times of the user's requests within the window, keyed by the user id; it is an application
     * cache, shared by the site's web servers, and its entries expire with the window. Two requests at the same instant
     * may both read the same list, so the limit is held to within the requests in flight, not to the unit.
     *
     * @param int $userid The user.
     * @return bool Whether the request may go on.
     */
    private static function count_request(int $userid): bool {
        $cache = \cache::make('local_ivblocks', 'linkpreview');
        $now = time();
        $times = $cache->get($userid);
        $recent = array_values(array_filter(
            is_array($times) ? $times : [],
            fn($time): bool => is_int($time) && $time > $now - self::RATE_WINDOW
        ));
        if (count($recent) >= self::RATE_LIMIT) {
            return false;
        }
        $recent[] = $now;
        $cache->set($userid, $recent);
        return true;
    }
}
