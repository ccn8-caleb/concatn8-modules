# concatn8-modules

**Docs: [modules-docs.concatn8.com](https://modules-docs.concatn8.com)**, published from
`master`, with the playground. Locally, `make docs` serves a live preview on
http://localhost:6060, and the pages are readable as Markdown in [`docs/`](docs/index.md).

Shared web modules for the concatn8 apps (Kanji Nexus, Reibun, Avalon, Shaberi and
jpconj). Each module is plain ES modules with no build step. An app takes a copy of a
released version, so it keeps working offline and only changes when someone updates
it on purpose. Why it works this way: decision 002 in `ccn8-caleb/org-philosophy`
(`docs/decisions/002-keep-shared-web-modules-in-one-repository.md`).

| Module | What's in it | Status |
|---|---|---|
| `web-core` | `util`, `pwa` (install and offline), `prefs` (language and theme), `ui` (toast, menus, modals, tooltips, IME-safe inputs), `icons` | 0.1.0 |
| `theme` | The font, design tokens and shared components (CSS), with a small `brand.css` per app | 0.1.1 |
| `japanese` | Kana input (`kana`), IME reading capture (`ime`), JMdict lookups (`dict`) | 0.1.2 |
| `drive` | Google sign-in (`auth`), files in the app's hidden Drive folder (`files`), the sync decision (`sync`) | 0.1.3 |
| `shell` | The page shell (`hub`): nav, phone tab bar, ⋯ sheet, Data panel frame, version footer | 0.1.4 |
| `sw` | The service worker (`core`): network first, offline from the cache | 0.1.4 |
| `breakdown` | The shared half of sentence breakdown: display, connection threads, logic chart, Grammar and Library pages, saved sentences (each app keeps its engine) | 0.1.5 |
| `browsers` | The browser tests apps run in CI: every page in Chromium, Chrome, Edge, Firefox and WebKit, phone sizes, offline and install, and a weekly real-Safari run. Copied into `tests/c8/`, never the site | 0.1.9 |

## Try the modules

```bash
python3 -m http.server 8765    # then open http://localhost:8765/playground/
make check                     # module tests + docs site tests
```

The playground runs each module on its own, outside any app, with its own
[`modules/config.js`](modules/config.js). CI also runs it in every browser (the
`browsers` module, settings in [`tests/browsers.json`](tests/browsers.json)); to run
that locally, see [Testing in browsers](docs/guides/testing-in-browsers.md).

## Adding the modules to an app, and releasing

On the docs site: [Adding the modules to an app](docs/guides/adding-to-an-app.md) and
[Releasing](docs/guides/releasing.md). In short: `tools/vendor.sh <app>/site/js/c8`
copies a release in, the app fills in its own `site/js/c8/config.js`, and
`tools/check-copy.sh` in the app's CI fails if the copy is edited. **Never edit the copy
in an app.**

## Layout

```
modules/
  version.js         the release version, copied into every app
  config.js          the playground's config (each app has its own)
  web-core/          one folder per module
  browsers/          the browser tests, copied into apps' tests/c8/ (not the site)
playground/          every module running on its own
tools/vendor.sh      copy a release into an app
tools/check-copy.sh  fail if an app's copy was edited
tools/docs/          the docs site server (Go; make docs)
tests/               node --test; release.test.mjs checks the release rules;
                     browsers.json is the playground's browser-test settings
docs/                the docs site's pages
docs/decisions/      decisions that only concern the modules
```

Modules may import their own files (`./x.js`), another module (`../web-core/x.js`)
and `../config.js`, nothing else, because that's all an app's copy has. A test checks
it.
