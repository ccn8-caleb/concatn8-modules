# shell

The page shell every concatn8 app page shares, taken from Kanji Nexus 0.6.10 (Reibun and
Avalon had copies). Source: `modules/shell/hub.js`. It needs web-core, so copy both.

It draws:

- the nav: pills in the header on wide screens, a tab bar at the bottom on phones;
- the header controls: the concatn8 app picker, Data, language and theme;
- the ⋯ sheet on phones: Data, language, theme and Install;
- the Data panel's frame: the title, the app's own blocks, the buttons pages and plugins
  register by section, the sync status, and the version footer with the credits;
- a one-time "Updated to vX" toast with a link to the changelog, and a console handle
  (`window.REIBUN_VERSION`, named after `storagePrefix`).

It also registers the service worker (web-core's `pwa`). What only the app knows, its
data and its picker copy, comes in through `initShell`'s options.

## Settings

```js
// site/js/c8/config.js
import { APP_VERSION, BUILD, BUILD_DATE, CHANGELOG_URL } from '../core/version.js';
export default {
  storagePrefix: 'reibun',  // also names reibun_seen_version
  // …other modules' fields
  shell: {
    name: 'Reibun',          // nav label, version footer, console
    pickerId: 'reibun',      // this app's id in the concatn8 app picker
    pages: [                 // the nav, in order
      { id: 'breakdown', ja: '文の分析', en: 'Breakdown', tipJa: '…', tipEn: '…', file: 'index.html', icon: 'breakdown' },
    ],
    version: { app: APP_VERSION, build: BUILD, date: BUILD_DATE, changelog: CHANGELOG_URL },
    credits: [               // lines under the version: label, then HTML
      { ja: '辞書データ', en: 'Dictionary data', html: '<a href="…">JMdict</a> © EDRDG, CC BY-SA 4.0' },
    ],
  },
};
```

`hub.js` fails on load without `storagePrefix`, `name`, `pickerId`, at least one page and
`version.app`, `version.build` and `version.changelog`. `icon` is a name from web-core's
`icons`.

Each page has the two header slots and calls `initShell` from its entry module:

```html
<header id="top-bar">
  <div class="brand-group">
    <span class="brand-title" data-ja="例文" data-en="Reibun">例文</span>
    <div id="nexus-hub-slot"></div>
  </div>
  <div id="nexus-hub-controls"></div>
</header>
```

## Exports

| Export | What it does |
| --- | --- |
| `initShell(pageId, options?)` | Draws the shell for the page whose `id` is `pageId`, redraws it when the language changes, and starts tooltips, the service worker and the update notice. Options below |
| `PAGES` | `config.shell.pages` |
| `versionLabel()` | `"v0.2.0 · build e9a6960 · 2026-11-25"`, or `"v0.2.0 · dev build"` locally |
| `registerDataAction(action)` | Adds a button to the Data panel: `{ id, section, ja, en, icon?, run(ctx), label?(), hidden?(), primary?() }`. `section` is `sync`, `import`, `transfer` or `tools`; a section with no visible buttons isn't shown |
| `setSyncStatus(status)` | `{ tone: 'ok' \| 'busy' \| 'warn' \| 'error', detail }` shows a badge on the Data buttons and the detail in the panel's sync section; `null` clears it |
| `openDataPanel()` | Opens the Data panel |
| `refreshDataPanel()` | Redraws it if it's open, after a plugin's state changed |
| `pluginContext(extra?)` | What `run(ctx)` and a sync plugin's `install(ctx)` receive: `toast`, `t`, `isEn`, `closePanel`, `refreshPanel`, `setSyncStatus`, `registerDataAction`, then `options.context` and `extra` |

### initShell options

| Option | What it is |
| --- | --- |
| `mountPicker(slot, { current, lang })` | The app's copy of `mountSharedAppPicker` from `core/concatn8-apps.js`, which stays in the app because concatn8.com hosts the picker. Returns `{ destroy() }` |
| `dataPanel` | The app's own blocks: `note()` (the line under the title), `top()` and `bottom()` (HTML before and after the registered sections) and `bind(panel)` (wires their buttons). Each returns a string; `bind` runs after every draw |
| `context` | Fields added to every plugin context, such as the app's `store` |
| `onRender()` | Runs after each draw (first draw and language changes), for the app's own header parts such as Kanji Nexus's map switcher |

An app keeps a small `core/hub.js` that calls `initShell`, adds its Data panel blocks and
loads its data, and re-exports what its pages import:

```js
export { PAGES as APPS, registerDataAction, setSyncStatus } from '../c8/shell/hub.js';

export async function initPage(pageId) {
  initShell(pageId, { mountPicker: mountSharedAppPicker, dataPanel, context: { store } });
  await store.load();
  return { store };
}
```

The playground's [shell page](/playground/shell.html) runs the shell with a sample Data
panel and the sync badge's four tones.
