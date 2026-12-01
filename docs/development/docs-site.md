# Docs site

This site is served by a small Go program in the repository, `tools/docs`, copied from
build-helpers' docs site with the same look. It runs locally as a live preview while you
work, and every push to `master` publishes it to
**[modules-docs.concatn8.com](https://modules-docs.concatn8.com)**.

## Running it

```sh
make docs                      # same as: go run ./tools/docs
# open http://localhost:6060
```

Run it from the repository root. Flags: `-addr` (default `localhost:6060`), `-dir` (default
`docs`), `-watch=false` to stop rebuilding on changes to the server itself, and
`-export DIR` to write static files instead of serving (see [Deployment](#deployment)).

Leave it running while you work: open pages reload by themselves when anything in `docs/`
changes.

## What's on it

| Content | Comes from | Updates when |
| --- | --- | --- |
| Pages | Markdown files in `docs/` | On save: files are re-read on every request |
| [Changelog](/changelog/) | `CHANGELOG.md` | On save |
| [Playground](/playground/) | `playground/` and `modules/`, served as they are | On reload |
| Version at the foot of the sidebar | `modules/version.js` | On reload |

The playground on the site is the same one you get from `python3 -m http.server` in a
checkout, so what you try there is the current code of every module.

**Rebuilding the server.** Once a second, the server checks the size and modification
time of its own sources: the `.go` files, the embedded layout and assets in `tools/docs/`
(`.html`, `.css`, `.svg`, `.woff2`), and `go.mod` and `go.sum`. When something changes,
it runs `go build ./tools/docs` into `~/.cache/concatn8-modules-docs/` and replaces itself
with the new binary, keeping the same flags and port. If the build fails, the previous
version keeps serving and every page shows the compiler errors in a red banner.

## Look and feel

The same as build-helpers' docs: Kanji Nexus's slate and blue colour tokens for light and
dark mode, the bundled Inter typeface, and the powerline brand in the header, here
reading `modules /docs`. The light/dark toggle is remembered per browser; until it's
used, the site follows the OS setting.

| File | Contents |
| --- | --- |
| `tools/docs/layout.html` | Page skeleton: header, sidebar, theme toggle, phone drawer, live reload |
| `tools/docs/assets/site.css` | All styles. Colours are CSS variables at the top: light in `:root`, dark in `[data-theme='dark']` |
| `tools/docs/assets/badge.svg` | The favicon, the same mark as in the header |
| `tools/docs/assets/inter-latin.woff2` | Inter, Latin subset. Licensed under the SIL OFL (`inter-LICENSE.txt`, served next to it) |

When build-helpers' docs style changes, copy the change across.

## Writing pages

- Every `.md` file under `docs/` is a page. `docs/a/b.md` is served at `/a/b/`, and
  `docs/a/index.md` or `docs/a/README.md` at `/a/`.
- The first `# Heading` is the page's title in the sidebar.
- Top-level pages come first in the sidebar, then sections (subdirectories) in the order
  set by `sectionOrder` in `tools/docs/site.go`, with titles from `sectionTitles`.
- **Linking:** use relative links to the `.md` file, e.g.
  `[Releasing](../guides/releasing.md#steps)`. They work on GitHub, and on the site
  they're rewritten to absolute URLs (`/guides/releasing/#steps`). Link the playground as
  `/playground/` and the changelog as `/changelog/`.
- Headings get automatic anchors: `## Rules a module follows` becomes
  `#rules-a-module-follows`.
- Markdown is GitHub-flavoured. A `> ` block quote renders as a highlighted callout.

## Deployment

`.github/workflows/ci.yml` runs the checks on every push and pull request (the browser tests
only once per change: see [When the tests run](../reference/browsers.md#when-the-tests-run)). On `master`
it then exports the site and deploys it with GitHub Pages:

```sh
go run ./tools/docs -export _site -cname modules-docs.concatn8.com \
  -asset-version "${GITHUB_SHA::12}" -build-date "$(git log -1 --format=%cs)"
```

This writes every page as `<url>/index.html`, plus `404.html`, the assets under
`_assets/`, `playground/` and `modules/`, a `CNAME` file and `.nojekyll`. Asset URLs
carry the commit SHA, so browsers never mix files from two deploys. To preview an
export locally (`make docs-export` writes `_site/`, which must be empty or missing):

```sh
go run ./tools/docs -export /tmp/site && python3 -m http.server -d /tmp/site 8000
```

**Hosting** (set up once, by the owner):

- **Pages:** the repository's Pages source is "GitHub Actions", with the custom domain
  `modules-docs.concatn8.com` set in *Settings → Pages*.
- **DNS:** `modules-docs` is a `CNAME` record on Cloudflare pointing to
  `ccn8-caleb.github.io`, like `build-docs`.

If **deploy** fails to find the artifact, use *Re-run failed jobs*.

## Checks

`go test ./tools/docs` covers both ways the site is served. On the dev server every page
renders and the playground and modules are served. The static export is checked the way
a static host serves it: every internal link, stylesheet and script must be an actual
file, and every `#anchor` must exist on its target page.
