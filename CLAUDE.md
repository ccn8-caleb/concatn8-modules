# concatn8-modules — notes for agents

Shared browser modules for the concatn8 apps, copied into each app at a released
version. Plain ES modules, no build step, no dependencies. How apps take a copy, the
config each app provides, and the release steps: [README.md](README.md).

Follow the AI build rules in the private repository `ccn8-caleb/org-philosophy`
(`ai-build-rules.md`); its `docs/project-conventions.md` holds the branch, version and
changelog conventions this repository shares with the other concatn8 projects, and its
`docs/decisions/002-…` explains why the modules live here. If this session can't read
that repository, say so before starting.

- Before calling a change done, run `make check` (module tests, then gofmt, vet and
  tests for the docs site), and open the playground (`make docs`, then `/playground/`)
  for anything visual.
- Docs site: Markdown in `docs/` (Diátaxis: guides, reference, development,
  decisions), served by `tools/docs` (Go, copied from build-helpers). Every change that
  adds or alters an export updates `docs/reference/<module>.md` in the same change.
  `go test ./tools/docs` fails on broken links. How it works: `docs/development/docs-site.md`.
- A module imports only its own files, other modules (`../<module>/x.js`) and
  `../config.js`. Anything app-specific (storage keys, colours, paths, text) comes from
  the app's `config.js`, never from code. When adding a config field, make the module
  fail on load if it's missing, and document it in `docs/guides/adding-to-an-app.md`
  and `modules/config.js`.
- Every change here eventually reaches every app. Keep exports backwards compatible
  where it's cheap; when it isn't, say exactly what an app must change in the
  CHANGELOG entry.
- Versioning: patch bump per release in `modules/version.js` plus a
  `## [x.y.z] — YYYY-MM-DD — Title` entry in CHANGELOG.md (a test enforces it). Minor
  bumps only when the user calls a milestone. 0.x is alpha.
- Branches: feature → `development` (checks only) → `master`. Only the owner merges to
  `master`.
- Decisions that only concern the modules go in `docs/decisions/` here, using the
  template in org-philosophy's `docs/decisions/README.md`. Decisions that change how
  every project is built go in org-philosophy.
- New playground section for every new module or user-visible feature.
