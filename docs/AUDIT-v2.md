# local_ivblocks: audit before the BETA release

Written 2026-10-23 on `main` b20ec40 (version 2026102306, `0.2.0-dev`). There were four reviews:

- the plugins directory guidelines (`moodle-dev/docs/marketplace-submission-guidelines.md`);
- `moodle-dev:moodle-security-review`, `moodle-privacy-audit` and `moodle-capability-audit`;
- `moodle-dev:moodle-string-check`, `moodle-mustache-lint` and `moodle-accessibility`;
- the fleet comment audit (`moodle-dev/ci/comment-audit`).

The one blocking finding went to a refuter. The comment audit changed comments only, and its diff is
proved comment-only by `check.py`.

**Status (2026-10-23):** fixed in this repository: S1 (6745e51); A1–A3, C1–C4 and S2 (2ef94ac); the
README and P4 (release commit). P3 is mod_flexbook's (uaiblaine/moodle-mod_flexbook#34). P1 and P2
are the owner's decisions.

## Comment audit

- Scope: 28 files, 1,685 comment lines, in 2 batches. `tests/marketplace_readiness_test.php` was left out:
  it is a verbatim copy of the fleet template.
- Edited: 7 source files (+28 / -37 lines) and the rebuilt `amd/build/fbmain.min.js*`. `check.py` reported
  `PROBLEMS in 0 files`. No reference to the development environment was left.
- Six comments contradicted the code. Examples: webp joined core's file types in Moodle 5.0, not 5.1;
  `is_own_image()` named a `render()` method that does not exist; `integration_test.php` promised a
  backup and restore test that it does not have.

## Findings, by theme

### Security

| # | Finding | Verdict | Fix |
|---|---|---|---|
| S1 | **Stored script into the editor.** `document::normalise_data()` keeps every inline-HTML field as sent, and cleaning happens only at render (`export_for_template()`). A user with `mod/flexbook:edit` can post `content` to the form, or write it through mod_flexbook's `create_interaction` / `quick_edit` services, which never call `normalise()`. A field holding `<img src=x onerror=...>` then runs when another user opens the item in the editor: Editor.js and our tools put stored text into the page with `innerHTML`. | Confirmed (refuter: mechanism confirmed). The severity is lower than "escalation", because `mod/flexbook:edit` carries `RISK_XSS` and the sibling richtext type is unsanitised by design. It is still a defect against the plugin's own boundary. | Clean every inline field on save with a cleaner that keeps `<mark class="cdx-marker">` (the purifier drops `mark`). Normalise the stored row in `fbform::set_data_for_dynamic_submission()` before it reaches the editor, so rows written by the services are cleaned too. Tests and a mutation for each. |
| S2 | The embed iframe has no `sandbox` attribute. | Note. The `src` is rebuilt from an allow-list. | Optional defence in depth. A sandbox may cost fullscreen, so it needs a browser check. |

### Privacy and the directory

| # | Finding | Verdict |
|---|---|---|
| P1 | The repository is private, so there is no public issue tracker. | **Approval blocker.** The owner decides. |
| P2 | The `mod_flexbook` dependency is private (no tracker) and not on moodle.org/plugins. A directory plugin cannot depend on it. | **Approval blocker.** The owner decides. |
| P3 | `mod_flexbook`'s privacy provider does not declare or export the files authors upload to `mod_flexbook/content`. The README says flexbook's provider covers them. | Gap in mod_flexbook. Fix it there, or soften the README. The owner decides. |
| P4 | Embeds make learners' browsers contact YouTube and Vimeo. The README does not name these external services. | Fix: a README line. |

### README, version, changelog (fix in the repo)

- The README describes "paragraphs, headings and images in this early version". It lacks the v2 blocks, the
  v1 blocks after image, "Image from Moodle files", the image types, the webp limit on 4.5, the libraries,
  and where the data lives (`flexbook_items.content`, `mod_flexbook/content/<item id>`). It still names
  `mod_flexbook` 2026102100 (it is 2026102300) and points to `docs/PLAN-v1.md`, which the package
  excludes.
- `version.php`: `MATURITY_BETA`, a release string, a version bump.
- `CHANGELOG.md`: a dated release section.

### Accessibility

| # | Finding | Verdict | Fix |
|---|---|---|---|
| A1 | Our contenteditable fields carry `aria-label` but no role, so screen readers may not announce the name. | Should fix | `role="textbox"` and `aria-multiline="true"` in `fields.js` `createField()` |
| A2 | Nothing tells a screen-reader user that a flip card has two sides. The button's name changes from the front to the back with no cue. | Should fix | A visually hidden "Front" / "Back" prefix on each face, from lang strings |
| A3 | The image `alt` repeats the caption, and an empty caption makes the image decorative. Editor.js's image tool has no alt field. | Note: a feature gap | Later |
| A4 | Accordion titles are not headings. | Note: valid for `<details>` | None |

### Code improvements found by the comment audit

| # | Finding | Verdict |
|---|---|---|
| C1 | `fbmain.js` parses the upload response as JSON before it checks `response.ok`. An HTML error page (a 413, a session redirect) throws, and the author sees only the Image tool's generic error. | Plausible. Small fix |
| C2 | There is no backup and restore test for an interaction's images (duplication only). | Plausible. Add a test |
| C3 | The embed `width` and `height` are stored but never rendered. | Question. They round-trip for the editor's preview; say so in a comment |
| C4 | A save whose every block is dropped (for example images without their files) stores an empty document without telling the author. | Question. A validation error after normalisation is possible |

## Checked and sound

- Access to the form: `require_capability('mod/flexbook:edit')` on the item's own module context. The
  context comes from the stored row, never from the post.
- File area writes go to the item's own area only. References are refused (fixed in S5), `.`/`..` path
  segments are refused, and orphans are pruned inside the save transaction.
- The learner page: every inline field goes through `clean_text()`, and every other value is escaped by the
  template.
- Embeds: an allow-list, the player URL rebuilt from a parsed id, sizes clamped.
- No SQL beyond array conditions, no outbound HTTP, no capability of our own (the plugin relies on
  flexbook's).
- Strings: no hard-coded user text in PHP or JS. The JS English fallbacks are unreachable while the
  server's tool config parses. en and pt_br are in lockstep.
- Templates: example contexts are present, triple stashes only on cleaned `*html` fields, no Bootstrap
  5-only classes.
- Backup: mod_flexbook annotates the `content` area per item.
