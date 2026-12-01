// The app's language engine, as the shared breakdown code sees it. Reibun (Japanese,
// kuromoji) and Avalon (English, wink-nlp) analyse text differently but hand back the
// same shapes: sentences of tokens and phrases ("chunks"), roles, and grammar pattern
// matches. Each app registers its engine once, from a module its pages and tests import
// before anything in breakdown/ runs:
//
//   useEngine({ PATTERNS, GROUPS, LEVELS, LOGIC, PATTERN_BY_ID, LOGIC_BY_ID, LEVEL_NAMES, visiblePatterns, ROLES,
//               CONNECTORS, KINDS, summarize, join, wordHtml });
//
// Optional: tokenClass(tok, k) for extra classes on a word, linkWords(pattern, words)
// to choose which words name a logic link. What each field is: docs/reference/breakdown.md.

const REQUIRED = ['PATTERNS', 'GROUPS', 'LEVELS', 'LOGIC', 'PATTERN_BY_ID', 'LOGIC_BY_ID', 'LEVEL_NAMES', 'visiblePatterns', 'ROLES', 'CONNECTORS', 'KINDS', 'summarize', 'join', 'wordHtml'];

/** The registered engine. Read its fields at call time, never at import. */
export const engine = {};

export function useEngine(e) {
  const missing = REQUIRED.filter((k) => e?.[k] == null);
  if (missing.length) throw new Error(`[c8 breakdown] useEngine needs ${missing.join(', ')}`);
  Object.assign(engine, { tokenClass: () => '', linkWords: (p, words) => words }, e);
}

/** Throws a clear error when a page calls breakdown code before registering the engine. */
export function requireEngine() {
  if (!engine.PATTERN_BY_ID) throw new Error('[c8 breakdown] call useEngine() before using breakdown/');
  return engine;
}
