// The playground's service worker, made the way an app's is (see modules/sw/core.js).
// Apps get VERSION and PRECACHE filled in by `bh static stamp`; here they stay empty, so
// pages are cached as they're visited.
const VERSION = 'dev';
const PRECACHE = [];
importScripts('../modules/sw/core.js');
c8ServiceWorker({ name: 'c8-playground', version: VERSION, precache: PRECACHE });
