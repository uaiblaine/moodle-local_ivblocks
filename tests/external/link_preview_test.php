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
use local_ivblocks\canned_curl;
use local_ivblocks\testable_link_preview;

/**
 * Tests for the link preview web service (PLAN-v5, D7): who may call it, into which draft area it writes, its rate
 * limit, its link rules, a blocked host, and an answer that passes its own return allowlist. Core's \curl answers a
 * blocked host before it connects; every other answer comes from a canned_curl, so nothing reaches the network.
 *
 * The plugin supports Moodle 4.5, whose moodle-cs cannot read PHPUnit attributes, so the coverage stays in this
 * docblock.
 *
 * @package    local_ivblocks
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 * @covers     \local_ivblocks\external\link_preview
 */
final class link_preview_test extends \advanced_testcase {
    /** @var string A page on a host the tests block. */
    private const BLOCKED = 'https://blocked.example/page';

    /**
     * Load the canned \curl and the service that uses it.
     */
    public static function setUpBeforeClass(): void {
        global $CFG;
        parent::setUpBeforeClass();
        require_once($CFG->libdir . '/filelib.php');
        require_once(__DIR__ . '/../fixtures/canned_curl.php');
        require_once(__DIR__ . '/../fixtures/testable_link_preview.php');
    }

    /**
     * A course with a flexbook, a teacher who edits it and a student, the blocked host set, the teacher logged in.
     *
     * @return array {course, cm, teacher, student}
     */
    private function setup_flexbook(): array {
        $this->resetAfterTest();
        set_config('curlsecurityblockedhosts', 'blocked.example');
        set_config('curlsecurityallowedport', "443\n80");
        $generator = $this->getDataGenerator();
        $course = $generator->create_course();
        $flexbook = $generator->create_module('flexbook', ['course' => $course->id]);
        $teacher = $generator->create_and_enrol($course, 'editingteacher');
        $student = $generator->create_and_enrol($course, 'student');
        $this->setUser($teacher);
        return ['course' => $course, 'cm' => (int) $flexbook->cmid, 'teacher' => $teacher, 'student' => $student];
    }

    /**
     * Call the service through the web service layer, as the editor's AJAX call does.
     *
     * @param int $cmid The flexbook's course module id.
     * @param string $url The page.
     * @param int $draftitemid The draft item.
     * @return array The response: {error: bool, exception or data}.
     */
    private static function call(int $cmid, string $url, int $draftitemid): array {
        $_POST['sesskey'] = sesskey();
        return external_api::call_external_function('local_ivblocks_link_preview', [
            'cmid' => $cmid,
            'url' => $url,
            'draftitemid' => $draftitemid,
        ], true);
    }

    /**
     * The service is registered for AJAX as a read, behind mod/flexbook:edit.
     */
    public function test_service_definition(): void {
        global $DB;
        $this->resetAfterTest();
        $function = $DB->get_record('external_functions', ['name' => 'local_ivblocks_link_preview'], '*', MUST_EXIST);
        $this->assertSame(link_preview::class, ltrim($function->classname, '\\'));
        $info = external_api::external_function_info('local_ivblocks_link_preview');
        $this->assertTrue($info->allowed_from_ajax);
        $this->assertSame('read', $info->type);
        $this->assertSame('mod/flexbook:edit', $info->capabilities);
    }

    /**
     * An editor gets an answer; a student of the same course, who may view but not edit the flexbook, is refused, and
     * nothing is asked of any host for them.
     */
    public function test_capability_is_required(): void {
        $setup = $this->setup_flexbook();
        $answer = self::call($setup['cm'], self::BLOCKED, file_get_unused_draft_itemid());
        $this->assertFalse($answer['error'], json_encode($answer));
        $this->assertSame('blocked', $answer['data']['error']);
        // Core's url_blocked event says so to developers every time.
        $this->assertDebuggingCalled();

        $this->setUser($setup['student']);
        $answer = self::call($setup['cm'], self::BLOCKED, file_get_unused_draft_itemid());
        $this->assertTrue($answer['error']);
        $this->assertSame('nopermissions', $answer['exception']->errorcode);
        $this->assertDebuggingNotCalled();
    }

    /**
     * A guest is refused even where guest access lets them into the course.
     */
    public function test_guest_is_refused(): void {
        global $DB;
        $setup = $this->setup_flexbook();
        $DB->set_field('enrol', 'status', ENROL_INSTANCE_ENABLED, ['courseid' => $setup['course']->id, 'enrol' => 'guest']);
        $this->setGuestUser();
        try {
            link_preview::execute($setup['cm'], self::BLOCKED, 123456);
            $this->fail('A guest got an answer.');
        } catch (\moodle_exception $e) {
            $this->assertSame('noguest', $e->errorcode);
        }
    }

    /**
     * The two ways the service asks the staff rule.
     *
     * @return array
     */
    public static function staff_rule_provider(): array {
        return ['mod_flexbook\'s rule, where it has one' => [false], 'beside an older mod_flexbook' => [true]];
    }

    /**
     * A teacher whose enrolment is suspended keeps the role, and guest access without a password lets them into the course:
     * they are refused as mod_flexbook's own editing doors refuse them, with nothing asked of any host and nothing counted
     * against the rate limit. The same teacher is served once the enrolment is active, and so is a manager, who holds none; a
     * student is not, whichever rule answers.
     *
     * @dataProvider staff_rule_provider
     * @param bool $olderflexbook Whether mod_flexbook has no staff rule of its own.
     */
    public function test_lapsed_teacher_is_refused(bool $olderflexbook): void {
        global $DB;
        $setup = $this->setup_flexbook();
        $course = $setup['course'];
        $teacher = $setup['teacher'];
        $DB->set_field('enrol', 'status', ENROL_INSTANCE_ENABLED, ['courseid' => $course->id, 'enrol' => 'guest']);
        $instance = $DB->get_record('enrol', ['courseid' => $course->id, 'enrol' => 'manual'], '*', MUST_EXIST);
        enrol_get_plugin('manual')->update_user_enrol($instance, $teacher->id, ENROL_USER_SUSPENDED);
        $this->setUser($teacher);
        $context = \context_module::instance($setup['cm']);
        $this->assertTrue(has_capability('mod/flexbook:edit', $context), 'Precondition: the role outlives the enrolment.');
        $this->assertTrue(can_access_course($course, null, '', true), 'Precondition: guest access lets them in.');

        $page = 'https://site.example/a';
        $curl = new canned_curl();
        $curl->pages = [$page => ['type' => 'text/html', 'body' => '<html><head><title>T</title></head></html>']];
        testable_link_preview::$curl = $curl;
        testable_link_preview::$olderflexbook = $olderflexbook;
        try {
            try {
                testable_link_preview::execute($setup['cm'], $page, file_get_unused_draft_itemid());
                $this->fail('A teacher with a suspended enrolment got an answer.');
            } catch (\require_login_exception $e) {
                $this->assertSame([], $curl->asked);
                $this->assertFalse(\cache::make('local_ivblocks', 'linkpreview')->get((int) $teacher->id));
            }

            enrol_get_plugin('manual')->update_user_enrol($instance, $teacher->id, ENROL_USER_ACTIVE);
            $this->setUser($teacher);
            $result = testable_link_preview::execute($setup['cm'], $page, file_get_unused_draft_itemid());
            $this->assertSame('T', $result['title'], 'Control: the enrolment is what refused them.');

            $manager = $this->getDataGenerator()->create_user();
            role_assign($DB->get_field('role', 'id', ['shortname' => 'manager']), $manager->id, \context_system::instance());
            $this->setUser($manager);
            $result = testable_link_preview::execute($setup['cm'], $page, file_get_unused_draft_itemid());
            $this->assertSame('T', $result['title'], 'A manager views the course without an enrolment.');

            $this->setUser($setup['student']);
            try {
                testable_link_preview::execute($setup['cm'], $page, file_get_unused_draft_itemid());
                $this->fail('A student got an answer.');
            } catch (\required_capability_exception $e) {
                $this->assertCount(2, $curl->asked, 'Only the teacher\'s and the manager\'s requests went out.');
            }
        } finally {
            testable_link_preview::$curl = null;
            testable_link_preview::$olderflexbook = false;
        }
    }

    /**
     * The session is closed before the first request to the other site, so its slow answer does not hold the teacher's other
     * requests back. PHPUnit has no session, so the manager is given an open one with a handler that does nothing.
     */
    public function test_session_is_released_before_the_fetch(): void {
        global $CFG;
        $setup = $this->setup_flexbook();
        // With developer debugging the manager compares the session again when the process ends.
        $CFG->debug = DEBUG_NONE;
        $CFG->debugdeveloper = false;
        $page = 'https://site.example/a';
        $curl = new canned_curl();
        $curl->pages = [$page => ['type' => 'text/html', 'body' => '<html><head><title>T</title>'
            . '<meta property="og:image" content="/t.png"></head></html>']];
        testable_link_preview::$curl = $curl;
        $manager = new \ReflectionClass(\core\session\manager::class);
        $before = [];
        $open = ['handler' => $this->createStub(\core\session\handler::class), 'sessionactive' => true, 'priorsession' => []];
        foreach ($open as $name => $value) {
            $before[$name] = $manager->getStaticPropertyValue($name);
            $manager->setStaticPropertyValue($name, $value);
        }
        try {
            $this->assertTrue(\core\session\manager::is_session_active(), 'Precondition: the session is open.');
            $result = testable_link_preview::execute($setup['cm'], $page, file_get_unused_draft_itemid());
        } finally {
            foreach ($before as $name => $value) {
                $manager->setStaticPropertyValue($name, $value);
            }
            testable_link_preview::$curl = null;
        }
        $this->assertSame('T', $result['title']);
        $this->assertSame([false, false], array_column($curl->asked, 'sessionactive'), 'Closed for the page and for its image.');
    }

    /**
     * The thumbnail goes into the caller's own draft area only: an item id another user's draft area holds is refused,
     * and so is none; a fresh one of the caller's, or one their own draft area already holds, is fine.
     */
    public function test_draft_item_of_another_user_is_refused(): void {
        $setup = $this->setup_flexbook();
        $fs = get_file_storage();
        $other = $this->getDataGenerator()->create_user();
        $foreign = 987654;
        $fs->create_file_from_string([
            'contextid' => \context_user::instance((int) $other->id)->id, 'component' => 'user', 'filearea' => 'draft',
            'itemid' => $foreign, 'filepath' => '/', 'filename' => 'theirs.png',
        ], 'x');
        $own = 456789;
        $fs->create_file_from_string([
            'contextid' => \context_user::instance((int) $setup['teacher']->id)->id, 'component' => 'user',
            'filearea' => 'draft', 'itemid' => $own, 'filepath' => '/', 'filename' => 'mine.png',
        ], 'x');

        foreach ([$foreign, 0, -5] as $refused) {
            $answer = self::call($setup['cm'], self::BLOCKED, $refused);
            $this->assertTrue($answer['error'], (string) $refused);
            $this->assertSame('invalidparameter', $answer['exception']->errorcode, (string) $refused);
        }
        foreach ([$own, file_get_unused_draft_itemid()] as $kept) {
            $answer = self::call($setup['cm'], self::BLOCKED, $kept);
            $this->assertFalse($answer['error'], (string) $kept);
            $this->assertDebuggingCalled();
        }
    }

    /**
     * Thirty previews a minute per user: the 31st is refused as `ratelimit`, never asked of the host, and never thrown;
     * another user has a count of their own.
     */
    public function test_rate_limit(): void {
        $setup = $this->setup_flexbook();
        $draftitemid = file_get_unused_draft_itemid();
        for ($i = 1; $i <= link_preview::RATE_LIMIT; $i++) {
            $answer = self::call($setup['cm'], self::BLOCKED, $draftitemid);
            $this->assertFalse($answer['error']);
            $this->assertSame('blocked', $answer['data']['error'], "Call {$i}.");
            $this->assertDebuggingCalled();
        }
        $this->assertSame(30, link_preview::RATE_LIMIT);
        $answer = self::call($setup['cm'], self::BLOCKED, $draftitemid);
        $this->assertDebuggingNotCalled();
        $this->assertFalse($answer['error'], 'Never thrown.');
        $this->assertSame(['ok' => false, 'error' => 'ratelimit', 'url' => '', 'title' => '', 'description' => '',
            'publisher' => '', 'thumbnail' => ''], $answer['data']);

        $colleague = $this->getDataGenerator()->create_and_enrol($setup['course'], 'editingteacher');
        $this->setUser($colleague);
        $answer = self::call($setup['cm'], self::BLOCKED, file_get_unused_draft_itemid());
        $this->assertSame('blocked', $answer['data']['error'], 'Another user\'s count is their own.');
        $this->assertDebuggingCalled();
    }

    /**
     * A link the service does not fetch is an answer, `url`, never a request: another scheme, no scheme, a user name and
     * password, a link past 2048 characters. One PARAM_URL itself refuses is an invalid parameter.
     */
    public function test_link_rules(): void {
        $setup = $this->setup_flexbook();
        $draftitemid = file_get_unused_draft_itemid();
        foreach (['ftp://site.example/file', 'site.example/page', 'https://site.example/' . str_repeat('a', 2048)] as $url) {
            $answer = self::call($setup['cm'], $url, $draftitemid);
            $this->assertFalse($answer['error'], $url);
            $this->assertFalse($answer['data']['ok'], $url);
            $this->assertSame('url', $answer['data']['error'], $url);
        }
        foreach (['javascript:alert(1)', 'https://user:pass@site.example/'] as $url) {
            $answer = self::call($setup['cm'], $url, $draftitemid);
            $this->assertTrue($answer['error'], $url);
            $this->assertSame('invalidparameter', $answer['exception']->errorcode, $url);
        }
    }

    /**
     * A host the site blocks is refused by core's \curl before it connects, and said as `blocked`.
     */
    public function test_blocked_host(): void {
        $setup = $this->setup_flexbook();
        $answer = self::call($setup['cm'], self::BLOCKED, file_get_unused_draft_itemid());
        $this->assertFalse($answer['error']);
        $this->assertFalse($answer['data']['ok']);
        $this->assertSame('blocked', $answer['data']['error']);
        $this->assertDebuggingCalled();
    }

    /**
     * A page read whole passes the service's own return allowlist: a title with a bare `<`, entities and tags comes back
     * as text with no bare `<` (format_string() first), and the thumbnail is a copy in the caller's draft area.
     */
    public function test_answer_passes_the_return_allowlist(): void {
        global $USER;
        $setup = $this->setup_flexbook();
        $draftitemid = file_get_unused_draft_itemid();
        $image = imagecreatetruecolor(2, 2);
        ob_start();
        imagepng($image);
        $png = ob_get_clean();
        imagedestroy($image);
        $page = 'https://site.example/a';
        $curl = new canned_curl();
        $curl->pages = [
            $page => ['type' => 'text/html', 'body' => '<html><head><title>a < b &amp; <i>c</i></title>'
                . '<meta property="og:description" content="x &lt;y"><meta property="og:site_name" content="Site <3">'
                . '<meta property="og:image" content="/t.png"></head></html>'],
            'https://site.example/t.png' => ['type' => 'image/png', 'body' => $png],
        ];
        testable_link_preview::$curl = $curl;
        $result = testable_link_preview::execute($setup['cm'], $page, $draftitemid);
        $clean = external_api::clean_returnvalue(link_preview::execute_returns(), $result);
        $this->assertTrue($clean['ok']);
        $this->assertArrayNotHasKey('error', $clean);
        $this->assertSame($page, $clean['url']);
        $this->assertSame($result, $clean, 'Nothing was cleaned away.');
        foreach (['title', 'description', 'publisher'] as $field) {
            $this->assertDoesNotMatchRegularExpression('~<[a-z/!?]~i', $clean[$field], $field);
            $this->assertNotSame('', $clean[$field], $field);
        }
        $this->assertStringStartsWith('a ', $clean['title']);
        $this->assertStringContainsString('c', $clean['title'], 'A tag of the title goes, its text stays.');
        $usercontextid = \context_user::instance((int) $USER->id)->id;
        $this->assertSame(
            "https://www.example.com/moodle/draftfile.php/{$usercontextid}/user/draft/{$draftitemid}/bookmark.png",
            $clean['thumbnail']
        );
        testable_link_preview::$curl = null;
    }

    /**
     * A remote text is not run through the site's filters: with the email protection filter on for the context, which
     * rewrites an address into character references in a string, an address in the title and description
     * comes back as typed. (The emoticon filter does nothing in format_string() without an original format, so it
     * cannot prove this.)
     */
    public function test_remote_text_is_not_filtered(): void {
        global $CFG;
        $setup = $this->setup_flexbook();
        $CFG->filterall = 1;
        filter_set_global_state('emailprotect', TEXTFILTER_ON);
        filter_set_applies_to_strings('emailprotect', 1);
        \filter_manager::reset_caches();
        $context = \context_module::instance($setup['cm']);
        // The filter encodes a random choice of the address's characters, so the precondition is only that it
        // changed the text: asserting one given character failed on 2 of 15 legs.
        $this->assertNotSame(
            'Mail me@example.org',
            format_string('Mail me@example.org', true, ['context' => $context]),
            'Precondition: the filter is active for strings.'
        );

        $page = 'https://site.example/a';
        $curl = new canned_curl();
        $curl->pages = [$page => ['type' => 'text/html', 'body' => '<html><head><title>Mail me@example.org</title>'
            . '<meta property="og:description" content="Desc me@example.org"></head></html>']];
        testable_link_preview::$curl = $curl;
        $result = testable_link_preview::execute($setup['cm'], $page, file_get_unused_draft_itemid());
        testable_link_preview::$curl = null;
        $this->assertTrue($result['ok']);
        $this->assertSame('Mail me@example.org', $result['title']);
        $this->assertSame('Desc me@example.org', $result['description']);
    }

    /**
     * An unused draft item id passes, and the thumbnail lands in the caller's own user context: no file of that item
     * exists in any other context.
     */
    public function test_thumbnail_lands_in_the_callers_user_context(): void {
        global $DB, $USER;
        $setup = $this->setup_flexbook();
        $other = $this->getDataGenerator()->create_user();
        $draftitemid = 765432;
        $image = imagecreatetruecolor(2, 2);
        ob_start();
        imagepng($image);
        $png = ob_get_clean();
        imagedestroy($image);
        $page = 'https://site.example/a';
        $curl = new canned_curl();
        $curl->pages = [
            $page => ['type' => 'text/html', 'body' => '<html><head><title>T</title>'
                . '<meta property="og:image" content="/t.png"></head></html>'],
            'https://site.example/t.png' => ['type' => 'image/png', 'body' => $png],
        ];
        testable_link_preview::$curl = $curl;
        $result = testable_link_preview::execute($setup['cm'], $page, $draftitemid);
        testable_link_preview::$curl = null;
        $this->assertNotSame('', $result['thumbnail']);

        $rows = $DB->get_records_select(
            'files',
            "component = 'user' AND filearea = 'draft' AND itemid = :itemid AND filename <> '.'",
            ['itemid' => $draftitemid]
        );
        $this->assertCount(1, $rows);
        $this->assertSame((int) \context_user::instance((int) $USER->id)->id, (int) reset($rows)->contextid);
        $this->assertSame((int) $USER->id, (int) reset($rows)->userid);
        $this->assertNotSame((int) \context_user::instance((int) $other->id)->id, (int) reset($rows)->contextid);
    }

    /**
     * A course module of another type is not a flexbook: it throws, and nothing is asked of any host.
     */
    public function test_other_module_type_is_refused(): void {
        $setup = $this->setup_flexbook();
        $page = $this->getDataGenerator()->create_module('page', ['course' => $setup['course']->id]);
        $curl = new canned_curl();
        testable_link_preview::$curl = $curl;
        try {
            testable_link_preview::execute((int) $page->cmid, 'https://site.example/a', file_get_unused_draft_itemid());
            $this->fail('A page module got an answer.');
        } catch (\dml_missing_record_exception $e) {
            $this->assertSame([], $curl->asked);
        } finally {
            testable_link_preview::$curl = null;
        }
    }

    /**
     * A user who is not enrolled in the flexbook's course is refused and nothing is asked of any host.
     */
    public function test_user_outside_the_course_is_refused(): void {
        $setup = $this->setup_flexbook();
        $outsider = $this->getDataGenerator()->create_user();
        $this->setUser($outsider);
        $curl = new canned_curl();
        testable_link_preview::$curl = $curl;
        try {
            testable_link_preview::execute($setup['cm'], 'https://site.example/a', file_get_unused_draft_itemid());
            $this->fail('A user outside the course got an answer.');
        } catch (\moodle_exception $e) {
            $this->assertContains($e->errorcode, ['nopermissions', 'requireloginerror', 'notenrolled']);
            $this->assertSame([], $curl->asked);
        } finally {
            testable_link_preview::$curl = null;
        }
    }
}
