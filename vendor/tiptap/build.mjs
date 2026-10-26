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
 * Builds the two vendored Tiptap bundles into amd/src/libraries/ (or the directory given as the argument):
 *
 * - tiptap.js, from entry.js: one UMD file ending in define(<factory>) with no dependency list;
 * - tiptapmarkdown.js, from entry-markdown.js: define(['local_ivblocks/libraries/tiptap'], <factory>),
 *   loaded on first use, with @tiptap/core taken from the first.
 *
 * MINIFY=1 is the shipped build: core's grunt does not mangle names, so an unminified bundle ships 45 %
 * larger. STUBS=0 bundles yjs as the drag handle asks (stubs/collaboration.js). Each bundle's esbuild
 * metafile goes to build/, which inventory.mjs reads.
 *
 * @package    local_ivblocks
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {build} from 'esbuild';
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';

const here = new URL('.', import.meta.url).pathname;
const outdir = (process.argv[2] || here + '../../amd/src/libraries').replace(/\/$/, '');
const version = JSON.parse(readFileSync(here + 'package.json', 'utf8')).dependencies['@tiptap/core'];
const stubs = process.env.STUBS !== '0' ? {
    '@tiptap/y-tiptap': here + 'stubs/y-tiptap.js',
    '@tiptap/extension-collaboration': here + 'stubs/collaboration.js',
} : {};

// A plain object: esbuild marks its namespace __esModule, and Moodle's babel interop then reads a missing .default.
const bundles = [
    {
        name: 'tiptap',
        entry: 'entry.js',
        global: 'IvblocksTiptap',
        alias: stubs,
        head: `/* Tiptap ${version} (MIT) and ProseMirror (MIT), bundled for local_ivblocks: see thirdpartylibs.xml. */
(function(factory) {
    if (typeof define === 'function' && define.amd) {
        define(factory);
    } else {
        window.IvblocksTiptap = factory();
    }
})(function() {
`,
    },
    {
        name: 'tiptapmarkdown',
        entry: 'entry-markdown.js',
        global: 'IvblocksTiptapMarkdown',
        alias: {'@tiptap/core': here + 'stubs/tiptap-core.cjs'},
        head: `/* @tiptap/markdown ${version} (MIT) and marked (MIT), bundled for local_ivblocks: see thirdpartylibs.xml. */
(function(factory) {
    if (typeof define === 'function' && define.amd) {
        define(['local_ivblocks/libraries/tiptap'], factory);
    } else {
        window.IvblocksTiptapMarkdown = factory(window.IvblocksTiptap);
    }
})(function(__ivblocksTiptap) {
`,
    },
];

// The lazy bundle reads @tiptap/core from the main bundle's `core` object, where a missing name is undefined
// only at run time: check here that entry.js exports every name @tiptap/markdown imports.
const imported = readFileSync(here + 'node_modules/@tiptap/markdown/dist/index.js', 'utf8')
    .match(/import\s*\{([^}]*)\}\s*from\s*"@tiptap\/core"/)[1].split(',').map((name) => name.trim()).filter(Boolean);
const coreObject = readFileSync(here + 'entry.js', 'utf8').match(/export const core = \{([^}]*)\}/)[1]
    .split(',').map((pair) => pair.split(':')[0].trim()).filter(Boolean);
const missing = imported.filter((name) => !coreObject.includes(name));
if (missing.length) {
    throw new Error('entry.js core lacks what @tiptap/markdown imports: ' + missing.join(', '));
}

mkdirSync(here + 'build', {recursive: true});
for (const bundle of bundles) {
    const result = await build({
        entryPoints: [here + bundle.entry],
        bundle: true,
        format: 'iife',
        globalName: bundle.global,
        target: ['es2020'],
        minify: process.env.MINIFY === '1',
        legalComments: 'inline',
        write: false,
        metafile: true,
        alias: bundle.alias,
    });
    const umd = bundle.head + result.outputFiles[0].text + `
return Object.assign({}, ${bundle.global});
});
`;
    const out = `${outdir}/${bundle.name}.js`;
    writeFileSync(out, umd);
    writeFileSync(`${here}build/${bundle.name}.meta.json`, JSON.stringify(result.metafile, null, 1));
    console.log(`${out}: ${Buffer.byteLength(umd)} bytes, ${gzipSync(umd, {level: 9}).length} gzip -9`);
}
