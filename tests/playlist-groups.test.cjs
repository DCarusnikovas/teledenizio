const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '../tizen-app/js/core/app-controller.js'), 'utf8');
const start = source.indexOf('  function parseM3U(text) {');
const end = source.indexOf('\n  function replaceWithPlaylist(text) {', start);
if (start < 0 || end < 0) throw new Error('Could not locate parseM3U in app-controller.js');
const createParser = new Function('window', 'tr', source.slice(start, end) + '\nreturn parseM3U;');
function parseM3U(text, archiveType = 'auto') {
  return createParser({ TeledenizioPlaylistSettings:{ getActive(){ return { archiveType }; } } }, key => key)(text);
}

test('uses EXTGRP attached after EXTINF when a playlist also has group-title channels', () => {
  const parsed = parseM3U([
    '#EXTM3U',
    '#EXTINF:-1,Первый канал HD',
    '#EXTGRP:RU Общероссийские',
    'https://example.invalid/first-hd.m3u8',
    '#EXTINF:-1 group-title="Новости",Другой канал',
    'https://example.invalid/news.m3u8',
    ''
  ].join('\n'));

  assert.equal(parsed[0].name, 'Первый канал HD');
  assert.equal(parsed[0].groupLabel, 'RU Общероссийские');
  assert.equal(parsed[0].group, 'ru_общероссийские');
  assert.equal(parsed[1].groupLabel, 'Новости');
  assert.equal(parsed.groupMode, 'group-title+extgrp-fallback');
});

test('prefers group-title when both grouping tags describe the same item', () => {
  const parsed = parseM3U([
    '#EXTM3U',
    '#EXTINF:-1 group-title="Основная группа",Канал',
    '#EXTGRP:Альтернативная группа',
    'https://example.invalid/channel.m3u8',
    ''
  ].join('\n'));

  assert.equal(parsed[0].groupLabel, 'Основная группа');
});

test('uses EXTGRP when group-title contains a generic no-group placeholder', () => {
  const parsed = parseM3U([
    '#EXTM3U',
    '#EXTINF:-1 group-title="Без группы",Первый канал HD',
    '#EXTGRP:RU Общероссийские',
    'https://example.invalid/first-hd.m3u8',
    ''
  ].join('\n'));

  assert.equal(parsed[0].groupLabel, 'RU Общероссийские');
  assert.equal(parsed[0].group, 'ru_общероссийские');
});

test('auto-detects the Sharavoz legacy timeshift window and uses its recommended Flussonic mode', () => {
  const parsed = parseM3U([
    '#EXTM3U',
    '#EXTINF:-1 timeshift="6",Archive channel',
    'https://stream.example/live/channel/index.m3u8?auth=hidden',
    ''
  ].join('\n'));
  assert.equal(parsed[0].catchupDays, 6);
  assert.equal(parsed[0].catchupType, 'flussonic');
});

test('manual archive mode overrides the playlist autodetection and retains timeshift days', () => {
  const parsed = parseM3U([
    '#EXTM3U',
    '#EXTINF:-1 timeshift="6",Archive channel',
    'https://stream.example/live/channel/index.m3u8',
    ''
  ].join('\n'), 'shift');
  assert.equal(parsed[0].catchupDays, 6);
  assert.equal(parsed[0].catchupType, 'shift');
});

test('Flussonic mode does not invent archive depth for channels without a timeshift marker', () => {
  const parsed = parseM3U([
    '#EXTM3U',
    '#EXTINF:-1 timeshift="6",Archive channel',
    'https://stream.example/live/archive.m3u8',
    '#EXTINF:-1,Live-only channel',
    'https://stream.example/live/live.m3u8',
    ''
  ].join('\n'), 'flussonic');
  assert.equal(parsed[0].catchupType, 'flussonic');
  assert.equal(parsed[0].catchupDays, 6);
  assert.equal(parsed[1].catchupType, 'flussonic');
  assert.equal(parsed[1].catchupDays, 0);
});
