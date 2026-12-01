# theme

The concatn8 family look: one font, one set of design tokens and the components every
app shares, with a small `brand.css` per app so each one is slightly different. Source:
`modules/theme/`. An app copies it into `site/js/c8/theme/`
([Adding the modules to an app](../guides/adding-to-an-app.md#use-the-theme)).

The theme is CSS only, so it doesn't read `config.js`.

## Files

| File | What it holds |
| --- | --- |
| `tokens.css` | The Inter font (`'concatn8 Latin'`, Latin only; Japanese uses the platform's font) and the design tokens for the light and dark themes |
| `base.css` | Header, hub navigation, toolbar buttons, menus, dialogs, toasts, tooltips, forms and the tablet and phone layouts. Needs `tokens.css` first |
| `inter-latin.woff2`, `inter-LICENSE.txt` | The font `tokens.css` loads, and its licence (SIL OFL 1.1) |

An app with its own components can take `tokens.css` alone. Katachi does this.

## What makes each app different

Each app's own `css/brand.css`, loaded after the theme, sets three tokens:

| Token | What it changes | If it's missing |
| --- | --- | --- |
| `--brand` | The accent (`--accent-primary`): primary buttons, the active tab, links, focus rings, the app picker. It also tints the page background by 3% (5% in the dark theme) | concatn8 blue (`#2563eb`, `#3b82f6` in the dark theme) |
| `--brand` under `[data-theme="dark"]` | The accent in the dark theme | The light theme's `--brand` |
| `--brand-emblem` | A gradient, drawn as a 2px stripe along the bottom of the header (`#top-bar`) | No stripe |

Everything else stays the same in every app: shapes, spacing, type, the shared colours
(`--accent-secondary`, `--accent-amber`, `--danger`) and the components. That is what
makes the apps feel like one family.

Take `--brand-emblem` from the app's emblem in the app picker
(`static/shared/concatn8-apps.js` on concatn8.com), so the app and its icon match. Pick
`--brand` from the same hue, dark enough that white button text stays readable (a
contrast of at least 4.5 to 1 in the light theme).

| App | `--brand` (light / dark) | `--brand-emblem` |
| --- | --- | --- |
| Kanji Nexus | `#2563eb` / `#3b82f6` | `#3b82f6` → `#1e40af` |
| Reibun | `#0369a1` / `#0284c7` | `#0ea5e9` → `#0369a1` |
| Avalon | `#7c3aed` / `#8b5cf6` | `#7c3aed` → `#4c1d95` |
| Katachi | `#047857` / `#059669` | `#10b981` → `#047857` |

Shaberi doesn't use the theme: its own, louder theme is on purpose.

The [playground](/playground/) has every app's `brand.css`, so you can compare them.

## Tokens

The main ones. `tokens.css` has all of them, for both themes.

| Token | Use |
| --- | --- |
| `--bg-page`, `--bg-surface`, `--bg-elevated` | Page, cards and header, raised controls |
| `--text-main`, `--text-muted`, `--border-color` | Text and lines |
| `--accent-primary` | The app's accent, from `--brand`. Don't set it directly |
| `--accent-secondary`, `--accent-purple`, `--accent-amber`, `--danger` | Shared colours with fixed meanings |
| `--shadow-sm`, `--shadow-md`, `--shadow-lg` | Elevation |
| `--header-h`, `--header-total`, `--tabbar-h`, `--kb-offset` | Layout sizes (`--header-total` includes the phone's notch) |
| `--font`, `--font-mono` | Fonts |

For a tint of the accent, mix it rather than writing its colour:
`color-mix(in srgb, var(--accent-primary) 12%, transparent)`.
