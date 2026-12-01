// The browser tests' pure parts: reading tests/browsers.json, and the results table.
// The tests themselves run in CI (the browsers job), in real browsers.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import { loadConfig } from '../modules/browsers/app-config.mjs';

const dir = mkdtempSync(join(tmpdir(), 'c8-browsers-'));
const write = (name, data) => {
  const f = join(dir, name);
  writeFileSync(f, typeof data === 'string' ? data : JSON.stringify(data));
  return f;
};

test('config: defaults, and the site resolved from where the tests run', () => {
  const app = loadConfig(write('ok.json', { pages: [{ path: 'index.html', ready: '#app' }], ignoreErrors: ['picker'] }));
  assert.equal(app.site, resolve('site'));
  assert.equal(app.offline, true);
  assert.equal(app.install, true);
  assert.deepEqual(app.pages[0].steps, []);
  assert.ok(app.ignoreErrors[0].test('the picker failed'));
});

test('config: fails on a page without ready, or an unknown step', () => {
  assert.throws(() => loadConfig(write('none.json', {})), /needs pages/);
  assert.throws(() => loadConfig(write('noready.json', { pages: [{ path: 'a.html' }] })), /ready/);
  assert.throws(() => loadConfig(write('step.json', { pages: [{ path: 'a.html', ready: 'x', steps: [{ hover: 'x' }] }] })), /needs one of/);
});

test('the playground config loads', () => {
  const app = loadConfig('tests/browsers.json');
  assert.ok(app.pages.length >= 3);
});

test('summary: one row per browser, a mark per column, a note per problem', () => {
  const spec = (title, tests) => ({ title, tests });
  const t = (projectName, status, extra = {}) => ({ projectName, status, expectedStatus: 'passed', annotations: [], results: [{}], ...extra });
  const results = {
    config: { projects: [{ name: 'chromium', metadata: { label: 'Chromium' } }, { name: 'firefox', metadata: { label: 'Firefox' } }] },
    suites: [
      {
        specs: [
          spec('open index.html', [t('chromium', 'expected'), t('firefox', 'expected')]),
          spec('use index.html', [t('chromium', 'expected'), t('firefox', 'unexpected', { results: [{ error: { message: 'Timed out\nmore' } }] })]),
          spec('offline', [t('chromium', 'flaky'), t('firefox', 'expected', { expectedStatus: 'failed', annotations: [{ type: 'known', description: 'no offline here' }] })]),
          spec('install', [t('chromium', 'expected'), t('firefox', 'skipped')]),
          spec('open other.html', [t('chromium', 'unexpected', { results: [{ error: { message: 'Error: errors on the page\n\n+ Array [\n+   "console: Failed to load resource: 404 (/favicon.ico)",\n+ ]' } }] })]),
        ],
      },
    ],
  };
  const out = execFileSync(process.execPath, ['modules/browsers/summary.mjs', write('results.json', results)], { env: { ...process.env, GITHUB_STEP_SUMMARY: '' } }).toString();
  assert.match(out, /\| Chromium \| ❌ \| ⚠️ \| ✅ \|/);
  assert.match(out, /\| Firefox \| ❌ \| ⚠️ \| – \|/);
  assert.match(out, /❌ Firefox, use index\.html: Timed out/);
  assert.match(out, /⚠️ Firefox, offline \(known\): no offline here/);
  assert.match(out, /⚠️ Chromium, offline: passed only on a retry/);
  assert.match(out, /❌ Chromium, open other\.html: console: Failed to load resource: 404 \(\/favicon\.ico\)\n/);
});
