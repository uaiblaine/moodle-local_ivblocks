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
 * Writes tests/fixtures/schema.json: the editor's schema (node names and order, content expressions, groups,
 * allowed marks, attributes and their defaults; marks with theirs) as the shipped code builds it.
 *
 * It loads amd/build/editor/schema.min.js and its dependencies from amd/build with a minimal AMD loader, and
 * calls getSchema() on that module's extensions(): what is dumped is what the browser gets, so rebuild
 * amd/build first. The loader resolves `local_ivblocks/*` only and fails on anything else: a module that
 * defines nodes must not import core modules (strings reach the editor as options at mount).
 *
 * Our own nodes (S1, S2) enter the dump by being listed in amd/src/editor/schema.js, nothing here.
 *
 *     node schema.mjs           writes the fixture
 *     node schema.mjs --check   exits 1 when the fixture differs from the build
 *
 * @package    local_ivblocks
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {readFileSync, writeFileSync} from 'node:fs';

const root = new URL('../../', import.meta.url).pathname;
const fixture = root + 'tests/fixtures/schema.json';
const modules = {};

/**
 * Loads one module of this plugin from amd/build, its dependencies first.
 *
 * @param {string} name The AMD name, local_ivblocks/<path>.
 * @returns {*} The module's value.
 */
const load = (name) => {
    if (name in modules) {
        return modules[name];
    }
    if (!name.startsWith('local_ivblocks/')) {
        throw new Error(`${name}: only local_ivblocks modules load outside the browser`);
    }
    const file = `${root}amd/build/${name.slice('local_ivblocks/'.length)}.min.js`;
    let value;
    const define = (...args) => {
        const factory = args.pop();
        const deps = Array.isArray(args[args.length - 1]) ? args.pop() : [];
        const exported = {};
        const result = typeof factory === 'function'
            ? factory(...deps.map((dep) => (dep === 'exports' ? exported : load(dep))))
            : factory;
        value = result === undefined ? exported : result;
    };
    define.amd = {};
    new Function('define', readFileSync(file, 'utf8'))(define);
    modules[name] = value;
    return value;
};

/**
 * A spec's attributes as {name: {default}}, sorted by name.
 *
 * @param {object} attrs The attrs of a node or mark spec.
 * @returns {object} The attributes.
 */
const attributes = (attrs) => Object.fromEntries(Object.keys(attrs || {}).sort().map((key) => {
    const spec = attrs[key];
    return [key, 'default' in spec ? {default: spec.default === undefined ? null : spec.default} : {}];
}));

/**
 * The fields of a spec that shape documents, those that are set.
 *
 * @param {object} spec A node or mark spec.
 * @param {Array} keys The fields to keep.
 * @returns {object} The fields, then the attributes.
 */
const pick = (spec, keys) => {
    const out = {};
    keys.filter((key) => spec[key] !== undefined).forEach((key) => {
        out[key] = spec[key];
    });
    out.attrs = attributes(spec.attrs);
    return out;
};

const tiptap = load('local_ivblocks/libraries/tiptap');
const schema = tiptap.getSchema(load('local_ivblocks/editor/schema').extensions());
const dump = {
    generator: 'vendor/tiptap/schema.mjs, from amd/build/editor/schema.min.js',
    topNode: schema.topNodeType.name,
    // In schema order: the first block node is the default one, and mark order is nesting order.
    nodes: Object.fromEntries(Object.values(schema.nodes).map((type) => [type.name, pick(type.spec,
        ['content', 'group', 'inline', 'atom', 'marks', 'defining', 'isolating', 'code', 'whitespace', 'tableRole'])])),
    marks: Object.fromEntries(Object.values(schema.marks).map((type) => [type.name, pick(type.spec,
        ['inclusive', 'excludes', 'group', 'spanning', 'code'])])),
};
const json = JSON.stringify(dump, null, 2) + '\n';

if (process.argv.includes('--check')) {
    let current = '';
    try {
        current = readFileSync(fixture, 'utf8');
    } catch (e) {
        current = '';
    }
    if (current !== json) {
        console.error('tests/fixtures/schema.json is not the schema of amd/build: run node schema.mjs');
        process.exit(1);
    }
    console.log('tests/fixtures/schema.json matches amd/build');
} else {
    writeFileSync(fixture, json);
    console.log(`tests/fixtures/schema.json: ${Object.keys(dump.nodes).length} nodes, ${Object.keys(dump.marks).length} marks`);
}
