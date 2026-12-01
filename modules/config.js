// The playground's configuration. Every app that uses the modules has its own copy
// of this file next to its vendored modules (site/js/c8/config.js), which the
// vendor script never overwrites. Every field is required.

export default {
  // localStorage keys become <prefix>_lang and <prefix>_theme.
  storagePrefix: 'c8_playground',
  // Language before the person picks one: 'ja' or 'en'.
  defaultLang: 'ja',
  // <meta name="theme-color"> for each theme (browser chrome and status bar).
  themeColor: { light: '#ffffff', dark: '#0f172a' },
  // The app's service worker, resolved against this file.
  serviceWorker: new URL('../sw.js', import.meta.url),
};
