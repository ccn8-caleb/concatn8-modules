# concatn8-modules — notes for agents

Shared browser modules for the concatn8 apps, copied into each app at a released
version. Plain ES modules, no build step, no dependencies. How apps take a copy, the
config each app provides, and the release steps: [README.md](README.md).

Follow the AI build rules in the private repository `ccn8-caleb/org-philosophy`
(`ai-build-rules.md`); its `docs/project-conventions.md` holds the branch, version and
changelog conventions this repository shares with the other concatn8 projects, and its
`docs/decisions/002-…` explains why the modules live here. If this session can't read
that repository, say so before starting.

- Before calling a change done, run `node --test tests/*.test.mjs`, and open the
  playground (`python3 -m http.server`, then `/playground/`) for anything visual.
- A module imports only its own files, other modules (`../<module>/x.js`) and
  `../config.js`. Anything app-specific (storage keys, colours, paths, text) comes from
  the app's `config.js`, never from code. When adding a config field, make the module
  fail on load if it's missing, and document it in README and `modules/config.js`.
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
