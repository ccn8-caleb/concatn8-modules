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

Naming a module adds it: the modules the app already has are refreshed at the same
time, so the whole copy is always one release.

## Fill in the app's settings

`site/js/c8/config.js` is the app's own file: copying a new release never touches it.
The fields a module reads are required, and that module fails on load if one is
missing: web-core's `prefs` needs the first three, japanese's `dict` needs `dict`
(see [japanese](../reference/japanese.md#dictjs)), and drive needs `storagePrefix` and
`drive` (see [drive](../reference/drive.md#settings)), shell needs `shell` (see
[shell](../reference/shell.md#settings)), and breakdown needs `storagePrefix` and
`breakdown` (see [breakdown](../reference/breakdown.md#settings)).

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

## Use the theme

Copy `theme` in, then link its two stylesheets and the app's own `css/brand.css` on
every page, in this order, before the app's other stylesheets:

```html
<link rel="stylesheet" href="js/c8/theme/tokens.css">
<link rel="stylesheet" href="js/c8/theme/base.css">
<link rel="stylesheet" href="css/brand.css">
```

`css/brand.css` is the app's identity in the family. It sets only the brand tokens
([which, and how to pick them](../reference/theme.md#what-makes-each-app-different)):

```css
/* Reibun's colours in the concatn8 family theme (js/c8/theme). */
:root {
  --brand: #0369a1;
  --brand-emblem: linear-gradient(90deg, #0ea5e9, #0369a1);
}
[data-theme="dark"] {
  --brand: #0284c7;
}
```

Keep app-only styles in the app's own stylesheets, never in a copy of the theme. An app
built with a bundler, like Katachi, can `@import` `tokens.css` from its own stylesheet
instead; the bundler then takes the font along.

## Use the service worker

Copy `sw` in. The app's `sw.js`, at the site root, keeps the two lines
`bh static stamp` fills in at deploy and hands them to the shared core:

```js
const VERSION = 'dev';
const PRECACHE = [];
importScripts('js/c8/sw/core.js');
c8ServiceWorker({ name: 'reibun', version: VERSION, precache: PRECACHE });
```

Keep `name` as the cache prefix the app used before, so an update clears the old caches
([sw](../reference/sw.md)).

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
