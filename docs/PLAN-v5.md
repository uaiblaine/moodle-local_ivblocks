# local_ivblocks v5 plan: cards in the spirit of Ghost's editor

v5 brings to the block editor the cards of Koenig, the editor of the Ghost CMS, that make sense in teaching
material. Each is rebuilt as a node of our own on the Tiptap bundle we already ship, not by adopting Koenig.

It was written on 2026-10-26, on top of 0.5.0 (`docs/PLAN-v4.md`; release PR #12, open when this was
written). Nothing is implemented. The owner accepted the proposals the same day (at the end), and answered
questions 6 and 8 in a second round. S1 to S4, S6, S6b and S7 were built on branch `v5-cards` on 2026-10-26
and 27 and ship as 0.6.0; S5 (the bookmark) is for 0.7.0, and S8 is the owner's manual pass.

The rules of v1 to v4 hold:
- **Never trust the editor's JSON:** normalise on save, and clean or escape again on render.
- **`normalise()` is idempotent.**
- **Three places agree:** each node lives in `editor/schema.js`, the allow-list in `document.php` and the
  renderer, held together by `schema_lockstep_test`.
- **Caps come from the server,** passed in `data-limits`.
- **No editor module imports a core module.**
- **Strings:** every visible text is in `editor_strings::tool_config()`, in en and pt_br together.
- **Files:** a file survives only if it is in the item's own area (`mod_flexbook/content/<item id>`), checked
  after `file_save_draft_area_files()`.
- **Versions:** `version.php` moves once per release.
- **Mutations:** every guard gets a mutation, swept on pgsql and MariaDB.

## Evidence

Read from the npm packages on 2026-10-26 (`npm pack` in `node:22-bookworm`; sources from `build/esm` of
`@tryghost/kg-default-nodes` 2.2.5 and from the source map of `@tryghost/koenig-lexical` 1.13.0).

**Why not Koenig itself.**
- **Licence:** `@tryghost/koenig-lexical` 1.13.0 is MIT ("Ghost Foundation") and can be embedded.
- **React:** it is React on Lexical. Moodle 4.5, which this plugin supports, cannot load React in a plugin (PLAN-v3
  D6).
- **Size:** its UMD is 2.9 MB, 828 KB gzipped, with React and every dependency inside, against 168 KB for
  our `tiptap.js`.
- **Document model:** it stores Lexical JSON, not ProseMirror, so our normaliser, allow-list, renderer, lockstep
  test and the Editor.js conversion would all be rewritten.
- **Server render:** its HTML is rendered by `@tryghost/kg-lexical-html-renderer`, which runs in Node over jsdom;
  the Moodle server needs a PHP renderer.
- **Bundled third-party code:** emoji-mart, CodeMirror 6, Prism, markdown-it, DOMPurify and lodash, plus the Inter
  font with no licence file in the tarball.

**The cards** (`nodeType` in `kg-default-nodes`; the "/" entries from each `kgMenu` in koenig-lexical):

| Ghost card | What it stores | Server or service it needs | For us |
|---|---|---|---|
| `image` | src, caption, alt, title, `cardWidth` (regular, wide, full), href | upload | have it (alt, caption, wide); a link is new |
| `gallery` | up to 9 images (`MAX_IMAGES`), each src, width, height, alt, caption; a caption | upload | **candidate** |
| `video` | src, caption, mime, size, duration, thumbnail, loop, width | upload, its own JS player | **candidate** (through Moodle's player) |
| `audio` | src, title, duration, mime, thumbnail | upload, its own JS player | **candidate** (through Moodle's player) |
| `file` | src, title, caption, file name, size | upload | **candidate** |
| `bookmark` | url, title, description, author, publisher, icon, thumbnail, caption | a metadata fetch the host supplies (`fetchEmbed(url, {type:'bookmark'})`) | **candidate** (needs a web service) |
| `embed` | url, oEmbed html, metadata, caption | an oEmbed fetch; stores the provider's raw HTML | have YouTube and Vimeo by id; more providers is a **candidate** |
| `callout` | text, emoji (default 💡), background colour (white, grey, blue, green, yellow, red, pink, purple, accent) | none | have a warning callout; emoji and colours are a **candidate** |
| `toggle` | heading, content, one level | the theme's JS | have it better: accordion and reveal, native `details` |
| `button` | text, URL, alignment (left, center) | none | **candidate** |
| `header` v2 | heading, subheading, layout (regular, wide, full, split), colours, background image, button | none | **candidate**, low |
| `product` | image, title, description, 0–5 star rating, button | none | **candidate** as a resource card, low |
| `codeblock` | code, language, caption | none (Prism in the theme) | excluded by the owner in v1; asked again |
| `markdown` | Markdown source | Node renderer | have the import instead |
| `html` | raw HTML | none | **never**: it is the one card that would trust stored markup |
| `horizontalrule` | — | none | have it |
| `paywall`, `email`, `email-cta`, `signup`, `transistor`, `call-to-action` visibility segments | members, newsletters, sponsors | Ghost members and email | out: Ghost's business, not teaching |

What Koenig does well and we can borrow regardless of the cards:
- **"/" entries** carry a label and a one-line description, matched by prefix on label and keywords.
- **Widths:** cards share one vocabulary of widths (regular, wide, full).
- **Settings:** a card's settings live in a small panel beside it, not in a modal.
- **URL shortcut:** `/image <url>` and `/embed <url>` take the URL after the command.

## Scope

In v5: the candidates above that the owner keeps (question 1), each optional for the author, none changing a
stored document that does not use it.

Out of v5:
- **Raw HTML:** never.
- **Ghost's membership cards:** paywall, email, signup, sponsors, visibility segments.
- **Koenig, React and Lexical themselves.**
- **Our own JS media player:** Moodle's media players do this.

## Decisions

### D1. Own nodes, Moodle's services, no new library

- **Nodes:** every card is a node of ours, built on the parts the bundle exports, as v4's were.
- **Files** go into the item's area and pass the own-file check.
- **Media plays** through Moodle's filters (`filter_mediaplugin` on the `format_text()` that `get_content()`
  already runs), not a player of our own.
- **Network:** only the bookmark and a wider embed need it. They go through a web service of this plugin, built
  on Moodle's `\curl` with its security helper, so the site's blocked hosts and ports apply.
- **Bundle:** expected to stay at 0 bytes: own nodes and node views, about 1–3 KB gzipped each in `amd/build`.

### D2. Callout: a tone and an emoji

Today's callout is one fixed warning box with a title and blocks.

- **Attributes:** two new ones.
  - `tone`: a fixed list of names, `info`, `success`, `warning` (the default, so every stored callout stays as
    it is), `danger` and `neutral`.
  - `emoji`: one emoji character, or none.
- **Server:** the tone list lives on the server. The tone draws through Bootstrap's alert classes and the theme's
  subtle tokens, as the highlight does. A tone outside the list becomes the default. The emoji is text, cut to one
  grapheme (`grapheme_extract`, or `\X` in PCRE).
- **Editor:** a tone menu and S2's emoji grid in the callout's own controls.
- **Accessibility:** the emoji is `aria-hidden`, since the tone is not conveyed by colour alone: the title stays.

### D3. Button

`button`, an atom block with `text` (plain, at most 100 characters), `url`, and `align` (left, center).

- **URL:** it goes through the same rule as a link mark (`link_href()`): the purifier's schemes, no `javascript:`.
- **Render:** `<a class="btn btn-primary" href rel="noopener">`. The theme decides the colour, as Koenig leaves
  it to the theme.
- **Empty values:** an empty URL or empty text drops the node.

### D4. Gallery

`gallery`, an atom block holding 2 to 9 images (`GALLERY_MAX`, passed in `data-limits`), each with `src`,
`alt`, `caption` and the intrinsic `width` and `height`, plus a gallery caption.

- **Rows:** of up to three, in order. When the count leaves one image alone (4 or 7), the last two rows get two
  each, which is Koenig's rule (`MAX_PER_ROW = 3`). The rows are computed at render, never stored.
- **Images:** each image passes the own-file check, and the gallery drops what fails it. A gallery left with
  fewer than two images becomes an image block with the one left, or goes.
- **Learner page:** a CSS grid with `aspect-ratio` from the stored sizes, so the page does not jump while
  images load. Each image opens full size in a plain link (owner question 4: a lightbox).
- **Editor:** drop several files at once, reorder by dragging inside the card, and the alt text and caption of
  each image.

### D5. File

`file`: one file of the item's area, with `name`, `title`, `caption` and `size` (bytes, read from the stored
file at save, never from the client).

- **Accepted types:** a server list of document types (owner question 5), checked against the file's mimetype as
  core knows it, not against its extension.
- **Size:** within the activity's `maxbytes`.
- **Render:** a download link through the pluginfile route mod_flexbook already serves (X-Sendfile on). It shows
  an icon from core's `file_file_icon()`, the title, the caption, and the size in core's `display_size()`.

### D6. Audio and video

`audio` and `video`: one file of the item's area each.

- **Video:** carries a caption, a poster image (another own file, optional), the intrinsic size and `loop`.
- **Audio:** carries a title.
- **Render:** a plain `<video controls>` or `<audio controls>` with the pluginfile source. The page's media
  filter turns it into Moodle's player when the site enables one.
- **Accepted types:** core's own type groups (`web_video`, `web_audio`).
- **Size:** within `maxbytes`.
- **Editor:** the upload goes through the same held submit as images.
- **Captions** (WebVTT tracks) are owner question 6.

### D7. Bookmark

`bookmark`: `url`, `title`, `description`, `publisher`, and an optional `thumbnail`, a file of the item's area.

- **Web service:** `local_ivblocks_link_preview`, in `classes/external/`.
  - Checks: `validate_context()` of the module, then `require_capability('mod/flexbook:edit')`.
  - Fetch: Moodle's `\curl` with `curl_security_helper`, a short timeout, at most 1 MB read and an HTML
    content-type only.
  - Parsing: Open Graph and Twitter-card meta, then `<title>` and `<meta name="description">`, with
    `DOMDocument` and no script.
  - Returns plain strings, cut to their caps.
- **Thumbnail:** the editor stores it as a copy in the item's area (owner question 7), never a hotlink, so
  learners' browsers do not call the other site.
- **Render:** a card that is one link (`rel="noopener"`), with every value escaped by the template.
- **Security:** the service makes outbound requests on a teacher's behalf. It gets `security-diff-read`, a rate
  limit per user (owner question 7), and is the one change of v5 that needs an MDL Shield review.

### D8. More embed providers

Today's `embed` keeps `{service, id}` and rebuilds the player URL from the id (`classes/local/embed.php`). The
allow-list grows the same way, provider by provider, never a stored oEmbed HTML. The owner picks the providers
(question 8), for example SoundCloud, Spotify, Google Slides and Docs (published), H5P.com and GeoGebra. Each
needs:
- an id pattern;
- a player URL built from that id;
- a frame size;
- a `sandbox` and `allow` of its own.

### D9. Interface borrowings from Koenig

- **"/" entries:** each gets a one-line description under its label, with a string per entry in en and pt_br.
- **URL after the command:** `/embed <url>` and `/bookmark <url>` take the URL typed after them.
- **Widths:** cards that can be wide (image, gallery, video, embed, bookmark) share one width control (regular,
  wide), with the plugin's existing `wide` meaning. Full width is owner question 9.

### D11. Entrance animations that follow the viewport

Added by the owner on 2026-10-26, while S2 was being built: "animações de entrada que acompanham o viewport, só
anima ao chegar no campo de visão". Tiptap has no extension for this (an npm search found none), and it would
not help: the learner reads our server render, not the editor. The choices below were made for the owner, who
was away; the owner confirmed them as written on 2026-10-27 (question 12).

- **Attribute.** A top-level block or container may carry `animate`, one name from `document::ANIMATIONS`:
  `fade`, `slide-up`, `slide-side`, `zoom`.
  - Blocks nested in a container animate with it, so `normalise()` drops the attribute below the top level.
  - A name outside the list is dropped.
  - Nothing is stored for "none".
  - In the editor it is a global attribute (`addGlobalAttributes`) on the top-level types. The lockstep test
    lists it on each.
- **Render.** The block gets `local-ivblocks-anim local-ivblocks-anim-<name>`, the class taken from the list,
  never from the stored string. The markup alone hides nothing.
- **Trigger, on entering the viewport, once.**
  - Who arms it: `fbmain.js`'s `postContentRender()`, which already runs on the learner's page after flexbook
    inserts the content.
  - What it loads: a small module, `local_ivblocks/animate`, imported only when the content holds a
    `.local-ivblocks-anim`. It is never the editor bundle.
  - How it arms: it adds `local-ivblocks-anim-armed` to the content root and observes each block with an
    `IntersectionObserver` (threshold 0.15; since 2026-12-24 of the block or of the box it shows in,
    whichever is smaller, so a block several screens tall plays too). When a block crosses into view it gets `local-ivblocks-anim-in`, and
    the observer stops watching it. Scrolling back never replays the animation.
  - Why this order: the CSS hides an animated block only under `.local-ivblocks-anim-armed`, so without JavaScript
    (the Moodle App, a failed module, a crawler) every block is simply there.
- **Motion.**
  - The keyframes live in `styles.css`: 600 ms, ease-out, a 24px travel for the slides and 0.96 for the zoom.
  - Under `prefers-reduced-motion: reduce`, the armed state does not hide and nothing moves.
  - No stagger and no delay setting in this round.
  - Why not `animation-timeline: view()` alone: it needs no script, but the fleet's stylelint rejects
    properties its csstree does not know (it rejected `text-wrap` and `color-mix()`), and browser support is
    partial. It can replace the module later.
- **Editor.**
  - The grip menu gains "Entrance animation" (None, Fade, Slide up, Slide in from the side, Zoom), offered on
    top-level blocks only.
  - An animated block shows a small marker in the editor and plays its animation once when it is chosen, so the
    author sees it. Reduced motion is respected there too.
- **Cap.** None, confirmed by the owner (question 12).
- **Gates:**
  - any animation name kept;
  - the attribute kept below the top level;
  - the class built from the stored string;
  - the armed class added before checking for reduced motion, so a reader who asked for no motion gets hidden
    blocks. This is a JS mutation, held by a jsdom check.

### D10. What changes for privacy

Nothing new: files keep their uploader through mod_flexbook's file area, as images do. No card stores a user id.
The bookmark service logs nothing of its own beyond core's web-service log.

## Stages

Each stage is a local commit on the release branch with `[skip ci]`. "Done when" includes PHPUnit, the jsdom
harnesses, the schema check and the stage's gates swept on pgsql and MariaDB.

| Stage | Content | Done when |
|---|---|---|
| S1 | Callout tone and emoji (D2), "/" descriptions (D9) | Every stored callout renders as before. Tone and emoji are normalised, with gates. Tone contrast is measured on the three stacks, light and dark. |
| S2 | Button (D3) | The URL rule is shared with links and pinned by a gate. |
| S3 | Gallery (D4) | The own-file check covers every image, and the row rule is pinned for counts 2 to 9. The page layout is checked on 4.5, 5.2 and 5.3. |
| S4 | File, audio, video (D5, D6) | Types are checked against the stored mimetype, with a gate. Media plays through the stack's media filter. Sizes come from the stored file. |
| S5 | Bookmark (D7) | The service is proven to refuse a blocked host, a non-HTML answer, an oversize answer and a user without `mod/flexbook:edit`, with gates. `security-diff-read` has been run, and an MDL Shield review when the owner says so. |
| S6 | Embed providers (D8) | Each provider has an id pattern, a URL, sandbox tests and a gate. |
| S6b | Entrance animations (D11) | Every block renders as before without the attribute. Without JavaScript nothing is hidden. Under reduced motion nothing moves. A block animates once when it first enters the viewport (jsdom with a stubbed observer, and Behat on the learner's page). The gates go red. |
| S7 | Release gate: Behat per card, version, CHANGELOG | The PR pipeline is green on its final head. |
| S8 | Owner's manual pass (light and dark, 4.5, 5.2, 5.3; a screen reader on the gallery and the media) | Sign-off. |

S5 is the only stage that reaches the network. It can ship in a release of its own if the owner prefers
(question 10).

## Owner answers (2026-10-26)

The owner accepted the proposals as written:

1. **Cards in v5**, in this order: callout tones and emoji, button, gallery, file, audio and video, bookmark,
   more embed providers. Later: header, product or resource card, code block.
2. **Callout tones:** `info`, `success`, `warning`, `danger`, `neutral`, on Bootstrap's alert tokens; `warning` is
   the default, so stored callouts do not change.
3. **The button's colour** is the theme's primary, always; no choice in the editor.
4. **Gallery:** 9 images at most, rows of up to three, and a plain link to the full image (no lightbox, no
   script on the learner's page).
5. **File card types:** documents (PDF, Office, OpenDocument, plain text, CSV, ZIP).
6. **Video** (second round, the proposal as put in chat):
   - **Size cap:** the plugin's own `VIDEO_MAX_BYTES`, 100 MB, below the site's `maxbytes` and passed in
     `data-limits`, because a large video weighs on every course backup.
   - **Captions:** yes, WebVTT tracks (`.vtt`), one or more per video, each a file of the item's area with
     its language and label, rendered as `<track kind="subtitles">`. Captions are accessibility.
7. **Bookmark:** the thumbnail is stored as a copy in the item's area, and the service is limited to 30
   previews a minute per user.
8. **Embed providers** (second round, the proposal as put in chat):
   - **First:** published Google Slides and Docs, H5P.com and GeoGebra, the most useful in a lesson.
   - **Later, if the owner asks:** SoundCloud and Spotify.
9. **Widths:** regular and wide only.
10. **Releases:** 0.6.0 without the bookmark, 0.7.0 with it, after its security review.
11. **Code block:** still out.
12. **Entrance animations** (added the same night, D11): asked for as "only when it reaches the field of view".
    The vocabulary (fade, slide up, slide from the side, zoom), the 600 ms timing, the top-level-only rule and
    "no cap" were chosen for the owner and confirmed as written on 2026-10-27. They ship in 0.6.0 (S6b).

## Owner questions, as asked

1. **Which cards go in v5?**
   - Proposal, in this order: callout tones and emoji, button, gallery, file, audio and video, bookmark, more
     embed providers.
   - Later: header, product or resource card, code block.
2. **Callout tones:** `info`, `success`, `warning`, `danger`, `neutral` on Bootstrap's alert tokens, warning as the
   default so stored callouts do not change? Koenig offers nine colours; five tones keep meaning and contrast
   manageable.
3. **The button's colour:** always the theme's primary, as Koenig leaves it to the theme? Or a choice between
   primary and secondary?
4. **Gallery:** 9 images at most and rows of up to three, as Koenig? A lightbox of our own, or a plain link to the
   full image (proposal: the plain link, no JS on the learner's page)?
5. **File card types:** documents (PDF, Office, OpenDocument, plain text, CSV, ZIP)? Or any type core knows?
6. **Video:** require a size cap below the site's `maxbytes`? Allow WebVTT captions and subtitles?
7. **Bookmark:**
   - store the thumbnail as a copy in the item's area (proposal), or no thumbnail?
   - a rate limit of, say, 30 previews a minute per user?
8. **Embed providers:** which, beyond YouTube and Vimeo?
9. **Widths:** keep regular and wide only? Full width depends on the theme's page layout, and flexbook's player
   frames the content.
10. **Releases:** one release for everything, or 0.6.0 without the bookmark and 0.7.0 with it, after its
    security review?
11. **Code block** (excluded in v1 by the owner): still out?
