// drive: the sign-in token cache, the Drive file calls (through a fetch stub) and the
// three-way sync decision. The Google popup itself is checked in a real browser.
import './dom-stub.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.location = { protocol: 'http:', hostname: 'localhost' };
const calls = [];
let reply = () => ({ status: 200, body: {} });
globalThis.fetch = async (url, options = {}) => {
  calls.push({ url: String(url), ...options });
  const { status, body } = reply(String(url), options);
  return { ok: status >= 200 && status < 300, status, json: async () => body, text: async () => JSON.stringify(body) };
};

const auth = await import('../modules/drive/auth.js');
const files = await import('../modules/drive/files.js');
const { decide, sha256 } = await import('../modules/drive/sync.js');

test('config: the playground has no client ID, so Drive is off', () => {
  assert.equal(auth.driveConfigured, false);
  assert.equal(auth.isSecureOrigin(), true);
});

test('cachedToken: kept under <prefix>_gdrive_token until a minute before expiry', () => {
  const key = 'c8_playground_gdrive_token';
  localStorage.setItem(key, JSON.stringify({ accessToken: 'tok', expiresAt: Date.now() + 10 * 60_000 }));
  assert.equal(auth.cachedToken(), 'tok');
  localStorage.setItem(key, JSON.stringify({ accessToken: 'tok', expiresAt: Date.now() + 30_000 }));
  assert.equal(auth.cachedToken(), null);
  localStorage.setItem(key, 'not json');
  assert.equal(auth.cachedToken(), null);
  auth.clearToken();
  assert.equal(localStorage.getItem(key), null);
});

test('findFile: searches the app folder by name, newest first, quoting the name', async () => {
  calls.length = 0;
  reply = () => ({ status: 200, body: { files: [{ id: 'f1', version: '3' }] } });
  assert.deepEqual(await files.findFile('tok', "it's.json"), { id: 'f1', version: '3' });
  const url = decodeURIComponent(calls[0].url);
  assert.match(url, /spaces=appDataFolder/);
  assert.match(url, /name = 'it\\'s\.json' and trashed = false/);
  assert.equal(calls[0].headers.Authorization, 'Bearer tok');
});

test('create: a multipart upload into appDataFolder', async () => {
  calls.length = 0;
  reply = () => ({ status: 200, body: { id: 'new', version: '1' } });
  assert.equal((await files.create('tok', '{"a":1}', 'app.json')).id, 'new');
  const { body, headers, method } = calls[0];
  assert.equal(method, 'POST');
  assert.match(headers['Content-Type'], /^multipart\/related; boundary=c8-/);
  assert.match(body, /"parents":\["appDataFolder"\]/);
  assert.match(body, /\{"a":1\}/);
});

test('errors: 401 is TokenExpiredError, 404 is null, others carry Google\'s message', async () => {
  reply = () => ({ status: 401, body: {} });
  await assert.rejects(files.getMeta('tok', 'x'), files.TokenExpiredError);
  reply = () => ({ status: 404, body: {} });
  assert.equal(await files.getMeta('tok', 'x'), null);
  await assert.rejects(files.download('tok', 'x'), /disappeared/);
  reply = () => ({ status: 403, body: { error: { message: 'Rate limit' } } });
  await assert.rejects(files.update('tok', 'x', '{}'), /Google Drive 403: Rate limit/);
});

test('decide: push, pull, adopt, first and conflict', () => {
  assert.equal(decide({ localHash: 'a', remoteHash: null, baseHash: null }), 'push');
  assert.equal(decide({ localHash: 'a', remoteHash: 'a', baseHash: null }), 'adopt');
  assert.equal(decide({ localHash: 'a', remoteHash: 'b', baseHash: null }), 'first');
  assert.equal(decide({ localHash: 'b', remoteHash: 'a', baseHash: 'a' }), 'push');
  assert.equal(decide({ localHash: 'a', remoteHash: 'b', baseHash: 'a' }), 'pull');
  assert.equal(decide({ localHash: 'b', remoteHash: 'c', baseHash: 'a' }), 'conflict');
});

test('sha256: hex digest of the UTF-8 text', async () => {
  assert.equal(await sha256('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  assert.equal((await sha256('漢字')).length, 64);
});
