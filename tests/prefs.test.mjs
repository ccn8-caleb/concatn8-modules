import './dom-stub.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import config from '../modules/config.js';

const prefs = await import('../modules/web-core/prefs.js');

test('starts in the configured language and the light theme', () => {
  assert.equal(prefs.getLang(), config.defaultLang);
  assert.equal(prefs.getTheme(), 'light');
  assert.equal(document.documentElement.getAttribute('lang'), config.defaultLang);
});

test('choices are stored under the configured prefix', () => {
  prefs.setLang('en');
  prefs.setTheme('dark');
  assert.equal(localStorage.getItem(`${config.storagePrefix}_lang`), 'en');
  assert.equal(localStorage.getItem(`${config.storagePrefix}_theme`), 'dark');
  assert.equal(prefs.t('日本語', 'English'), 'English');
  assert.equal(prefs.tr({ ja: 'は', en: 'en' }), 'en');
});

test('listeners hear changes until they unsubscribe', () => {
  const heard = [];
  const off = prefs.onPrefsChange((what) => heard.push(what));
  prefs.toggleTheme();
  off();
  prefs.toggleTheme();
  assert.deepEqual(heard, ['theme']);
});
