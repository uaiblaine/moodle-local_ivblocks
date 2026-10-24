# Vendored libraries

Every file in `amd/src/libraries/` is the unchanged UMD build of one npm package. Nothing in them is
ours: they are declared in `thirdpartylibs.xml`, so ESLint skips them, and grunt builds each into its
own AMD module in `amd/build/libraries/` (`local_ivblocks/libraries/<name>`).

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

## Rules

- **One package, one file, unchanged.** Moodle's babel plugin names only the first `define()` in a
  file, so packages cannot be concatenated, and an edited copy cannot be checked against the registry.
- **Each build must end in `define(<factory>)` with no dependency list.** `amd/src/fbmain.js` loads
  them lazily and reads the module value through `classOf()`, because Moodle's lazy AMD import hands
  back the factory's return value, not a namespace. Check a new package with
  `grep -o 'define\.amd?define([^)]*)' dist/*.umd.js` before adding it. A build that names itself
  (`marked` calls `define("marked", f)`) is fine: Moodle's babel plugin replaces the name with
  `local_ivblocks/libraries/<name>`. `marked` is not an Editor.js tool: `amd/src/markdown.js` reads its
  `lexer()`, and after an upgrade the conversion checks of `docs/PLAN-markdown.md` run again, because
  the mapping reads its token shapes.
- **The grunt cap in `.github/workflows/ci.yml` equals the number of files here** (13). Core's grunt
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
