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

/**
 * Behat steps for the block editor (Tiptap): opening it on an interaction, placing the caret, pasting the
 * clipboard fixtures of tests/fixtures/paste into it or through its converter, selecting a text in it, dragging a
 * block by its handle, storing a fixture file in an interaction's content area, scrolling an element of the learner's
 * page into view, and asking whether it is in the viewport.
 *
 * @package    local_ivblocks
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

require_once(__DIR__ . '/../../../../lib/behat/behat_base.php');

use Behat\Mink\Exception\ExpectationException;

/**
 * Steps for local_ivblocks.
 */
class behat_local_ivblocks extends behat_base {
    /** @var string The clipboard fixtures. */
    private const FIXTURES = __DIR__ . '/../fixtures/paste';

    /** @var string The editor's holder in the modal form. */
    private const HOLDER = '[data-region="local_ivblocks-holder"]';

    /** @var string The editable area Tiptap mounts in the holder (amd/src/editor/editor.js, editorProps). */
    private const EDITABLE = '[data-region="local_ivblocks-holder"] .local-ivblocks-ed-content[contenteditable="true"]';

    /**
     * A script expression for the open editor: Tiptap sets the instance on its view's element.
     *
     * @return string
     */
    private static function editor_js(): string {
        return 'document.querySelector(' . json_encode(self::EDITABLE) . ').editor';
    }

    /**
     * What a fixture puts on the clipboard, as type => data: an HTML fixture with the RTF beside it, or
     * a JSON capture.
     *
     * @param string $path The fixture's path under tests/fixtures/paste, such as "word/list-simple.word2016.html".
     * @return array
     * @throws ExpectationException When there is no such fixture.
     */
    private function clipboard(string $path): array {
        $file = self::FIXTURES . '/' . $path;
        if (strpos($path, '..') !== false || !is_readable($file)) {
            throw new ExpectationException('There is no paste fixture "' . $path . '".', $this->getSession());
        }
        if (substr($path, -5) === '.json') {
            return json_decode(file_get_contents($file), true);
        }
        $data = ['text/html' => file_get_contents($file)];
        $rtf = preg_replace('/\.html$/', '.rtf', $file);
        if (is_readable($rtf)) {
            $data['text/rtf'] = file_get_contents($rtf);
        }
        return $data;
    }

    /**
     * Opens an interaction's editor from the activity's interactions page, through the item's menu.
     *
     * @Given /^I open the block editor of "(?P<title>(?:[^"]|\\")*)" in "(?P<activity>(?:[^"]|\\")*)"$/
     * @param string $title The interaction's title.
     * @param string $activity The flexbook's name.
     */
    public function i_open_the_block_editor_of(string $title, string $activity): void {
        global $DB;
        $cm = $this->get_cm_by_activity_name('flexbook', $activity);
        $itemid = (int) $DB->get_field('flexbook_items', 'id', ['cmid' => $cm->id, 'title' => $title], MUST_EXIST);
        // The interactions page lists only the items in the activity's sequence, which mod_flexbook's
        // interaction generator does not write; the page's own add does.
        $sequence = array_filter(explode(',', (string) $DB->get_field('flexbook', 'sequence', ['id' => $cm->instance])));
        if (!in_array((string) $itemid, $sequence, true)) {
            $sequence[] = $itemid;
            $DB->set_field('flexbook', 'sequence', implode(',', $sequence), ['id' => $cm->instance]);
        }
        $this->execute('behat_general::i_visit', [new moodle_url('/mod/flexbook/interactions.php', ['id' => $cm->id])]);
        // The page draws its list of interactions by script after it loads.
        $row = "tr.annotation[data-id='{$itemid}']";
        $this->spin(function () use ($row): bool {
            return (bool) $this->evaluate_script('return Boolean(document.querySelector(' . json_encode($row) . '));');
        }, [], behat_base::get_extended_timeout(), new ExpectationException(
            'The interactions page shows no row for "' . $title . '" (id ' . $itemid . ').',
            $this->getSession()
        ));
        $this->execute('behat_general::i_click_on', ["{$row} .more-actions", 'css_element']);
        // The item menu is drawn as a dropdown away from the row; its Edit entry is the one shown.
        $this->execute_script("Array.from(document.querySelectorAll('.dropdown-item.edit'))
            .find((item) => item.offsetParent !== null).click();");
        // The editor module loads with the form, after the modal shows.
        $this->ensure_element_exists(self::EDITABLE, 'css_element');
    }

    /**
     * Puts the caret at the end of the open block editor's document and the focus in the editor, so the keys typed
     * next go there. Clicking would put the caret wherever the pointer lands in a line.
     *
     * @When /^I place the caret at the end of the block editor$/
     */
    public function i_place_the_caret_at_the_end_of_the_block_editor(): void {
        $this->execute_script(self::editor_js() . ".commands.focus('end');");
    }

    /**
     * Pastes a clipboard fixture at the end of the open block editor's document, through a paste event carrying the
     * fixture's types on the editor's element (ProseMirror reads the clipboard from the event), and waits for the
     * document to gain its blocks; the images a paste uploads come after the blocks.
     *
     * @When /^I paste the fixture "(?P<fixture>[^"]*)" into the block editor$/
     * @param string $fixture The fixture's path under tests/fixtures/paste.
     */
    public function i_paste_the_fixture_into_the_block_editor(string $fixture): void {
        $data = json_encode($this->clipboard($fixture));
        $editor = self::editor_js();
        $this->execute_script("(function(data, editor) {
            const transfer = new DataTransfer();
            Object.keys(data).filter((type) => type.indexOf('/') > 0 && typeof data[type] === 'string')
                .forEach((type) => transfer.setData(type, data[type]));
            editor.commands.focus('end');
            editor.view.dom.dataset.blocksBeforePaste = editor.state.doc.childCount;
            editor.view.dom.dispatchEvent(new ClipboardEvent('paste', {clipboardData: transfer, bubbles: true, cancelable: true}));
        })({$data}, {$editor});");
        $this->spin(function () use ($editor): bool {
            return (bool) $this->evaluate_script("return (function(editor) {
                return editor.state.doc.childCount > Number(editor.view.dom.dataset.blocksBeforePaste);
            })({$editor});");
        });
    }

    /**
     * Selects the first occurrence of a text in the open block editor's document and puts the focus in the editor, so
     * the selection toolbar shows over it. A drag or a double click would depend on where the browser lays the text out.
     *
     * @When /^I select the text "(?P<text>(?:[^"]|\\")*)" in the block editor$/
     * @param string $text A text inside one text node of the document.
     * @throws ExpectationException When the document holds no such text.
     */
    public function i_select_the_text_in_the_block_editor(string $text): void {
        $needle = json_encode($text);
        $found = $this->evaluate_script("return (function(editor, text) {
            let range = null;
            editor.state.doc.descendants((node, pos) => {
                const at = range === null && node.isText ? node.text.indexOf(text) : -1;
                if (at !== -1) {
                    range = {from: pos + at, to: pos + at + text.length};
                }
            });
            if (range === null) {
                return false;
            }
            editor.chain().focus().setTextSelection(range).run();
            return true;
        })(" . self::editor_js() . ", {$needle});");
        if (!$found) {
            throw new ExpectationException('The block editor holds no text "' . $text . '" to select.', $this->getSession());
        }
    }

    /**
     * Stores a file of tests/fixtures/behat in an interaction's content area, as the editor's upload would, so a stored
     * document can name it as @@PLUGINFILE@@/<name>. The interaction comes from the "mod_flexbook > interactions"
     * generator, which writes the row as given and does not touch files.
     *
     * @Given /^the behat fixture "(?P<file>[^"]*)" is stored as "(?P<name>[^"]*)" in "(?P<title>[^"]*)" of "(?P<activity>[^"]*)"$/
     * @param string $file The file's name under tests/fixtures/behat.
     * @param string $name The name it is stored under in the item's area.
     * @param string $title The interaction's title.
     * @param string $activity The flexbook's name.
     * @throws ExpectationException When there is no such fixture.
     */
    public function the_behat_fixture_is_stored_as_in_of(string $file, string $name, string $title, string $activity): void {
        global $DB;
        $path = __DIR__ . '/../fixtures/behat/' . $file;
        if (strpos($file, '/') !== false || strpos($file, '..') !== false || !is_readable($path)) {
            throw new ExpectationException('There is no behat fixture "' . $file . '".', $this->getSession());
        }
        $cm = $this->get_cm_by_activity_name('flexbook', $activity);
        $itemid = (int) $DB->get_field('flexbook_items', 'id', ['cmid' => $cm->id, 'title' => $title], MUST_EXIST);
        get_file_storage()->create_file_from_pathname([
            'contextid' => context_module::instance($cm->id)->id,
            'component' => \local_ivblocks\local\document::COMPONENT,
            'filearea' => \local_ivblocks\local\document::FILEAREA,
            'itemid' => $itemid,
            'filepath' => '/',
            'filename' => $name,
        ], $path);
    }

    /**
     * Scrolls an element to the middle of the viewport, as a reader does, so an IntersectionObserver sees it enter.
     *
     * @When /^I scroll "(?P<element>(?:[^"]|\\")*)" "(?P<selector>[^"]*)" into view$/
     * @param string $element The element's locator.
     * @param string $selector The selector type.
     */
    public function i_scroll_into_view(string $element, string $selector): void {
        $xpath = json_encode($this->find($selector, $element)->getXpath());
        $this->execute_script("(function(xpath) {
            document.evaluate(xpath, document, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null).singleNodeValue
                .scrollIntoView({block: 'center'});
        })({$xpath});");
    }

    /**
     * Checks that an element is wholly inside the browser's viewport, or wholly outside it, waiting for a scroll to end
     * (a fragment link may scroll smoothly). Reads getBoundingClientRect() against window.innerHeight.
     *
     * @Then /^the "((?:[^"]|\\")*)" "([^"]*)" should( not)? be in the viewport$/
     * @param string $element The element's locator.
     * @param string $selector The selector type.
     * @param string $not " not" to expect the element wholly outside the viewport, empty to expect it wholly inside.
     * @throws ExpectationException When the element does not get there in time.
     */
    public function the_should_be_in_the_viewport(string $element, string $selector, string $not = ''): void {
        $xpath = json_encode($this->find($selector, $element)->getXpath());
        $outside = trim($not) === 'not';
        $this->spin(function () use ($xpath, $outside): bool {
            return (bool) $this->evaluate_script("return (function(xpath) {
                const node = document.evaluate(xpath, document, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null).singleNodeValue;
                const box = node.getBoundingClientRect();
                return " . ($outside ? 'box.bottom <= 0 || box.top >= window.innerHeight'
                    : 'box.top >= 0 && box.bottom <= window.innerHeight') . ";
            })({$xpath});");
        }, [], behat_base::get_extended_timeout(), new ExpectationException(
            'The "' . $element . '" ' . $selector . ' is ' . ($outside ? '' : 'not ') . 'in the viewport.',
            $this->getSession()
        ));
    }

    /**
     * Waits until an element exists and is shown. A menu of the editor opens over a frame or two, and a click sent
     * as soon as the node exists can find it not yet interactable: cards.feature's tone menu failed that way on
     * the first attempt on 3 of 15 legs.
     *
     * @When /^I wait until "(?P<element>(?:[^"]|\\")*)" "(?P<selector>[^"]*)" is visible$/
     * @param string $element The element's locator.
     * @param string $selector The selector type.
     * @throws ExpectationException When no matching element is shown in time.
     */
    public function i_wait_until_is_visible(string $element, string $selector): void {
        [$type, $locator] = $this->transform_selector($selector, $element);
        $this->spin(function () use ($type, $locator): bool {
            foreach ($this->getSession()->getPage()->findAll($type, $locator) as $node) {
                if ($node->isVisible()) {
                    return true;
                }
            }
            return false;
        }, [], behat_base::get_extended_timeout(), new ExpectationException(
            'The "' . $element . '" ' . $selector . ' is not visible.',
            $this->getSession()
        ));
    }

    /**
     * Runs the paste cleaner (local_ivblocks/editor/officepaste) in the browser over every fixture that has a tree in
     * tests/fixtures/paste/expected-pm, and fails with the list of those whose source or clean HTML differ. The trees
     * themselves are pinned by the jsdom harness tests/js/paste.mjs and, on the server, by
     * tests/local/paste_fixtures_test.php.
     *
     * @Then /^the paste converter turns every fixture into its expected blocks$/
     */
    public function the_paste_converter_turns_every_fixture_into_its_expected_blocks(): void {
        $this->execute_script("require(['local_ivblocks/editor/officepaste'], function(paste) {
            window.localIvblocksPaste = paste;
        });");
        $this->spin(function (): bool {
            return (bool) $this->evaluate_script('return Boolean(window.localIvblocksPaste);');
        });
        $files = glob(self::FIXTURES . '/expected-pm/*.json');
        if (!$files) {
            throw new ExpectationException('There are no expected paste trees.', $this->getSession());
        }
        $failures = [];
        foreach ($files as $file) {
            $expected = json_decode(file_get_contents($file), true);
            $data = $this->clipboard($expected['path']);
            $html = json_encode($data['text/html']);
            $rtf = json_encode($data['text/rtf'] ?? '');
            $actual = json_decode($this->evaluate_script("return JSON.stringify((function(paste, html, rtf) {
                return {source: paste.officeSource(html), html: paste.cleanForEditor(html, {rtf: rtf, uploads: true}).html};
            })(window.localIvblocksPaste, {$html}, {$rtf}));"), true);
            foreach (['source', 'html'] as $key) {
                if ($actual[$key] !== $expected[$key]) {
                    $failures[] = $expected['fixture'] . ': ' . $key . ' is ' . json_encode($actual[$key]);
                }
            }
        }
        if ($failures) {
            throw new ExpectationException(implode("\n", $failures), $this->getSession());
        }
    }

    /**
     * Drags the top-level block holding a text by its grip and drops it on the lower half of another one, so it lands
     * below that block.
     *
     * The pointer really hovers the first block, which is how the drag handle learns which block it drags. Selenium
     * cannot start a native HTML drag, so the drag itself is the events a browser fires, dispatched with one
     * DataTransfer: dragstart on the grip (@tiptap/extension-drag-handle sets ProseMirror's view.dragging and selects
     * the block), dragover and drop at a point of the target (ProseMirror's drop handler moves the slice there), and
     * dragend.
     *
     * @When /^I drag the block "(?P<source>(?:[^"]|\\")*)" below the block "(?P<target>(?:[^"]|\\")*)" in the block editor$/
     * @param string $source A text in the block to move.
     * @param string $target A text in the block it goes below.
     * @throws ExpectationException When a block is not found or the handle does not show.
     */
    public function i_drag_the_block_below_the_block_in_the_block_editor(string $source, string $target): void {
        $block = function (string $text): string {
            return "//div[@data-region='local_ivblocks-holder']//div[contains(concat(' ', normalize-space(@class), ' '), "
                . "' local-ivblocks-ed-content ')]/*[contains(normalize-space(.), " . behat_context_helper::escape($text) . ")]";
        };
        $this->execute('behat_general::i_hover', [$block($source), 'xpath_element']);
        $handles = json_encode(self::HOLDER . ' .local-ivblocks-ed-handles');
        $this->spin(function () use ($handles): bool {
            return (bool) $this->evaluate_script("return (function(handles) {
                return Boolean(handles) && getComputedStyle(handles).visibility !== 'hidden' && handles.draggable;
            })(document.querySelector({$handles}));");
        }, [], behat_base::get_extended_timeout(), new ExpectationException(
            'The block handles do not show beside "' . $source . '".',
            $this->getSession()
        ));
        $editor = self::editor_js();
        $text = json_encode($target);
        $this->execute_script("(function(editor, handles, text) {
            const target = Array.from(editor.view.dom.children).find((block) => block.textContent.indexOf(text) !== -1);
            const grip = handles.querySelector('.local-ivblocks-ed-grip');
            const transfer = new DataTransfer();
            const rect = target.getBoundingClientRect();
            const point = {clientX: rect.right - 4, clientY: rect.bottom - Math.min(4, rect.height / 4)};
            const fire = (element, type, at) => element.dispatchEvent(new DragEvent(type,
                Object.assign({dataTransfer: transfer, bubbles: true, cancelable: true}, at || {})));
            fire(grip, 'dragstart');
            fire(target, 'dragover', point);
            fire(target, 'drop', point);
            fire(grip, 'dragend');
        })({$editor}, document.querySelector({$handles}), {$text});");
    }
}
