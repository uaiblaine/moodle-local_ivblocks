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

namespace local_ivblocks\local;

/**
 * Tests for the editor's interface strings: the tool config's shape, the highlight palette, and the language packs.
 *
 * The plugin supports Moodle 4.5, whose moodle-cs cannot read PHPUnit attributes, so the coverage
 * stays in this docblock.
 *
 * @package    local_ivblocks
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 * @covers     \local_ivblocks\local\editor_strings
 */
final class editor_strings_test extends \advanced_testcase {
    /**
     * The `$string` array a language file of this plugin defines.
     *
     * @param string $lang The language directory.
     * @return array
     */
    private function lang_file(string $lang): array {
        $string = [];
        include(dirname(__DIR__, 2) . "/lang/{$lang}/local_ivblocks.php");
        return $string;
    }

    /**
     * The text colours are exactly the server's palette, in its order, each with a name of its own, and the two
     * selection strings exist.
     */
    public function test_text_colours_are_the_server_palette(): void {
        $config = editor_strings::tool_config(\context_system::instance());
        $this->assertSame(document::TEXT_COLOURS, array_column($config['textColours'], 'name'));
        $labels = array_column($config['textColours'], 'label');
        $this->assertSame(count($labels), count(array_unique($labels)));
        foreach ($config['textColours'] as $colour) {
            $this->assertNotSame($colour['name'], $colour['label'], 'A lang string, not the fallback.');
        }
        $this->assertSame(get_string('ed_textcolour', 'local_ivblocks'), $config['selection']['textColor']);
        $this->assertSame(get_string('ed_textcolournone', 'local_ivblocks'), $config['selection']['textColorNone']);
    }

    /**
     * The table of contents has its strings: the "/" menu entry and the node's label share one text, the empty state
     * and the limit have their own, and the learner's title is a string of the plugin.
     */
    public function test_table_of_contents_strings(): void {
        $config = editor_strings::tool_config(\context_system::instance());
        $this->assertSame(get_string('ed_tooltoc', 'local_ivblocks'), $config['slash']['toc']);
        $this->assertSame(get_string('ed_tooltoc', 'local_ivblocks'), $config['nodes']['toc']);
        $this->assertSame(get_string('ed_tocempty', 'local_ivblocks'), $config['nodes']['tocEmpty']);
        $this->assertSame(get_string('ed_limittoc', 'local_ivblocks'), $config['limits']['toc']);
        foreach (['ed_tooltoc', 'ed_tocempty', 'ed_limittoc', 'toclabel'] as $id) {
            $this->assertTrue(get_string_manager()->string_exists($id, 'local_ivblocks'), $id);
        }
        $this->assertSame(1, document::TOC_MAX, 'The limit text says "one".');
    }

    /**
     * The config has a section per part of the editor (the keys amd/src/editor/ reads) and every text is set.
     */
    public function test_tool_config_shape(): void {
        $config = editor_strings::tool_config(\context_system::instance());
        $this->assertSame(
            ['label', 'placeholder', 'help', 'slash', 'selection', 'link', 'prompt', 'block', 'table', 'limits', 'full', 'nodes',
                'media', 'bookmark', 'image', 'markdown', 'paste', 'emoji', 'math', 'highlights', 'textColours', 'callouttones',
                'animations', 'frames'],
            array_keys($config)
        );
        // The "/" menu's keys are the ids of amd/src/editor/commands.js SLASH_ITEMS, plus its name and empty text.
        $this->assertSame([
            'label', 'empty', 'paragraph', 'heading2', 'heading3', 'heading4', 'bulletList', 'orderedList', 'quote', 'divider',
            'toc', 'table', 'image', 'gallery', 'file', 'audio', 'video', 'moodleImage', 'embed', 'bookmark', 'math', 'accordion',
            'reveal', 'flipcard', 'callout', 'button', 'emoji', 'markdown',
            'paragraphDesc', 'heading2Desc', 'heading3Desc', 'heading4Desc', 'bulletListDesc', 'orderedListDesc', 'quoteDesc',
            'dividerDesc', 'tocDesc', 'tableDesc', 'imageDesc', 'galleryDesc', 'fileDesc', 'audioDesc', 'videoDesc',
            'moodleImageDesc', 'embedDesc', 'bookmarkDesc', 'mathDesc',
            'accordionDesc', 'revealDesc', 'flipcardDesc', 'calloutDesc', 'buttonDesc', 'emojiDesc',
            'markdownDesc',
        ], array_keys($config['slash']));
        $this->assertSame([
            'label', 'bold', 'italic', 'underline', 'strike', 'code', 'highlight', 'highlightNone', 'textColor', 'textColorNone',
            'link', 'math', 'subscript', 'superscript', 'alignLeft', 'alignCenter', 'alignRight', 'alignJustify', 'more',
            'turnInto',
        ], array_keys($config['selection']));
        $this->assertSame(['add', 'edit', 'url', 'remove', 'invalid', 'ok', 'cancel'], array_keys($config['link']));
        $this->assertSame(['embed', 'embedHelp', 'embedInvalid', 'ok', 'cancel'], array_keys($config['prompt']));
        $this->assertSame(
            ['label', 'insert', 'grip', 'turnInto', 'duplicate', 'moveUp', 'moveDown', 'delete', 'animate', 'animateNone'],
            array_keys($config['block'])
        );
        $this->assertSame([
            'label', 'addRowAbove', 'addRowBelow', 'addColumnLeft', 'addColumnRight', 'deleteRow', 'deleteColumn', 'headerRow',
            'merge', 'split', 'delete', 'maxRows', 'maxColumns',
        ], array_keys($config['table']));
        // The keys are the cap names of fbform::editor_limits(), which amd/src/editor/limits.js reads.
        $this->assertSame(
            ['maxBlocks', 'containerBlocks', 'accordionPanels', 'flipcardRun', 'toc', 'mathLength', 'gallery'],
            array_keys($config['limits'])
        );
        $this->assertSame(['label', 'undo', 'redo', 'emoji', 'markdown'], array_keys($config['full']));
        $this->assertSame(['grid', 'help'], array_keys($config['emoji']));
        $this->assertSame(
            ['block', 'inline', 'tex', 'preview', 'noPreview', 'help', 'filterOff', 'settings', 'ok', 'cancel', 'filter',
                'filterSettings'],
            array_keys($config['math'])
        );
        $this->assertSame(get_string('ed_toolemoji', 'local_ivblocks'), $config['slash']['emoji']);
        $this->assertSame(get_string('ed_toolemoji', 'local_ivblocks'), $config['full']['emoji']);
        $this->assertSame(get_string('ed_emojihelp', 'local_ivblocks'), $config['emoji']['help']);
        $this->assertSame([
            'delete', 'callout', 'calloutTitle', 'calloutBody', 'calloutTone', 'calloutEmoji', 'calloutEmojiNone',
            'button', 'buttonText', 'buttonUrl', 'buttonEmpty', 'buttonInvalid', 'buttonAlign', 'buttonAlignLeft',
            'buttonAlignCenter', 'ok', 'cancel', 'accordion',
            'exclusive', 'addPanel', 'panel', 'panelOpen', 'panelTitle', 'panelBody', 'reveal', 'revealLabel',
            'revealDefaultLabel', 'revealPrompt', 'revealBody', 'flipcard',
            'flipcardFront', 'flipcardBack', 'flipcardImage', 'front', 'back', 'imageUpload', 'moodleImage', 'embed', 'toc',
            'tocEmpty', 'gallery', 'galleryAdd', 'galleryRemove', 'galleryMoveLeft', 'galleryMoveRight', 'galleryCaption',
        ], array_keys($config['nodes']));
        $this->assertSame(['image', 'alt', 'caption', 'wide', 'replace', 'pending'], array_keys($config['image']));
        $this->assertSame(
            ['title', 'text', 'placeholder', 'file', 'convert', 'cancel', 'empty', 'fileError', 'fileTooLarge'],
            array_keys($config['markdown'])
        );
        // The keys are amd/src/editor/paste.js NOTICES, in its order.
        $this->assertSame(
            ['imagesSkipped', 'imagesPending', 'imagesForeign', 'filesForeign', 'blocksDropped', 'columnsDropped', 'tablesSplit',
                'listsSplit', 'listsFlattened'],
            array_keys($config['paste'])
        );

        // The two flags of the math section are a bool and a URL or false, not texts (test_math_filter_flag()).
        $walked = $config;
        unset($walked['math']['filter'], $walked['math']['filterSettings'], $walked['frames']);
        $texts = 0;
        array_walk_recursive($walked, function ($value) use (&$texts) {
            $this->assertIsString($value);
            $this->assertNotSame('', trim($value));
            $texts++;
        });
        $this->assertGreaterThan(110, $texts);
        $this->assertSame(get_string('revealdefaultlabel', 'local_ivblocks'), $config['nodes']['revealDefaultLabel']);
        $this->assertSame(get_string('cancel'), $config['prompt']['cancel']);
        $this->assertSame(get_string('placeholder', 'local_ivblocks'), $config['placeholder']);
        $this->assertStringContainsString('/', $config['placeholder'], 'The empty editor says how to insert a block.');
        // The caps the table toolbar names are the server's, not a copy of them.
        $this->assertSame(get_string('ed_tablemaxrows', 'local_ivblocks', document::TABLE_MAX_ROWS), $config['table']['maxRows']);
        $this->assertStringContainsString((string) document::TABLE_MAX_ROWS, $config['table']['maxRows']);
        $this->assertStringContainsString((string) document::TABLE_MAX_COLS, $config['table']['maxColumns']);
        // So do the block caps the editor refuses at.
        $this->assertSame(get_string('ed_limitblocks', 'local_ivblocks', document::MAX_BLOCKS), $config['limits']['maxBlocks']);
        $this->assertSame(
            get_string('ed_limitcontainer', 'local_ivblocks', document::CONTAINER_MAX_BLOCKS),
            $config['limits']['containerBlocks']
        );
        $this->assertSame(
            get_string('ed_limitpanels', 'local_ivblocks', document::ACCORDION_MAX_PANELS),
            $config['limits']['accordionPanels']
        );
        $this->assertSame(
            get_string('ed_limitflipcards', 'local_ivblocks', document::FLIPCARD_RUN_MAX),
            $config['limits']['flipcardRun']
        );
        $this->assertStringContainsString((string) document::FLIPCARD_RUN_MAX, $config['limits']['flipcardRun']);
        $this->assertSame(get_string('ed_limittoc', 'local_ivblocks'), $config['limits']['toc']);
        $this->assertSame(get_string('ed_mathtoolong', 'local_ivblocks', document::MATH_MAX), $config['limits']['mathLength']);
        $this->assertStringContainsString((string) document::MATH_MAX, $config['limits']['mathLength']);
        // A note's number is written by the editor where the text says {count}; the caps are the server's.
        foreach (['imagesSkipped', 'imagesPending', 'imagesForeign', 'filesForeign', 'blocksDropped', 'columnsDropped'] as $key) {
            $this->assertStringContainsString(editor_strings::COUNT, $config['paste'][$key], $key);
        }
        $this->assertStringContainsString((string) document::TABLE_MAX_COLS, $config['paste']['columnsDropped']);
        $this->assertStringContainsString((string) document::TABLE_MAX_ROWS, $config['paste']['tablesSplit']);
        $this->assertStringContainsString((string) document::LIST_MAX_ITEMS, $config['paste']['listsSplit']);
        $this->assertStringContainsString((string) document::LIST_MAX_DEPTH, $config['paste']['listsFlattened']);
        $this->assertStringContainsString(display_size(editor_strings::MARKDOWN_FILE_MAX), $config['markdown']['fileTooLarge']);
        $this->assertSame(get_string('ed_front', 'local_ivblocks'), $config['nodes']['front']);
        $this->assertSame(get_string('ed_back', 'local_ivblocks'), $config['nodes']['back']);
    }

    /**
     * The formula's texts: the "/" entry and the popover's name of a block formula share one, as do the toolbar button
     * and the inline one's; the popover's OK and Cancel are core's.
     */
    public function test_math_strings(): void {
        $config = editor_strings::tool_config(\context_system::instance());
        $this->assertSame(get_string('ed_toolmath', 'local_ivblocks'), $config['slash']['math']);
        $this->assertSame(get_string('ed_toolmath', 'local_ivblocks'), $config['math']['block']);
        $this->assertSame(get_string('ed_mathinline', 'local_ivblocks'), $config['selection']['math']);
        $this->assertSame(get_string('ed_mathinline', 'local_ivblocks'), $config['math']['inline']);
        $this->assertSame(get_string('ed_mathhelp', 'local_ivblocks'), $config['math']['help']);
        $this->assertSame(get_string('ed_mathfilteroff', 'local_ivblocks'), $config['math']['filterOff']);
        $this->assertSame(get_string('ed_mathfiltersettings', 'local_ivblocks'), $config['math']['settings']);
        $this->assertSame(get_string('ed_mathnopreview', 'local_ivblocks'), $config['math']['noPreview']);
        $this->assertSame(get_string('ok'), $config['math']['ok']);
        $this->assertSame(get_string('cancel'), $config['math']['cancel']);
    }

    /**
     * `math.filter` is whether Moodle's MathJax filter is active in the activity's context, which follows the course's
     * and the activity's own settings; both directions are pinned, from the PHPUnit site's default (on).
     */
    public function test_math_filter_flag(): void {
        $this->resetAfterTest();
        $course = $this->getDataGenerator()->create_course();
        $page = $this->getDataGenerator()->create_module('page', ['course' => $course->id]);
        $context = \context_module::instance($page->cmid);
        $this->assertArrayHasKey('mathjaxloader', filter_get_active_in_context($context), 'The site default: the filter on.');
        $this->assertTrue(editor_strings::tool_config($context)['math']['filter']);

        filter_set_local_state('mathjaxloader', $context->id, TEXTFILTER_OFF);
        $this->assertFalse(editor_strings::tool_config($context)['math']['filter'], 'Off in the activity.');
        filter_set_local_state('mathjaxloader', $context->id, TEXTFILTER_INHERIT);
        $this->assertTrue(editor_strings::tool_config($context)['math']['filter']);

        filter_set_local_state('mathjaxloader', \context_course::instance($course->id)->id, TEXTFILTER_OFF);
        $this->assertFalse(editor_strings::tool_config($context)['math']['filter'], 'Off in the course, inherited.');
    }

    /**
     * `math.filterSettings` is the activity's filter settings page for a user who holds moodle/filter:manage there (an
     * editing teacher), and false for one who does not (a non-editing teacher).
     */
    public function test_math_filter_settings_link(): void {
        global $DB;
        $this->resetAfterTest();
        $course = $this->getDataGenerator()->create_course();
        $page = $this->getDataGenerator()->create_module('page', ['course' => $course->id]);
        $context = \context_module::instance($page->cmid);
        $editing = $this->getDataGenerator()->create_and_enrol($course, 'editingteacher');
        $teacher = $this->getDataGenerator()->create_and_enrol($course, 'teacher');

        $this->setUser($editing);
        $this->assertTrue(has_capability('moodle/filter:manage', $context));
        $this->assertSame(
            (new \moodle_url('/filter/manage.php', ['contextid' => $context->id]))->out(false),
            editor_strings::tool_config($context)['math']['filterSettings']
        );
        $this->setUser($teacher);
        $this->assertFalse(has_capability('moodle/filter:manage', $context));
        $this->assertFalse(editor_strings::tool_config($context)['math']['filterSettings']);

        // The capability is read in the activity's own context: prohibited there, the editing teacher who still holds
        // it in the course gets no link, which a check at the course or the system would hand out.
        $editingroleid = (int) $DB->get_field('role', 'id', ['shortname' => 'editingteacher']);
        assign_capability('moodle/filter:manage', CAP_PROHIBIT, $editingroleid, $context->id);
        accesslib_clear_all_caches_for_unit_testing();
        $this->setUser($editing);
        $this->assertTrue(has_capability('moodle/filter:manage', \context_course::instance($course->id)));
        $this->assertFalse(has_capability('moodle/filter:manage', $context));
        $this->assertFalse(editor_strings::tool_config($context)['math']['filterSettings']);
    }

    /**
     * The highlight colours are exactly the server's palette, in its order, each with its own name.
     */
    public function test_highlights_are_the_server_palette(): void {
        $highlights = editor_strings::tool_config(\context_system::instance())['highlights'];
        $this->assertSame(array_keys(document::HIGHLIGHT_COLOURS), array_column($highlights, 'name'));
        $this->assertSame(array_values(document::HIGHLIGHT_COLOURS), array_column($highlights, 'color'));
        $labels = array_column($highlights, 'label');
        $this->assertSame(count($labels), count(array_unique($labels)), 'Every colour has a name of its own.');
        foreach ($highlights as $highlight) {
            $this->assertNotSame($highlight['name'], $highlight['label'], 'A lang string, not the fallback.');
        }
        $this->assertSame(get_string('ed_highlightyellow', 'local_ivblocks'), editor_strings::colour_name('yellow'));
        $this->assertSame('purple', editor_strings::colour_name('purple'), 'An unknown colour keeps its key.');
    }

    /**
     * The callout tones are exactly the server's list, in its order, each with a name of its own; the callout's
     * controls have their texts.
     */
    public function test_callout_tones_are_the_server_list(): void {
        $config = editor_strings::tool_config(\context_system::instance());
        $this->assertSame(document::CALLOUT_TONES, array_column($config['callouttones'], 'name'));
        $labels = array_column($config['callouttones'], 'label');
        $this->assertSame(count($labels), count(array_unique($labels)), 'Every tone has a name of its own.');
        foreach ($config['callouttones'] as $tone) {
            $this->assertNotSame($tone['name'], $tone['label'], 'A lang string, not the fallback.');
            $this->assertSame(['name', 'label'], array_keys($tone));
        }
        $this->assertSame('purple', editor_strings::tone_name('purple'), 'An unknown tone keeps its key.');
        $this->assertSame(get_string('ed_callouttone', 'local_ivblocks'), $config['nodes']['calloutTone']);
        $this->assertSame(get_string('ed_calloutemoji', 'local_ivblocks'), $config['nodes']['calloutEmoji']);
        $this->assertSame(get_string('ed_calloutemojinone', 'local_ivblocks'), $config['nodes']['calloutEmojiNone']);
    }

    /**
     * The entrance animations are exactly the server's list, in its order, each with a name of its own; the grip's menu
     * has its name and its "None".
     */
    public function test_animations_are_the_server_list(): void {
        $config = editor_strings::tool_config(\context_system::instance());
        $this->assertSame(document::ANIMATIONS, array_column($config['animations'], 'name'));
        $labels = array_column($config['animations'], 'label');
        $this->assertSame(count($labels), count(array_unique($labels)), 'Every animation has a name of its own.');
        foreach ($config['animations'] as $animation) {
            $this->assertNotSame($animation['name'], $animation['label'], 'A lang string, not the fallback.');
            $this->assertSame(['name', 'label'], array_keys($animation));
        }
        $this->assertSame(get_string('ed_animatezoom', 'local_ivblocks'), editor_strings::animation_name('zoom'));
        $this->assertSame('bounce', editor_strings::animation_name('bounce'), 'An unknown animation keeps its key.');
        $this->assertSame(get_string('ed_animate', 'local_ivblocks'), $config['block']['animate']);
        $this->assertSame(get_string('ed_animatenone', 'local_ivblocks'), $config['block']['animateNone']);
        $this->assertNotContains($config['block']['animateNone'], $labels);
    }

    /**
     * The button card's controls have their texts, the link's refusal is the link popover's, and OK and Cancel are core's.
     */
    public function test_button_card_strings(): void {
        $config = editor_strings::tool_config(\context_system::instance());
        $this->assertSame(get_string('ed_toolbutton', 'local_ivblocks'), $config['slash']['button']);
        $this->assertSame(get_string('ed_slashdesc_button', 'local_ivblocks'), $config['slash']['buttonDesc']);
        $expected = [
            'button' => 'ed_toolbutton',
            'buttonText' => 'ed_buttontext',
            'buttonUrl' => 'ed_buttonurl',
            'buttonEmpty' => 'ed_buttontextempty',
            'buttonInvalid' => 'ed_linkinvalid',
            'buttonAlign' => 'ed_buttonalign',
            'buttonAlignLeft' => 'ed_buttonalignleft',
            'buttonAlignCenter' => 'ed_buttonaligncenter',
        ];
        foreach ($expected as $key => $string) {
            $this->assertSame(get_string($string, 'local_ivblocks'), $config['nodes'][$key], $key);
        }
        $this->assertSame(get_string('ok'), $config['nodes']['ok']);
        $this->assertSame(get_string('cancel'), $config['nodes']['cancel']);
        $this->assertSame(
            $config['link']['invalid'],
            $config['nodes']['buttonInvalid'],
            'The editor refuses what the link popover refuses.'
        );
        $en = $this->lang_file('en');
        $ptbr = $this->lang_file('pt_br');
        $this->assertSame('Button text', $en['ed_buttontext']);
        $this->assertSame('Texto do botão', $ptbr['ed_buttontext']);
        $this->assertSame('Botão', $ptbr['ed_toolbutton']);
        $this->assertSame('Um chamado para ação com link', $ptbr['ed_slashdesc_button']);
    }

    /**
     * The gallery card's controls have their texts, its images reuse the image's alternative text and caption, the
     * limit names the server's cap, and the learner's link name is a string with the image's number and the count.
     */
    public function test_gallery_strings(): void {
        $config = editor_strings::tool_config(\context_system::instance());
        $this->assertSame(get_string('ed_toolgallery', 'local_ivblocks'), $config['slash']['gallery']);
        $this->assertSame(get_string('ed_slashdesc_gallery', 'local_ivblocks'), $config['slash']['galleryDesc']);
        $expected = [
            'gallery' => 'ed_toolgallery',
            'galleryAdd' => 'ed_galleryadd',
            'galleryRemove' => 'ed_galleryremove',
            'galleryMoveLeft' => 'ed_gallerymoveleft',
            'galleryMoveRight' => 'ed_gallerymoveright',
            'galleryCaption' => 'ed_gallerycaption',
        ];
        foreach ($expected as $key => $string) {
            $this->assertSame(get_string($string, 'local_ivblocks'), $config['nodes'][$key], $key);
        }
        $this->assertSame(get_string('ed_imagealt', 'local_ivblocks'), $config['image']['alt']);
        $this->assertSame(get_string('ed_imagecaption', 'local_ivblocks'), $config['image']['caption']);
        $this->assertSame(
            get_string('ed_limitgallery', 'local_ivblocks', document::GALLERY_MAX),
            $config['limits']['gallery']
        );
        $this->assertStringContainsString((string) document::GALLERY_MAX, $config['limits']['gallery']);
        $en = $this->lang_file('en');
        $ptbr = $this->lang_file('pt_br');
        $this->assertSame('A gallery holds at most {$a} images.', $en['ed_limitgallery']);
        $this->assertSame('Uma galeria tem no máximo {$a} imagens.', $ptbr['ed_limitgallery']);
        $this->assertSame('Galeria', $ptbr['ed_toolgallery']);
        $this->assertSame(
            'Open image 2 of 5',
            get_string('galleryopenimage', 'local_ivblocks', (object) ['n' => 2, 'total' => 5])
        );
        $this->assertSame('Abrir a imagem {$a->n} de {$a->total}', $ptbr['galleryopenimage']);
    }

    /**
     * The file, audio and video cards have their texts in a section of their own, the video's caption is the image's,
     * and the refusals name the context's upload limit in core's display_size(), a video's the smaller of that limit and
     * document::VIDEO_MAX_BYTES.
     */
    public function test_media_strings(): void {
        $this->resetAfterTest();
        $context = \context_system::instance();
        $config = editor_strings::tool_config($context);
        foreach (['file' => 'ed_toolfile', 'audio' => 'ed_toolaudio', 'video' => 'ed_toolvideo'] as $key => $string) {
            $this->assertSame(get_string($string, 'local_ivblocks'), $config['slash'][$key], $key);
            $this->assertSame(get_string($string, 'local_ivblocks'), $config['media'][$key], $key);
            $this->assertSame(get_string('ed_slashdesc_' . $key, 'local_ivblocks'), $config['slash'][$key . 'Desc'], $key);
        }
        $expected = [
            'title' => 'ed_filetitle',
            'caption' => 'ed_filecaption',
            'videoCaption' => 'ed_imagecaption',
            'loop' => 'ed_videoloop',
            'poster' => 'ed_videoposter',
            'posterRemove' => 'ed_videoposterremove',
            'tracks' => 'ed_videotracks',
            'trackAdd' => 'ed_videotrackadd',
            'trackLang' => 'ed_videotracklang',
            'trackLangInvalid' => 'ed_videotracklanginvalid',
            'trackLabel' => 'ed_videotracklabel',
            'trackRemove' => 'ed_videotrackremove',
            'type' => 'ed_filetype',
        ];
        foreach ($expected as $key => $string) {
            $this->assertSame(get_string($string, 'local_ivblocks'), $config['media'][$key], $key);
        }
        $this->assertSame(
            ['file', 'audio', 'video', 'title', 'caption', 'videoCaption', 'loop', 'poster', 'posterRemove', 'tracks', 'trackAdd',
                'trackLang', 'trackLangInvalid', 'trackLabel', 'trackRemove', 'type', 'tooLarge', 'videoTooLarge'],
            array_keys($config['media'])
        );
        $max = document::upload_max_bytes((int) $context->id);
        $this->assertSame(get_string('ed_filetoolarge', 'local_ivblocks', display_size($max)), $config['media']['tooLarge']);
        $this->assertSame(
            get_string('ed_filetoolarge', 'local_ivblocks', display_size(min($max, document::VIDEO_MAX_BYTES))),
            $config['media']['videoTooLarge']
        );
        set_config('maxbytes', 2048);
        $small = editor_strings::tool_config($context)['media'];
        $this->assertSame(get_string('ed_filetoolarge', 'local_ivblocks', display_size(2048)), $small['tooLarge']);
        $this->assertSame($small['tooLarge'], $small['videoTooLarge'], 'Below the video cap, the site\'s limit is the video\'s.');

        $en = $this->lang_file('en');
        $ptbr = $this->lang_file('pt_br');
        $this->assertSame('This type of file cannot be added here.', $en['ed_filetype']);
        $this->assertSame('O arquivo é maior que {$a}.', $ptbr['ed_filetoolarge']);
        $this->assertSame('Adicionar legenda (.vtt)', $ptbr['ed_videotrackadd']);
        $this->assertSame('Um vídeo com player e legendas', $ptbr['ed_slashdesc_video']);
    }

    /**
     * The bookmark card's strings (PLAN-v5, D7): its "/" entry and description, and its popover's fields, buttons and
     * the messages of the link preview service's refusals, in both language packs.
     */
    public function test_bookmark_strings(): void {
        $config = editor_strings::tool_config(\context_system::instance());
        $this->assertSame(get_string('ed_toolbookmark', 'local_ivblocks'), $config['slash']['bookmark']);
        $this->assertSame(get_string('ed_slashdesc_bookmark', 'local_ivblocks'), $config['slash']['bookmarkDesc']);
        $this->assertSame(
            ['bookmark', 'url', 'fetch', 'title', 'description', 'publisher', 'thumbRemove', 'invalid', 'rateLimit', 'blocked',
                'failed', 'ok', 'cancel', 'delete'],
            array_keys($config['bookmark'])
        );
        $this->assertSame(get_string('ed_bookmarkratelimit', 'local_ivblocks'), $config['bookmark']['rateLimit']);
        $this->assertSame(get_string('ed_bookmarkblocked', 'local_ivblocks'), $config['bookmark']['blocked']);
        $this->assertSame(get_string('ed_bookmarkfailed', 'local_ivblocks'), $config['bookmark']['failed']);

        $en = $this->lang_file('en');
        $ptbr = $this->lang_file('pt_br');
        $this->assertSame('Link preview', $en['ed_toolbookmark']);
        $this->assertSame('Prévia de link', $ptbr['ed_toolbookmark']);
        $this->assertSame('Muitas prévias em um minuto. Tente de novo em instantes.', $ptbr['ed_bookmarkratelimit']);
        $this->assertSame('Link preview rate limit', $en['cachedef_linkpreview']);
        $this->assertSame('Limite de prévias de link', $ptbr['cachedef_linkpreview']);
    }

    /**
     * Every "/" entry has a description, a string of its own, in both language packs.
     */
    public function test_every_slash_entry_has_a_description(): void {
        $slash = editor_strings::tool_config(\context_system::instance())['slash'];
        $ptbr = $this->lang_file('pt_br');
        $entries = array_diff(array_keys($slash), ['label', 'empty']);
        $ids = array_filter($entries, fn(string $key): bool => substr($key, -4) !== 'Desc');
        $this->assertCount(26, $ids);
        foreach ($ids as $id) {
            $this->assertArrayHasKey($id . 'Desc', $slash, $id);
            $this->assertNotSame('', trim($slash[$id . 'Desc']), $id);
            $string = 'ed_slashdesc_' . strtolower($id);
            $this->assertTrue(get_string_manager()->string_exists($string, 'local_ivblocks'), $string);
            $this->assertNotSame('', trim($ptbr[$string]), $string);
            $this->assertNotSame($slash[$id], $slash[$id . 'Desc'], 'The description says more than the name.');
        }
    }

    /**
     * The frames section is each embed service's frame permissions, the server's own map.
     */
    public function test_frames_are_the_server_map(): void {
        $frames = editor_strings::tool_config(\context_system::instance())['frames'];
        $this->assertSame(embed::SERVICES, array_keys($frames));
        foreach (embed::SERVICES as $service) {
            $this->assertSame(embed::frame($service), $frames[$service], $service);
        }
    }

    /**
     * Every string id the editor names exists in both language packs, and the packs hold the same keys.
     */
    public function test_language_packs(): void {
        $en = $this->lang_file('en');
        $ptbr = $this->lang_file('pt_br');
        $this->assertSame(array_keys($en), array_keys($ptbr), 'lang/en and lang/pt_br stay in lockstep.');
        $sorted = array_keys($en);
        sort($sorted, SORT_STRING);
        $this->assertSame($sorted, array_keys($en), 'Sorted.');

        $source = file_get_contents(dirname(__DIR__, 2) . '/classes/local/editor_strings.php');
        preg_match_all("~self::str\\('([a-z0-9_]+)'\\)~", $source, $matches);
        $ids = array_merge($matches[1], ['contenterror', 'insertfailed', 'imagetypeunsupported', 'imageuploadfailed',
            'emptydocument', 'nokeptblocks', 'fullscreenenter', 'fullscreenexit', 'ed_tablemaxrows', 'ed_tablemaxcolumns',
            'ed_limitblocks', 'ed_limitcontainer', 'ed_limitpanels', 'ed_limitflipcards', 'ed_markdownfiletoolarge',
            'ed_mathtoolong', 'ed_limitgallery', 'ed_filetoolarge', 'fileuploadfailed',
            'savewaiting', 'filesnotkept', 'ed_pasteimagesforeign', 'ed_pastefilesforeign',
            'ed_pasteimagesskipped', 'ed_pasteimagespending', 'ed_pasteblocksdropped', 'ed_pastecolumnsdropped',
            'ed_pastetablesplit', 'ed_pastelistsplit', 'ed_pastelistflattened', 'cli_migratehelp', 'cli_migratebadfilter',
            'cli_migratebothmodes', 'cli_migrateempty', 'cli_migratefailed', 'cli_migrateheadingdryrun',
            'cli_migrateheadingexecute', 'cli_migratenocontext', 'cli_migraterow', 'cli_migratesummary',
            'cli_migrateunreadable']);
        $this->assertGreaterThan(80, count(array_unique($matches[1])));
        $this->assertArrayNotHasKey('ed_toolheading', $en, 'The string of the stage S2 toolbar went with it.');
        foreach (array_unique($ids) as $id) {
            $this->assertArrayHasKey($id, $en, $id);
            $this->assertNotSame('', trim($ptbr[$id]), $id);
        }
        // An editor string nothing names is a leftover (the Editor.js line's table and image tunes were).
        $orphans = array_diff(preg_grep('/^ed_/', array_keys($en)), $ids);
        $this->assertSame([], array_values($orphans), 'Every editor string is named by the editor.');
    }
}
