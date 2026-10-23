# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## Unreleased

### Added

- A Flexbook content type written with Editor.js: paragraph, heading and image blocks, images in
  Moodle's draft area and then in the interaction's file area, rendered on the server. Carried over
  from the `local_iveditorjs` spike (`docs/SPIKE.md`) under the component name `local_ivblocks`.
- The twelve Editor.js packages of v1 (core, header, list, image, quote, delimiter, table, warning,
  embed, marker, inline code, underline) as unchanged UMD builds in `amd/src/libraries/`, with their
  npm integrity and sha256 in `docs/VENDOR.md` and one `thirdpartylibs.xml` entry each.
