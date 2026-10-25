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
 * The editor's fixed toolbar of stage S2: the text styles and marks, and an insert button per block.
 *
 * It is the minimum for editing by hand until stage S3 of docs/PLAN-v3.md replaces it with the "/" menu, the
 * selection menu and the block handles (owner answer 5 keeps a small fixed toolbar at full screen only).
 *
 * @module     local_ivblocks/editor/toolbar
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import {button, menuButton, prompt, rovingToolbar, setDisabled} from 'local_ivblocks/editor/ui';
import {NEW_CONTAINERS, insertContainer, leaveTitle} from 'local_ivblocks/editor/nodes';
import {videoFromLink} from 'local_ivblocks/editor/embed';

/**
 * A separator between groups of the toolbar.
 *
 * @returns {HTMLElement}
 */
const separator = () => {
    const element = document.createElement('span');
    element.className = 'local-ivblocks-ed-separator';
    element.setAttribute('role', 'separator');
    return element;
};

/**
 * Fill the toolbar and keep its state in step with the editor's selection.
 *
 * @param {Object} editor The editor.
 * @param {HTMLElement} toolbar The toolbar element.
 * @param {HTMLElement} prompts Where the link and video prompts open.
 * @param {Object} options {strings: the tool config, highlights: [{name, color, label}], insertImage: (source)
 *     => void, where source is "upload" or "moodle", notify: (text) => void, an error for the author}.
 */
export const createToolbar = (editor, toolbar, prompts, options) => {
    const s = options.strings.toolbar || {};
    const p = options.strings.prompt || {};
    const chain = () => editor.chain().focus();
    const refreshers = [];

    /**
     * A button for a mark or a list: pressed while it applies, unavailable where it cannot (a title holds plain text).
     *
     * @param {string} text The button's text.
     * @param {Function} run What a click does.
     * @param {Function} active Whether it applies to the selection.
     * @param {Function} can Whether it can run there.
     * @returns {HTMLButtonElement}
     */
    const toggle = (text, run, active, can) => {
        const element = button(text, run);
        refreshers.push(() => {
            element.setAttribute('aria-pressed', active() ? 'true' : 'false');
            setDisabled(element, !can());
        });
        return element;
    };

    /**
     * Ask for a link in the prompt row, then come back to the editor.
     *
     * @param {string} label The input's label.
     * @param {string} value The first value.
     * @returns {Promise<string|null>}
     */
    const ask = (label, value) => prompt(prompts, {label, value, ok: p.ok, cancel: p.cancel}).then((answer) => {
        if (answer === null) {
            editor.commands.focus();
        }
        return answer;
    });

    const styles = menuButton(s.heading, [
        {label: s.paragraph, run: () => chain().setParagraph().run(), active: () => editor.isActive('paragraph')},
        {label: s.heading2, run: () => chain().setHeading({level: 2}).run(), active: () => editor.isActive('heading', {level: 2})},
        {label: s.heading3, run: () => chain().setHeading({level: 3}).run(), active: () => editor.isActive('heading', {level: 3})},
        {label: s.heading4, run: () => chain().setHeading({level: 4}).run(), active: () => editor.isActive('heading', {level: 4})},
    ]);
    refreshers.push(() => {
        styles.refresh();
        setDisabled(styles.toggle, !editor.can().setHeading({level: 2}) && !editor.isActive('heading'));
    });

    // Exactly document::HIGHLIGHT_COLOURS, from the tool config: the server drops any other colour.
    const highlight = menuButton(s.highlight, (options.highlights || []).map((colour) => ({
        label: colour.label,
        run: () => chain().setHighlight({color: colour.color}).run(),
        active: () => editor.isActive('highlight', {color: colour.color}),
    })).concat([{label: s.highlightNone, run: () => chain().unsetHighlight().run()}]));
    refreshers.push(() => {
        highlight.refresh();
        setDisabled(highlight.toggle, !editor.can().setHighlight());
    });

    const link = toggle(s.link, () => ask(p.link, editor.getAttributes('link').href || '').then((href) => {
        if (href === '') {
            chain().extendMarkRange('link').unsetLink().run();
        } else if (href !== null && editor.state.selection.empty && !editor.isActive('link')) {
            chain().insertContent({type: 'text', text: href, marks: [{type: 'link', attrs: {href}}]}).run();
        } else if (href !== null) {
            chain().extendMarkRange('link').setLink({href}).run();
        }
        return null;
    }), () => editor.isActive('link'), () => editor.can().setLink({href: 'https://example.org'}));

    const embed = button(s.embed, () => ask(p.embed, '').then((answer) => {
        if (answer === null || answer === '') {
            return null;
        }
        const video = videoFromLink(answer);
        if (!video) {
            options.notify(p.embedInvalid);
            return null;
        }
        leaveTitle(editor);
        chain().insertContent({type: 'embed', attrs: {...video, caption: ''}}).run();
        return null;
    }));

    toolbar.append(
        styles.element,
        toggle(s.bold, () => chain().toggleBold().run(), () => editor.isActive('bold'), () => editor.can().toggleBold()),
        toggle(s.italic, () => chain().toggleItalic().run(), () => editor.isActive('italic'), () => editor.can().toggleItalic()),
        highlight.element,
        link,
        toggle(s.bulletList, () => chain().toggleBulletList().run(), () => editor.isActive('bulletList'),
            () => editor.can().toggleBulletList()),
        toggle(s.orderedList, () => chain().toggleOrderedList().run(), () => editor.isActive('orderedList'),
            () => editor.can().toggleOrderedList()),
        separator(),
        button(s.image, () => options.insertImage('upload')),
        button(s.moodleImage, () => options.insertImage('moodle')),
        button(s.table, () => {
            leaveTitle(editor);
            chain().insertTable({rows: 2, cols: 3, withHeaderRow: true}).run();
        }),
        embed,
        separator(),
        button(s.accordion, () => insertContainer(editor, NEW_CONTAINERS.accordion())),
        button(s.reveal, () => insertContainer(editor, NEW_CONTAINERS.reveal())),
        button(s.flipcard, () => insertContainer(editor, NEW_CONTAINERS.flipcard())),
        button(s.callout, () => insertContainer(editor, NEW_CONTAINERS.callout())),
    );
    toolbar.setAttribute('role', 'toolbar');
    toolbar.setAttribute('aria-label', s.label);
    rovingToolbar(toolbar);

    const refresh = () => refreshers.forEach((update) => update());
    editor.on('transaction', refresh);
    refresh();
};
