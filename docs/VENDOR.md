# Vendored libraries

`amd/src/libraries/` holds two kinds of vendored file, both declared in `thirdpartylibs.xml`, so ESLint
skips them, and each built by grunt into its own AMD module in `amd/build/libraries/`
(`local_ivblocks/libraries/<name>`):

- the Editor.js files and `marked.js` (13), each the unchanged UMD build of one npm package
  ("The files" below). They go at stage S6 of `docs/PLAN-v3.md`, with their rows here, their
  `thirdpartylibs.xml` entries and one unit of the grunt cap each;
- `tiptap.js` and `tiptapmarkdown.js`, our build of exact-pinned npm packages from `vendor/tiptap/`
  ("The Tiptap bundles" below): one lockfile, one build script, reproducible.

## The files

The npm integrity is the registry's sha512 of the published tarball, checked by `npm pack`; the sha256
is of the file as copied here, so `shasum -a 256 amd/src/libraries/*.js` proves nothing was edited.

| File | Package | Version | Licence | Taken from | npm integrity | sha256 of the file |
|---|---|---|---|---|---|---|
| `editorjs.js` | `@editorjs/editorjs` | 2.31.7 | Apache-2.0 | `dist/editorjs.umd.js` | `sha512-te4wI1heK3B8s0pz1asyRPEmOglfkb9ex5nvvCN5OUVDLSnohTszI+yyLI73qOIuUWxenIvJYkOuGHzh/a47Hw==` | `2eb726ea7fd85055be6c9b236b1276631867dab8c55bf16459ea2595d9be47db` |
| `header.js` | `@editorjs/header` | 2.8.9 | MIT | `dist/header.umd.js` | `sha512-eBL9/PLDKiE9ADZycmgps3PLz9Lw8w6rPFXr0mfHuhHQI/ynP/q1vLpyruBrRCflTLD2Dlj5nYPoJjL5mP/MFw==` | `4a41c871c64dee885fe3eedd26654a759aac772cc974e4e9cded8cc944a35c57` |
| `list.js` | `@editorjs/list` | 2.0.9 | MIT | `dist/editorjs-list.umd.js` | `sha512-rUTgDSt5wygD3Dp24bNyp6vvye/Xf4UWju0ZuvWeP13Z4cu2z1Jb5JFSTEhCou72XUGuf4xVhtsd8cm/bwUS1g==` | `debc67131a021fc794652fabe1cab901eec73abfdc8859be51d612a3e709886e` |
| `image.js` | `@editorjs/image` | 2.10.3 | MIT | `dist/image.umd.js` | `sha512-ekCsGICZOIdghF/U2T34H7CItqaWAoJDXbkRD+x8l/LIo/7Ozf7KovYm21qz+CluArgV4RurVFHqwlz+O0vfJA==` | `9949d167637d945c5e18583528e3783c0e30716990d217f1ef46f0c08fc6e214` |
| `quote.js` | `@editorjs/quote` | 2.7.6 | MIT | `dist/quote.umd.js` | `sha512-D01KUMSDj2r+6Z+xjDkQqI+y6URpeHCvj0+P4pah+GtkG040lWjFb2H4pgHFXuol2cbfyAoraYSw85fuPheCvw==` | `5148cdbf4318d30da8b1756b004e899773761755e143ab986fffc848328f41ee` |
| `delimiter.js` | `@editorjs/delimiter` | 1.4.2 | MIT | `dist/delimiter.umd.js` | `sha512-S8q2LpeYdYkVShLp7K8c4HLthDHBevLw+sT+iO0+SH0oMvFmld9SUon3DFzMQ2gG07EOdZGRZ958+sVxyvFjZw==` | `89db0b30a837bc06a9fd0b800793c207b9e84cf89a88763225b5989f4da1036e` |
| `table.js` | `@editorjs/table` | 2.4.6 | MIT | `dist/table.umd.js` | `sha512-2dtum3RGqyXHX9OoMsmz92piSrzwy+QWnpN/Kt5n0oVHFfpeJwd25xLzwPVjwMlvUYrun1VPrKio5/63SLGbuQ==` | `e2884f2ba86cbe45a979f18c5d0ddf96ab92d9f8243808ad6ba107210e250846` |
| `warning.js` | `@editorjs/warning` | 1.4.1 | MIT | `dist/warning.umd.js` | `sha512-7A+irJ6gIh6li4DC7qw/NiWCThlBgtoPUeeIVdldVjoATAu+a1GjS+w/5L24ReacgQJNPVQPPCoMaS1nB83agw==` | `90ce52426cd97d0ddf8cb6dfdc01c787d1ab0d2b0fa1fab65cd102f5bce1d37e` |
| `embed.js` | `@editorjs/embed` | 2.8.0 | MIT | `dist/embed.umd.js` | `sha512-GkgL07M1GmRXq+vtYPkP9RLoij19mIMeyr5GrNo/0Km2XHmvDz2h6KHsDbiHXbq/5hZ5UgWi86kr+/aK165OBg==` | `b5c09c7c86c413955206a01a5b1dcb27fc1e5fed1c1c8594487bb26df7121f5f` |
| `marker.js` | `@editorjs/marker` | 1.4.0 | MIT | `dist/marker.umd.js` | `sha512-5ipEXfL44jTTRzgNp/p/YjMO7jT08S5z4V8qA3FFJTfdhKgQyM3mvP1zpdYKw47ZZpVWMCncvk5Nto3BxihEtg==` | `2e00d5c67aa28122f24aecb1c5baf68b9f363fbcd8edb606ea00e0ad64459c39` |
| `inlinecode.js` | `@editorjs/inline-code` | 1.5.2 | MIT | `dist/inline-code.umd.js` | `sha512-IpEvwMTP3q89T/6vTi3ACoSMOcTdywtMsci1w19+Z/lxQn/NVuVah++ro93wQ/1ZVTyCr+TPUCchxwzY1/xaMg==` | `495eeb674d0848fd07810bd2335fa08c569ee05739bb15756d5774e433e32cd0` |
| `underline.js` | `@editorjs/underline` | 1.2.1 | MIT | `dist/underline.umd.js` | `sha512-LjJ01ia6Pj0Z/elifycp9+T1bQs0eXNnIcEYKOlk0sGHLy88DPcBOh9oz1i+uWarZ4AjGsvSMaptpWe+yQNsjQ==` | `a77f64bedd8eaee8f9f601ea59300c62bf416e118d7e791200b31957d4a9c4a0` |
| `marked.js` | `marked` | 18.1.1 | MIT | `lib/marked.umd.js` | `sha512-zEGgrtUG8crk+TrMacJSVABU4DYDDkS8uqgU3ohrn/2fW9C2AEfUrO3m6IhpIpQpl7YcVpiXXC9cSMWDANT3dg==` | `b82b9334406d8bdd16b6236c08de1cb65b2a859873ca9503d9cc0b292ca3c12a` |

## The Tiptap bundles

`vendor/tiptap/` is the recipe, tracked in git and export-ignored, so the release zip carries only its
output. `node_modules/` and `build/` (esbuild's metafiles) are not tracked.

| File | What it is |
|---|---|
| `package.json`, `package-lock.json` | Every package at an exact version; the lockfile carries the integrity of each tarball |
| `entry.js` | What `amd/src/libraries/tiptap.js` exports, as one plain object |
| `entry-markdown.js` | What `amd/src/libraries/tiptapmarkdown.js` exports: `Markdown`, `MarkdownManager` |
| `build.mjs` | esbuild, minified, each bundle wrapped in a UMD head ending in `define(...)` |
| `stubs/` | `collaboration.js` and `y-tiptap.js` stand in for the collaboration packages the drag handle imports statically (yjs would add 39 KB gzipped); `tiptap-core.cjs` gives the Markdown bundle the main bundle's `@tiptap/core` |
| `inventory.mjs` | The packages in each bundle, from the metafiles and the lockfile: `xml` prints the `thirdpartylibs.xml` entries, `md` the table below |
| `schema.mjs` | Writes `tests/fixtures/schema.json` from `amd/build` ("The schema dump") |
| `measure.mjs` | The cost of each feature of the main bundle; an aid, not part of the build |

| Bundle | AMD module | esbuild, minified | gzip -9 | after core's grunt (`amd/build`) | gzip -9 |
|---|---|---|---|---|---|
| `tiptap.js` | `local_ivblocks/libraries/tiptap` | 531,801 | 167,769 | 547,064 | 169,946 |
| `tiptapmarkdown.js` | `local_ivblocks/libraries/tiptapmarkdown`, which requires the first | 65,717 | 20,710 | 71,213 | 21,464 |

sha256 of the files as built: `tiptap.js` `598c669b78f3e3ab03dc1ebcb297a27c087f36970e854f03c0ba6aeedeb76292`,
`tiptapmarkdown.js` `01988af4c012b8c9a2b94d9e54610de0263c506630530a33b94dcef15d635dde`. A clean `npm ci` and
the build below reproduce both byte for byte.

### Build

There is no Node on the host; everything runs in `node:22-bookworm`. From the plugin root:

```sh
cd vendor/tiptap
docker run --rm -v "$PWD:/w" -v "$PWD/../../amd:/amd" -w /w node:22-bookworm \
    sh -c 'npm ci && MINIFY=1 node build.mjs /amd/src/libraries && node inventory.mjs md && node inventory.mjs xml'
cd ../..
shasum -a 256 amd/src/libraries/tiptap*.js
```

Then `amd/build`, with core's grunt (`mdl grunt` builds only the mounted checkout). Grunt's `ignorefiles`
task rewrites `phpcs.xml`, `.eslintignore` and `.stylelintignore` at the core root, so those three are bound
to throwaway copies and the core checkout is mounted read-only:

```sh
T=$(mktemp -d); C=~/dev/moodle-502
cp $C/phpcs.xml $C/.eslintignore $C/.stylelintignore $T/
docker run --rm -v $C:/app:ro -v $T/phpcs.xml:/app/phpcs.xml -v $T/.eslintignore:/app/.eslintignore \
    -v $T/.stylelintignore:/app/.stylelintignore -v "$PWD:/app/public/local/ivblocks" -w /app \
    node:22-bookworm npx grunt amd --root=public/local/ivblocks --max-lint-warnings=15
```

On 4.5 the plugin path is `local/ivblocks` (no `public/`). Core's grunt of 4.5, 5.2 and 5.3 writes the same
`amd/build`, byte for byte; each reports 15 warnings, every one "File ignored", and no error.

To add or upgrade a package: change `package.json` (an exact version), run `npm install --save-exact` in the
same container to update the lockfile, add the export to `entry.js`, build, and paste `inventory.mjs`'s
output over the bundle's entries in `thirdpartylibs.xml` and over the table below, all in one commit with
`amd/build`. After a Tiptap upgrade, run `schema.mjs` and look at the fixture's diff: it is the schema change.

### Facts the build depends on

- **Vendored minified.** Core's grunt does not mangle names, so an unminified bundle ships 45 % larger.
- **The factory returns a plain object** (`Object.assign({}, ...)`): esbuild marks its namespace
  `__esModule`, and Moodle's babel interop then reads a missing `.default`.
- **Markdown loads on first use.** `tiptapmarkdown.js` is `define(['local_ivblocks/libraries/tiptap'],
  factory)`, and its `@tiptap/core` is the main bundle's `core` object, a named list in `entry.js` of what
  `@tiptap/markdown` imports (`export * as core` costs 6 KB gzipped). `build.mjs` fails when the package
  imports a name the list lacks, because a missing one would be undefined only at run time. Bundled
  inline instead, Markdown adds 20 KB gzipped to every editor open.
- **An editor cannot gain an extension once created.** A lazy caller parses with
  `new MarkdownManager({extensions: editor.extensionManager.baseExtensions}).parse(text)` and inserts the
  JSON; an editor created after the load may list `Markdown` itself.
- **`Details` is in the bundle but not in the schema** (about 4 KB gzipped): the accordion and the reveal
  are our own nodes. It can leave the bundle once S3 settles the menus.

### The schema dump

`amd/src/editor/schema.js` returns the schema-bearing extensions as the editor mounts them. `schema.mjs`
loads it and the bundle from `amd/build` with a small AMD loader and writes what `getSchema()` builds (node
names in schema order, content expressions, groups, marks, attributes with their defaults) to
`tests/fixtures/schema.json`; `node schema.mjs --check` exits 1 when the fixture is stale. PHPUnit compares
the fixture with the server's allow-list from S1. Our own nodes enter the dump by being listed in
`schema.js` (its `ownNodes()`); the loader resolves only `local_ivblocks/*` modules, so a module that
defines nodes takes its strings as options instead of importing `core/str`.

```sh
docker run --rm -v "$PWD:/p" -w /p/vendor/tiptap node:22-bookworm node schema.mjs
```

### The packages

What each bundle carries, from `inventory.mjs md`: the npm integrity is the lockfile's, the registry's
sha512 of the tarball, which `npm ci` checks. All are under the bundle's location in `thirdpartylibs.xml`.

| Bundle | Package | Version | Licence | npm integrity |
|---|---|---|---|---|
| `tiptap.js` | `@floating-ui/core` | 1.8.0 | MIT | `sha512-0CIZ5itps/8x7BG8dEIhs53BvCUH2PCoogtakwRTut+Arm58sJooJ0AuZhLw2HJYIR5cMLNPBSS728sPho2khQ==` |
| `tiptap.js` | `@floating-ui/dom` | 1.8.0 | MIT | `sha512-yXSrzeHZBTZadLOlfyhCkJHNeLJnHRnRInwdZ40L7ZiaAtrBwoYlsDrX3v5zB1Utk7CLfzcOVnVVWoXEky7Ceg==` |
| `tiptap.js` | `@floating-ui/utils` | 0.2.12 | MIT | `sha512-HpCo8tmWzLVad5s2d19EhAz5zqrrQ6s69qd6moPMQvkOuSwDT1YgRfWSVuc4ennqrgv3OHppiOGMQ7oC13yIww==` |
| `tiptap.js` | `@tiptap/core` | 3.32.0 | MIT | `sha512-Ghh2h02GKSqzytQGcLV4espYOG4EHxjj0MsrUB2Vnr47xmlZYRf6r7k2J09H+JpBdaGrWwrTkyBEi5i3c3yy2Q==` |
| `tiptap.js` | `@tiptap/extension-blockquote` | 3.32.0 | MIT | `sha512-wmuthEdlYVArNoUbqFPH35giutBABFu7fqEB0lTD1k0UXJUs4dFvcbRyGWWgnHFZgP3TT4u8e+xiayYw0eQ0NQ==` |
| `tiptap.js` | `@tiptap/extension-bold` | 3.32.0 | MIT | `sha512-SQYewnYDoIBN+8oH53IDcD8p+Pz+Jnyq3hrxjy/FAo5ctc+96d3ZLdqc9gzLVSqFFo/SUINv2FVGoq9PvU7yqw==` |
| `tiptap.js` | `@tiptap/extension-bubble-menu` | 3.32.0 | MIT | `sha512-X3ll8i9Z8QNvt7+tcqlwopJG+68ugO13Av0Ox4Ico+jXcTnFdDuKQJBSI9sLuMR5vTQOeTHhKYXhjF88aahMSA==` |
| `tiptap.js` | `@tiptap/extension-code` | 3.32.0 | MIT | `sha512-I+aEVl0dTmkfnU6HzBGEefb9U7ja2MkucwBBwrmoMwU+uIKpC4xw8NcHC9X6sjAcom3Pxs2HX+8WEo4Vp13R/Q==` |
| `tiptap.js` | `@tiptap/extension-code-block` | 3.32.0 | MIT | `sha512-9NZW/yXP9j9XKr+hRS5m58xiyZI+tQo1PJ7eLHXjGNFWaF601NG/h6741mbKh5uCY51XsbyqG+7que+RavngPA==` |
| `tiptap.js` | `@tiptap/extension-details` | 3.32.0 | MIT | `sha512-U9ZvyPr5S+xklYYAyfHNfFf0EmvFyPZ0ue3z2GYMK355lgdqA7/oXBgl7i75Wc2x90UwL2pHGNF8GYxARTtDjA==` |
| `tiptap.js` | `@tiptap/extension-document` | 3.32.0 | MIT | `sha512-GugeKE6AnZDluRXJUNBuX43TPcaJxy5wck6vT2J4a0/EnKStJ43suSZZf1IPfb1ij9EL9bYvAwg9DOcrvdEzTQ==` |
| `tiptap.js` | `@tiptap/extension-drag-handle` | 3.32.0 | MIT | `sha512-yV6rTZlkS6Fjd6gXzd3zXxMvq82Nu7+DqdmyRtuaSKiRepvJPZvLijfS5ZgN6cjj75mrWCM+cgRODYVCDh11mA==` |
| `tiptap.js` | `@tiptap/extension-file-handler` | 3.32.0 | MIT | `sha512-qjXCPOWfUPedHHVzDBfSP0uOOsevTI5KWjqdHNLJDkUl8O7ADMHDpoUZESxQSmInfyaQCTkKbYVz+qCS49D9fA==` |
| `tiptap.js` | `@tiptap/extension-floating-menu` | 3.32.0 | MIT | `sha512-AzKCWceL+4Q1pTc8Whw1kPqN/aYGPQ70/jXPsblWl501t/pXi6Kz0Pi/NggKkuu73VGjykh68YYf/dcOJ/mPZQ==` |
| `tiptap.js` | `@tiptap/extension-hard-break` | 3.32.0 | MIT | `sha512-IKUYvK+bO2hGrDWhhTVg0CSh9C2belWg9GyLzvpyd3SZyQ9EgdccLfoytNjOBKbAE/TQ4Oo3kSP+XF6RsUIKPA==` |
| `tiptap.js` | `@tiptap/extension-heading` | 3.32.0 | MIT | `sha512-XRiZxZuhfjvbgwCvoBHj04gOsPANEXxxRwrFCQVuFi5yeTHYIzMEioc81j6iAH9pV7aQeJCwLxuh6VHNz3dXEQ==` |
| `tiptap.js` | `@tiptap/extension-highlight` | 3.32.0 | MIT | `sha512-6q75QUC3iT7+TlMLhBSJASlpyO/f+Y22tB68hcdbg5hFW8fl8zv8np/oRzxoeAnis+4FZw9D5WfhOdwu1C+MWw==` |
| `tiptap.js` | `@tiptap/extension-horizontal-rule` | 3.32.0 | MIT | `sha512-Iry7ynsG4xgcxnH1cm+uXJnEtUzoop4sGA10NUN9I+08TOjhj/GrDiRKMQHKAiVI/R7t2MVav1MJlxFf2FdzGw==` |
| `tiptap.js` | `@tiptap/extension-image` | 3.32.0 | MIT | `sha512-nv/YlOMwFUp2ItffQbHb14yAJjrn9sdxKl0WK5rH8PPiNoXVkvasieoBLNTHan9gjhrSp7LjVG2ZsMoSe/I7gg==` |
| `tiptap.js` | `@tiptap/extension-italic` | 3.32.0 | MIT | `sha512-KB/i1xoHilbBGcQ+UotDWhi60KpdCde3RzRIpl2na0Yol4z4Fe2IRWg8ljIrlsssDRwel/fsHJbG7a13EP8oKA==` |
| `tiptap.js` | `@tiptap/extension-link` | 3.32.0 | MIT | `sha512-DRdQSgWPSEjrDg5EDBB5yxRygHtUVLhceVGzAsTz8RziiFyvcwAvzBHCO9hd9jutjCXQ2DLIuZB8P+aHhFWnpg==` |
| `tiptap.js` | `@tiptap/extension-list` | 3.32.0 | MIT | `sha512-QdzS5nFz9agAQhBgIuQluobWib39W2cMKx1XB6tYSue7bHMJdgPFP0EnGfFajaeVX42CG6RXtQWrNfyQGKhBvg==` |
| `tiptap.js` | `@tiptap/extension-node-range` | 3.32.0 | MIT | `sha512-Btwa7aciucAJkOoX8Fig3g6p7zdbg6PPtplRW/idVcWdYqKgEQgTyMV1M91GN6yksxt6bU2YBmC4FgEqTMyGuw==` |
| `tiptap.js` | `@tiptap/extension-paragraph` | 3.32.0 | MIT | `sha512-afKLMc7fWMkkar9H5FilizStSbhFzUoCzdwwdZf6DDsn3LUt8tJlFHACK78cAyx/TzMJBo0N8/8T1u9bL+N67Q==` |
| `tiptap.js` | `@tiptap/extension-strike` | 3.32.0 | MIT | `sha512-J9Vw6wmh/wV6SxSsN9RhurvAGcXSY5J3p4EQrROD5PARBl0VOnDFi7/UVoz1RkSdqOKPgAiqDZpaLRgtdBO9Rg==` |
| `tiptap.js` | `@tiptap/extension-subscript` | 3.32.0 | MIT | `sha512-f1NeIyTB3AkQTyC9xM8QVFDPsGekwJqHhcMfd5TW/sDv6BV39yT2zAjRjEICAEx298cJt8AnNflxvFs5A3mTfQ==` |
| `tiptap.js` | `@tiptap/extension-superscript` | 3.32.0 | MIT | `sha512-4Xv6yTVEnn9rPa6eZ18q4wqw/pGTkw3aNI5aaCrder8XH5uuO5HfL42CPhRKWWFaer/WPwEL1lkUlskgbx+lLg==` |
| `tiptap.js` | `@tiptap/extension-table` | 3.32.0 | MIT | `sha512-uOqCzWzxXvMccapZo+1CDxp3JGegxqNl11Lj8XiiWLxwmg81B/bKwMJW7+YlIdffgGNYJETk5YwL8T0IVBD2QQ==` |
| `tiptap.js` | `@tiptap/extension-text` | 3.32.0 | MIT | `sha512-sF0jIK67IHdZMnzv2mz5vPTyK7R0ui6/YZgFg+/bLnFCNmweVAoYcHZLlC7ISRnwu0mqJr+epNtzJepY1ZDCjg==` |
| `tiptap.js` | `@tiptap/extension-text-align` | 3.32.0 | MIT | `sha512-DdV/V86ds9VtQ1MkbovgI28xwSvOW03I8SexsaKljGqSN/HovBXEjlefSnbK4tlWmQLJPH9eNsxRcpHJMftYCA==` |
| `tiptap.js` | `@tiptap/extension-underline` | 3.32.0 | MIT | `sha512-rMLdd4vg6sed/JnaXnaupLbCtYiWikTnQ8qir9ItKOXwf1Ui9P1Y4G0bYU4+gcnMsFzaSGtrOhMqG4/c66AogQ==` |
| `tiptap.js` | `@tiptap/extensions` | 3.32.0 | MIT | `sha512-qO+ndNvlOjzU2MWCtQHoRg1tIortCXLvqPjDx58F1pUYFNCOVZegXi+jqLGDODUA31er+TVz66umzRbbN1bO1Q==` |
| `tiptap.js` | `@tiptap/starter-kit` | 3.32.0 | MIT | `sha512-aPYxaevci4PgMrTLsg+baiqI7M1ICd4V9H+zTTdrqs8OUZIbAvj/pNDuHU8uWZyKMu3Dh72t2D6ZdqRu/6aSWw==` |
| `tiptap.js` | `@tiptap/suggestion` | 3.32.0 | MIT | `sha512-5PbouU06zaZ7n4uyYzeNN/jBFVmGsHZ6c56MvN7M33echERAhu1L1X71Up0U6GK/pJfyugX7WbluBehJDPQeSQ==` |
| `tiptap.js` | `linkifyjs` | 4.4.0 | MIT | `sha512-InTexvtbai+2c+dEVGcc6O6P2DMVIiwD9a/i4zFroazOIYLOS6FSVmAJ7kFeumnCMx6/gQqNAkbUvgMubV4+MA==` |
| `tiptap.js` | `orderedmap` | 2.1.1 | MIT | `sha512-TvAWxi0nDe1j/rtMcWcIj94+Ffe6n7zhow33h40SKxmsmozs6dz/e+EajymfoFcHd7sxNn8yHM8839uixMOV6g==` |
| `tiptap.js` | `prosemirror-commands` | 1.7.2 | MIT | `sha512-q6Q6szxqdu9Xd6EcdKsqXghu5nQdZTpB4Q9yd04WRc7/jt763e/rT60Owh0L1GYY+T46o5rD+9lEN36dZS43tw==` |
| `tiptap.js` | `prosemirror-dropcursor` | 1.8.4 | MIT | `sha512-VmKxhcA6a+h5oPSYmfF1ZNeQqPbyYaIxqZsKqeYCyTlPtrjUgNaHL3P8vVaO19oqAV0zuaM/axkowZHrB1P3Tg==` |
| `tiptap.js` | `prosemirror-gapcursor` | 1.4.1 | MIT | `sha512-pMdYaEnjNMSwl11yjEGtgTmLkR08m/Vl+Jj443167p9eB3HVQKhYCc4gmHVDsLPODfZfjr/MmirsdyZziXbQKw==` |
| `tiptap.js` | `prosemirror-history` | 1.5.1 | MIT | `sha512-onlwnqKvgtFg6srZOmDOAhlAy1FIHQpOExORybX0S+DvJepE5tPALrB9iGet/2sqqqrelSnB10OoiOJqAvu2DA==` |
| `tiptap.js` | `prosemirror-keymap` | 1.2.3 | MIT | `sha512-4HucRlpiLd1IPQQXNqeo81BGtkY8Ai5smHhKW9jjPKRc2wQIxksg7Hl1tTI2IfT2B/LgX6bfYvXxEpJl7aKYKw==` |
| `tiptap.js` | `prosemirror-model` | 1.25.12 | MIT | `sha512-Ue2gTmXMa7EhpLNhC7J+h4+ykD8ha12K6rrZFFKKJHBForfIStw5gJ6Zrf1mqqAa9NmpmEB4wp9bKmA4eUVjWg==` |
| `tiptap.js` | `prosemirror-schema-list` | 1.5.1 | MIT | `sha512-927lFx/uwyQaGwJxLWCZRkjXG0p48KpMj6ueoYiu4JX05GGuGcgzAy62dfiV8eFZftgyBUvLx76RsMe20fJl+Q==` |
| `tiptap.js` | `prosemirror-state` | 1.4.4 | MIT | `sha512-6jiYHH2CIGbCfnxdHbXZ12gySFY/fz/ulZE333G6bPqIZ4F+TXo9ifiR86nAHpWnfoNjOb3o5ESi7J8Uz1jXHw==` |
| `tiptap.js` | `prosemirror-tables` | 1.8.5 | MIT | `sha512-V/0cDCsHKHe/tfWkeCmthNUcEp1IVO3p6vwN8XtwE9PZQLAZJigbw3QoraAdfJPir4NKJtNvOB8oYGKRl+t0Dw==` |
| `tiptap.js` | `prosemirror-transform` | 1.12.4 | MIT | `sha512-2/WuPum3pn+O/Vi2vzpi8210ICUe2kIPXdLYjQ09Pv5DtT5bcKWMJhAKPBwvpPjpp5iOYUVwVEr0gOM1BY1Mgw==` |
| `tiptap.js` | `prosemirror-view` | 1.42.7 | MIT | `sha512-aTIAUN4zdD+VS7gsv9Po9Sty81B6yl6D3HggCosry9DLYTmVo4omjcqICDIOPnPJmskRUsqLInxBjaH7I+BQ4Q==` |
| `tiptap.js` | `rope-sequence` | 1.3.4 | MIT | `sha512-UT5EDe2cu2E/6O4igUr5PSFs23nvvukicWHx6GnOPlHAiiYbzNuCRQCuiUdHJQcqKalLKlrYJnjY0ySGsXNQXQ==` |
| `tiptap.js` | `w3c-keyname` | 2.2.8 | MIT | `sha512-dpojBhNsCNN7T82Tm7k26A6G9ML3NkhDsnw9n/eoxSRlVBB4CEtIQ/KTCLI2Fwf3ataSXRhYFkQi3SlnFwPvPQ==` |
| `tiptapmarkdown.js` | `@tiptap/markdown` | 3.32.0 | MIT | `sha512-y+pGAu4QMkXBMxhBoLvc6FWucQ1EWIoPi+Ajf4rAh5OlZtSV3CjBwyK6/xTwO7mvQxtoUf7DD23CzSaj5nCTBA==` |
| `tiptapmarkdown.js` | `marked` | 17.0.6 | MIT | `sha512-gB0gkNafnonOw0obSTEGZTT86IuhILt2Wfx0mWH/1Au83kybTayroZ/V6nS25mN7u8ASy+5fMhgB3XPNrOZdmA==` |

## Rules

- **One package, one file, unchanged** (the Editor.js files and `marked.js`). Moodle's babel plugin names only the first `define()` in a
  file, so packages cannot be concatenated, and an edited copy cannot be checked against the registry.
- **Each build must end in `define(<factory>)` with no dependency list** (`tiptapmarkdown.js` is the one
  exception, below). `amd/src/fbmain.js` loads
  them lazily and reads the module value through `classOf()`, because Moodle's lazy AMD import hands
  back the factory's return value, not a namespace. Check a new package with
  `grep -o 'define\.amd?define([^)]*)' dist/*.umd.js` before adding it. A build that names itself
  (`marked` calls `define("marked", f)`) is fine: Moodle's babel plugin replaces the name with
  `local_ivblocks/libraries/<name>`. `marked` is not an Editor.js tool: `amd/src/markdown.js` reads its
  `lexer()`, and after an upgrade the conversion checks of `docs/PLAN-markdown.md` run again, because
  the mapping reads its token shapes.
- **The grunt cap in `.github/workflows/ci.yml` equals the number of files here** (15: the 13 above and
  the two Tiptap bundles). Core's grunt
  passes every `amd/src` file to ESLint by name, and ESLint answers "File ignored because of a
  matching ignore pattern" once per vendored file; `mdl ci` reads the same cap. Adding or removing a
  library changes the cap in the same commit. `mdl grunt` on a stack runs ESLint quiet and shows none
  of these warnings, so only `mdl ci --only grunt` checks the cap.
- **A package upgrade is one commit** touching the file, its row above, its `thirdpartylibs.xml` entry
  and `amd/build`.

## Recipe

```sh
mkdir -p /tmp/ivblocks-vendor && cd /tmp/ivblocks-vendor
npm pack --json @editorjs/editorjs@2.31.7 @editorjs/header@2.8.9 @editorjs/list@2.0.9 @editorjs/image@2.10.3 @editorjs/quote@2.7.6 @editorjs/delimiter@1.4.2 @editorjs/table@2.4.6 @editorjs/warning@1.4.1 @editorjs/embed@2.8.0 @editorjs/marker@1.4.0 @editorjs/inline-code@1.5.2 @editorjs/underline@1.2.1 marked@18.1.1 > pack.json
for f in *.tgz; do mkdir -p "${f%.tgz}" && tar -xzf "$f" -C "${f%.tgz}"; done
# Copy each package/dist/*.umd.js (marked: package/lib/marked.umd.js) to amd/src/libraries/<name>.js, then:
shasum -a 256 ~/dev/moodle-local_ivblocks/amd/src/libraries/*.js
mdl grunt <stack> local/ivblocks
```

`npm pack` refuses a tarball whose integrity does not match the registry, so the integrity column is
what was verified, and `pack.json` carries the same values to compare.

## After an upgrade, check the editor strings

Editor.js translates by its **English source strings**, not ids. A new version can add or reword one,
and the editor then shows that string in English without any error. Before committing an upgrade,
grep the new build for each source string the plugin's dictionary lists (`classes/local/editor_strings.php`,
from stage S4 of `docs/PLAN-v1.md`) and look for new ones in the package's changelog.
