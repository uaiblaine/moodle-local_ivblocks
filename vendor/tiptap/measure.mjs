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
 * What each feature of the main bundle costs: entry.js built minus one export group at a time, minified
 * and gzipped. A measurement aid for deciding what to bundle, not part of the build.
 *
 * @package    local_ivblocks
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {build} from 'esbuild';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';

const here = new URL('.', import.meta.url).pathname;
const entry = readFileSync(here + 'entry.js', 'utf8');
const variants = {
    'all': [],
    'no drag handle': ['@tiptap/extension-drag-handle'],
    'no table': ['@tiptap/extension-table'],
    'no menus (suggestion, bubble, floating)': ['@tiptap/suggestion', '@tiptap/extension-bubble-menu',
        '@tiptap/extension-floating-menu'],
    'no details': ['@tiptap/extension-details'],
    'core only (no drag, table, file handler, menus, details)': ['@tiptap/extension-drag-handle',
        '@tiptap/extension-table', '@tiptap/extension-file-handler', '@tiptap/suggestion',
        '@tiptap/extension-bubble-menu', '@tiptap/extension-floating-menu', '@tiptap/extension-details'],
};
for (const [name, drop] of Object.entries(variants)) {
    const contents = entry.split('\n').filter((line) => !drop.some((pkg) => line.includes(`'${pkg}'`))).join('\n');
    const result = await build({
        stdin: {contents, resolveDir: here, loader: 'js'},
        bundle: true,
        format: 'iife',
        globalName: 'X',
        minify: true,
        write: false,
        target: ['es2020'],
        alias: {
            '@tiptap/y-tiptap': here + 'stubs/y-tiptap.js',
            '@tiptap/extension-collaboration': here + 'stubs/collaboration.js',
        },
    });
    const code = result.outputFiles[0].contents;
    console.log(`${name}: ${code.length} min, ${gzipSync(code, {level: 9}).length} gz`);
}
