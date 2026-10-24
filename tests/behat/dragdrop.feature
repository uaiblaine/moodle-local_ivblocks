@local @local_ivblocks @mod_flexbook
Feature: A block of the block editor moves when its handle is dragged
  In order to reorder a document without pressing "Move up" over and over
  As a teacher
  I need to drag a block by its handle to another place

  # Thin on purpose: one drag through the real editor, saved and read back on the learner's page.
  # Where the drop lands, the nested editors, Escape and the accordion's option were checked in the
  # browser (docs/PLAN-dragdrop.md). Selenium's drag is a pointer sequence, which is what
  # amd/src/dragdrop.js listens to; the drop point is the target's centre.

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
      | flexbook      | title     | type   | content |
      | Test flexbook | Reordered | blocks | {"blocks":[{"type":"paragraph","data":{"text":"Alpha paragraph"}},{"type":"paragraph","data":{"text":"Beta paragraph"}},{"type":"paragraph","data":{"text":"Gamma paragraph"}}]} |
    And the interactions of the flexbook "Test flexbook" are in its sequence

  @javascript
  Scenario: A teacher drags the first block down and the learner's page shows the new order
    Given I am on the "Test flexbook" "local_ivblocks > Interactions" page logged in as "admin"
    And I open the editor of the flexbook interaction "Reordered"
    And I wait until "[data-region='local_ivblocks-holder'] .ce-block:nth-child(3) .ce-paragraph" "css_element" exists
    # The handle shows beside the block under the pointer. The page also carries the items' JSON in a hidden
    # field, so text locators are kept to the editor's blocks.
    And I hover "[data-region='local_ivblocks-holder'] .ce-block:nth-child(1) .ce-paragraph" "css_element"
    When I drag "[data-region='local_ivblocks-holder'] > .codex-editor > .ce-toolbar .ce-toolbar__settings-btn" "css_element" and I drop it in "[data-region='local_ivblocks-holder'] .ce-block:nth-child(3) .ce-paragraph" "css_element"
    And I press "Save changes"
    # The editor saves before the form is sent, so the modal closing is what says the save is done.
    And I wait until "[data-region='local_ivblocks-holder']" "css_element" does not exist
    And I am on the "Test flexbook > Reordered" "mod_flexbook > Embed" page
    Then "Beta paragraph" "text" should appear before "Alpha paragraph" "text"
