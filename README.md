# concatn8-modules

Shared web modules for the concatn8 apps (Kanji Nexus, Reibun, Avalon, Shaberi and
jpconj). Each module is plain ES modules with no build step. An app takes a copy of a
released version, so it keeps working offline and only changes when someone updates
it on purpose. Why it works this way: decision 002 in `ccn8-caleb/org-philosophy`
(`docs/decisions/002-keep-shared-web-modules-in-one-repository.md`).

| Module | What's in it | Status |
|---|---|---|
| `web-core` | `util`, `pwa` (install and offline), `prefs` (language and theme), `ui` (toast, menus, modals, tooltips, IME-safe inputs), `icons` | 0.1.0 |
| Japanese text | Kana conversion, Japanese input, dictionary lookup | Planned |
| Drive sync | Google sign-in and file access | Planned |
| Sentence breakdown | Reibun and Avalon's engine and pages | Planned |

The theme (`base.css`) joins `web-core` in a later release.

## Try the modules

```bash
python3 -m http.server 8765    # then open http://localhost:8765/playground/
node --test tests/*.test.mjs   # what CI runs
```

The playground runs each module on its own, outside any app, with its own
[`modules/config.js`](modules/config.js).

## Adding the modules to an app

1. Copy a release into the app:

   ```bash
   tools/vendor.sh ../reibun/site/js/c8 web-core
   ```

   This writes `site/js/c8/web-core/`, `site/js/c8/version.js` and
   `site/js/c8/SHA256SUMS`. The first time, it also writes a starting
   `site/js/c8/config.js`.
2. Fill in `site/js/c8/config.js` for the app. It's the app's own file and copying a
   new release never touches it:

   ```js
   export default {
     storagePrefix: 'reibun',                                // reibun_lang, reibun_theme
     defaultLang: 'ja',                                      // 'ja' or 'en'
     themeColor: { light: '#ffffff', dark: '#0f172a' },      // <meta name="theme-color">
     serviceWorker: new URL('../../sw.js', import.meta.url), // the app's sw.js
   };
   ```

3. Import from the copy: `import { t } from '../c8/web-core/prefs.js'`.
4. Add the check to the app's CI, so an edit to the copy fails the build. Copy
   `tools/check-copy.sh` into the app's `tools/` and run:

   ```yaml
   - name: Shared modules are unedited
     run: tools/check-copy.sh site/js/c8
   ```

To update, run `vendor.sh` again with no module names: it refreshes every module the
app already has. Read the [changelog](CHANGELOG.md) first, since 0.x releases may
change anything.

**Never edit the copy in an app.** Fix the module here, release it, and copy the
release in. The check enforces this.

## Releasing

- Bump the patch number in `modules/version.js` and add a
  `## [x.y.z] — YYYY-MM-DD — Title` entry to [CHANGELOG.md](CHANGELOG.md). A test fails
  without it. The minor number only moves for a milestone called out on purpose.
- Branches: feature → `development` (checks only) → `master` (the release).

## Layout

```
modules/
  version.js         the release version, copied into every app
  config.js          the playground's config (each app has its own)
  web-core/          one folder per module
playground/          every module running on its own
tools/vendor.sh      copy a release into an app
tools/check-copy.sh  fail if an app's copy was edited
tests/               node --test; release.test.mjs checks the release rules
docs/decisions/      decisions that only concern the modules
```

Modules may import their own files (`./x.js`), another module (`../web-core/x.js`)
and `../config.js`, nothing else, because that's all an app's copy has. A test checks
it.
