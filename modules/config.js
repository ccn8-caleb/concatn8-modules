// The playground's configuration. Every app that uses the modules has its own copy
// of this file next to its vendored modules (site/js/c8/config.js), which the
// vendor script never overwrites. The fields a module reads are required, and that
// module fails on load without them.

export default {
  // web-core: localStorage keys become <prefix>_lang and <prefix>_theme (drive adds
  // <prefix>_gdrive_token).
  storagePrefix: 'c8_playground',
  // Language before the person picks one: 'ja' or 'en'.
  defaultLang: 'ja',
  // <meta name="theme-color"> for each theme (browser chrome and status bar).
  themeColor: { light: '#ffffff', dark: '#0f172a' },
  // The app's service worker, resolved against this file.
  serviceWorker: new URL('../playground/sw.js', import.meta.url),

  // japanese/dict.js: the JMdict shard folder (ending in /) and a version string for
  // cache busting, usually the app's build id.
  dict: { url: new URL('../playground/dict/', import.meta.url), version: 'playground' },

  // drive/auth.js: the app's OAuth "Web application" client ID from Google Cloud
  // Console, or '' for no Drive sync. Public by design. Its sign-in token is kept under
  // <prefix>_gdrive_token.
  drive: { clientId: '' },

  // shell/hub.js: the app's name, its id in the concatn8 app picker, its pages (the
  // nav), its version (apps import these from ../core/version.js) and the credits
  // shown under the version.
  shell: {
    name: 'Playground',
    pickerId: 'playground',
    pages: [
      { id: 'modules', ja: 'モジュール', en: 'Modules', tipJa: 'モジュールの見本', tipEn: 'Every module', file: 'index.html', icon: 'library' },
      { id: 'shell', ja: 'シェル', en: 'Shell', tipJa: 'ページの枠組み', tipEn: 'The page shell', file: 'shell.html', icon: 'map' },
      { id: 'breakdown', ja: '文の分析', en: 'Breakdown', tipJa: '共有の表示部分', tipEn: 'The shared display', file: 'breakdown.html', icon: 'breakdown' },
    ],
    version: { app: '0.0.0', build: 'dev', date: '', changelog: 'https://github.com/ccn8-caleb/concatn8-modules/blob/master/CHANGELOG.md' },
    credits: [{ ja: 'フォント', en: 'Font', html: '<a href="https://rsms.me/inter/" target="_blank" rel="noopener noreferrer">Inter</a> (OFL)' }],
  },

  // breakdown/: the sentence language ('ja' or 'en', for lang="" on sentence text), and
  // the saved-sentence library: the backup's "app" value, the app's name for errors,
  // and the names of the sentence and translation fields (Reibun: ja and en).
  breakdown: { app: 'c8-playground', name: 'Playground', lang: 'en', fields: { text: 'text', tr: 'tr' } },
};
