# japanese

Japanese text input and the JMdict dictionary, shared by Kanji Nexus and Reibun. Source:
`modules/japanese/`. An app copies it into `site/js/c8/japanese/`
([Adding the modules to an app](../guides/adding-to-an-app.md)).

`kana` and `ime` use web-core's `util`, so copy web-core too. `dict` reads the app's
`../config.js` and fails on load without `dict`.

## kana.js

Reading fields: romaji typed on any keyboard becomes kana.

| Export | What it does |
| --- | --- |
| `romajiToHiragana(text, { flush?, keep? })` | Romaji to hiragana. A trailing `n` stays romaji until `flush` (the field lost focus), so `kanj` doesn't become `かnj`. `keep` lists extra characters to leave alone |
| `formatReading(text, { script?, multi?, keep?, flush? })` | A reading field's value: romaji converted, then hiragana or `script: 'katakana'`. `multi` turns two or more spaces into `・`, for fields holding several readings |
| `attachKanaInput(el, options)` | Makes an input do `formatReading` as you type (never during an IME composition), keeps the caret in place, and turns off autocapitalise, autocomplete and spellcheck |

## ime.js

| Export | What it does |
| --- | --- |
| `trackImeReading(input, onReading)` | Records the kana each IME composition passed through before conversion, so typing 構造 gives the reading こうぞう. Calls `onReading(hiragana)` when it changes, or `onReading(null)` once the field no longer matches what was typed (edited, pasted): it gives up rather than guess. Returns `{ reset() }` for when the form is cleared |
| `bindEnterFlow(fields, submit)` | Enter moves to the next field and submits on the last, but not while an IME is converting (Enter then confirms the conversion). Sets each field's `enterkeyhint` |

## dict.js

Lookups in JMdict, split into one small JSON file ("shard") per first character so the
app fetches only what it needs. The app builds the shards at deploy time with its Go
tool (`kanjinexus dict build`, or Reibun's copy of it) into the folder `config.dict.url`
points at, with a `meta.json` beside them.

```js
// site/js/c8/config.js
import { BUILD } from '../core/version.js';
export default {
  // …web-core's fields
  dict: { url: new URL('../../dict/', import.meta.url), version: BUILD },
};
```

| Export | What it does |
| --- | --- |
| `lookup(word)` | The entries for this exact spelling: `[]` when there are none, `null` when no dictionary is installed (no `meta.json`, as in local development). Each shard is fetched once and cached; a failed fetch (offline) is retried next time |
| `pickEntry(entries, reading?)` | The entry whose readings include `reading` (say, from `trackImeReading`), else the first, which is the most common |
| `meaningText(entry)` | `"structure; construction"`, or numbered senses: `"① living thing ② biology"` |
| `tagsFor(entry)` | Grammar tags from the parts of speech: `suru`, `transitive`, `intransitive`, `na-adj`, `i-adj`, `adverb`, and `kana` for words usually written in kana |
| `DICT_CREDIT` | `{ name, url }` for crediting JMdict, as its licence requires |

An entry is `{ r: [readings], c?: 1 (common), s: [{ p: [parts of speech], g: "glosses" }], uk?: 1 (usually kana) }`.
The playground has a few sample shards in `playground/dict/`.

JMdict is property of the [Electronic Dictionary Research and Development Group](https://www.edrdg.org/),
used under its licence (CC BY-SA 4.0). Apps that show dictionary data credit it.
