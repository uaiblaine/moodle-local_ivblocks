@local @local_ivblocks @mod_flexbook @javascript
Feature: Writing an interaction in the block editor
  In order to write an interaction without leaving the keyboard
  As a teacher
  I need what I type, its Markdown and the "/" menu to become blocks the learner reads

  # Thin on purpose: one pass through the real editor with real keystrokes, saved and read back on the learner's
  # page. The editor's commands, menus and caps are pinned by the jsdom harnesses (tests/js/), and what the server
  # keeps of a document by PHPUnit (tests/local/document_test.php, tests/fbform_test.php).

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
      | flexbook      | title          | type   | content |
      | Test flexbook | Typed document | blocks | {"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"Written before"}]}]} |

  Scenario: A teacher types a paragraph, a Markdown heading and an accordion, and the learner's page shows them
    Given I log in as "admin"
    And I open the block editor of "Typed document" in "Test flexbook"
    And I place the caret at the end of the block editor
    When I press the enter key
    And I type "A typed paragraph"
    And I press the enter key
    # A Markdown shortcut: "## " at the start of a line makes a level 2 heading.
    And I type "## A typed heading"
    And I press the enter key
    # "/" at the start of a line opens the "/" menu, filtered by what follows.
    And I type "/accordion"
    And I wait until "[data-region='local_ivblocks-holder'] [role='listbox'] [role='option']" "css_element" exists
    And I should see "Accordion" in the "[data-region='local_ivblocks-holder'] [role='listbox']" "css_element"
    And I press the enter key
    # The new accordion's first panel takes the caret in its title; Enter goes on to its body.
    And I type "A typed panel"
    And I press the enter key
    And I type "The panel's body"
    And I click on "Save changes" "button" in the "Edit Typed document" "dialogue"
    And "Edit Typed document" "dialogue" should not exist
    And I am on the "Test flexbook > Typed document" "mod_flexbook > Embed" page
    Then I should see "A typed paragraph" in the ".local-ivblocks-content" "css_element"
    And I should see "A typed heading" in the ".local-ivblocks-content h2" "css_element"
    And I should see "A typed panel" in the ".local-ivblocks-content .local-ivblocks-accordion summary" "css_element"
    And I should not see "The panel's body"
    And I click on "A typed panel" "text" in the ".local-ivblocks-accordion" "css_element"
    And I should see "The panel's body" in the ".local-ivblocks-panel-body" "css_element"
