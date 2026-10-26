@local @local_ivblocks @mod_flexbook @javascript
Feature: A block of the block editor moves when its handle is dragged
  In order to reorder a document by hand
  As a teacher
  I need to drag a block by its handle to another place

  # Thin on purpose: one drag through the real editor, saved and read back on the learner's page. Selenium cannot
  # start a native HTML drag, so the step hovers the block with the real pointer (the drag handle follows it) and
  # dispatches dragstart on the grip and dragover and drop on the target (behat_local_ivblocks.php). The keyboard
  # move (Alt+Up, Alt+Down) and the grip's menu are pinned by the jsdom harness tests/js/ui.mjs.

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
      | Test flexbook | Reordered | blocks | {"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"Alpha paragraph"}]},{"type":"paragraph","content":[{"type":"text","text":"Beta paragraph"}]},{"type":"paragraph","content":[{"type":"text","text":"Gamma paragraph"}]}]} |

  Scenario: A teacher drags the first block below the last and the learner's page shows the new order
    Given I log in as "admin"
    And I open the block editor of "Reordered" in "Test flexbook"
    When I drag the block "Alpha paragraph" below the block "Gamma paragraph" in the block editor
    # The page also carries the items' JSON in a hidden field, so the order is read in the editor's own area.
    Then "Gamma paragraph" "text" should appear before "Alpha paragraph" "text" in the "[data-region='local_ivblocks-holder'] .local-ivblocks-ed-content" "css_element"
    And I click on "Save changes" "button" in the "Edit Reordered" "dialogue"
    And "Edit Reordered" "dialogue" should not exist
    And I am on the "Test flexbook > Reordered" "mod_flexbook > Embed" page
    And "Beta paragraph" "text" should appear before "Gamma paragraph" "text"
    And "Gamma paragraph" "text" should appear before "Alpha paragraph" "text"
