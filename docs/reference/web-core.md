# web-core

The browser helpers every concatn8 app used to carry its own copy of. Source:
`modules/web-core/`. An app copies it into `site/js/c8/web-core/` and imports from there
([Adding the modules to an app](../guides/adding-to-an-app.md)).

`prefs` and `pwa` read the app's `../config.js`. `ui` uses `prefs` and `icons`. `util`
and `icons` stand alone.

## prefs.js

Interface language (`ja` or `en`) and theme (`light` or `dark`), shared by every page and
kept in step across tabs. Saved in `localStorage` as `<storagePrefix>_lang` and
`<storagePrefix>_theme`. Before the person chooses, the language is `config.defaultLang`
and the theme is light. Fails on load if `config.js` is incomplete.

| Export | What it does |
| --- | --- |
| `getLang()`, `getTheme()`, `isEn()` | The current language and theme |
| `t(ja, en)` | The string for the current language |
| `tr({ ja, en })` | The field for the current language of a `{ ja, en }` object |
| `setLang(lang)`, `setTheme(theme)`, `toggleTheme()` | Change and save, then update the page and call listeners |
| `onPrefsChange(fn)` | Calls `fn('lang')` or `fn('theme')` on every change, including from another tab. Returns a function that stops it |
| `applyStaticText(root?)` | Fills in translated markup: `data-ja` / `data-en` set the text, `data-placeholder-ja` / `data-placeholder-en` the placeholder |

Every change also sets `data-theme`, `data-lang` and `lang` on `<html>` and the
`theme-color` meta to `config.themeColor[theme]`.

## pwa.js

Install prompt and offline support.

| Export | What it does |
| --- | --- |
| `registerServiceWorker()` | Registers `config.serviceWorker`. Does nothing on an insecure origin or without service worker support |
| `installAvailable()` | Whether the browser has offered to install the app (Chrome, Edge, Android) |
| `onInstallAvailable(fn)` | Calls `fn` when that changes |
| `promptInstall()` | Shows the browser's install prompt |

## ui.js

Small UI pieces. The styles they rely on (`.toast-banner`, `.popover-menu`,
`.modal-backdrop`, `.bilingual-tooltip`) live in each app's `base.css` for now.

| Export | What it does |
| --- | --- |
| `toast(msg, { action? })` | A snackbar. `action: { label, run }` adds a button |
| `openMenu({ anchor or x/y, items, align? })`, `toggleMenu(...)`, `closeMenu()` | A popover menu with keyboard support. Closes on an outside click, Escape, resize or choosing an item |
| `openModal(id)`, `closeModal(id)`, `anyModalOpen()`, `onModalClose(id, fn)` | Modals and bottom sheets. On phones a sheet's title bar swipes down to close |
| `choose({ title, message, options })` | A modal with several buttons. Resolves to the chosen option's `id`, or `null` if dismissed |
| `bindImeField(el, onChange, { onStart? })` | Calls `onChange(value, committed)` only outside IME composition, so Japanese input isn't cut off mid-word |
| `isTyping()` | Whether focus is in a text field |
| `initTooltips()` | Bilingual tooltips: `data-tip-ja` / `data-tip-en` show the other language on hover |
| `bindSwipe(handle, { onDown, onUp })` | Swipe gestures on a sheet's grab area |
| `isCompact()`, `isTouch()`, `onCompactChange(fn)` | The layout mode: phone (under 700px), tablet (touch) or desktop |

## icons.js

[Lucide](https://lucide.dev) icons (ISC), 24px, drawn in `currentColor` so they follow
the text colour and theme.

| Export | What it does |
| --- | --- |
| `icon(name, { cls? })` | The SVG markup. An unknown name is an error |
| `hydrateIcons(root?)` | Fills in every `<span data-icon="name">` |
| `registerIcons({ name: '<path …/>' })` | Adds an app's own icons. Reusing a shared name is an error, so an app can't change an icon every app shares |
| `iconNames()` | Every name, shared and added |

The [playground](/playground/) shows every icon.

## util.js

| Export | What it does |
| --- | --- |
| `escapeHtml(str)` | Escapes text for HTML |
| `toHiragana(str)`, `toKatakana(str)`, `fold(str)` | Kana conversion. `fold` also lowercases, for search |
| `isKanji(ch)`, `hasKana(str)`, `extractKanji(text)` | Character tests |
| `splitReadings(text)`, `joinReadings(list)` | Readings separated by `・` |
| `labelOf(key)` | A key without its `#suffix` |
| `debounce(fn, ms)` | Delays `fn` until calls stop for `ms` |
