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
 * The pictures of the RTF that Word puts on the clipboard beside its HTML.
 *
 * Word's HTML points its images at temporary `file:` URLs a page cannot read; the RTF of the same copy
 * carries the pictures themselves, as hex in `{\pict ...}` groups, in document order. A picture Word
 * stores in a modern format (`\pngblip`, `\jpegblip`, in a `{\*\shppict ...}` group) is repeated in an
 * old one inside `{\nonshppict ...}` for older readers; those repeats are skipped, so the n-th picture
 * here is the n-th `file:` image of the HTML. See docs/PLAN-paste.md, D10.
 *
 * @module     local_ivblocks/paste/rtf
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

/**
 * The type and data of one `{\pict ...}` group.
 *
 * @param {string} group The group's text, braces included.
 * @returns {{type: string|null, hex: string}} type: a browser image type, or null for a format a
 *     browser cannot show (EMF, WMF, ...).
 */
const parsePicture = (group) => {
    let type = null;
    if (/\\pngblip/.test(group)) {
        type = 'image/png';
    } else if (/\\jpegblip/.test(group)) {
        type = 'image/jpeg';
    }
    // Control words first, while a group still ends their numeric parameter: in `\bliptag-255728568{...}89504e47`
    // the parameter would run on into the hex once the group was gone. Then the nested groups ({\*\blipuid ...},
    // {\*\picprop ...}), which are metadata; the hex is the picture group's own text.
    let body = group.slice(1, -1).replace(/\\[a-z]+-?\d* ?/gi, '');
    let previous;
    do {
        previous = body;
        body = body.replace(/\{[^{}]*\}/g, '');
    } while (body !== previous);
    const hex = body.replace(/[^0-9a-f]/gi, '');
    return {type, hex};
};

/**
 * The pictures of an RTF document, in order, without the `\nonshppict` repeats.
 *
 * @param {string} rtf The RTF text.
 * @returns {Object[]} {type, hex} per picture.
 */
export const rtfPictures = (rtf) => {
    const pictures = [];
    const groups = [];
    for (let i = 0; i < rtf.length; i++) {
        const char = rtf[i];
        if (char === '\\') {
            // An escaped brace or backslash is text; skipping the next character also skips it.
            i++;
        } else if (char === '{') {
            const parent = groups[groups.length - 1];
            groups.push({
                start: i,
                repeat: (parent && parent.repeat) || rtf.startsWith('{\\*\\nonshppict', i) || rtf.startsWith('{\\nonshppict', i),
                picture: rtf.startsWith('{\\pict', i),
            });
        } else if (char === '}') {
            const group = groups.pop();
            if (group && group.picture && !group.repeat) {
                pictures.push(parsePicture(rtf.slice(group.start, i + 1)));
            }
        }
    }
    return pictures;
};

/**
 * A picture as a file to upload.
 *
 * @param {Object} picture {type, hex} from rtfPictures(), with a type.
 * @param {string} name The file name, without extension.
 * @returns {File}
 */
export const pictureFile = (picture, name) => {
    const bytes = new Uint8Array(picture.hex.length / 2);
    for (let i = 0; i < bytes.length; i++) {
        bytes[i] = parseInt(picture.hex.substr(i * 2, 2), 16);
    }
    const extension = picture.type === 'image/png' ? 'png' : 'jpg';
    return new File([bytes], `${name}.${extension}`, {type: picture.type});
};
