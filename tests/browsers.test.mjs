// The browser tests' pure parts: reading tests/browsers.json, and the results table.
// The tests themselves run in CI (the browsers job), in real browsers.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import { loadConfig } from '../modules/browsers/app-config.mjs';
import { decide } from '../modules/browsers/tested.mjs';
import { isFailedLoad, pageErrorText } from '../modules/browsers/errors.mjs';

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
  assert.throws(() => loadConfig(write('offline.json', { pages: [{ path: 'a.html', ready: 'x', offlineSteps: 'no' }] })), /offlineSteps is true or false/);
});

test('config: offlineSteps may be false', () => {
  const app = loadConfig(write('offline-ok.json', { pages: [{ path: 'a.html', ready: 'x', offlineSteps: false }] }));
  assert.equal(app.pages[0].offlineSteps, false);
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

test('tested: development and manual runs test; master skips code that passed on development', async () => {
  const base = { repo: 'o/app', sha: 'abc', workflowRef: 'o/app/.github/workflows/static.yml@refs/heads/master' };
  const api = (runs, jobs) => async (path) => {
    if (path === '/repos/o/app/git/commits/abc') return { tree: { sha: 'T1' } };
    if (path.startsWith('/repos/o/app/actions/workflows/static.yml/runs?branch=development&event=push&status=success')) return { workflow_runs: runs };
    if (path.startsWith('/repos/o/app/actions/runs/7/jobs')) return { jobs };
    throw new Error(`unexpected ${path}`);
  };
  const never = async () => assert.fail('no API call expected');
  assert.equal((await decide({ ...base, event: 'push', ref: 'refs/heads/development', get: never })).run, true);
  assert.equal((await decide({ ...base, event: 'workflow_dispatch', ref: 'refs/heads/master', get: never })).run, true);

  const master = { ...base, event: 'push', ref: 'refs/heads/master' };
  const passed = [{ name: 'browsers', conclusion: 'success' }];
  const run7 = { id: 7, html_url: 'u7', head_commit: { tree_id: 'T1' } };
  assert.deepEqual(await decide({ ...master, get: api([run7], passed) }), { run: false, why: 'the same code passed on development: u7' });
  // Another tree, or the job didn't pass there: test.
  assert.equal((await decide({ ...master, get: api([{ ...run7, head_commit: { tree_id: 'T2' } }], passed) })).run, true);
  assert.equal((await decide({ ...master, get: api([run7], [{ name: 'browsers', conclusion: 'skipped' }]) })).run, true);
  assert.equal((await decide({ ...master, get: api([], passed) })).run, true);
});

// A WebKit console line as Playwright reports it: split at the first ":" into name and
// message, the whole line at the start of the stack (see errors.mjs).
const webkitPageError = (line) => {
  const i = line.indexOf(':');
  const err = new Error(line.slice(i + 2));
  err.name = line.slice(0, i);
  err.stack = `${line}\n    at loadDetail (http://localhost:4173/js/core/kanji-info.js:182:7)`;
  return err;
};

test('errors: each engine\'s wording of a failed request counts as one', () => {
  for (const text of [
    'Failed to load resource: net::ERR_INTERNET_DISCONNECTED',
    'TypeError: Failed to fetch',
    'TypeError: NetworkError when attempting to fetch resource.',
    'TypeError: Load failed',
    'Fetch API cannot load http://localhost:4173/kanji/96.json?v=3104aa4d3dcf.',
    'XMLHttpRequest cannot load http://localhost/a.json due to access control checks.',
    'EventSource cannot load http://localhost/events.',
  ]) assert.ok(isFailedLoad(text), text);
});

test('errors: WebKit\'s failed fetch, as Playwright splits it, counts as a failed request', () => {
  const err = webkitPageError('Fetch API cannot load http://localhost:4173/kanji/96.json?v=3104aa4d3dcf.');
  assert.equal(err.message, '/localhost:4173/kanji/96.json?v=3104aa4d3dcf.'); // what the run showed
  assert.ok(isFailedLoad(pageErrorText(err)));
  // Without a stack, the name still carries the wording.
  err.stack = '';
  assert.ok(isFailedLoad(pageErrorText(err)));
});

test('errors: a real error does not count as a failed request', () => {
  for (const err of [new TypeError("Cannot read properties of undefined (reading 'label')"), new Error('kanji data 96.json: HTTP 500'), webkitPageError('ReferenceError: Can\'t find variable: grid')]) {
    assert.ok(!isFailedLoad(pageErrorText(err)), String(err));
  }
});
