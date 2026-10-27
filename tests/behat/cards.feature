@local @local_ivblocks @mod_flexbook @javascript
Feature: The cards of the block editor: callout tones, a button, a gallery, a file, an embed and entrance animations
  In order to write richer interactions
  As a teacher
  I need each card of the editor to go from the editor, or from a stored document, to the learner's page

  # Thin on purpose, one scenario for each card or feature of docs/PLAN-v5.md (S1 to S6b): a pass through the real
  # editor where a keystroke path exists, saved and read back on the learner's page, as extras.feature does. The cards
  # that need a file (a gallery, a file) are stored documents, as render.feature stores them: the editor's upload
  # goes through the browser's file picker, which Behat cannot drive, so the files are put in the item's area by the
  # "behat fixture" step and the document names them. What each card keeps and drops is PHPUnit's
  # (tests/local/document_test.php, tests/local/media_test.php, tests/local/embed_test.php); the editor's menus and the
  # entrance animation under reduced motion are the jsdom harnesses' (tests/js/).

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
      | Test flexbook | Gallery document  | blocks | {"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"Before the gallery"}]},{"type":"gallery","attrs":{"images":[{"src":"@@PLUGINFILE@@/image-1.png","alt":"Gallery image 1","caption":"","width":4,"height":3},{"src":"@@PLUGINFILE@@/image-2.png","alt":"Gallery image 2","caption":"","width":4,"height":3},{"src":"@@PLUGINFILE@@/image-3.png","alt":"Gallery image 3","caption":"","width":4,"height":3},{"src":"@@PLUGINFILE@@/image-4.png","alt":"Gallery image 4","caption":"","width":4,"height":3}],"caption":""}},{"type":"paragraph","content":[{"type":"text","text":"After the gallery"}]}]} |
      | Test flexbook | File document     | blocks | {"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"Before the file"}]},{"type":"file","attrs":{"src":"@@PLUGINFILE@@/notes.pdf","title":"Lesson notes","caption":"Read before class","name":"notes.pdf","size":198}},{"type":"paragraph","content":[{"type":"text","text":"After the file"}]}]} |
      | Test flexbook | Animated document | blocks | {"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall. This sentence only makes the page tall."}]},{"type":"paragraph","content":[{"type":"text","text":"Animated below the fold"}],"attrs":{"animate":"fade"}},{"type":"paragraph","content":[{"type":"text","text":"The end"}]}]} |
    And the behat fixture "gallery-image.png" is stored as "image-1.png" in "Gallery document" of "Test flexbook"
    And the behat fixture "gallery-image.png" is stored as "image-2.png" in "Gallery document" of "Test flexbook"
    And the behat fixture "gallery-image.png" is stored as "image-3.png" in "Gallery document" of "Test flexbook"
    And the behat fixture "gallery-image.png" is stored as "image-4.png" in "Gallery document" of "Test flexbook"
    And the behat fixture "notes.pdf" is stored as "notes.pdf" in "File document" of "Test flexbook"

  Scenario: A teacher inserts a callout, sets its tone and emoji, and the learner's page shows the tone's class and a hidden emoji
    Given I log in as "admin"
    And I open the block editor of "Typed document" in "Test flexbook"
    And I place the caret at the end of the block editor
    And I press the enter key
    When I type "/callout"
    And I wait until "[data-region='local_ivblocks-holder'] [role='listbox'] [role='option']" "css_element" exists
    # The description under the entry (ed_slashdesc_callout).
    And I should see "A box that stands out, with a tone and an emoji" in the "[data-region='local_ivblocks-holder'] [role='listbox']" "css_element"
    And I press the enter key
    # The new callout takes the caret in its title.
    And I type "Well done"
    And I click on "//div[@data-region='local_ivblocks-holder']//div[contains(@class, 'local-ivblocks-ed-bar')]//button[normalize-space(.)='Tone']" "xpath_element"
    And I wait until "//div[@role='menu'][@aria-label='Tone']//button[normalize-space(.)='Success']" "xpath_element" is visible
    And I click on "//div[@role='menu'][@aria-label='Tone']//button[normalize-space(.)='Success']" "xpath_element"
    And I click on "//div[@data-region='local_ivblocks-holder']//div[contains(@class, 'local-ivblocks-ed-bar')]//button[normalize-space(.)='Emoji']" "xpath_element"
    And I wait until ".local-ivblocks-ed-emoji" "css_element" exists
    # The picker puts the focus on its first button, the grinning face; Enter inserts it and closes the picker.
    And the focused element is ".local-ivblocks-ed-emoji-button" "css_element"
    And I press the enter key
    And ".local-ivblocks-ed-emoji" "css_element" should not exist
    And I click on "Save changes" "button" in the "Edit Typed document" "dialogue"
    And "Edit Typed document" "dialogue" should not exist
    And I am on the "Test flexbook > Typed document" "mod_flexbook > Embed" page
    Then ".local-ivblocks-content .local-ivblocks-callout-success.alert-success" "css_element" should exist
    And I should see "Well done" in the ".local-ivblocks-callout-success" "css_element"
    # The emoji is decoration: the title carries the meaning.
    And I should see "😀" in the ".local-ivblocks-callout-success .local-ivblocks-callout-emoji[aria-hidden='true']" "css_element"

  Scenario: A teacher inserts a button, a javascript link is refused, and the learner's page shows a primary button
    Given I log in as "admin"
    And I open the block editor of "Typed document" in "Test flexbook"
    And I place the caret at the end of the block editor
    And I press the enter key
    When I type "/button"
    And I wait until "[data-region='local_ivblocks-holder'] [role='listbox'] [role='option']" "css_element" exists
    And I press the enter key
    # The popover opens with the text field focused; Tab goes on to the link and Enter applies.
    And I wait until ".local-ivblocks-ed-buttonpopover" "css_element" exists
    And I type "Start here"
    And I press the tab key
    And I type "javascript:alert(1)"
    And I press the enter key
    # ed_linkinvalid: the popover stays open, with the error shown.
    Then I should see "Use a web address (http or https), an email link (mailto) or a relative link." in the ".local-ivblocks-ed-buttonpopover .local-ivblocks-ed-error" "css_element"
    And ".local-ivblocks-ed-buttonpopover" "css_element" should exist
    And I press the ctrl a key
    And I type "https://example.com/start"
    And I press the enter key
    And ".local-ivblocks-ed-buttonpopover" "css_element" should not exist
    And I click on "Save changes" "button" in the "Edit Typed document" "dialogue"
    And "Edit Typed document" "dialogue" should not exist
    And I am on the "Test flexbook > Typed document" "mod_flexbook > Embed" page
    And I should see "Start here" in the ".local-ivblocks-content a.btn.btn-primary" "css_element"
    And ".local-ivblocks-content a.btn.btn-primary[href='https://example.com/start'][rel='noopener']" "css_element" should exist
    And ".local-ivblocks-content a[href^='javascript']" "css_element" should not exist

  Scenario: A stored gallery of four images shows two rows of two, each image a link to the file
    # The gallery card's picker goes through the browser's file picker, which Behat cannot drive: the document is stored
    # with four files of the item's area, and the learner's page is what is checked.
    Given I log in as "admin"
    When I am on the "Test flexbook > Gallery document" "mod_flexbook > Embed" page
    Then ".local-ivblocks-gallery .local-ivblocks-gallery-row:nth-of-type(2) .local-ivblocks-gallery-cell:nth-of-type(2)" "css_element" should exist
    And ".local-ivblocks-gallery .local-ivblocks-gallery-row:nth-of-type(3)" "css_element" should not exist
    And ".local-ivblocks-gallery .local-ivblocks-gallery-row:nth-of-type(1) .local-ivblocks-gallery-cell:nth-of-type(3)" "css_element" should not exist
    And ".local-ivblocks-gallery .local-ivblocks-gallery-row:nth-of-type(2) .local-ivblocks-gallery-cell:nth-of-type(3)" "css_element" should not exist
    And ".local-ivblocks-gallery a.local-ivblocks-gallery-item[href*='/mod_flexbook/content/'][href$='image-1.png']" "css_element" should exist
    And ".local-ivblocks-gallery a.local-ivblocks-gallery-item[href$='image-4.png'] img[alt='Gallery image 4']" "css_element" should exist
    # No lightbox and no script: the link has no target.
    And ".local-ivblocks-gallery a.local-ivblocks-gallery-item[target]" "css_element" should not exist

  Scenario: A stored file card shows a download link with the file's name and size
    # The file card's picker is the browser's file picker too: the document names a PDF stored in the item's area.
    Given I log in as "admin"
    When I am on the "Test flexbook > File document" "mod_flexbook > Embed" page
    Then ".local-ivblocks-content a.local-ivblocks-file[download][href*='/mod_flexbook/content/'][href$='notes.pdf']" "css_element" should exist
    And I should see "Lesson notes" in the ".local-ivblocks-file .local-ivblocks-file-title" "css_element"
    And I should see "Read before class" in the ".local-ivblocks-file .local-ivblocks-file-caption" "css_element"
    # The fixture is 198 bytes, and the card shows core's display of the size.
    # core's display_size() joins the number and the unit with a no-break space, which "I should see" does not
    # normalise: the number alone is asserted.
    And I should see "198" in the ".local-ivblocks-file .local-ivblocks-file-size" "css_element"

  Scenario: A teacher types an embed link after /embed, and the learner's page frames the rebuilt player with a sandbox
    Given I log in as "admin"
    And I open the block editor of "Typed document" in "Test flexbook"
    And I place the caret at the end of the block editor
    And I press the enter key
    When I type "/embed https://www.geogebra.org/m/abcd1234"
    And I wait until "[data-region='local_ivblocks-holder'] [role='listbox'] [role='option']" "css_element" exists
    # The link names the service already: Enter inserts the embed with no prompt.
    And I press the enter key
    And I click on "Save changes" "button" in the "Edit Typed document" "dialogue"
    And "Edit Typed document" "dialogue" should not exist
    And I am on the "Test flexbook > Typed document" "mod_flexbook > Embed" page
    # The address is rebuilt on the server from the service and the id, never the typed link.
    Then ".local-ivblocks-content iframe[src='https://www.geogebra.org/material/iframe/id/abcd1234']" "css_element" should exist
    And ".local-ivblocks-content iframe[sandbox='allow-scripts allow-same-origin allow-popups']" "css_element" should exist

  Scenario: A block with an entrance animation waits below the fold and gains its class when it is scrolled into view
    # The viewport is set before the page opens, so the long first block puts the animated one out of sight when the
    # page's observer starts; the reduced-motion half is the jsdom harness's (tests/js/animate.mjs).
    Given I log in as "admin"
    And I change the viewport size to "mobile"
    When I am on the "Test flexbook > Animated document" "mod_flexbook > Embed" page
    And I wait until ".local-ivblocks-content.local-ivblocks-anim-armed" "css_element" exists
    Then ".local-ivblocks-anim-fade" "css_element" should exist
    And ".local-ivblocks-anim-fade.local-ivblocks-anim-in" "css_element" should not exist
    And the ".local-ivblocks-anim-fade" "css_element" should not be in the viewport
    And I scroll ".local-ivblocks-anim-fade" "css_element" into view
    And I wait until ".local-ivblocks-anim-fade.local-ivblocks-anim-in" "css_element" exists
