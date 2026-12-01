// Each module on its own, with the playground's ../modules/config.js.
import { C8_MODULES_VERSION } from '../modules/version.js';
import { getLang, getTheme, setLang, toggleTheme, onPrefsChange, applyStaticText } from '../modules/web-core/prefs.js';
import { toast, openMenu, choose, initTooltips, bindImeField } from '../modules/web-core/ui.js';
import { icon, iconNames, hydrateIcons } from '../modules/web-core/icons.js';
import { toHiragana, toKatakana, splitReadings } from '../modules/web-core/util.js';
import { attachKanaInput } from '../modules/japanese/kana.js';
import { trackImeReading, bindEnterFlow } from '../modules/japanese/ime.js';
import { lookup, pickEntry, meaningText, tagsFor } from '../modules/japanese/dict.js';
import { driveConfigured, isSecureOrigin } from '../modules/drive/auth.js';
import { decide, sha256 } from '../modules/drive/sync.js';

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

// theme: each app's css/brand.css, copied here so the apps can be compared side by side.
const BRANDS = {
  'Kanji Nexus': { light: '#2563eb', dark: '#3b82f6', emblem: ['#3b82f6', '#1e40af'] },
  Reibun: { light: '#0369a1', dark: '#0284c7', emblem: ['#0ea5e9', '#0369a1'] },
  Avalon: { light: '#7c3aed', dark: '#8b5cf6', emblem: ['#7c3aed', '#4c1d95'] },
  Katachi: { light: '#047857', dark: '#059669', emblem: ['#10b981', '#047857'] },
  'No brand.css': null,
};
const brandCss = (b) =>
  b
    ? `:root { --brand: ${b.light}; --brand-emblem: linear-gradient(90deg, ${b.emblem.join(', ')}); }\n` +
      `[data-theme="dark"] { --brand: ${b.dark}; }`
    : '';
function pickBrand(name) {
  $('brand').textContent = brandCss(BRANDS[name]);
  $('brand-css').textContent = brandCss(BRANDS[name]) || '(theme defaults)';
  $('brand-name').textContent = name;
  for (const b of $('brands').children) b.setAttribute('aria-checked', String(b.dataset.brand === name));
  for (const b of $('brands').children) b.classList.toggle('active', b.dataset.brand === name);
}
for (const name of Object.keys(BRANDS)) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'tb-btn';
  b.role = 'radio';
  b.dataset.brand = name;
  b.textContent = name;
  b.addEventListener('click', () => pickBrand(name));
  $('brands').append(b);
}
pickBrand('Kanji Nexus');

// japanese: kana fields, the IME reading and a dictionary lookup on the sample shards.
attachKanaInput($('kana-input'));
attachKanaInput($('kana-on'), { script: 'katakana', multi: true });
let imeReading = null;
const ime = trackImeReading($('ime-word'), (r) => {
  imeReading = r;
  $('ime-out').textContent = r ? `IME reading: ${r}` : 'IME reading: (none)';
});
$('ime-word').addEventListener('input', () => { if (!$('ime-word').value) ime.reset(); });
async function lookUp() {
  const word = $('ime-word').value.trim();
  const entries = await lookup(word).catch(() => undefined);
  if (entries === undefined) return ($('dict-out').textContent = 'Lookup failed (offline?)');
  if (entries === null) return ($('dict-out').textContent = 'No dictionary installed');
  const e = pickEntry(entries, imeReading);
  $('dict-out').textContent = e
    ? `${word}【${e.r.join('・')}】 ${meaningText(e)}${tagsFor(e).length ? ` [${tagsFor(e).join(', ')}]` : ''}${entries.length > 1 ? ` (${entries.length} entries)` : ''}`
    : `${word}: not in the sample dictionary`;
}
bindEnterFlow([$('ime-word')], lookUp);
$('dict-go').addEventListener('click', lookUp);
lookUp();

// drive: the three-way decision on hashes of the three texts. Sign-in needs a client ID
// that lists this origin, which the playground doesn't have.
async function showDecision() {
  const hash = (id) => ($(id).value === '' ? null : sha256($(id).value));
  const [baseHash, localHash, remoteHash] = await Promise.all(['sync-base', 'sync-local', 'sync-remote'].map(hash));
  $('sync-out').textContent = `decide → ${decide({ localHash, remoteHash, baseHash })}`;
}
for (const id of ['sync-base', 'sync-local', 'sync-remote']) $(id).addEventListener('input', showDecision);
showDecision();
$('drive-out').textContent = `Client ID: ${driveConfigured ? 'set' : 'none (Drive sync off)'} · Secure origin: ${isSecureOrigin() ? 'yes' : 'no'}`;
