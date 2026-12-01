// The theme module: every custom property base.css uses is defined somewhere, the font
// it names is in the module, and the accent comes only from the app's --brand.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const dir = new URL('../modules/theme/', import.meta.url).pathname;
const tokens = readFileSync(join(dir, 'tokens.css'), 'utf8');
const base = readFileSync(join(dir, 'base.css'), 'utf8');
const defined = (css) => new Set([...css.matchAll(/(--[\w-]+)\s*:/g)].map((m) => m[1]));

test('every var() in the theme is defined by the theme or is a brand token', () => {
  const have = new Set([...defined(tokens), ...defined(base)]);
  for (const [, name] of `${tokens}\n${base}`.matchAll(/var\(\s*(--[\w-]+)/g)) {
    if (name.startsWith('--brand')) continue; // set by the app's brand.css, with fallbacks
    assert.ok(have.has(name), `${name} is used but never defined`);
  }
});

test('brand tokens always have a fallback, except the optional stripe', () => {
  for (const [use] of `${tokens}\n${base}`.matchAll(/var\(\s*--brand[\w-]*[^)]*\)/g)) {
    assert.match(use, /,/, `${use} has no fallback, so a missing brand.css would break it`);
  }
});

test('the font the theme loads ships with it', () => {
  for (const [, file] of tokens.matchAll(/url\('([^']+)'\)/g)) {
    assert.ok(existsSync(join(dir, file)), `${file} is missing from modules/theme`);
  }
  assert.ok(existsSync(join(dir, 'inter-LICENSE.txt')));
});

test('no accent colour is hard-coded in the components', () => {
  // The old blue accent and its tints: the accent must come from --accent-primary.
  assert.doesNotMatch(base, /#2563eb|#3b82f6|rgba\(37, 99, 235/i);
  assert.doesNotMatch(base, /^\s*--accent-primary\s*:/m, 'base.css must not redefine the accent');
});
