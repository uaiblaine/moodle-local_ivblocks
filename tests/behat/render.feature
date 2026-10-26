@local @local_ivblocks @mod_flexbook
Feature: A block document renders for a learner
  In order to read an interaction written in the block editor
  As a student
  I need the document rendered on the page as its blocks

  # Thin on purpose: the document model, its cleaning and the form are PHPUnit's
  # (tests/local/document_test.php, tests/fbform_test.php). What only a browser shows is that the
  # player asks flexbook's fragment for this content type and puts the server's HTML on the page, and
  # that the accordion, reveal and flip card open and close with no script of ours (native <details>).
  # "Block document" is stored in the Editor.js shape of the 0.3 line, which the read path converts with no
  # upgrade step; "Interactive blocks" is stored as the editor saves today, ProseMirror JSON.

  Background:
    Given the following config values are set as admin:
      | enablecontenttypes | ivplugin_richtext,local_ivblocks | mod_flexbook |
    And the following "courses" exist:
      | fullname | shortname | category |
      | Course 1 | C1        | 0        |
    And the following "users" exist:
      | username | firstname | lastname | email                |
      | student1 | Student   | One      | student1@example.com |
    And the following "course enrolments" exist:
      | user     | course | role    |
      | student1 | C1     | student |
    And the following "activities" exist:
      | activity | name          | intro              | course | idnumber  |
      | flexbook | Test flexbook | A flexbook to read | C1     | flexbook1 |
    And the following "mod_flexbook > interactions" exist:
      | flexbook      | title           | type   | content |
      | Test flexbook | Block document  | blocks | {"blocks":[{"type":"header","data":{"text":"Block heading","level":2}},{"type":"paragraph","data":{"text":"A paragraph of <b>bold</b> text."}},{"type":"list","data":{"style":"unordered","items":[{"content":"First point","items":[]}]}},{"type":"paragraph","data":{"text":"<script>document.body.dataset.xss='1'</script>Safe"}}]} |
      | Test flexbook | Interactive blocks | blocks | {"type":"doc","content":[{"type":"accordion","attrs":{"exclusive":true},"content":[{"type":"accordionPanel","attrs":{"open":false},"content":[{"type":"ivTitle","content":[{"type":"text","text":"Panel one"}]},{"type":"ivBody","content":[{"type":"paragraph","content":[{"type":"text","text":"Panel one body"}]}]}]},{"type":"accordionPanel","attrs":{"open":false},"content":[{"type":"ivTitle","content":[{"type":"text","text":"Panel two"}]},{"type":"ivBody","content":[{"type":"paragraph","content":[{"type":"text","text":"Panel two body"}]}]}]}]},{"type":"reveal","attrs":{"label":""},"content":[{"type":"ivTitle","content":[{"type":"text","text":"What is two plus two?"}]},{"type":"ivBody","content":[{"type":"paragraph","content":[{"type":"text","text":"The answer is four"}]}]}]},{"type":"flipcard","content":[{"type":"ivTitle","content":[{"type":"text","text":"Card front"}]},{"type":"ivBody","content":[{"type":"bulletList","content":[{"type":"listItem","content":[{"type":"paragraph","content":[{"type":"text","text":"Card back"}]}]}]}]}]}]} |

  @javascript
  Scenario: A student reads the rendered blocks
    Given I am on the "Test flexbook > Block document" "mod_flexbook > Embed" page logged in as "student1"
    Then I should see "Block heading" in the ".local-ivblocks-content h2" "css_element"
    And I should see "A paragraph of bold text." in the ".local-ivblocks-content" "css_element"
    And I should see "First point" in the ".local-ivblocks-content ul.local-ivblocks-list" "css_element"
    And "body[data-xss]" "css_element" should not exist

  @javascript
  Scenario: A student opens a panel, reveals an answer and turns a card
    Given I am on the "Test flexbook > Interactive blocks" "mod_flexbook > Embed" page logged in as "student1"
    And I should not see "Panel one body"
    When I click on "Panel one" "text" in the ".local-ivblocks-accordion" "css_element"
    Then I should see "Panel one body"
    # One panel open at a time: opening the second closes the first.
    And I click on "Panel two" "text" in the ".local-ivblocks-accordion" "css_element"
    And I should see "Panel two body"
    And I should not see "Panel one body"
    And I should see "What is two plus two?"
    And I should not see "The answer is four"
    # The label was left empty, so the button carries the default.
    And I click on "Show answer" "text" in the ".local-ivblocks-reveal" "css_element"
    And I should see "The answer is four"
    And I should not see "Card back"
    And I click on "Card front" "text" in the ".local-ivblocks-flipcard" "css_element"
    # The back holds blocks; the front stays above it as a bar that turns the card back.
    And I should see "Card back" in the ".local-ivblocks-flipcard-back ul" "css_element"
    And I should see "Card front" in the ".local-ivblocks-flipcard" "css_element"
