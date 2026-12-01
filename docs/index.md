# concatn8-modules

Shared web modules for the concatn8 apps: Kanji Nexus, Reibun, Avalon, Shaberi and
Katachi. Each module is plain ES modules with no build step. An app takes a copy
of a released version, so it keeps working offline and only changes when someone updates
it on purpose.

Why it works this way: decision 002 in `ccn8-caleb/org-philosophy`
(`docs/decisions/002-keep-shared-web-modules-in-one-repository.md`).

## Modules

| Module | What's in it | Status |
| --- | --- | --- |
| [web-core](reference/web-core.md) | `util`, `pwa` (install and offline), `prefs` (language and theme), `ui` (toast, menus, modals, tooltips, IME-safe inputs), `icons` | 0.1.0 |
| [theme](reference/theme.md) | The font, design tokens and shared components, with a small `brand.css` per app so each one looks slightly different | 0.1.1 |
| [japanese](reference/japanese.md) | Kana input, IME reading capture, JMdict lookups | 0.1.2 |
| [drive](reference/drive.md) | Google sign-in, files in the app's hidden Drive folder, the three-way sync decision | 0.1.3 |
| [shell](reference/shell.md) | The page shell: nav, phone tab bar, ⋯ sheet, Data panel frame, version footer | 0.1.4 |
| [sw](reference/sw.md) | The service worker: network first, offline from the cache | 0.1.4 |
| [breakdown](reference/breakdown.md) | The shared half of sentence breakdown: display, connection threads, logic chart, Grammar and Library pages, saved sentences. Each app keeps its engine | 0.1.5 |
| [browsers](reference/browsers.md) | The browser tests apps run in CI: every page in Chromium, Chrome, Edge, Firefox and WebKit, phone sizes, offline and install, and a weekly real-Safari run. Copied into `tests/c8/`, never the site | 0.1.8 |

## Who uses what

| App | Modules | Its own settings |
| --- | --- | --- |
| Reibun | web-core, theme, japanese (`dict`), shell, sw, breakdown, browsers | `site/js/c8/config.js`, `site/css/brand.css`, `tests/browsers.json` |
| Kanji Nexus | web-core, theme, japanese, drive, shell, sw, browsers | `site/js/c8/config.js`, `site/css/brand.css` |
| Avalon | web-core (English first), theme, shell, sw, breakdown, browsers | `site/js/c8/config.js`, `site/css/brand.css` |
| Shaberi | web-core's `prefs`, `pwa` and `util`, sw, browsers; keeps its own icons, theme and page layout | `site/js/c8/config.js` |
| Katachi | theme's `tokens.css`, drive's `auth` and `files`, and browsers (built with Vite, its own components and merge) | `src/c8/config.js`, `src/brand.css` |

## Try them

The [playground](/playground/) runs every module on its own, outside any app. It runs
on this site, and from a checkout:

```sh
python3 -m http.server 8765    # then open http://localhost:8765/playground/
node --test tests/*.test.mjs   # what CI runs
```

## Where to next

- **Use the modules in an app:** [Adding the modules to an app](guides/adding-to-an-app.md).
- **Change a module:** [Releasing](guides/releasing.md), then copy the release into each app.
- **What each module exports:** [web-core](reference/web-core.md).
- **This site:** [Docs site](development/docs-site.md).
- **Decisions about the modules:** [Decision records](decisions/README.md).
- **What changed:** [Changelog](/changelog/).
