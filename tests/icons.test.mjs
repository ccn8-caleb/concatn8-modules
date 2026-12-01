import test from 'node:test';
import assert from 'node:assert/strict';
import { icon, iconNames, registerIcons } from '../modules/web-core/icons.js';

test('icon renders a known icon and fails loudly on an unknown one', () => {
  assert.match(icon('search'), /^<svg class="icon"/);
  assert.match(icon('search', { cls: 'big' }), /class="icon big"/);
  assert.throws(() => icon('no-such-icon'), /unknown icon/);
});

test('an app can add icons but not replace shared ones', () => {
  registerIcons({ testOnly: '<circle cx="12" cy="12" r="1"/>' });
  assert.match(icon('testOnly'), /circle/);
  assert.throws(() => registerIcons({ search: '<path/>' }), /already defined: search/);
});

test('iconNames lists shared and added icons', () => {
  const names = iconNames();
  assert.ok(names.includes('search') && names.includes('testOnly'));
});
