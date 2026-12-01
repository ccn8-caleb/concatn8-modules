// Release rules: the version has a changelog entry, modules only import what an app's
// copy will have, and the copy tools catch an edited copy.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, writeFileSync, appendFileSync, mkdtempSync, existsSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { C8_MODULES_VERSION } from '../modules/version.js';

const root = new URL('..', import.meta.url).pathname;
const modules = readdirSync(join(root, 'modules'), { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name);

test('CHANGELOG.md has an entry for the current version', () => {
  const log = readFileSync(join(root, 'CHANGELOG.md'), 'utf8');
  const header = new RegExp(`^## \\[${C8_MODULES_VERSION.replaceAll('.', '\\.')}\\] — \\d{4}-\\d{2}-\\d{2} — .+$`, 'm');
  assert.match(log, header, `no "## [${C8_MODULES_VERSION}] — YYYY-MM-DD — Title" in CHANGELOG.md`);
});

test('modules import only their own files, other modules and ../config.js', () => {
  for (const m of modules) {
    for (const f of readdirSync(join(root, 'modules', m)).filter((f) => f.endsWith('.js'))) {
      const src = readFileSync(join(root, 'modules', m, f), 'utf8');
      for (const [, spec] of src.matchAll(/^\s*import\s[^'"]*['"]([^'"]+)['"]/gm)) {
        const ok = /^\.\/[\w-]+\.js$/.test(spec) || /^\.\.\/[\w-]+\/[\w-]+\.js$/.test(spec) || spec === '../config.js';
        assert.ok(ok, `${m}/${f} imports '${spec}', which an app's copy won't have`);
      }
    }
  }
});

test('vendor.sh copies a release and check-copy.sh catches edits and strays', () => {
  const target = join(mkdtempSync(join(tmpdir(), 'c8-')), 'c8');
  const run = (tool, ...args) => spawnSync('bash', [join(root, 'tools', tool), ...args], { encoding: 'utf8' });

  assert.equal(run('vendor.sh', target).status, 0);
  assert.equal(run('check-copy.sh', target).status, 0, 'fresh copy should pass');
  assert.match(readFileSync(join(target, 'version.js'), 'utf8'), new RegExp(C8_MODULES_VERSION.replaceAll('.', '\\.')));

  // The app's config is its own: editing it is fine, and vendoring again keeps it.
  appendFileSync(join(target, 'config.js'), '// app edit\n');
  assert.equal(run('check-copy.sh', target).status, 0);
  assert.equal(run('vendor.sh', target).status, 0);
  assert.match(readFileSync(join(target, 'config.js'), 'utf8'), /app edit/);

  appendFileSync(join(target, 'web-core', 'util.js'), '// local fix\n');
  assert.equal(run('check-copy.sh', target).status, 1, 'an edited copy should fail');
  execFileSync('bash', [join(root, 'tools', 'vendor.sh'), target], { stdio: 'ignore' });

  writeFileSync(join(target, 'web-core', 'extra.js'), 'export {};\n');
  assert.equal(run('check-copy.sh', target).status, 1, 'a stray file should fail');

  writeFileSync(join(target, 'web-core', 'extra.css'), 'body {}\n');
  assert.equal(run('check-copy.sh', target).status, 1, 'a stray stylesheet should fail');
  execFileSync('bash', [join(root, 'tools', 'vendor.sh'), target], { stdio: 'ignore' });

  assert.equal(run('vendor.sh', target, 'no-such-module').status, 1);
  assert.equal(run('vendor.sh').status, 2);
});

test('vendor.sh copies a CSS-only module without a config, and adding one keeps the rest', () => {
  const target = join(mkdtempSync(join(tmpdir(), 'c8-')), 'c8');
  const run = (tool, ...args) => spawnSync('bash', [join(root, 'tools', tool), ...args], { encoding: 'utf8' });

  assert.equal(run('vendor.sh', target, 'theme').status, 0);
  assert.ok(!existsSync(join(target, 'config.js')), 'theme alone needs no config.js');
  assert.ok(existsSync(join(target, 'theme', 'inter-latin.woff2')), 'fonts are copied');
  assert.equal(run('check-copy.sh', target).status, 0);

  assert.equal(run('vendor.sh', target, 'web-core').status, 0);
  assert.ok(existsSync(join(target, 'theme', 'base.css')), 'adding web-core keeps theme');
  assert.ok(existsSync(join(target, 'config.js')));
  assert.equal(run('check-copy.sh', target).status, 0);

  appendFileSync(join(target, 'theme', 'base.css'), '/* local fix */\n');
  assert.equal(run('check-copy.sh', target).status, 1, 'an edited stylesheet should fail');
});
