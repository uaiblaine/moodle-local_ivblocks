@local @local_ivblocks @mod_flexbook @javascript
Feature: The extras of the block editor: text colour, emoji, a table of contents and formulas
  In order to write richer interactions without leaving the keyboard
  As a teacher
  I need a text colour, an emoji, a table of contents and a formula to go from the editor to the learner's page

  # Thin on purpose, one scenario for each extra of docs/PLAN-v4.md (D2 to D5): a pass through the real editor where
  # a keystroke path exists, saved and read back on the learner's page, as edit.feature does. What each extra does
  # in every case is pinned elsewhere: the palette, the marks and the TeX scan by PHPUnit (tests/local/document_test.php),
  # the menus, the picker's keys and the limits by the jsdom harnesses (tests/js/).

  Background:
    Given the following config values are set as admin:
      | enablecontenttypes | ivplugin_richtext,local_ivblocks | mod_flexbook |
    And the following "courses" exist:
      | fullname | shortname | category |
      | Course 1 | C1        | 0        |
    And the following "activities" exist:
      | activity | name          | intro              | course | idnumber  |
      | flexbook | Test flexbook | A flexbook to edit | C1     | flexbook1 |
    And the following "mod_flexbook > interactions" exist:
      | flexbook      | title             | type   | content |
      | Test flexbook | Typed document    | blocks | {"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"Written before"}]}]} |
      | Test flexbook | Plain document    | blocks | {"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"Written before"}]}]} |
      | Test flexbook | Contents document | blocks | {"type":"doc","content":[{"type":"tableOfContents"},{"type":"heading","attrs":{"level":2},"content":[{"type":"text","text":"First heading"}]},{"type":"paragraph","content":[{"type":"text","text":"This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall."}]},{"type":"accordion","attrs":{"exclusive":false},"content":[{"type":"accordionPanel","attrs":{"open":false},"content":[{"type":"ivTitle","content":[{"type":"text","text":"Closed panel"}]},{"type":"ivBody","content":[{"type":"heading","attrs":{"level":2},"content":[{"type":"text","text":"Hidden heading"}]}]}]}]},{"type":"heading","attrs":{"level":2},"content":[{"type":"text","text":"Second heading"}]},{"type":"paragraph","content":[{"type":"text","text":"The end"}]}]} |

  Scenario: A teacher colours a word from the selection toolbar, and the learner's page shows it with a class
    Given I log in as "admin"
    And I open the block editor of "Typed document" in "Test flexbook"
    # The word is selected by script: a drag's endpoints depend on how the browser lays the text out.
    When I select the text "Written" in the block editor
    And I wait until "button[aria-label='Text colour']" "css_element" exists
    And I click on "button[aria-label='Text colour']" "css_element"
    # The highlight menu has a Red of its own: the entry is the one in the text colour menu.
    And I click on "//div[@role='menu'][@aria-label='Text colour']//button[normalize-space(.)='Red']" "xpath_element"
    And I click on "Save changes" "button" in the "Edit Typed document" "dialogue"
    And "Edit Typed document" "dialogue" should not exist
    And I am on the "Test flexbook > Typed document" "mod_flexbook > Embed" page
    Then I should see "Written" in the ".local-ivblocks-content .local-ivblocks-color-red" "css_element"
    # The colour is a class from the server's palette, never a style written from the stored value.
    And ".local-ivblocks-content .local-ivblocks-color-red[style]" "css_element" should not exist

  Scenario: A teacher picks an emoji from the "/" menu, Escape closes a picker without closing the editor, and the learner's page shows the emoji
    Given I log in as "admin"
    And I open the block editor of "Typed document" in "Test flexbook"
    And I place the caret at the end of the block editor
    When I press the enter key
    And I type "/emoji"
    And I wait until "[data-region='local_ivblocks-holder'] [role='listbox'] [role='option']" "css_element" exists
    And I press the enter key
    # The picker puts the focus on its first button, the grinning face; Enter inserts it and closes the picker.
    And I wait until ".local-ivblocks-ed-emoji" "css_element" exists
    And the focused element is ".local-ivblocks-ed-emoji-button" "css_element"
    And I press the enter key
    And ".local-ivblocks-ed-emoji" "css_element" should not exist
    # The escapeGuard rule: Escape on an open picker closes the picker only, and the modal stays.
    And I press the enter key
    And I type "/emoji"
    And I wait until "[data-region='local_ivblocks-holder'] [role='listbox'] [role='option']" "css_element" exists
    And I press the enter key
    And I wait until ".local-ivblocks-ed-emoji" "css_element" exists
    And I press the escape key
    Then ".local-ivblocks-ed-emoji" "css_element" should not exist
    And "Edit Typed document" "dialogue" should exist
    And I click on "Save changes" "button" in the "Edit Typed document" "dialogue"
    And "Edit Typed document" "dialogue" should not exist
    And I am on the "Test flexbook > Typed document" "mod_flexbook > Embed" page
    # The step reads the first match only, and the first paragraph is "Written before": scope to the content.
    And I should see "😀" in the ".local-ivblocks-content" "css_element"

  Scenario: A table of contents lists the headings in view, and a second one is refused in the editor
    Given I log in as "admin"
    And I open the block editor of "Plain document" in "Test flexbook"
    And I place the caret at the end of the block editor
    And I press the enter key
    # The menu's query ends at a space, so "/toc" (a keyword of the entry) stands for "/table of contents".
    When I type "/toc"
    And I wait until "[data-region='local_ivblocks-holder'] [role='listbox'] [role='option']" "css_element" exists
    And I press the enter key
    Then ".local-ivblocks-ed-toc" "css_element" should exist in the "[data-region='local_ivblocks-holder']" "css_element"
    # The caret is on the line after the node. The entry is still listed, marked unavailable, and Enter on it says why.
    And I type "/toc"
    And I wait until "[data-region='local_ivblocks-holder'] [role='option'][aria-disabled='true']" "css_element" exists
    And I press the enter key
    And I should see "A document holds one table of contents."
    And I click on "Save changes" "button" in the "Edit Plain document" "dialogue"
    And "Edit Plain document" "dialogue" should not exist
    # The learner's page: the document is stored with a table, two visible headings and one inside a closed panel.
    And I am on the "Test flexbook > Contents document" "mod_flexbook > Embed" page
    And I should see "First heading" in the "nav.local-ivblocks-toc" "css_element"
    And I should see "Second heading" in the "nav.local-ivblocks-toc" "css_element"
    And I should not see "Hidden heading" in the "nav.local-ivblocks-toc" "css_element"
    # A small screen and a long paragraph put the second heading below the fold until its entry is followed.
    And I change the viewport size to "mobile"
    And the "//div[contains(@class, 'local-ivblocks-content')]//h2[normalize-space(.)='Second heading']" "xpath_element" should not be in the viewport
    And I click on "Second heading" "link" in the "nav.local-ivblocks-toc" "css_element"
    And the "//div[contains(@class, 'local-ivblocks-content')]//h2[normalize-space(.)='Second heading']" "xpath_element" should be in the viewport

  Scenario: A teacher types a formula, the learner's page wraps it for the MathJax filter, and the editor warns when the filter is off
    # No MathJax rendering is asserted: the library loads from cdn.jsdelivr.net, which the Behat browser may not
    # reach behind the proxy. What the server owes the filter is the delimited TeX in its wrapper.
    Given the "mathjaxloader" filter is "on"
    And I log in as "admin"
    And I open the block editor of "Typed document" in "Test flexbook"
    And I place the caret at the end of the block editor
    When I press the enter key
    And I type "/formula"
    And I wait until "[data-region='local_ivblocks-holder'] [role='listbox'] [role='option']" "css_element" exists
    And I press the enter key
    And I wait until ".local-ivblocks-ed-mathtex" "css_element" exists
    # The slash menu inserts a block formula, whose text area takes Ctrl+Enter (Enter alone adds a line).
    And I type "x^2"
    And I press the ctrl enter key
    And ".local-ivblocks-ed-mathtex" "css_element" should not exist
    And I click on "Save changes" "button" in the "Edit Typed document" "dialogue"
    And "Edit Typed document" "dialogue" should not exist
    And I am on the "Test flexbook > Typed document" "mod_flexbook > Embed" page
    # The filter wraps the whole text it is given, so its span is around the content, not inside the formula. The
    # TeX itself is not asserted as text: where the browser reaches MathJax's CDN (GitHub's runners) the formula is
    # typeset and its source replaced, and where it does not (behind a proxy) it stays; PHPUnit pins the markup.
    Then ".filter_mathjaxloader_equation .local-ivblocks-math-block" "css_element" should exist
    # With the filter off the learner would read the TeX: the editor says so when a formula is inserted.
    And the "mathjaxloader" filter is "off"
    # Another interaction: the one just saved ends in the formula, where Enter edits the formula instead.
    And I open the block editor of "Plain document" in "Test flexbook"
    And I place the caret at the end of the block editor
    And I press the enter key
    And I type "/formula"
    And I wait until "[data-region='local_ivblocks-holder'] [role='listbox'] [role='option']" "css_element" exists
    And I press the enter key
    And I wait until ".local-ivblocks-ed-mathwarning" "css_element" exists
    And I should see "The MathJax filter is off in this activity: learners will see the TeX source, not the formula." in the ".local-ivblocks-ed-mathwarning" "css_element"
