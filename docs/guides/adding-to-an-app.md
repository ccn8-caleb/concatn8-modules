# Adding the modules to an app

An app never imports the modules from this repository. It holds a copy of one release
in `site/js/c8/`, checked by its CI, and its own settings next to it.

## Copy a release in

From a checkout of this repository, at the release you want:

```sh
tools/vendor.sh ../reibun/site/js/c8 web-core
```

This writes `site/js/c8/web-core/`, `site/js/c8/version.js` (the release) and
`site/js/c8/SHA256SUMS` (a checksum per copied file). The first time, it also writes a
starting `site/js/c8/config.js`.

## Fill in the app's settings

`site/js/c8/config.js` is the app's own file: copying a new release never touches it.
Every field is required, and `prefs` fails on load if one is missing.

```js
export default {
  storagePrefix: 'reibun',                                // reibun_lang, reibun_theme
  defaultLang: 'ja',                                      // 'ja' or 'en'
  themeColor: { light: '#ffffff', dark: '#0f172a' },      // <meta name="theme-color">
  serviceWorker: new URL('../../sw.js', import.meta.url), // the app's sw.js
};
```

Keep the `storagePrefix` the app used before, so people's language and theme carry over.

## Import from the copy

```js
import { t } from '../c8/web-core/prefs.js';
import { toast } from '../c8/web-core/ui.js';
```

An app can use only some of a module. Shaberi imports `prefs`, `pwa` and `util` and keeps
its own icons; the other files are copied but never loaded by its pages.

## Check the copy in CI

Copy `tools/check-copy.sh` into the app's `tools/` and add a step, so an edit to the copy
fails the build:

```yaml
- name: Shared modules are unedited
  run: tools/check-copy.sh site/js/c8
```

**Never edit the copy in an app.** Fix the module here, [release](releasing.md) it, and
copy the release in.

## Update to a new release

Read the [changelog](/changelog/) first: 0.x releases may change anything, and an entry
says what an app must change when an export changes. Then run `vendor.sh` again with no
module names. It refreshes every module the app already has and leaves `config.js` alone.

```sh
tools/vendor.sh ../reibun/site/js/c8
```
