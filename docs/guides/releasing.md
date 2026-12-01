# Releasing

Every change to a module eventually reaches every app, so each one goes out as a
numbered release.

## Steps

1. Make the change on a feature branch. Keep exports backwards compatible where it's
   cheap. When it isn't, the changelog entry says exactly what an app must change.
2. Add or update the module's section in the [playground](/playground/) for anything
   visible, and a test in `tests/`.
3. Bump the patch number in `modules/version.js` and add a
   `## [x.y.z] — YYYY-MM-DD — Title` entry to `CHANGELOG.md`. A test fails without it.
   The minor number only moves for a milestone called out on purpose. 0.x is alpha.
4. Run what CI runs:

   ```sh
   node --test tests/*.test.mjs
   go vet ./... && go test ./...   # the docs site
   ```

5. Open a pull request into `development` (checks only). The owner merges
   `development` into `master`, which is the release and publishes this site.
6. Copy the release into each app with [`vendor.sh`](adding-to-an-app.md#update-to-a-new-release).

## Rules a module follows

- A module imports only its own files (`./x.js`), other modules (`../web-core/x.js`) and
  `../config.js`, because that's all an app's copy has. A test checks it.
- Anything app-specific (storage keys, colours, paths, text) comes from the app's
  `config.js`, never from code. A new config field makes the module fail on load when
  it's missing, and is documented in [Adding the modules to an app](adding-to-an-app.md)
  and `modules/config.js`.
- Decisions that only concern the modules go in [decision records](../decisions/README.md).
