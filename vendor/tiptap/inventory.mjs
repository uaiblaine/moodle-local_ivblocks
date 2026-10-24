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
 * Lists the npm packages each bundle carries, read from build.mjs's metafiles and package-lock.json: the
 * source of the bundles' entries in thirdpartylibs.xml (`node inventory.mjs xml`) and of the table in
 * docs/VENDOR.md (`node inventory.mjs md`). Run it after build.mjs, and paste both after any upgrade.
 *
 * @package    local_ivblocks
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {readFileSync} from 'node:fs';

const here = new URL('.', import.meta.url).pathname;
const lock = JSON.parse(readFileSync(here + 'package-lock.json', 'utf8')).packages;
const format = process.argv[2] || 'md';

/**
 * The packages whose code is in one bundle, with the bytes each contributes before minification.
 *
 * @param {string} name The bundle's name in build/.
 * @returns {Array} Rows: {pkg, version, license, integrity, repository, bytes}.
 */
const packagesOf = (name) => {
    const meta = JSON.parse(readFileSync(`${here}build/${name}.meta.json`, 'utf8'));
    const bytes = {};
    Object.entries(meta.outputs).forEach(([, output]) => {
        Object.entries(output.inputs).forEach(([path, input]) => {
            const match = path.match(/node_modules\/((?:@[^/]+\/)?[^/]+)\//);
            if (match && input.bytesInOutput > 0) {
                bytes[match[1]] = (bytes[match[1]] || 0) + input.bytesInOutput;
            }
        });
    });
    return Object.keys(bytes).sort().map((pkg) => {
        const entry = lock['node_modules/' + pkg];
        const manifest = JSON.parse(readFileSync(`${here}node_modules/${pkg}/package.json`, 'utf8'));
        const repo = typeof manifest.repository === 'string' ? manifest.repository : (manifest.repository || {}).url || '';
        return {
            pkg,
            version: entry.version,
            license: entry.license || manifest.license,
            integrity: entry.integrity,
            repository: repo.replace(/^git\+/, '').replace(/\.git$/, '').replace(/^git:\/\//, 'https://')
                .replace(/^github:/, 'https://github.com/'),
            bytes: bytes[pkg],
        };
    });
};

for (const bundle of ['tiptap', 'tiptapmarkdown']) {
    const rows = packagesOf(bundle);
    if (format === 'xml') {
        rows.forEach((row) => {
            console.log(`    <library>
        <location>amd/src/libraries/${bundle}.js</location>
        <name>${row.pkg}</name>
        <version>${row.version}</version>
        <license>${row.license}</license>
        <licenseversion></licenseversion>
        <repository>${row.repository}</repository>
    </library>`);
        });
    } else {
        rows.forEach((row) => {
            console.log(`| \`${bundle}.js\` | \`${row.pkg}\` | ${row.version} | ${row.license} | \`${row.integrity}\` |`);
        });
    }
}
