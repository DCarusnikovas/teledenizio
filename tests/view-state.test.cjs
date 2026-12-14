const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { loadBrowserScript } = require('./helpers/load-browser-script.cjs');

const root = path.resolve(__dirname, '..');

test('captures and restores selected group, row and screen', () => {
  const app = loadBrowserScript(path.join(root, 'tizen-app/js/navigation/view-state.js'));
  const api = app.TeledenizioViewState;
  const state = { group: 'lt-news', index: 8, screen: 'channels' };
  const saved = api.capture(state);
  state.group = 'all'; state.index = 0; state.screen = 'groups';
  assert.equal(api.restore(state, saved, group => group === 'lt-news'), true);
  assert.deepEqual(JSON.parse(JSON.stringify(state)), { group: 'lt-news', index: 8, screen: 'channels' });
});

test('falls back to all channels when saved group is unavailable', () => {
  const app = loadBrowserScript(path.join(root, 'tizen-app/js/navigation/view-state.js'));
  const state = { group: 'adult', index: 30, screen: 'channels' };
  app.TeledenizioViewState.restore(state, { group: 'adult', index: 30, screen: 'channels' }, () => false);
  assert.equal(state.group, 'all');
  assert.equal(state.index, 30);
});

test('opening the last watched channel synchronizes the channel screen and workspace mode', () => {
  const app = loadBrowserScript(path.join(root, 'tizen-app/js/navigation/view-state.js'));
  const state = { group:'recent', index:2, screen:'groups' };
  const classes = new Set();
  const workspace = { classList:{ add(value) { classes.add(value); }, remove(value) { classes.delete(value); } } };
  app.TeledenizioViewState.enterChannels(state, workspace);
  assert.equal(state.screen, 'channels');
  assert.equal(classes.has('channel-mode'), true);
  app.TeledenizioViewState.enterGroups(state, workspace);
  assert.equal(state.screen, 'groups');
  assert.equal(classes.has('channel-mode'), false);
});
