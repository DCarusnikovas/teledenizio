const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const storage = new Map();
const localStorage = {
  getItem(key) { return storage.has(key) ? storage.get(key) : null; },
  setItem(key, value) { storage.set(key, String(value)); }
};
const window = { localStorage };
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../tizen-app/js/settings/channel-visibility.js'), 'utf8'), { window });
const visibility = window.TeledenizioChannelVisibility;
const one = { name:'LTE One', group:'news' };
const two = { name:'LTE Two', group:'sports' };

test('hides individual channels in a playlist scope and commits the selection', () => {
  visibility.begin('p1');
  visibility.setHidden(one, true);
  assert.equal(visibility.isHidden(one), true);
  assert.equal(visibility.isHidden(two), false);
  visibility.save();
  visibility.begin('p1');
  assert.equal(visibility.isHidden(one), true);
  visibility.begin('p2');
  assert.equal(visibility.isHidden(one), false);
});

test('EPG visibility reads saved state and ignores unsaved visibility changes', () => {
  visibility.begin('p1-saved');
  visibility.setHidden(one, true);
  assert.equal(visibility.isHidden(one), true);
  assert.equal(visibility.isSavedHidden(one), false);
  visibility.save();
  visibility.begin('p1-saved');
  visibility.setHidden(one, false);
  assert.equal(visibility.isSavedHidden(one), true);
  visibility.cancel();
});

test('bulk hide/show updates only the draft and cancel discards it', () => {
  visibility.begin('p3');
  visibility.setMany([one, two], true);
  assert.equal(visibility.isHidden(one), true);
  visibility.setMany([one, two], false);
  assert.equal(visibility.isHidden(two), false);
  visibility.setHidden(one, true);
  visibility.cancel();
  visibility.begin('p3');
  assert.equal(visibility.isHidden(one), false);
});

test('uses tvg-id as stable channel identity when available', () => {
  const first = { name:'Channel HD', group:'one', tvgId:'LT.100' };
  const renamed = { name:'Renamed HD', group:'other', tvgId:'lt.100' };
  visibility.begin('p4');
  visibility.setHidden(first, true);
  assert.equal(visibility.isHidden(renamed), true);
  visibility.cancel();
});
