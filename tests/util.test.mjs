import test from 'node:test';
import assert from 'node:assert/strict';
import { escapeHtml, toHiragana, toKatakana, extractKanji, splitReadings, joinReadings, labelOf, fold } from '../modules/web-core/util.js';

test('escapeHtml escapes markup and tolerates null', () => {
  assert.equal(escapeHtml('<a href="x">&</a>'), '&lt;a href=&quot;x&quot;&gt;&amp;&lt;/a&gt;');
  assert.equal(escapeHtml(null), '');
});

test('kana conversion both ways', () => {
  assert.equal(toHiragana('カタカナ'), 'かたかな');
  assert.equal(toKatakana('ひらがな'), 'ヒラガナ');
});

test('extractKanji resolves 々 and drops repeats', () => {
  assert.deepEqual(extractKanji('人々'), ['人']);
  assert.deepEqual(extractKanji('日本の日'), ['日', '本']);
});

test('readings split on every separator people type', () => {
  assert.deepEqual(splitReadings('コウ・ゴウ、ク/かみ'), ['コウ', 'ゴウ', 'ク', 'かみ']);
  assert.equal(joinReadings(['a', 'b']), 'a・b');
});

test('labelOf and fold', () => {
  assert.equal(labelOf('生物#なまもの'), '生物');
  assert.equal(fold('ABC カナ'), 'abc かな');
});
