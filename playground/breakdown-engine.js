// A toy engine for the breakdown playground and tests: English words split on spaces,
// one phrase per word, every phrase attached to the last word, and three patterns
// ("because", "however", "for example") so the logic chart has something to show.
// The real engines are Reibun's (kuromoji) and Avalon's (wink-nlp).
import { useEngine } from '../modules/breakdown/engine.js';
import { escapeHtml as esc } from '../modules/web-core/util.js';

const LOGIC = [
  { id: 'cause', ja: '理由', en: 'Cause', hint: { ja: '理由を述べる', en: 'Gives a reason' } },
  { id: 'contrast', ja: '対比', en: 'Contrast', hint: { ja: '前と反対のことを言う', en: 'Turns against what came before' } },
  { id: 'example', ja: '例示', en: 'Example', hint: { ja: '例を挙げる', en: 'Gives an example' } },
];
const PATTERNS = [
  { id: 'because', label: 'because', ja: '〜だから', en: 'because', level: 'A2', group: 'link', logic: 'cause', ex: 'I stayed home because it rained.', words: ['because'] },
  { id: 'however', label: 'However,', ja: 'しかし', en: 'however', level: 'extra', group: 'link', logic: 'contrast', ex: 'However, the sun came out.', words: ['however'] },
  { id: 'for-example', label: 'for example', ja: '例えば', en: 'for example', level: 'B1', group: 'link', logic: 'example', ex: 'Take fruit, for example apples.', words: ['for', 'example'] },
];
const ROLES = { noun: { id: 'noun', ja: '名詞句', en: 'Noun', tone: 'object' }, pred: { id: 'pred', ja: '述語', en: 'Predicate', tone: 'predicate' } };

export function analyzeSentence(text, offset = 0) {
  const words = [...text.matchAll(/[\w']+|[^\s\w]/g)];
  const tokens = words.map((m, i) => ({ i, surface: m[0], base: m[0].toLowerCase(), kind: /\w/.test(m[0]) ? 'noun' : 'symbol', start: offset + m.index, end: offset + m.index + m[0].length, space: m.index > 0 && text[m.index - 1] === ' ' }));
  const last = tokens.findLastIndex((t) => t.kind !== 'symbol');
  const chunks = tokens.map((t) => ({ id: t.i, tokens: [t], text: t.surface, dep: t.i === last ? -1 : last, role: t.i === last ? 'pred' : 'noun', roleInfo: {} }));
  const patterns = [];
  for (const p of PATTERNS) {
    tokens.forEach((t, i) => {
      if (p.words.every((w, k) => tokens[i + k]?.base === w)) patterns.push({ id: p.id, start: i, end: i + p.words.length });
    });
  }
  return { text, offset, tokens, chunks, patterns, skeleton: last >= 0 ? { root: last, args: [] } : null };
}

export function analyzeText(text) {
  const out = [];
  for (const m of text.matchAll(/[^.!?]+[.!?]?/g)) {
    const lead = m[0].length - m[0].trimStart().length;
    if (m[0].trim()) out.push(analyzeSentence(m[0].trim(), m.index + lead));
  }
  return out;
}

useEngine({
  PATTERNS,
  GROUPS: [{ id: 'link', ja: 'つなぎ', en: 'Linking' }],
  LEVELS: ['A2', 'B1', 'extra'],
  LOGIC,
  PATTERN_BY_ID: new Map(PATTERNS.map((p) => [p.id, p])),
  LOGIC_BY_ID: new Map(LOGIC.map((l) => [l.id, l])),
  LEVEL_NAMES: { extra: { ja: 'つなぎ語', en: 'Linking' } },
  visiblePatterns: (ms) => ms,
  ROLES,
  CONNECTORS: {},
  KINDS: { noun: { group: 'noun' }, symbol: { group: 'symbol' } },
  summarize: () => '',
  join: (tokens) => tokens.map((t, k) => (k > 0 && t.space ? ' ' : '') + t.surface).join(''),
  wordHtml: (tok) => esc(tok.surface),
  tokenClass: (tok, k) => (k > 0 && tok.space ? ' sp' : ''),
});
