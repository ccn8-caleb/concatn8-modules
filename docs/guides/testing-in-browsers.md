# Testing in browsers

Every concatn8 app runs the same browser tests once per change, on development. They
check that each page opens and works in Chromium, Chrome, Edge, Firefox and WebKit (the
engine in Safari), at desktop and phone sizes, that every page works offline, and that
the app can be installed. Real Safari runs once a week on macOS. What each test checks
and every setting: [browsers](../reference/browsers.md).

What automated tests can't see (installing on a real phone, the microphone, how it
feels) is in the checklist at the end, done by hand before a release that changes
the shell, the service worker or the manifest.

## Add the tests to an app

1. Copy them in, next to the app's own tests, never into the site:

   ```sh
   tools/vendor.sh ../reibun/tests/c8 browsers
   ```

2. Write `tests/browsers.json`: every page, a `ready` selector for each, and steps for
   the main thing each page does. Pick steps that work without an account, a
   microphone or the network beyond the site. Shell apps also switch the language,
   which checks the header (desktop) and the ⋯ sheet (phone).
3. Ignore what the run installs and writes, in `.gitignore`:

   ```text
   tests/c8/browsers/node_modules/
   browser-results.json
   browser-test-results/
   ```

4. Add a `tested` job and a `browsers` job to the deploy workflow, and make the build
   job need `browsers`, so a page that breaks in one browser never deploys. Kanji
   Nexus's `static.yml` is the reference:
   - `tested` (skipped on pull requests, `actions: read`) runs
     `node tests/c8/browsers/tested.mjs`. It says to test on every push to
     development and on manual runs, and on master only when development hasn't
     already passed the same code (see [When the tests run](../reference/browsers.md#when-the-tests-run)).
   - `browsers` needs `tested` and runs only `if: needs.tested.outputs.run == 'true'`.
     It stamps a copy of the site with `bh static stamp` (so the offline test checks
     the real precache), installs Playwright from the copy's `package.json`, runs the
     tests with `C8_SITE` pointing at the copy, and writes the results table to the
     run's summary page. A built app (Katachi) builds first and serves `dist`.
   - The build job's `if:` starts with `!cancelled() && !failure() &&`, so a skipped
     `browsers` job doesn't stop the deploy and a failed one does.
   - Every job after that with no `if:` of its own (usually `deploy`) needs
     `if: ${{ !cancelled() && needs.build.result == 'success' }}`. GitHub skips a job
     when any job it depends on, even indirectly, was skipped, so without it a release
     that skipped the browser tests builds but never deploys.
5. Check the copy in the lint job too: `tools/check-copy.sh tests/c8`.
6. Add `.github/workflows/safari.yml` for the weekly real-Safari run (Kanji Nexus's is
   the reference).

## Run them on your computer

```sh
npm install --prefix tests/c8/browsers --no-package-lock
tests/c8/browsers/node_modules/.bin/playwright install chromium firefox webkit
tests/c8/browsers/node_modules/.bin/playwright test -c tests/c8/browsers/playwright.config.mjs
node tests/c8/browsers/summary.mjs
```

`C8_BROWSERS=firefox` runs one browser; `C8_SITE=/tmp/site` serves a stamped copy
(stamp a copy, never `site/` itself). Without a stamp, set `"precache": false` for the
run or the offline test fails, because nothing is precached. `tools/check-copy.sh`
ignores the installed `node_modules`.

## When a browser fails

The run's summary page has the table and one line per failure. Screenshots of failed
pages are kept for 14 days as the `browser-test-results` artifact.

- A bug in the app: fix it. If it's in a shared module, fix it here and release.
- A bug in the browser, or something the test runner can't do: list it under `known`
  in `tests/browsers.json` with the reason, and show it as ⚠️ in the README with a note.
  The run stays green, and fails again the day the problem goes away, so the entry
  gets removed.
- Never delete a step or a page to make a browser pass.

## Update the README

The README's "Browsers and PWA" table follows the results (see the README layout in
org-philosophy). After a run: ✅ for what passed, ⚠️ with a note for what's known,
❌ for what fails, and the date with "automated" in the last column. Rows that only a
person can check (a real Android phone, an iPhone) keep ❔ until someone does.

## By-hand checklist for phones

Before a release that changes the shell, the service worker or the manifest, on a real
Android phone (Chrome) and a real iPhone (Safari):

1. Open the site. Every page in the nav opens, in both languages and both themes.
2. Install it: Android, ⋯ → **Install app**; iPhone, Share → **Add to Home Screen**.
   It opens from the home screen without the browser's address bar.
3. Turn on airplane mode, open the installed app, and visit every page. Use the main
   feature offline too (Breakdown in Reibun and Avalon, after one use online so the
   language data is cached). The automated offline test does the same in each
   engine, but not on a real phone or an installed app.
4. Turn the network back on, deploy a new version, and open the app twice: the second
   time shows "Updated to vX".
5. For apps that use them: the microphone (Shaberi), Google Drive sign-in (Kanji Nexus,
   Katachi), and Japanese input with the phone's keyboard.

Record the result in the README table with the date, "by hand" and the device.
