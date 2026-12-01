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
  serviceWorker: new URL('../sw.js', import.meta.url),

  // japanese/dict.js: the JMdict shard folder (ending in /) and a version string for
  // cache busting, usually the app's build id.
  dict: { url: new URL('../playground/dict/', import.meta.url), version: 'playground' },

  // drive/auth.js: the app's OAuth "Web application" client ID from Google Cloud
  // Console, or '' for no Drive sync. Public by design. Its sign-in token is kept under
  // <prefix>_gdrive_token.
  drive: { clientId: '' },
};
