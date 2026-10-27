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
 * The gallery card in the editor (PLAN-v5, D4): its images as thumbnails in the rows the learner page draws, with
 * the controls that add, remove, move and describe them.
 *
 * The node is an atom whose `images` attribute is a list of {src, alt, caption, width, height}; the server keeps an
 * image only when its file is in the item's area, cuts the list at document::GALLERY_MAX and reads each size from
 * the stored file (document::gallery()). The editor holds the same cap, `gallery` in data-limits: an add that brings
 * more files than there is room for keeps the first ones and tells the author with the limits note. Files are
 * uploaded through the editor's own upload (fbmain.js uploadImage()), counted as running uploads, so the held
 * submit waits for them (editor.js settled()).
 *
 * @module     local_ivblocks/editor/gallery
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import {removeNode} from 'local_ivblocks/editor/nodes';
import {imagesOf} from 'local_ivblocks/editor/schema';
import {iconButton, labelled, menuButton, setDisabled, textInput} from 'local_ivblocks/editor/ui';

/** @type {number} Images in one row, the server's document::GALLERY_ROW_MAX (Koenig's MAX_PER_ROW). */
const ROW_MAX = 3;

/** @type {number} Characters of an image's alternative text, the server's document::IMAGE_ALT_MAX, as the image view. */
const ALT_MAX = 250;

/**
 * How many images each row of a gallery holds, as the learner page draws them (document::gallery_rows()): rows of three
 * in order, except that a count that would leave one image alone (4, 7) ends in two rows of two.
 *
 * @param {number} count The images.
 * @returns {number[]}
 */
export const galleryRows = (count) => {
    const rows = Array(Math.floor(count / ROW_MAX)).fill(ROW_MAX);
    const rest = count % ROW_MAX;
    if (rest === 1 && count > 1) {
        rows[rows.length - 1] = 2;
        rows.push(2);
    } else if (rest > 0) {
        rows.push(rest);
    }
    return rows;
};

/**
 * The block the "/" entry inserts for uploaded images: a gallery when there are at least `min`, an image block for a
 * single one (as the server turns a gallery of one into one), nothing for none.
 *
 * @param {string[]} sources The uploaded images' URLs, in order.
 * @param {number} min The fewest images of a gallery (document::GALLERY_MIN, `galleryMin` in data-limits).
 * @returns {Object|null} The block as JSON.
 */
export const newGallery = (sources, min) => {
    const kept = sources.filter((src) => typeof src === 'string' && src !== '');
    if (!kept.length) {
        return null;
    }
    // Without the server's number (no data-limits), a gallery takes two, as document::GALLERY_MIN.
    if (kept.length < (Number.isInteger(min) && min > 1 ? min : 2)) {
        return {type: 'image', attrs: {src: kept[0], alt: '', caption: '', wide: false}};
    }
    return {type: 'gallery', attrs: {images: kept.map((src) => ({src, alt: '', caption: ''})), caption: ''}};
};

/**
 * A list with one member moved one place.
 *
 * @param {Array} list The list.
 * @param {number} index The member.
 * @param {number} step -1 to the left, 1 to the right.
 * @returns {Array} A new list; the same order when the move would leave the list.
 */
export const moved = (list, index, step) => {
    const to = index + step;
    if (index < 0 || index >= list.length || to < 0 || to >= list.length) {
        return list.slice();
    }
    const out = list.slice();
    [out[index], out[to]] = [out[to], out[index]];
    return out;
};

/**
 * Whether a drag carries files from outside the page, which the card takes, rather than a block of the editor.
 *
 * @param {Event} event A drag event.
 * @returns {boolean}
 */
const carriesFiles = (event) => {
    const transfer = event.dataTransfer;
    if (!transfer) {
        return false;
    }
    return Array.from(transfer.types || []).includes('Files') || (transfer.files && transfer.files.length > 0);
};

/**
 * The node view of a gallery card.
 *
 * @param {Object} node The gallery node.
 * @param {Function} getPos The position getter.
 * @param {Object} editor The editor.
 * @param {Object} ctx {strings: the `nodes` and `image` sections of the tool config; caps: limits.js capsOf();
 *     addFiles: (files, room) => Promise of the uploaded URLs, in order, at most `room` of them, the uploads counted as
 *     running (editor.js); chooseFiles: () => Promise of the files picked in the browser's dialogue; pickMoodle: () =>
 *     Promise of a URL picked in core's file picker, or null; refuse: (cap name) => void, which tells the author; full: the
 *     limits note of the `gallery` cap, the add button's tooltip once the gallery is full}.
 * @returns {Object} The node view.
 */
export const galleryView = (node, getPos, editor, ctx) => {
    const s = ctx.strings || {};
    const cap = ctx.caps && Number.isFinite(ctx.caps.gallery) ? ctx.caps.gallery : Infinity;
    const dom = document.createElement('div');
    dom.className = 'local-ivblocks-ed-node local-ivblocks-ed-gallery';
    dom.contentEditable = 'false';

    /**
     * The gallery node now, or null when the view no longer draws one.
     *
     * @returns {Object|null} {pos, node}.
     */
    const current = () => {
        const pos = getPos();
        const found = typeof pos === 'number' ? editor.state.doc.nodeAt(pos) : null;
        return found && found.type.name === 'gallery' ? {pos, node: found} : null;
    };

    /**
     * Set the gallery's images and caption; with no image left, remove the card.
     *
     * @param {Object} attrs The attributes to change.
     */
    const update = (attrs) => {
        const at = current();
        if (!at) {
            return;
        }
        if (attrs.images && attrs.images.length === 0) {
            removeNode(editor, at.pos);
            return;
        }
        editor.view.dispatch(editor.state.tr.setNodeMarkup(at.pos, undefined, {...at.node.attrs, ...attrs}));
    };

    /**
     * The gallery's images now.
     *
     * @returns {Object[]}
     */
    const images = () => {
        const at = current();
        return at ? imagesOf(at.node.attrs.images) : [];
    };

    /**
     * Append images by their URLs, within the cap.
     *
     * @param {string[]} sources The URLs.
     */
    const append = (sources) => {
        const list = images();
        const added = sources.filter((src) => typeof src === 'string' && src !== '')
            .map((src) => ({src, alt: '', caption: ''}));
        if (added.length) {
            update({images: list.concat(added).slice(0, cap)});
        }
    };

    /**
     * Upload files and append them, as many as there is room for.
     *
     * @param {File[]} files The files.
     * @returns {Promise<void>}
     */
    const addFiles = (files) => ctx.addFiles(Array.from(files || []), Math.max(0, cap - images().length))
        .then((sources) => {
            append(sources);
            return null;
        }).catch(() => null);

    const bar = document.createElement('div');
    bar.className = 'local-ivblocks-ed-bar';
    bar.setAttribute('role', 'group');
    bar.setAttribute('aria-label', s.gallery || '');
    const name = document.createElement('span');
    name.className = 'local-ivblocks-ed-name';
    name.textContent = s.gallery || '';
    const add = menuButton(s.galleryAdd, [
        {label: s.imageUpload, icon: 'image', run: () => ctx.chooseFiles().then(addFiles).catch(() => null)},
        {label: s.moodleImage, icon: 'moodleImage', run: () => ctx.pickMoodle().then((src) => {
            append(src ? [src] : []);
            return null;
        }).catch(() => null)},
    ], {className: 'btn btn-sm btn-outline-secondary'});
    const remove = iconButton(s.delete, 'trash', () => {
        const at = current();
        if (at) {
            removeNode(editor, at.pos);
        }
    });
    add.toggle.addEventListener('click', () => {
        if (add.toggle.getAttribute('aria-disabled') === 'true' && ctx.refuse) {
            ctx.refuse('gallery');
        }
    });
    bar.append(name, add.element, remove);

    const grid = document.createElement('div');
    grid.className = 'local-ivblocks-ed-gallerygrid';
    const caption = textInput('', '', (value) => update({caption: value}));
    const foot = document.createElement('div');
    foot.className = 'local-ivblocks-ed-bar';
    foot.setAttribute('role', 'group');
    foot.setAttribute('aria-label', s.gallery || '');
    foot.append(labelled(s.galleryCaption, caption));
    dom.append(bar, grid, foot);

    // The focus to give back after a move rebuilds the thumbnails: {index, action}.
    let focusAfter = null;
    let drawn = null;
    let items = [];

    /**
     * One image's thumbnail, its fields and its buttons.
     *
     * @param {Object} image The image.
     * @param {number} index Its place.
     * @param {number} total The gallery's images.
     * @returns {Object} {element, alt, caption, left, right}.
     */
    const item = (image, index, total) => {
        const element = document.createElement('div');
        element.className = 'local-ivblocks-ed-galleryitem';
        element.setAttribute('role', 'group');
        element.setAttribute('aria-label', `${s.image || ''} ${index + 1}/${total}`);
        const tools = document.createElement('div');
        tools.className = 'local-ivblocks-ed-toolbar';
        const change = (field) => (value) => {
            const list = images();
            if (list[index]) {
                list[index] = {...list[index], [field]: value};
                update({images: list});
            }
        };
        const move = (step, action) => () => {
            const list = images();
            if (index + step < 0 || index + step >= list.length) {
                return;
            }
            focusAfter = {index: index + step, action};
            update({images: moved(list, index, step)});
        };
        const left = iconButton(s.galleryMoveLeft, 'moveLeft', move(-1, 'left'));
        const right = iconButton(s.galleryMoveRight, 'moveRight', move(1, 'right'));
        const drop = iconButton(s.galleryRemove, 'trash', () => {
            const list = images();
            list.splice(index, 1);
            focusAfter = list.length ? {index: Math.min(index, list.length - 1), action: 'remove'} : null;
            update({images: list});
        });
        setDisabled(left, index === 0);
        setDisabled(right, index === total - 1);
        tools.append(left, right, drop);
        const img = document.createElement('img');
        img.src = image.src;
        img.alt = image.alt;
        const alt = textInput(image.alt, '', change('alt'));
        alt.maxLength = ALT_MAX;
        const text = textInput(image.caption, '', change('caption'));
        element.append(tools, img, labelled(s.alt, alt), labelled(s.caption, text));
        return {element, img, alt, caption: text, left, right, drop};
    };

    const refresh = (updated) => {
        const list = imagesOf(updated.attrs.images);
        const key = list.map((image) => image.src).join('\n');
        if (key !== drawn) {
            drawn = key;
            grid.textContent = '';
            items = list.map((image, index) => item(image, index, list.length));
            let offset = 0;
            galleryRows(list.length).forEach((size) => {
                const row = document.createElement('div');
                row.className = 'local-ivblocks-ed-galleryrow';
                items.slice(offset, offset + size).forEach((entry) => row.append(entry.element));
                grid.append(row);
                offset += size;
            });
        } else {
            list.forEach((image, index) => {
                const entry = items[index];
                if (entry.alt.value !== image.alt) {
                    entry.alt.value = image.alt;
                }
                if (entry.caption.value !== image.caption) {
                    entry.caption.value = image.caption;
                }
                entry.img.alt = image.alt;
            });
        }
        if (caption.value !== (updated.attrs.caption || '')) {
            caption.value = updated.attrs.caption || '';
        }
        // A full gallery's add says why it does nothing, as a full accordion's does.
        const full = list.length >= cap;
        setDisabled(add.toggle, full);
        add.toggle.title = full ? ctx.full || '' : '';
        if (focusAfter && items[focusAfter.index]) {
            const entry = items[focusAfter.index];
            const wanted = {left: entry.left, right: entry.right, remove: entry.drop}[focusAfter.action];
            // At an end the button just pressed is unavailable: the other direction takes the focus.
            const other = focusAfter.action === 'left' ? entry.right : entry.left;
            (wanted.getAttribute('aria-disabled') === 'true' ? other : wanted).focus();
        }
        focusAfter = null;
    };
    refresh(node);

    // Files dropped on the card join the gallery; a block of the editor dragged over it is the editor's.
    dom.addEventListener('dragover', (event) => {
        if (carriesFiles(event)) {
            event.preventDefault();
            dom.classList.add('local-ivblocks-ed-dropping');
        }
    });
    dom.addEventListener('dragleave', () => dom.classList.remove('local-ivblocks-ed-dropping'));
    dom.addEventListener('drop', (event) => {
        dom.classList.remove('local-ivblocks-ed-dropping');
        if (!carriesFiles(event)) {
            return;
        }
        event.preventDefault();
        event.stopPropagation();
        addFiles(event.dataTransfer.files);
    });

    return {
        dom,
        update: (updated) => {
            if (updated.type !== node.type) {
                return false;
            }
            refresh(updated);
            return true;
        },
        // The controls and a drop of files are the card's; the rest (a click to select it, the handles' pointer moves)
        // is the editor's.
        stopEvent: (event) => {
            if (event.type === 'mousemove') {
                return false;
            }
            if (event.type.startsWith('drag') || event.type === 'drop') {
                return carriesFiles(event);
            }
            const target = event.target;
            return Boolean(target && target.closest && target.closest('input, button, label, [role="menu"]')
                && dom.contains(target));
        },
        ignoreMutation: () => true,
    };
};
