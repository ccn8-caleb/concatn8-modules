# breakdown

The language-neutral half of sentence breakdown, shared by Reibun (Japanese) and Avalon
(English). Taken from Reibun 0.2.12, where Avalon had a copy. Source: `modules/breakdown/`.
It needs web-core, and its pages expect shell, so copy all three.

What's shared:

- the display parts of the Breakdown page: the sentence line, the skeleton, pattern
  chips, level and logic badges, connection threads, and the paragraph logic chart;
- the Grammar page (the pattern catalog with its filters and live example check);
- the Library page and the saved-sentence store behind it;
- `breakdown.css`, the styles for all of the above.

What stays in each app: the engine (tokenizer, phrases, roles, the grammar catalog and
matcher), the Breakdown page itself (input, inspector, saving), and the level colours
(N5 … N1, A1 … C2). The engine is registered once with `useEngine`, so the shared code
never imports the app.

## Settings

```js
// site/js/c8/config.js
export default {
  storagePrefix: 'reibun',   // the library is stored as reibun_library
  // …other modules' fields
  breakdown: {
    app: 'reibun',           // the backup file's "app" value; imports check it
    name: 'Reibun',          // in errors: "not a Reibun backup"
    lang: 'ja',              // 'ja' or 'en': lang="" on sentence text
    fields: { text: 'ja', tr: 'en' }, // saved sentence's text and translation fields
  },
};
```

Avalon uses `{ app: 'avalon', name: 'Avalon', lang: 'en', fields: { text: 'text', tr: 'tr' } }`.
`render.js` fails on load without a `lang` of `'ja'` or `'en'`, and `library.js` without
`storagePrefix`, `app`, `name` and both field names. Keep the field names the app saved
before, so existing libraries and backups still load.

## Registering the engine

The app keeps one small module (Reibun and Avalon: `site/js/engine/c8.js`) that every
page and test imports before anything in `breakdown/`:

```js
import { useEngine } from '../c8/breakdown/engine.js';

useEngine({
  PATTERNS, GROUPS, LEVELS, LOGIC, PATTERN_BY_ID, LOGIC_BY_ID, LEVEL_NAMES, visiblePatterns,
  ROLES, CONNECTORS, KINDS, summarize,
  join: (tokens) => tokens.map((t) => t.surface).join(''),
  wordHtml: (tok) => rubyHtml(tok.surface, tok.reading),
});
```

`useEngine` throws, naming every missing field. Calling shared code before it throws
"call useEngine() before using breakdown/".

| Field | What it is |
| --- | --- |
| `PATTERNS` | The grammar catalog: `{ id, ja, en, level, group, logic?, ex, … }` |
| `GROUPS` | Grammar groups in display order: `{ id, ja, en }` |
| `LEVELS` | Levels in order (`['N5', …, 'extra']`, `['A1', …, 'C2', 'linking']`) |
| `LEVEL_NAMES` | Display names for levels that aren't plain codes: `{ extra: { ja, en } }` |
| `LOGIC` | Logic functions (cause, contrast, example…): `{ id, ja, en, hint }` |
| `PATTERN_BY_ID`, `LOGIC_BY_ID` | `Map`s by id over the two lists |
| `visiblePatterns(matches)` | The matches worth a chip (drops `generic` and `quiet` ones) |
| `ROLES` | Phrase roles: `{ [role]: { ja, en, tone, hint } }`, with a `noun` fallback. `tone` picks the colour (`topic`, `subject`, `object`, `case`, `modifier`, `clause`, `predicate`…) |
| `CONNECTORS` | Labels for the word that ties a phrase to its head: `{ [id]: { ja, en } }` |
| `KINDS` | Word classes: `{ [kind]: { group } }`, where `group` is a `pos-*` colour |
| `summarize(conj, t)` | One line describing the main predicate's form, for the skeleton |
| `join(tokens)` | A phrase's words as text (Japanese: no spaces; English: spaced) |
| `wordHtml(tok)` | One word's HTML (Reibun: furigana; Avalon: the base form over inflected words) |
| `tokenClass(tok, k)` | Optional. Extra classes for the `k`th word of a phrase (Avalon: `' sp'` for a space before it) |
| `linkWords(pattern, words)` | Optional. Which matched words name a logic link in the chart (Avalon: only the conjunction of a clause pattern) |

The sentences the code draws are the engine's analysis results: `{ text, tokens,
chunks, patterns }`, where each chunk has `id`, `tokens`, `text`, `role`, `dep` (the
head's index, `-1` for none), `roleInfo` and, on the predicate, `conj`; each token has
`i`, `kind` and `surface`; and each pattern match has `id`, `start` and `end` (token
indices).

## Exports

### engine.js

| Export | What it does |
| --- | --- |
| `useEngine(engine)` | Registers the app's engine (above) |
| `requireEngine()` | The engine, or a clear error if none is registered |
| `engine` | The registered engine. Read its fields when called, never at import |

### render.js

| Export | What it does |
| --- | --- |
| `sentenceLineHtml(s)` | The sentence as phrases, each underlined and labelled with its role |
| `skeletonHtml(s)` | The main predicate and the phrases that hang on it |
| `threadsHtml(s)`, `drawThreads(root)` | The connection threads: markup, then the SVG lines once it's in the page (call again on resize) |
| `focusThreads(root, chunkId)` | Highlights one phrase's threads (`null` clears) |
| `patternChipsHtml(s)`, `patternIds(s)` | The chips for a sentence's visible patterns, and their ids |
| `highlightTokens(root, s, id)` | Marks the words a pattern matched |
| `logicChartHtml(chart)` | The paragraph logic chart from `paragraphChart` |
| `levelBadge(level)`, `logicBadge(pattern)` | Small badges |
| `tokenHtml(tok, k)`, `chunkText(b)`, `roleOf(b)`, `posGroup(tok)` | Building blocks the app's own Breakdown page uses |

### threads.js and discourse.js

Pure, so the app's Node tests can use them.

| Export | What it does |
| --- | --- |
| `threadEdges(chunks)` | `{ rows, edges }`: the phrases that are words, and which row attaches to which |
| `arcDepths(edges)` | A lane per edge, so longer threads run outside the ones they enclose |
| `logicFlow(sentences)` | Every logic-tagged match in text order: `{ s, id, logic, start, end }` |
| `paragraphChart(sentences, text)` | One node per sentence: `{ s, text, para, opener, inner }`. A blank line in `text` starts a new paragraph |

### library.js

`store`, the saved sentences in `localStorage` (`<storagePrefix>_library`), kept in step
across tabs:

| Member | What it does |
| --- | --- |
| `store.load()` | Reads the library (the app's hub calls it once) |
| `store.sentences` | Every sentence, newest first |
| `store.find(text)`, `store.get(id)` | One sentence by its text or id |
| `store.add(entry)`, `store.update(id, patch)`, `store.remove(id)`, `store.restore(entry)` | Changes, saved at once. `add` returns the existing entry for a sentence already saved; `restore` undoes a `remove` |
| `store.onChange(fn)` | Called after every change, here or in another tab; returns an unsubscribe function |
| `store.exportText()`, `store.importData(data)` | The backup: `{ app, version: 1, sentences }`. Import replaces the library and throws "not a <name> backup" for another app's file |
| `store.summary()`, `store.wipe()` | The Data panel's count line, and clearing everything |
| `store.fields` | `config.breakdown.fields` |

### library-page.js and grammar-page.js

| Export | What it does |
| --- | --- |
| `mountLibrary(store)` | Draws the Library page: search, edit as you type, delete with undo |
| `breakdownUrl(text)` | `index.html?s=<text>`, the link that opens a sentence in Breakdown |
| `mountGrammar({ analyze, onTokenizerState })` | Draws the Grammar page. `analyze(text)` is the app's analyser; `onTokenizerState(fn)` reports `'loading'`, `'ready'` or `'error'`. Once ready, every example's match is highlighted |

The pages need these elements: Library `#lib-search`, `#lib-count`, `#lib-list`; Grammar
`#gr-search`, `#gr-levels`, `#gr-groups`, `#gr-logic`, `#gr-list`, `#gr-status`. An
entry module is three lines:

```js
import '../engine/c8.js';
import { initPage } from '../core/hub.js';
import { mountLibrary } from '../c8/breakdown/library-page.js';

const { store } = await initPage('library');
mountLibrary(store);
```

## Styles

Link `js/c8/breakdown/breakdown.css` after the theme and before the app's `css/app.css`.
The app's stylesheet adds the level colours, one rule per level:

```css
.level-badge[data-level='N5'] { color: #15803d; }
```

## Playground

`playground/breakdown.html` runs the shared display on a toy English engine
(`playground/breakdown-engine.js`, three patterns: because, however, for example), so
the threads, chips and logic chart can be checked without either app.
