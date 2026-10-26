@local @local_ivblocks @mod_flexbook @javascript
Feature: Pasting from Word and Excel into the block editor
  In order to reuse what I wrote in Word and Excel
  As a teacher
  I need a paste to arrive as the headings, lists, tables and formatting I copied

  # The converter's rules are pinned against real clipboard payloads (tests/fixtures/paste and their trees
  # in expected-pm), in the browser that runs it; the trees the editor builds are the jsdom harness's
  # (tests/js/paste.mjs), and that the server keeps them PHPUnit's (tests/local/paste_fixtures_test.php).
  # One paste then goes through the editor, the save and the learner's page. docs/PLAN-v3.md D7 has the rules.

  Background:
    Given the following config values are set as admin:
      | enablecontenttypes | ivplugin_richtext,local_ivblocks | mod_flexbook |
    And the following "courses" exist:
      | fullname | shortname | category |
      | Course 1 | C1        | 0        |
    And the following "activities" exist:
      | activity | name          | intro              | course | idnumber  |
      | flexbook | Test flexbook | A flexbook to read | C1     | flexbook1 |
    And the following "mod_flexbook > interactions" exist:
      | flexbook      | title           | type   | content                                                          |
      | Test flexbook | Pasted document | blocks | {"blocks":[{"type":"paragraph","data":{"text":"Pasted below"}}]} |

  Scenario: Every clipboard fixture converts into its expected blocks
    Given I log in as "admin"
    Then the paste converter turns every fixture into its expected blocks

  Scenario: A Word document pasted into the editor reaches the learner's page as blocks
    Given I log in as "admin"
    And I open the block editor of "Pasted document" in "Test flexbook"
    When I paste the fixture "word/document-comments-footnotes.synthetic.html" into the block editor
    And I click on "Save changes" "button" in the "Edit Pasted document" "dialogue"
    And "Edit Pasted document" "dialogue" should not exist
    And I am on the "Test flexbook > Pasted document" "mod_flexbook > Embed" page
    Then I should see "Guia da unidade" in the ".local-ivblocks-content h2" "css_element"
    And I should see "Primeiro item com negrito" in the ".local-ivblocks-content ul.local-ivblocks-list" "css_element"
    And I should see "Passo três" in the ".local-ivblocks-content ol[start='3']" "css_element"
    And I should see "Atividade" in the ".local-ivblocks-content th" "css_element"
    And I should see "realce" in the ".local-ivblocks-content .local-ivblocks-mark" "css_element"
    And I should see "[1] Texto da nota de rodapé."
    And I should not see "[AB1]"
    And I should not see "Revisar esta frase"
