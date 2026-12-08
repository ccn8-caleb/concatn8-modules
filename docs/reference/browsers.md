# browsers

The browser tests every concatn8 app runs in CI, once per change: Playwright smoke
tests in each engine people use, plus a weekly run in real Safari. Source: `modules/browsers/`. Unlike the
other modules, it never ships with the site: an app copies it into `tests/c8/`, and
its settings live in `tests/browsers.json`. How to add it to an app:
[Testing in browsers](../guides/testing-in-browsers.md).

## What it checks

| Test | Passes when |
| --- | --- |
| `open <page>` | The page loads, its `ready` selector appears, and nothing throws or logs an error |
| `use <page>` | The page's `steps` (type, click, see a result) all work, with no errors |
| `offline` | After one visit to the first page and one use of each page that has steps, every page opens again with the network off, from the service worker's cache, and its steps work again |
| `install` | The manifest has a name, a start URL, a standalone display and 192 and 512 px icons that load, and a service worker is active. Chromium-based browsers only: Firefox and Safari don't install from the manifest |

Errors are uncaught exceptions, unhandled rejections and `console.error` messages. A
request to another site that fails (the hosted app picker, Google) doesn't count: it
isn't the app's file, and the test runner's network may not reach it. Offline, failed
requests don't count either, in any engine's wording, nor does an uncaught network
error from a fetch for something not cached yet (Reibun's tokenizer dictionary, which
downloads on first use). The offline test uses each page with steps once online, as a
person would, clears `localStorage` and `sessionStorage` (so a language toggle or a
started drill starts over; the service worker's cache stays), then opens every page
offline and runs its steps again. That is what checks a page's main feature works
offline (Breakdown in Reibun and Avalon). A page whose steps can't work offline sets
`"offlineSteps": false` and only has to open.

Firefox logs "ServiceWorker intercepted the request and encountered an unexpected
error" when a page is left while one of its workers is still loading a file through
the service worker, because the load is cancelled. It counts as a failed request, not
an error: the offline steps are what show the file loads when the page waits for it.

WebKit logs a failed request as "Fetch API cannot load <url>." (or `XMLHttpRequest`,
`EventSource`), even when the app catches the rejection. Playwright reports that line
as an uncaught error, cut at its first colon (inside `http://`), so it shows as
`uncaught: /localhost:4173/…`. It counts as a failed request too. The wording for
every engine is in `errors.mjs`.

## When the tests run

They run once per change, to keep CI minutes down. `tested.mjs` decides, in a small
`tested` job before `browsers`:

| Run | Browser tests |
| --- | --- |
| Pull request | Skipped |
| Push to development | Always |
| Manual run (workflow_dispatch) | Always |
| Push to master (a release) | Only if no run of the same workflow on development passed the `browsers` job for the same git tree. A release merged before development's run finished, or a commit pushed straight to master, is tested before it deploys |

Code is matched by tree, not commit, because a merge into master makes a new commit
with the same files. When GitHub's API can't answer, it tests. The decision is on the
run's summary page, with a link to the development run it relied on.

## Browsers

| Name | What it is |
| --- | --- |
| `chromium` | Playwright's Chromium, desktop size |
| `chrome` | Google Chrome, from the runner image |
| `edge` | Microsoft Edge, from the runner image |
| `firefox` | Playwright's Firefox, desktop size |
| `webkit` | Playwright's WebKit (the engine in Safari), desktop size |
| `android` | Chromium as a Pixel 7: phone size, touch, mobile user agent |
| `iphone` | WebKit as an iPhone 14: phone size, touch, mobile user agent |

Real Safari runs separately, weekly, through `safari.mjs` on macOS. Opera, Brave,
Vivaldi and Samsung Internet are Chromium-based, so the Chromium rows cover them.

## Settings: tests/browsers.json

```json
{
  "site": "site",
  "pages": [
    {
      "path": "index.html",
      "ready": "#nexus-hub-controls button",
      "steps": [
        { "fill": "#bd-text", "text": "雨が降ったので、家にいました。" },
        { "click": "#bd-run" },
        { "see": "#bd-output .sentence-line", "timeout": 90000 },
        { "click": "[data-set-lang='en']", "only": "desktop" },
        { "click": "#hub-tab-more", "only": "phone" },
        { "click": "[data-more='en']", "only": "phone" },
        { "see": "html[lang='en']" }
      ]
    },
    { "path": "library.html", "ready": "#lib-count" }
  ]
}
```

| Field | Default | What it is |
| --- | --- | --- |
| `site` | `site` | The folder to serve. `C8_SITE` overrides it (CI points it at the stamped copy) |
| `pages` | required | The pages, first one first: the offline and install tests start there |
| `pages[].path` | required | The page's path under the site |
| `pages[].ready` | required | A CSS selector that appears once the page's script has run |
| `pages[].readyTimeout` | 30000 | How long to wait for it, in ms |
| `pages[].steps` | none | What to do on the page (below) |
| `pages[].offlineSteps` | `true` | `false` when the steps need the network: offline, the page only has to open |
| `offline` | `true` | `false` for an app without a service worker: no offline test, and the install test doesn't look for one |
| `precache` | `true` | `false` when the served site isn't stamped (its service worker caches pages as they're visited): the offline test visits each page first, not only those with steps |
| `install` | `true` | `false` for a site that isn't an app (no manifest) |
| `ignoreErrors` | none | Regular expressions for error messages that don't count. Say why in the commit |
| `known` | none | Known problems, reported as ⚠️ instead of failing: `{ "firefox": { "offline": "why" } }`. A known problem that starts passing fails the run, so the entry gets removed |

The loader fails with the file's name and what's missing when a page has no `path` or
`ready`, or a step has none of the kinds below.

### Steps

| Step | What it does |
| --- | --- |
| `{ "fill": sel, "text": "…" }` | Types into the first match |
| `{ "click": sel }` | Clicks the first match |
| `{ "press": sel, "key": "Enter" }` | Presses a key in the first match |
| `{ "see": sel, "min": 1, "text": "…" }` | Waits for at least `min` matches, and for the first to contain `text` |
| `{ "goto": "page.html" }` | Opens another page |

Every step takes `timeout` (ms, default 30000) and `only`: `"desktop"` or `"phone"`,
for controls that differ by screen size (the language buttons are in the header on
desktop and in the ⋯ sheet on phones).

## Files

| File | What it does |
| --- | --- |
| `playwright.config.mjs` | The browsers, the static server, the reporters |
| `smoke.spec.mjs` | The tests above |
| `app-config.mjs` | Reads and checks `tests/browsers.json` |
| `errors.mjs` | How each engine words a failed request, for telling it from a real error |
| `serve.mjs` | A static server with the apps' MIME types: `node serve.mjs <dir> <port>` |
| `summary.mjs` | Turns the results into the README table, on the run's summary page |
| `tested.mjs` | Whether this run needs the tests (above): writes `run=true` or `run=false` to the job's outputs |
| `safari.mjs` | Real Safari through safaridriver: pages open and start, steps work, the service worker takes control |
| `package.json` | The Playwright version (`@playwright/test`, exact) |

### Environment

| Variable | Default | What it does |
| --- | --- | --- |
| `C8_BROWSERS` | all | Comma-separated browser names to run, e.g. `chromium,firefox` |
| `C8_SITE` | the config's `site` | The folder to serve |
| `C8_PORT` | `4173` | The server's port |
| `C8_BROWSERS_CONFIG` | `tests/browsers.json` | The settings file |
| `C8_RESULTS` | `browser-results.json` | The JSON results `summary.mjs` reads |
| `C8_OUTPUT` | `browser-test-results` | Screenshots and traces of failures |
| `C8_TESTED_BRANCH` | `development` | The branch whose passing runs `tested.mjs` trusts |
| `C8_TESTED_JOB` | `browsers` | The job that must have passed there |
| `SAFARIDRIVER_URL` | `http://localhost:4444` | Where `safari.mjs` finds safaridriver |
