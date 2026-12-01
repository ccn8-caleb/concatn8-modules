// sw and shell: the service worker core, run in a fake worker scope (caches, fetch,
// events), and the parts of the page shell that don't need a page. The shell's header and
// panels are checked in the playground (shell.html).
import './dom-stub.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

// ── service worker ────────────────────────────────────────────────────────────

function fakeWorker({ online = true, cacheNames = [] } = {}) {
  const stores = new Map(cacheNames.map((n) => [n, new Map()]));
  const listeners = {};
  const fetched = [];
  const keyOf = (r) => (typeof r === 'string' ? r : r.url);
  const caches = {
    async open(name) {
      if (!stores.has(name)) stores.set(name, new Map());
      const m = stores.get(name);
      return {
        match: async (r) => m.get(keyOf(r)),
        put: async (r, res) => void m.set(keyOf(r), res),
        addAll: async (urls) => urls.forEach((u) => m.set(new URL(u, 'https://app.test/').href, response(`precached ${u}`))),
      };
    },
    keys: async () => [...stores.keys()],
    delete: async (n) => stores.delete(n),
  };
  const response = (body, ok = true) => ({ ok, body, clone() { return this; } });
  const scope = {
    caches,
    URL,
    setTimeout,
    Promise,
    Set,
    location: new URL('https://app.test/sw.js'),
    fetch: async (r) => {
      fetched.push(keyOf(r));
      if (!online) throw new TypeError('offline');
      return response(`network ${keyOf(r)}`);
    },
    clients: { claim: async () => {} },
    skipWaiting: async () => {},
    addEventListener: (type, fn) => (listeners[type] = fn),
  };
  scope.self = scope;
  vm.createContext(scope);
  vm.runInContext(readFileSync(new URL('../modules/sw/core.js', import.meta.url), 'utf8'), scope);
  const fire = async (type, extra = {}) => {
    let p;
    const event = { ...extra, waitUntil: (x) => (p = x), respondWith: (x) => (p = x) };
    listeners[type](event);
    return p;
  };
  const get = (url, mode = 'cors') => fire('fetch', { request: { url, method: 'GET', mode } });
  return { scope, stores, fire, get, fetched, setOnline: (v) => (online = v) };
}

test('sw: install precaches; activate keeps this version and cache-first caches', async () => {
  const w = fakeWorker({ cacheNames: ['app-old', 'app-dict-1', 'other-app-1'] });
  w.scope.c8ServiceWorker({ name: 'app', version: 'b2', precache: ['index.html'], cacheFirst: [{ cache: 'app-dict-1', match: () => false }] });
  await w.fire('install');
  assert.ok(w.stores.get('app-b2').has('https://app.test/index.html'));
  await w.fire('activate');
  assert.deepEqual([...w.stores.keys()].sort(), ['app-b2', 'app-dict-1', 'other-app-1']);
});

test('sw: network first, then the cache offline, with the start page for unknown pages', async () => {
  const w = fakeWorker();
  w.scope.c8ServiceWorker({ name: 'app', version: 'b2', precache: ['index.html'] });
  await w.fire('install');
  assert.equal((await w.get('https://app.test/stats.html?focus=x', 'navigate')).body, 'network https://app.test/stats.html?focus=x');
  w.setOnline(false);
  // The page was cached without its query.
  assert.equal((await w.get('https://app.test/stats.html?focus=y', 'navigate')).body, 'network https://app.test/stats.html?focus=x');
  assert.equal((await w.get('https://app.test/never.html', 'navigate')).body, 'precached index.html');
  await assert.rejects(w.get('https://app.test/js/never.js'), /offline/);
});

test('sw: cache-first files, the shared picker, and other origins left alone', async () => {
  const w = fakeWorker();
  w.scope.c8ServiceWorker({ name: 'app', version: 'b2', precache: [], cacheFirst: [{ cache: 'app-dict-1', match: (url) => url.pathname.startsWith('/dict/') }] });
  await w.get('https://app.test/dict/a.dat.gz');
  w.fetched.length = 0;
  await w.get('https://app.test/dict/a.dat.gz');
  assert.deepEqual(w.fetched, [], 'second request served from the cache');

  await w.get('https://concatn8.com/shared/concatn8-apps.js?r=3');
  w.setOnline(false);
  assert.equal((await w.get('https://concatn8.com/shared/concatn8-apps.js?r=4')).body, 'network https://concatn8.com/shared/concatn8-apps.js?r=3');
  assert.equal(await w.get('https://www.googleapis.com/drive/v3/files'), undefined);
});

test('sw: fails at once without name, version or precache', () => {
  const w = fakeWorker();
  assert.throws(() => w.scope.c8ServiceWorker({ name: 'app', precache: [] }), /needs \{ name, version, precache \}/);
});

// ── page shell ────────────────────────────────────────────────────────────────

test('hub: the pages and version label come from config.shell', async () => {
  const { PAGES, versionLabel } = await import('../modules/shell/hub.js');
  assert.deepEqual(PAGES.map((p) => p.id), ['modules', 'shell', 'breakdown']);
  assert.equal(versionLabel(), 'v0.0.0 · dev build');
});
