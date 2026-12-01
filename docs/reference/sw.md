# sw

The service worker every concatn8 app shares, taken from Kanji Nexus 0.6.10 (Reibun,
Avalon and Shaberi had copies). Source: `modules/sw/core.js`. It's a classic script
rather than a module, so every browser can load it into a worker, and it reads no config.

What it does:

- **Online:** every same-origin GET goes to the network, so a deploy shows at once, and
  the answer refreshes the cache. Pages skip the browser's HTTP cache, so a new deploy's
  HTML and its new `?v=` asset URLs arrive together.
- **Slow network:** after 4 seconds, the cached copy if there is one.
- **Offline:** the cached copy. A page that was never cached gets the start page
  (`index.html` or `/`). Pages are cached without their query, so one entry serves every
  deep link.
- **Install:** the whole precache list, so every page works offline after one visit.
- **Activate:** deletes this app's caches from earlier deploys.
- **The concatn8 app picker** hosted on concatn8.com: network first, kept in a cache
  (`concatn8-shared`) that deploys don't clear. Every other cross-origin request (Google
  sign-in, Drive, CDNs) is left to the browser.

## Using it

The app's `sw.js` sits at the site root, so it controls every page. `bh static stamp`
fills in `VERSION` (the build) and `PRECACHE` (every file) at deploy; locally they stay
as below and pages are cached as they're visited.

```js
const VERSION = 'dev';
const PRECACHE = [];
importScripts('js/c8/sw/core.js');
c8ServiceWorker({ name: 'reibun', version: VERSION, precache: PRECACHE });
```

`c8ServiceWorker(options)`:

| Option | What it is |
| --- | --- |
| `name` | Cache prefix: this deploy's cache is `<name>-<version>`, and other `<name>-…` caches are deleted on activate. Keep the prefix the app used before |
| `version` | The build, from `VERSION` |
| `precache` | File URLs, from `PRECACHE` |
| `cacheFirst` | Optional: `[{ cache, match(url) }]`. Requests `match` accepts come from their own cache first and are fetched only once. For big files that never change under one name, like Reibun's tokenizer dictionary (`reibun-kuromoji-0.1.2`). These caches survive deploys; rename one to replace its files |
| `networkTimeoutMs` | How long to wait before serving the cache, default 4000 |

It throws at once without `name`, `version` or `precache`. Browsers check imported
scripts for changes too, and `VERSION` changes every deploy, so a new release of `sw`
reaches people with the next deploy.

The playground registers one (`playground/sw.js`); its [shell page](/playground/shell.html)
shows when it's running.
