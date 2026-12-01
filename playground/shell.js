// shell: the page shell with a sample Data panel, a registered action and the sync badge.
import { initShell, registerDataAction, setSyncStatus, versionLabel, openDataPanel } from '../modules/shell/hub.js';
import { t } from '../modules/web-core/prefs.js';
import { toast } from '../modules/web-core/ui.js';

const $ = (id) => document.getElementById(id);

initShell('shell', {
  dataPanel: {
    note: () => t('見本のデータパネルです。', 'A sample Data panel.'),
    top: () => `<div class="field-group"><label class="field-label">${t('バックアップ', 'Backup')}</label>
      <div class="chip-row"><button type="button" class="tb-btn primary" id="pg-backup">${t('ファイルに保存', 'Download .json')}</button></div></div>`,
    bind: (panel) => panel.querySelector('#pg-backup').addEventListener('click', () => toast(t('（見本）', '(sample)'))),
  },
});
registerDataAction({ id: 'pg-sync', section: 'sync', icon: 'cloud', ja: '同期する', en: 'Sync now', run: ({ toast, closePanel }) => (closePanel(), toast('sync')) });

for (const b of document.querySelectorAll('[data-tone]')) {
  b.addEventListener('click', () => {
    const tone = b.dataset.tone;
    setSyncStatus(tone ? { tone, detail: `${tone}: ${t('見本の状態', 'a sample status')}` } : null);
  });
}
$('version-label').textContent = `versionLabel() → ${versionLabel()}`;
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.ready.then(() => ($('sw-state').textContent = 'Service worker: running (sw/core.js)'));
}
window.openDataPanel = openDataPanel; // for trying it from the console
