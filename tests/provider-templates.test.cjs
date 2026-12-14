const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'tizen-app/index.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'tizen-app/css/app.css'), 'utf8');
const templates = fs.readFileSync(path.join(root, 'tizen-app/js/settings/provider-templates.js'), 'utf8');

test('+T playlist and EPG dialogs render above the settings screen', () => {
  for (const id of ['playlist-template-modal', 'epg-template-modal']) {
    assert.match(html, new RegExp('id="' + id + '"'));
  }
  const rule = /#playlist-template-modal\s*,\s*#epg-template-modal\s*\{\s*z-index:\s*(\d+)\s*;/m.exec(css);
  assert.ok(rule, 'both template dialogs must have an explicit overlay layer');
  assert.ok(Number(rule[1]) > 6, 'template dialogs must be above the settings screen layer');
});

test('adding an EPG template closes its dialog before starting the guide refresh', () => {
  const start = templates.indexOf('  function addEpgTemplate() {');
  const end = templates.indexOf('\n  function initialize()', start);
  const handler = templates.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.ok(handler.indexOf("closeModal('epg-template-modal'") < handler.indexOf('root.setTimeout('));
  assert.ok(handler.indexOf('root.setTimeout(') < handler.indexOf("getElementById('refresh-epg').click()"));
});

test('adding a valid provider template closes the dialog and restores focus after both operations succeed', () => {
  const start = templates.indexOf('  function addPlaylistTemplate() {');
  const end = templates.indexOf('\n  function addEpgTemplate()', start);
  const handler = templates.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.match(handler, /\(playlistStatus === 'added' \|\| playlistStatus === 'duplicate'\) && \(mediaStatus === 'added' \|\| mediaStatus === 'duplicate'\)\) closeModal\('playlist-template-modal', 'add-playlist-template'\)/);
  assert.ok(handler.indexOf('status.textContent') < handler.indexOf("closeModal('playlist-template-modal'"));
  assert.ok(handler.indexOf("closeModal('playlist-template-modal'") < handler.indexOf("dispatchEvent(new CustomEvent('teledenizio:playlist-template-added'"));
  assert.match(handler, /if \(!built\) \{ status\.textContent = tr\('templateInvalidKey'\); keyInput\.focus\(\); return; \}/, 'invalid input stays open for correction');
});

test('the empty-player select-channel and fullscreen instruction overlay is removed entirely', () => {
  const controller = fs.readFileSync(path.join(root, 'tizen-app/js/core/app-controller.js'), 'utf8');
  assert.doesNotMatch(html, /id="empty-player"|data-i18n="videoControlsHint"/);
  assert.doesNotMatch(css, /\.empty-player/);
  assert.doesNotMatch(controller, /getElementById\('empty-player'\)/);
});
