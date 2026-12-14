const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { loadBrowserScript } = require('./helpers/load-browser-script.cjs');

const root = path.resolve(__dirname, '..');
const app = loadBrowserScript(path.join(root, 'tizen-app/js/guide/catchup-url.js'));
const api = app.TeledenizioCatchupURL;

test('Flussonic archive URL preserves stream authorization query parameters', () => {
  const programme = { start:Date.UTC(2026, 0, 2, 10), stop:Date.UTC(2026, 0, 2, 10, 30) };
  const result = api.build({ url:'https://stream.example/live/channel/index.m3u8?token=secret', catchupType:'flussonic' }, programme);
  const url = new URL(result);
  assert.equal(url.searchParams.get('token'), 'secret');
  assert.match(url.pathname, /archive-\d+-\d+\.m3u8$/);
});

test('Xtream fallback produces a timeshift path from a live stream path', () => {
  const programme = { start:Date.UTC(2026, 0, 2, 10), stop:Date.UTC(2026, 0, 2, 10, 30) };
  const result = api.build({ url:'https://provider.example/live/user/pass/123.ts', catchupType:'xc' }, programme);
  assert.match(result, /\/timeshift\/user\/pass\/30\/2026-01-02:10-00\/123\.ts$/);
});
