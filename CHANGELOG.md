# Changelog

All notable changes to **orz-site** are recorded here. Versions follow
[Semantic Versioning](https://semver.org/). The config format (`format` in
`orz-site.json`) and the manifest format are versioned on their own.

## [Unreleased]

## [0.5.0] — 2026-12-06

Owner decision 2026-12-06: the front page lists the teacher's own course
pages. Config format 1, additive (an older orz-site refuses the key as
`unknown-key`).

- **`index.data.pages`** (`[{ "title", "href" }]`, ≤ 200, in order; title
  plain text ≤ 200; href relative — a text path becomes its page — or
  https): a small "Course pages" group in every template, after the about
  section and before the instructor (Classic and Sidebar: a section of
  links, with a jump-bar entry on Sidebar phones; Cards: chips beside
  About; Compact: a fourth footer column). A page not in the site is left
  out with a `missing-link` warning; an empty list draws nothing. The new
  block id `pages` sets its place and `heading`, or hides it (`"on":
  false`); not listed, it is still drawn. Pages listed there are never a
  derived chapter's page kind. Without `pages` (or with `[]`) every
  template's front page is byte for byte 0.4.0's (recorded digests).

## [0.4.0] — 2026-11-28

Owner decisions 2026-11-28, which relax "no layouts of its
own" a second time, after the nav bar). Config format 1, additive keys (an
older orz-site refuses them as `unknown-key`).

- **Front page from blocks and templates.** `index.template` (`"classic"`,
  `"cards"`, `"sidebar"`, `"compact"`) writes `index.html` as plain static
  HTML and CSS — no script, no outside request — instead of the generated
  orz contents page: chapters and This semester first after a short header;
  a chapter's title opens its first listed page kind. `index.blocks` (an
  ordered list; an unknown block id is kept and ignored, never refused) and
  `index.data` (the host's facts: title, subtitle, level, term, description,
  about, instructor, semester, announcement, licence, citation, adapt,
  updated, chapters — plain text, bounded, escaped; hrefs relative or https).
  Colours and fonts from the site's orz-markdown theme; the fonts
  (Bricolage Grotesque, Cinzel, Source Serif 4; woff2 + SIL OFL) are written
  into `orz-site-fonts/`. A data link to a page not in the site is left out
  with a `missing-link` warning. Without `index.template` the build is byte
  for byte as 0.3.0's.
- **`credit`** (`{ text, href, logo?: "orz" }`): the front page's last,
  quiet line (the orz mark decorative, the words the link's name); with no
  template, a plain link at the end of the generated contents page. Absent:
  no credit. Not drawn on the other pages: the carriers' read view has no
  site footer (a kit option would be needed, FC-18 §8.2).

## [0.3.0] — 2026-11-22

Peers `orz-markdown ^2.10.0` and the carriers `^1.4.0` (was `^2.9.0` / `^1.3.0`).

- **`nav`** in `orz-site.json` (config format 1, additive; FC-18 §8.2
  `siteNav`, orz-markdown 2.10.0; owner decision 2026-11-21, which allows
  this one fixed bar despite "no layouts of its own"): `{ "title", "home"?,
  "pages": [...], "labels"? }` gives every page its place in the site — the
  title linking home and its previous / next page in `pages` order —
  resolved to the pages' names (relative, percent-encoded) and drawn by the
  carriers as a slim bar outside the text (never printed). A listed path
  with no page is a warning (`nav-missing`); a pinned carrier that does not
  carry it is refused (`nav-unsupported`, carriers before 1.4.0). Part of
  each page's build key when set; unset, the build is as before.

## [0.2.0] — 2026-11-21

Needs orz-markdown ≥ 2.9.0 and carriers ≥ 1.3.0 (peers `^2.9.0`, `^1.3.0`).

- **`readerCopy`** in `orz-site.json` (config format 1, additive; FC-18 §8.2,
  orz-markdown 2.9.0; owner decision 2026-11-17): `true` or `{ "notice":
  "…" }` makes every page (and the index) a reader copy — opened from the
  site, its editor says edits can't be saved to the website and its Save
  reads "Download a copy". Read back with the carrier's `extract`; a pinned
  carrier that does not carry it is refused (`reader-copy-unsupported`,
  carriers before 1.3.0). Default `false`: the build is as before.
- Carriers 1.3.0: the peers are `orz-mdhtml`, `orz-slides`, `orz-paged`
  `^1.3.0` and `orz-markdown` `^2.9.0`; the tests, the course fixture and
  the README/spec examples pin 1.3.0 (and their `-browser` ES modules).

## [0.1.0] — 2026-10-24

First version (family REBUILD Phase 4 step 9; design: `spec/site.md`, FC-20).
Needs orz-markdown ≥ 2.5.0 and carriers ≥ 1.1.0 (peers).

- `buildSite(files, config, env)` — the pure, browser-safe core: documents by
  file name, assets byte for byte, always-excluded paths, includes resolved at
  build time (file, own-host, allowed hosts; hashes in the manifest), the link
  check, collisions refused, empty texts skipped, 0.x texts refused through the
  carriers' lint, cdn delivery with `inline` globs, the generated index (an orz
  `md` document assembled by the pinned orz-mdhtml), `sitemap.xml`,
  `.nojekyll`, `404.html`, published texts and `orz-site-manifest.json`,
  incremental build keys; deterministic (no clock, sorted output).
- Include and link targets from the kit's parser: `includeTargets` and
  `linkTargets` of `orz-markdown/carrier` (browser-safe since 2.5.0; a
  carrier's own re-export is preferred), re-exported from the main entry.
  The same build runs in a browser with the carriers' `-browser` ES modules
  and gives the same bytes as in Node (claim S.2).
- Host naming: `"naming": { "md": "{stem}.html" }` (per-kind templates)
  names the pages and reaches every page as the kit's `twinLinks`, so its
  rendered links, the editor preview and verify.html use the site's names.
  Needs carriers that carry it (1.1.0 or later); with older pins the build is
  refused (`naming-unsupported`), checked by reading each assembled page back
  with the carrier's own `extract`.
- `orz-site/node`: `readSiteFolder` (symlinks out of the root refused),
  `loadCarriers` (the installed carriers; pins checked by the core),
  `writeSite` (atomic, never over a folder it did not make), `buildFolder`,
  `initSite`.
- CLI `orz-site build | check | init [--github [--update]]`, `--json` reports
  with reason codes and runnable `next` commands.
- Route A: the GitHub Actions + Pages workflow `init --github` writes, with
  actions at their current majors, all on GitHub's Node 24 runtime
  (`checkout@v7`, `setup-node@v7`, `cache@v6`, `configure-pages@v6`,
  `upload-pages-artifact@v5` with `include-hidden-files: true` so the
  artifact keeps `.nojekyll`, `deploy-pages@v5`; STATUS D-122).
- `orz-site.json` format 1 and its JSON Schema `schema/site-1.json`; unknown
  keys are errors.
