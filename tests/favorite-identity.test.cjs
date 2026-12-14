const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '../tizen-app/js/core/app-controller.js'), 'utf8');
const start = source.indexOf('  function favoriteKey(channel) {');
const end = source.indexOf('\n  function lastChannelIdentity(channel)', start);
if (start < 0 || end < 0) throw new Error('Could not locate favorite identity helpers');

function makeHelpers(channels, storedFavorites = {}) {
  const saved = {};
  const localStorage = { setItem(key, value) { saved[key] = value; } };
  const helpers = new Function('channels', 'favoriteChannels', 'favoriteScope', 'localStorage', source.slice(start, end) + '\nreturn { favoriteKey, migrateFavoriteKeys };')(
    channels, storedFavorites, 'playlist-test', localStorage
  );
  return { ...helpers, saved, favorites:storedFavorites };
}

test('HD and SD channel variants remain distinct even when they share a tvg-id', () => {
  const channels = [
    { name:'TV1 HD [LT]', group:'baltic', tvgId:'tv1.lt' },
    { name:'TV1 [LT]', group:'baltic', tvgId:'tv1.lt' }
  ];
  const { favoriteKey } = makeHelpers(channels);
  assert.notEqual(favoriteKey(channels[0]), favoriteKey(channels[1]));
});

test('channels without tvg-id use distinct display-name and group keys', () => {
  const channels = [
    { name:'TV1 HD [LT]', group:'baltic', tvgId:'' },
    { name:'TV1 [LT]', group:'baltic', tvgId:'' }
  ];
  const { favoriteKey } = makeHelpers(channels);
  assert.notEqual(favoriteKey(channels[0]), favoriteKey(channels[1]));
});

test('legacy shared tvg-id favorite migrates to one channel rather than selecting all variants', () => {
  const channels = [
    { name:'TV1 HD [LT]', group:'baltic', tvgId:'tv1.lt' },
    { name:'TV1 [LT]', group:'baltic', tvgId:'tv1.lt' }
  ];
  const { favoriteKey, migrateFavoriteKeys, favorites, saved } = makeHelpers(channels, { 'id:tv1.lt':true });
  migrateFavoriteKeys();
  assert.equal(favorites[favoriteKey(channels[0])], true);
  assert.equal(favorites[favoriteKey(channels[1])], undefined);
  assert.equal(favorites['id:tv1.lt'], undefined);
  assert.ok(saved['teledenizio.favorites.playlist-test']);
});

test('recent and last-channel identities keep HD/SD variants separate even with the same tvg-id', () => {
  const identityStart = source.indexOf('  function channelIdentity(channel) {');
  const identityEnd = source.indexOf('\n', identityStart);
  const channelIdentity = new Function(source.slice(identityStart, identityEnd) + '\nreturn channelIdentity;')();
  assert.notEqual(
    channelIdentity({ name:'TV1 HD [LT]', group:'Baltic', tvgId:'tv1.lt' }),
    channelIdentity({ name:'TV1 [LT]', group:'Baltic', tvgId:'tv1.lt' })
  );
});

test('favorite edit mode does not force the current group to All Channels', () => {
  const start = source.indexOf('  function startFavoriteMode() {');
  const end = source.indexOf('\n  function finishFavoriteMode()', start);
  assert.ok(start >= 0 && end > start);
  assert.doesNotMatch(source.slice(start, end), /state\.group\s*=\s*'all'/);
});

test('startup restoration prefers the recent group when the last channel is still recent', () => {
  const start = source.indexOf('  function restoreLastChannel() {');
  const end = source.indexOf('\n  function resumeLastArchive(', start);
  assert.ok(start >= 0 && end > start);
  const restore = source.slice(start, end);
  assert.match(restore, /recentEnabled\(\).*recentList\(\).*\? 'recent' : 'all'/);
});
