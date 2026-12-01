// The smallest browser surface the modules touch on import, so pure logic can be
// tested under Node. Behaviour that needs a real page is checked in the playground.

const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
  clear: () => store.clear(),
};
const attrs = {};
globalThis.document = {
  documentElement: { setAttribute: (k, v) => (attrs[k] = v), getAttribute: (k) => attrs[k] },
  querySelectorAll: () => [],
  addEventListener: () => {},
};
globalThis.window = { addEventListener: () => {} };
// web-core's ui reads two media queries on import.
globalThis.matchMedia = () => ({ matches: false, addEventListener: () => {} });
