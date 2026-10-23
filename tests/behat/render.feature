@local @local_ivblocks @mod_flexbook
Feature: A block document renders for a learner
  In order to read an interaction written in the block editor
  As a student
  I need the document rendered on the page as its blocks

  # Thin on purpose: the document model, its cleaning and the form are PHPUnit's
  # (tests/local/document_test.php, tests/fbform_test.php). What only a browser shows is that the
  # player asks flexbook's fragment for this content type and puts the server's HTML on the page.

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

  @javascript
  Scenario: A student reads the rendered blocks
    Given I am on the "Test flexbook > Block document" "mod_flexbook > Embed" page logged in as "student1"
    Then I should see "Block heading" in the ".local-ivblocks-content h2" "css_element"
    And I should see "A paragraph of bold text." in the ".local-ivblocks-content" "css_element"
    And I should see "First point" in the ".local-ivblocks-content ul.local-ivblocks-list" "css_element"
    And "body[data-xss]" "css_element" should not exist
