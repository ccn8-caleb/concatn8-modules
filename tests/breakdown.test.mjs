// breakdown: threads, the logic chart and saved sentences, with the playground's toy
// engine (playground/breakdown-engine.js). The apps test the same code with their real
// engines.
import './dom-stub.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';

const { threadEdges, arcDepths } = await import('../modules/breakdown/threads.js');
const { useEngine } = await import('../modules/breakdown/engine.js');

test('engine: refuses an incomplete engine', () => {
  assert.throws(() => useEngine({ PATTERNS: [] }), /useEngine needs .*GROUPS/);
});

const { analyzeText } = await import('../playground/breakdown-engine.js');
const { logicFlow, paragraphChart } = await import('../modules/breakdown/discourse.js');
const render = await import('../modules/breakdown/render.js');
const { store } = await import('../modules/breakdown/library.js');

test('threads: punctuation is no row, and longer threads run outside shorter ones', () => {
  const [s] = analyzeText('Cats sleep a lot.');
  const { rows, edges } = threadEdges(s.chunks);
  assert.deepEqual(rows.map((b) => b.text), ['Cats', 'sleep', 'a', 'lot']);
  assert.deepEqual(edges, [{ from: 0, to: 3 }, { from: 1, to: 3 }, { from: 2, to: 3 }]);
  assert.deepEqual(arcDepths(edges), [3, 2, 1]);
});

test('discourse: the opener links a sentence to the one before; paragraphs count blank lines', () => {
  const text = 'I stayed home because it rained.\n\nHowever, the sun came out.';
  const sentences = analyzeText(text);
  assert.deepEqual(logicFlow(sentences).map((f) => f.logic), ['cause', 'contrast']);
  const chart = paragraphChart(sentences, text);
  assert.equal(chart[0].opener, null);
  assert.deepEqual(chart[0].inner.map((l) => l.text), ['because']);
  assert.equal(chart[1].opener.text, 'However');
  assert.deepEqual(chart.map((n) => n.para), [0, 1]);
});

test('render: language, word classes and badges come from config and the engine', () => {
  const [s] = analyzeText('Take fruit, for example apples.');
  assert.match(render.sentenceLineHtml(s), /^<div class="sentence-line" lang="en">/);
  assert.match(render.tokenHtml(s.tokens[1], 1), /class="tok pos-noun sp"/);
  assert.match(render.levelBadge('extra'), />つなぎ語</); // the playground starts in Japanese
  assert.deepEqual(render.patternIds(s), ['for-example']);
  assert.match(render.logicChartHtml(paragraphChart([s], s.text)), /lc-chip" data-logic="example"><span lang="en">for example/);
  assert.match(render.threadsHtml(s), /data-edges='\[\[0,4,/);
});

test('library: the app\'s field names, its backup "app" and the storage key', () => {
  store.wipe();
  const a = store.add({ text: 'Cats sleep.', tr: '猫は寝る。' });
  assert.equal(store.add({ text: ' Cats sleep. ' }), a, 'the same sentence is not added twice');
  assert.equal(store.find('Cats sleep.').tr, '猫は寝る。');
  const backup = JSON.parse(store.exportText());
  assert.equal(backup.app, 'c8-playground');
  assert.deepEqual(Object.keys(backup.sentences[0]).sort(), ['added', 'id', 'note', 'text', 'tr', 'updated']);
  assert.ok(localStorage.getItem('c8_playground_library'));
  assert.throws(() => store.importData({ app: 'reibun', sentences: [] }), /not a Playground backup/);
  store.importData({ app: 'c8-playground', sentences: [{ text: 'Dogs bark.' }, { text: '' }] });
  assert.deepEqual(store.sentences.map((x) => x.text), ['Dogs bark.']);
});
