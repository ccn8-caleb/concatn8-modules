// Each module on its own, with the playground's ../modules/config.js.
import { C8_MODULES_VERSION } from '../modules/version.js';
import { getLang, getTheme, setLang, toggleTheme, onPrefsChange, applyStaticText } from '../modules/web-core/prefs.js';
import { toast, openMenu, choose, initTooltips, bindImeField } from '../modules/web-core/ui.js';
import { icon, iconNames, hydrateIcons } from '../modules/web-core/icons.js';
import { toHiragana, toKatakana, splitReadings } from '../modules/web-core/util.js';

const $ = (id) => document.getElementById(id);
$('version').textContent = `v${C8_MODULES_VERSION}`;

const showPrefs = () => ($('prefs-state').textContent = `lang=${getLang()} theme=${getTheme()}`);
onPrefsChange(showPrefs);
showPrefs();
applyStaticText();
$('lang').addEventListener('click', () => setLang(getLang() === 'ja' ? 'en' : 'ja'));
$('theme').addEventListener('click', toggleTheme);

initTooltips();
$('toast').addEventListener('click', () => toast('保存しました / Saved'));
$('toast-undo').addEventListener('click', () =>
  toast('削除しました / Deleted', { action: { label: 'Undo', run: () => ($('ui-state').textContent = 'undo ran') } })
);
$('menu').addEventListener('click', (e) =>
  openMenu({
    anchor: e.currentTarget,
    items: [
      { heading: 'Menu' },
      { id: 'a', label: 'With icon', icon: 'search', run: () => ($('ui-state').textContent = 'chose a') },
      { id: 'b', label: 'Checked', checked: true, run: () => ($('ui-state').textContent = 'chose b') },
      { separator: true },
      { id: 'c', label: 'Disabled', disabled: true, run: () => {} },
    ],
  })
);
$('choose').addEventListener('click', async () => {
  const picked = await choose({
    title: 'Choose',
    message: 'Resolves to the chosen id, or null when dismissed.',
    options: [
      { id: 'keep', label: 'Keep' },
      { id: 'delete', label: 'Delete', tone: 'danger' },
      { id: 'ok', label: 'OK', tone: 'primary' },
    ],
  });
  $('ui-state').textContent = `choose → ${picked}`;
});

const showKana = () => {
  const v = $('kana').value;
  $('kana-out').textContent = `${toHiragana(v)} | ${toKatakana(v)} | ${JSON.stringify(splitReadings(v))}`;
};
bindImeField($('kana'), showKana);
showKana();

const grid = $('icon-grid');
for (const name of iconNames()) {
  const cell = document.createElement('div');
  cell.innerHTML = `${icon(name)}<span>${name}</span>`;
  grid.appendChild(cell);
}
hydrateIcons();
