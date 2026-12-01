// japanese: kana input, IME reading capture and dictionary lookups. The dictionary
// reads the playground's sample shards (playground/dict/) through a file fetch stub.
import './dom-stub.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { romajiToHiragana, formatReading } from '../modules/japanese/kana.js';
import { trackImeReading } from '../modules/japanese/ime.js';

const fetched = [];
globalThis.fetch = async (url) => {
  fetched.push(url.href);
  const u = new URL(url);
  u.search = '';
  try {
    const body = await readFile(u);
    return { ok: true, status: 200, json: async () => JSON.parse(body) };
  } catch {
    return { ok: false, status: 404, json: async () => ({}) };
  }
};
const { lookup, pickEntry, meaningText, tagsFor } = await import('../modules/japanese/dict.js');

test('romaji to hiragana, including small tsu and a final n', () => {
  assert.equal(romajiToHiragana('kanji'), 'かんじ');
  assert.equal(romajiToHiragana('kka'), 'っか');
  assert.equal(romajiToHiragana('kanjin', { flush: true }), 'かんじん');
});

test('formatReading: katakana for on-yomi, ・ between several readings', () => {
  assert.match(formatReading('kou', { script: 'katakana' }), /^コウ/);
  assert.equal(formatReading('かわる  かえる', { multi: true }), 'かわる・かえる');
});

// A field that records listeners, so compositions can be replayed without a browser.
function field() {
  const on = {};
  return {
    value: '',
    addEventListener: (type, fn) => ((on[type] ||= []).push(fn)),
    fire(type, data) {
      for (const fn of on[type] || []) fn({ data });
    },
  };
}
const tick = () => new Promise((r) => setTimeout(r, 1));

test('IME reading: the kana before conversion becomes the reading', async () => {
  const el = field();
  let reading;
  trackImeReading(el, (r) => (reading = r));
  for (const [kana, text] of [['こう', '構'], ['ぞう', '造']]) {
    el.fire('compositionstart');
    el.fire('compositionupdate', kana);
    el.fire('compositionupdate', text);
    el.value += text;
    el.fire('compositionend', text);
    await tick();
  }
  assert.equal(reading, 'こうぞう');

  el.value = '構'; // edited by hand: capture gives up rather than guess
  el.fire('input');
  await tick();
  assert.equal(reading, null);
});

test('dictionary: lookup, homographs and the reading the IME gave', async () => {
  const entries = await lookup('生物');
  assert.equal(entries.length, 2);
  assert.equal(pickEntry(entries, 'なまもの').r[0], 'なまもの');
  assert.equal(pickEntry(entries).r[0], 'せいぶつ', 'common entry first');
  assert.equal(meaningText(entries[0]), '① living thing; organism ② biology');
  assert.deepEqual(await lookup('構想'), [], 'a shard without the word');
  assert.ok(fetched.every((u) => u.endsWith('?v=playground')), 'every request carries the version');
});

test('dictionary: grammar tags from parts of speech', async () => {
  const [kouzou] = await lookup('構造');
  assert.deepEqual(tagsFor(kouzou), ['suru']);
  const [kamaeru] = await lookup('構える');
  assert.deepEqual(tagsFor(kamaeru), ['transitive']);
});

test('dictionary: no shard for the first character, but meta.json exists: not found', async () => {
  // Without meta.json the same lookup would return null: no dictionary installed.
  assert.deepEqual(await lookup('猫'), []);
});
