# Changelog

Shared web modules for the concatn8 apps. The version lives in `modules/version.js`;
every release needs an entry here (a test checks it). Every release bumps the patch
number. The minor number only moves for a milestone called out on purpose. 0.x is
alpha: anything may change between releases, so read the entry before copying a new
release into an app.

## [0.1.10] — 2026-12-08 — WebKit's failed fetch while offline

### Fixed

- **browsers:** WebKit logs a failed request as "Fetch API cannot load <url>." (or
  `XMLHttpRequest`, `EventSource`) even when the app catches the rejection, and
  Playwright reports that line as an uncaught error cut at its first colon, so it
  showed as `uncaught: /localhost:4173/kanji/96.json?v=….`. Offline, it now counts as
  a failed request like the other engines' wording. Found on Kanji Nexus: offline, the
  drill's kanji pop-up asked for a detail file that was never cached, which the app
  handles (the breakdown stays hidden) but WebKit and iPhone failed the run on. The
  wording now lives in `browsers/errors.mjs`, with tests. Nothing for apps to change.

## [0.1.9] — 2026-12-01 — Main features tested offline

### Changed

- **browsers:** the offline test now uses each page with steps once online, then runs
  the same steps again with the network off, so it checks that a page's main feature
  works offline and not only that the page opens. Between the two passes it clears
  `localStorage` and `sessionStorage`, so steps like a language toggle or starting a
  drill work the second time; the service worker's cache stays. A page whose steps
  need the network sets `"offlineSteps": false` and only has to open offline.
- The Firefox message "ServiceWorker intercepted the request and encountered an
  unexpected error", which 0.1.6 counted as a failed request, is explained: Firefox
  logs it when a page is left while a worker is still loading a file through the
  service worker: Avalon's Grammar page starts the language model to highlight its
  examples, and the test moved on as soon as the cards showed. Breakdown works offline
  in Firefox, which the new offline steps check.

### Moving an app onto it

Copy it in with `tools/vendor.sh tests/c8`. Every page's steps now also run offline:
if one needs the network, add `"offlineSteps": false` to that page in
`tests/browsers.json`. Reibun, Avalon, Shaberi and Kanji Nexus need none.

## [0.1.8] — 2026-12-01 — Deploy after a tested release

### Fixed

- CI here: when master skipped the browser tests (development already passed the same
  code), GitHub skipped the deploy job too, because it skips a job when any job it
  depends on, directly or not, was skipped. 0.1.7's docs site didn't deploy. The deploy
  job now has `if: ${{ !cancelled() && needs.build.result == 'success' }}`.

### Moving an app onto it

Nothing to copy: the module files are unchanged. In the deploy workflow, give every job
after the build that has no `if:` of its own (usually `deploy`) the same condition:
`if: ${{ !cancelled() && needs.build.result == 'success' }}`. Katachi's deploy job
already has an `if:` that checks for a skipped job, so it deployed.

## [0.1.7] — 2026-12-01 — Browser tests once per change

### Added

- **browsers:** `tested.mjs` decides whether a CI run needs the browser tests, so they
  run once per change instead of on every pull request and push. A push to
  development always tests, and so does a manual run. A push to master tests only
  code that hasn't already passed the `browsers` job on development (matched by git
  tree), so a release merged before development's run finished, or a commit pushed
  straight to master, is still tested before it deploys. If GitHub's API can't
  answer, it tests.

### Changed

- CI here runs the browser tests that way: not on pull requests, and on master only
  when development hasn't already passed the same code.

### Moving an app onto it

Copy the release into `tests/c8/` and, in the deploy workflow, add a `tested` job
(`actions: read`, runs `node tests/c8/browsers/tested.mjs`, skipped on pull requests),
make `browsers` need it with `if: needs.tested.outputs.run == 'true'`, and start the
build job's `if:` with `!cancelled() && !failure() &&` so a skipped `browsers` job
doesn't stop the deploy. Kanji Nexus's `static.yml` is the reference.

## [0.1.6] — 2026-12-01 — Browser tests

### Added

- **browsers:** the browser tests every app runs in CI (Playwright): each page opens
  without errors, its main actions work, every page works offline, and the app
  installs, in Chromium, Chrome, Edge, Firefox and WebKit, at desktop size and as an
  Android phone and an iPhone. `summary.mjs` turns the results into the README's
  browser table on the run's summary page, and `safari.mjs` runs the pages in real
  Safari through safaridriver for a weekly macOS job. An app copies it into
  `tests/c8/` (never the site) and describes its pages in `tests/browsers.json`.
- CI runs the browser tests on the playground (`tests/browsers.json` here), and the
  docs site deploys only when they pass. A weekly workflow runs the playground in real
  Safari.
- Guide: testing in browsers, with a by-hand checklist for real phones.

### Changed

- `vendor.sh` with no module names copies every module except `browsers`, which goes
  in its own folder, and it copies only files (not an installed `node_modules`).
- `check-copy.sh` ignores installed packages (`node_modules`), so a copy of the browser
  tests that has been run locally still checks clean. Apps should take the new copy.
- The docs site leaves `node_modules` out of the export.

### Fixed

- The playground pages had no icon, so Chrome and Edge logged a missing
  `/favicon.ico` on every page (the first thing the browser tests caught). They now
  link `playground/favicon.svg`.

### Moving an app onto it

1. `tools/vendor.sh <app>/tests/c8 browsers`, and copy `tools/check-copy.sh` in again.
2. Write `tests/browsers.json` (see the browsers reference) and ignore
   `tests/c8/browsers/node_modules/`, `browser-results.json` and
   `browser-test-results/`.
3. Add the `browsers` job to the deploy workflow, make the build need it, check
   `tests/c8` in the lint job, and add the weekly `safari.yml` (see the guide, testing
   in browsers).

## [0.1.5] — 2026-12-01 — Sentence breakdown

### Added

- **breakdown:** the half of sentence breakdown that doesn't depend on the language,
  taken from Reibun 0.2.12 (Avalon had a copy): the Breakdown page's display (sentence
  line, skeleton, pattern chips, badges, connection threads, the paragraph logic chart),
  the Grammar and Library pages, the saved-sentence store, and `breakdown.css`. Each app
  keeps its engine and its Breakdown page, and registers the engine with `useEngine`.
- **config.breakdown:** the sentence language (`'ja'` or `'en'`), the backup's app id
  and name, and the saved sentence's field names, so Reibun's (`ja`, `en`) and Avalon's
  (`text`, `tr`) libraries load as before. Fails on load without them.
- **Playground:** a breakdown page on a toy English engine with three patterns.

### Moving an app onto it

1. `tools/vendor.sh <app>/site/js/c8 breakdown`.
2. Add `breakdown` to `config.js` (see the breakdown reference, "Settings"), keeping
   the library's field names, and a `breakdown` page to `shell.pages`.
3. Add `site/js/engine/c8.js`, which calls `useEngine` with the engine's catalog,
   roles, word classes, `join` and `wordHtml`, and import it before anything in
   `c8/breakdown/`.
4. Point imports of the app's `render.js`, `threads.js`, `discourse.js` and store at
   `c8/breakdown/`, and cut the Grammar and Library pages' entry modules down to
   `mountGrammar` and `mountLibrary`. Delete the old copies.
5. Link `js/c8/breakdown/breakdown.css` before `css/app.css`, and keep only the level
   colours and the app's own sections in `css/app.css`.

## [0.1.4] — 2026-12-01 — App shell and service worker

### Added

- **shell:** `hub.js`, the page shell: nav pills and the phone tab bar, the header
  controls, the ⋯ sheet, the Data panel's frame with registered actions and the sync
  badge, and the version footer with its "updated" notice. Taken from Kanji Nexus 0.6.10,
  where Reibun and Avalon had copies. The app's name, picker id, pages, version and
  credits come from `config.shell`; its Data panel blocks, picker and plugin context come
  through `initShell`'s options. Fails on load without `config.shell`.
- **sw:** `core.js`, the service worker (network first, offline from the cache, the
  hosted app picker kept across deploys, optional cache-first files). Taken from Kanji
  Nexus 0.6.10; Reibun, Avalon and Shaberi had copies. A classic script the app's `sw.js`
  loads with `importScripts`.
- **Playground:** a shell page (`playground/shell.html`) with a sample Data panel and the
  sync badge, and a service worker (`playground/sw.js`). `config.serviceWorker` points at
  it.
- Tests run the service worker in a fake worker scope (install, activate, offline,
  cache-first, the shared picker).

### Fixed

- The phone tab bar's label for screen readers was "Kanji Nexus" in every app; it's now
  `config.shell.name`.

### Moving an app onto it

1. `tools/vendor.sh <app>/site/js/c8 shell sw` (only `sw` for an app without the shell).
2. Add `shell` to `config.js` (see the shell reference, "Settings"): move `APPS`
   there as `pages`, import the version from `../core/version.js`, and move the footer's
   credits.
3. Cut `core/hub.js` down to `initShell(pageId, { mountPicker, dataPanel, context })`,
   the app's Data panel blocks and loading its data; re-export what pages import.
4. Replace `sw.js` with the four lines in the sw reference ("Using it"), keeping
   the cache name, and any cache-first rule as `cacheFirst`.

## [0.1.3] — 2026-12-01 — Google Drive

### Added

- **drive:** `auth` (Google sign-in with the token model, the token cached for its
  hour), `files` (find, read, create, update and delete JSON files in the app's hidden
  Drive folder) and `sync` (the push/pull/conflict decision and `sha256`), taken from
  Kanji Nexus 0.6.9, where Katachi had copies of `auth` and `files`. Each app keeps its
  own sync engine: what to store, how to merge and what to show.
- **config.drive:** `auth` reads the OAuth client ID from the app's `config.js`
  (`drive: { clientId }`, `''` for no Drive sync) and keys the token by
  `storagePrefix`, and fails on load without them.
- `files.findFile` escapes quotes in the file name.
- **Playground:** the sync decision on three texts, and whether sign-in could run here.

### Moving an app onto it

1. `tools/vendor.sh <app>/site/js/c8 drive`.
2. Add `drive: { clientId: '<the app\'s client ID>' }` to the app's `config.js`, and
   check `storagePrefix` matches the token key the app used (`<prefix>_gdrive_token`),
   so people stay signed in.
3. Import from `c8/drive/auth.js`, `files.js` and `sync.js` instead of the app's copies,
   and pass file names to `findFile` and `create`. `requestToken()` reads the client
   ID from config; `driveConfigured` and `isSecureOrigin()` replace the app's own
   checks.

## [0.1.2] — 2026-12-01 — Japanese text

### Added

- **japanese:** `kana` (romaji to kana in reading fields), `ime` (the reading an IME
  composition passed through, Enter-to-next-field) and `dict` (JMdict lookups from
  per-character shards), taken from Kanji Nexus 0.6.9, where Reibun had the same files.
- **config.dict:** `dict` reads the shard folder and a cache-busting version from the
  app's `config.js` (`dict: { url, version }`) instead of a path written into the code,
  and fails on load without it.
- **Playground:** kana fields, the IME reading and a lookup on a few sample shards.

### Moving an app onto it

1. `tools/vendor.sh <app>/site/js/c8 japanese`.
2. Add `dict: { url: new URL('../../dict/', import.meta.url), version: BUILD }` to
   `site/js/c8/config.js`, importing `BUILD` from `../core/version.js` (only if the app
   uses `dict`).
3. Import from `../c8/japanese/…` instead of `../core/kana.js`, `ime.js` and `dict.js`,
   then delete those three files.

## [0.1.1] — 2026-12-01 — Family theme

### Added

- **theme:** the shared look of the concatn8 apps, taken from Reibun 0.2.10's
  `base.css` (the same as Avalon's, and Kanji Nexus's without its map and Anki import
  styles). `tokens.css` holds the Inter font and the design tokens and `base.css` the
  shared components. An app with its own components, like Katachi, can take only
  `tokens.css`.
- **Per-app identity:** each app's own `css/brand.css` sets `--brand` (its accent, which
  also faintly tints the page) and `--brand-emblem` (a thin stripe under the header in
  its app picker emblem's gradient). Without it, the accent is concatn8 blue.
- **Playground:** a theme section that switches between the apps' brand colours.

### Changed

- The theme's font is now called `'concatn8 Latin'` (it was `'Nexus Latin'`). It's the
  same Inter file.
- Accent tints (the active tab's shadow, the selected button, the search focus ring, the
  toast's action) come from the accent instead of a fixed blue.
- `vendor.sh` copies every file in a module (CSS and fonts too). Naming a module now adds
  it to the modules already copied instead of replacing them. It writes a starting
  `config.js` only when a copied module has JavaScript.
- `check-copy.sh` reports stray files of any type, not only `.js`. **Apps:** copy the new
  `tools/check-copy.sh` into the app.

### Moving an app onto the theme

1. `tools/vendor.sh <app>/site/js/c8 theme`.
2. On every page, replace `css/base.css` with `js/c8/theme/tokens.css`,
   `js/c8/theme/base.css` and `css/brand.css` (in that order).
3. Write `css/brand.css`, move any app-only styles out of the old `base.css` into the
   app's own stylesheets, then delete `css/base.css` and `fonts/inter-*`.

## [0.1.0] — 2026-12-01 — Web core

The first shared module: the browser helpers every concatn8 app had its own copy of.

### Added

- **web-core:** `util`, `pwa`, `prefs`, `ui` and `icons`, taken from Reibun 0.2.9, where
  they matched Kanji Nexus and Avalon line for line.
- **App config:** storage keys, the default language, the browser-chrome colours and the
  service worker URL come from the app's own `config.js` instead of being written into
  the code. `prefs` fails on load when the config is incomplete.
- **registerIcons():** an app adds its own icons without editing the shared set. Taking
  a name that's already used is an error.
- **vendor.sh and check-copy.sh:** copy a release into an app, and fail its CI if the
  copy is edited there.
- **Playground:** each module running on its own, outside any app.
- **Docs site:** guides, a reference for each module, the changelog and the playground at
  [modules-docs.concatn8.com](https://modules-docs.concatn8.com), served by `tools/docs`
  (copied from build-helpers' docs site, same look). `make docs` runs it locally.
