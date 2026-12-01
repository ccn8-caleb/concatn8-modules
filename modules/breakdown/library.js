// Saved sentences: the person's library, kept in localStorage (<storagePrefix>_library)
// and synced across tabs. Taken from Reibun 0.2.12 (Avalon had a copy). Backup format,
// also what the Data panel exports, with the app's own field names (config.breakdown):
//
//   { "app": "reibun", "version": 1, "sentences": [ { id, ja, en?, note?, added, updated } ] }
//   { "app": "avalon", "version": 1, "sentences": [ { id, text, tr?, note?, added, updated } ] }
//
// The text field holds the sentence, the translation field an optional translation.

import config from '../config.js';

const bd = config.breakdown;
if (typeof bd?.app !== 'string' || typeof bd.name !== 'string' || typeof bd.fields?.text !== 'string' || typeof bd.fields.tr !== 'string' || typeof config.storagePrefix !== 'string') {
  throw new Error("[c8 breakdown] config.js needs storagePrefix and breakdown: { app, name, fields: { text, tr } }");
}
const TEXT = bd.fields.text;
const TR = bd.fields.tr;
const KEY = `${config.storagePrefix}_library`;
const SCHEMA_VERSION = 1;

const listeners = new Set();
let sentences = [];

const newId = () => 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const clean = (s) => ({
  id: String(s.id || newId()),
  [TEXT]: String(s[TEXT] || '').trim(),
  [TR]: s[TR] ? String(s[TR]) : '',
  note: s.note ? String(s.note) : '',
  added: Number(s.added) || Date.now(),
  updated: Number(s.updated) || Number(s.added) || Date.now(),
});

function read() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    return Array.isArray(raw?.sentences) ? raw.sentences.map(clean).filter((s) => s[TEXT]) : [];
  } catch (_) {
    return [];
  }
}

function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(exportData()));
  } catch (err) {
    console.warn('[store] could not save', err);
  }
  emit();
}

function emit() {
  for (const fn of listeners) fn(sentences);
}

function exportData() {
  return { app: bd.app, version: SCHEMA_VERSION, sentences };
}

window.addEventListener('storage', (e) => {
  if (e.key === KEY) {
    sentences = read();
    emit();
  }
});

export const store = {
  async load() {
    sentences = read();
    return 'local';
  },
  get sentences() {
    return sentences;
  },
  onChange(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
  /** The text and translation fields' names, e.g. { text: 'ja', tr: 'en' }. */
  fields: { text: TEXT, tr: TR },
  find: (text) => sentences.find((s) => s[TEXT] === String(text).trim()),
  get: (id) => sentences.find((s) => s.id === id),
  add(entry) {
    const existing = store.find(entry[TEXT]);
    if (existing) return existing;
    const s = clean({ ...entry, id: newId(), added: Date.now() });
    sentences = [s, ...sentences];
    persist();
    return s;
  },
  update(id, patch) {
    sentences = sentences.map((s) => (s.id === id ? clean({ ...s, ...patch, id, updated: Date.now() }) : s));
    persist();
  },
  remove(id) {
    const removed = sentences.find((s) => s.id === id);
    sentences = sentences.filter((s) => s.id !== id);
    persist();
    return removed;
  },
  restore(entry) {
    if (!entry || store.get(entry.id)) return;
    sentences = [entry, ...sentences].sort((a, b) => b.added - a.added);
    persist();
  },
  summary: () => ({ ja: `保存した例文 ${sentences.length} 件`, en: `${sentences.length} saved sentence${sentences.length === 1 ? '' : 's'}` }),
  exportText: () => JSON.stringify(exportData(), null, 2),
  importData(parsed) {
    if (!parsed || parsed.app !== bd.app || !Array.isArray(parsed.sentences)) throw new Error(`not a ${bd.name} backup`);
    sentences = parsed.sentences.map(clean).filter((s) => s[TEXT]);
    persist();
  },
  wipe() {
    sentences = [];
    persist();
  },
};
