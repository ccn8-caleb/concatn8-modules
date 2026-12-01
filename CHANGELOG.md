# Changelog

Shared web modules for the concatn8 apps. The version lives in `modules/version.js`;
every release needs an entry here (a test checks it). Every release bumps the patch
number. The minor number only moves for a milestone called out on purpose. 0.x is
alpha: anything may change between releases, so read the entry before copying a new
release into an app.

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
