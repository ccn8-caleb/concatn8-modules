// The line of reasoning across a text: which logic function (cause, contrast, example,
// conclusion…) each sentence uses, in order. Pure; the input is the app's sentence list
// (analyzeText). This is the data the paragraph chart (render.js) draws. Taken from
// Reibun 0.2.12 (Avalon had a copy).

import { requireEngine } from './engine.js';

// [{ s, id, logic, start, end }]: one entry per logic-tagged match, in text order.
export function logicFlow(sentences) {
  const { PATTERN_BY_ID } = requireEngine();
  const flow = [];
  sentences.forEach((sentence, s) => {
    for (const m of sentence.patterns) {
      const logic = PATTERN_BY_ID.get(m.id).logic;
      if (logic) flow.push({ s, id: m.id, logic, start: m.start, end: m.end });
    }
  });
  return flow;
}

// One node per sentence for the paragraph chart:
//   { s, text, para, opener, inner }
// opener: the logic link that opens the sentence (なぜなら, However…): how it relates
// to what came before. inner: logic links inside it (〜ので, because…). para counts
// paragraphs (a blank line in `text` starts a new one).
export function paragraphChart(sentences, text = '') {
  const { PATTERN_BY_ID, join, linkWords } = requireEngine();
  let para = 0;
  let prevEnd = 0;
  return sentences.map((s, k) => {
    if (k > 0 && /\n\s*\n/.test(text.slice(prevEnd, s.offset))) para++;
    prevEnd = s.offset + s.text.length;
    const first = s.tokens.findIndex((t) => t.kind !== 'symbol');
    const links = [];
    const seen = new Set();
    for (const m of s.patterns) {
      const p = PATTERN_BY_ID.get(m.id);
      if (!p.logic) continue;
      const span = `${m.start}:${m.end}`;
      if (seen.has(span)) continue;
      seen.add(span);
      const words = linkWords(p, s.tokens.slice(m.start, m.end).filter((t) => t.kind !== 'symbol'));
      links.push({ id: p.id, logic: p.logic, text: join(words), initial: m.start === first });
    }
    const opener = links.find((l) => l.initial) || null;
    return { s: k, text: s.text, para, opener, inner: links.filter((l) => l !== opener) };
  });
}
