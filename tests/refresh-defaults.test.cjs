const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadBrowserScript } = require('./helpers/load-browser-script.cjs');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'tizen-app/index.html'), 'utf8');
const controller = fs.readFileSync(path.join(root, 'tizen-app/js/core/app-controller.js'), 'utf8');
const providerTemplates = fs.readFileSync(path.join(root, 'tizen-app/js/settings/provider-templates.js'), 'utf8');

test('EPG schedule has no Auto choice and new EPG sources default to daily', () => {
  const select = /<select id="epg-editor-frequency"[^>]*>([\s\S]*?)<\/select>/.exec(html);
  assert.ok(select);
  assert.doesNotMatch(select[1], /value="startup"|data-i18n="auto"/);
  const epgSettings = fs.readFileSync(path.join(root, 'tizen-app/js/settings/epg-settings.js'), 'utf8');
  assert.match(epgSettings, /updateFrequency:'daily'/);
  assert.match(epgSettings, /updateFrequency:document\.getElementById\('epg-editor-frequency'\)\.value/);
});

test('legacy EPG Auto/startup schedules migrate to daily and use a 24-hour fallback interval', () => {
  const app = loadBrowserScript(path.join(root, 'tizen-app/js/epg/epg-manager.js'));
  app.TeledenizioEPG.writeSources([{ id:'legacy', url:'https://example.test/guide.xml', updateFrequency:'startup' }]);
  const migrated = app.TeledenizioEPG.readSources();
  assert.equal(migrated[0].updateFrequency, 'daily');
  assert.equal(JSON.parse(app.localStorage.getItem('teledenizio.epgSources'))[0].updateFrequency, 'daily');
  app.TeledenizioEPG.writeSources([{ id:'bad', url:'https://example.test/guide.xml', updateFrequency:'unsupported' }]);
  assert.equal(app.TeledenizioEPG.readSources()[0].updateFrequency, 'daily');
});

test('new and previously startup-refreshed playlists use a weekly schedule', () => {
  const values = { 'teledenizio.playlists': JSON.stringify([{ id:'old', url:'https://example.test/list.m3u', refresh:'startup' }]) };
  const localStorage = { getItem(key) { return values[key] || null; }, setItem(key, value) { values[key] = String(value); }, removeItem(key) { delete values[key]; } };
  const document = { getElementById() { return null; } };
  const app = loadBrowserScript(path.join(root, 'tizen-app/js/settings/playlist-settings.js'), { localStorage, document });
  app.TeledenizioPlaylistSettings.addIfMissing({ id:'new', url:'https://example.test/new.m3u' });
  const saved = app.TeledenizioPlaylistSettings.getDraft();
  assert.equal(saved[0].refresh, 'weekly');
  assert.equal(saved[1].refresh, 'weekly');
  assert.match(providerTemplates, /refresh:'weekly'/);
});

test('Sharavoz template and existing link-pile playlist default to Flussonic with six archive days', () => {
  assert.match(providerTemplates, /archiveType:'flussonic', archiveDays:6/);
  const values = { 'teledenizio.playlists': JSON.stringify([{ id:'shara', name:'Sharavoz', url:'https://link-pile.ch/iptv/p/example/Playlist.ott.m3u', refresh:'weekly', archiveType:'auto', archiveDays:0 }]) };
  const localStorage = { getItem(key) { return values[key] || null; }, setItem(key, value) { values[key] = String(value); }, removeItem(key) { delete values[key]; } };
  const app = loadBrowserScript(path.join(root, 'tizen-app/js/settings/playlist-settings.js'), { localStorage, document:{ getElementById() { return null; } } });
  app.TeledenizioPlaylistSettings.addIfMissing({ id:'other', url:'https://example.test/other.m3u' });
  const migrated = app.TeledenizioPlaylistSettings.getDraft()[0];
  assert.equal(migrated.archiveType, 'flussonic');
  assert.equal(migrated.archiveDays, 6);
});

test('archive parser revision triggers one channel refresh after the Sharavoz defaults migrate', () => {
  assert.match(controller, /playlistParserRevision'\) !== '5'/);
  assert.match(controller, /setItem\('teledenizio\.playlistParserRevision', '5'\)/);
});

test('channel and EPG refresh keep active playback, otherwise select the recent group and last recent item', () => {
  assert.match(controller, /manager\.currentUrl && currentChannel \? \{ identity:lastChannelIdentity\(currentChannel\)/);
  assert.match(controller, /function selectRecentView\(\)/);
  assert.match(controller, /state\.group = recentEnabled\(\) \? 'recent' : 'all'/);
  assert.match(controller, /function selectRecentIfIdle\(\)/);
  assert.match(controller, /persistEpgChanges\(result, active\); selectRecentIfIdle\(\)/);
  assert.match(controller, /lastChannelIdentity\(channel\) === saved\.identity/);
  assert.match(controller, /else \{\s*currentChannel = null;\s*selectRecentView\(\);/);
  assert.match(controller, /policy === 'weekly'.*age >= 604800000/);
});

test('changing archive type or archive days reloads and reparses the playlist on save', () => {
  assert.match(controller, /active\.archiveType !== previousActive\.archiveType/);
  assert.match(controller, /Number\(active\.archiveDays \|\| 0\) !== Number\(previousActive\.archiveDays \|\| 0\)/);
  assert.match(controller, /switchedActive \|\| \(!!previousActive && previousActive\.url !== active\.url\) \|\| archiveSettingsChanged/);
});

test('channels explicitly matched by an EPG feed with no programmes clear stale programme data immediately', () => {
  const epgManager = fs.readFileSync(path.join(root, 'tizen-app/js/epg/epg-manager.js'), 'utf8');
  assert.match(epgManager, /diagnosticResult && !diagnosticResult\.hasProgrammes/);
  assert.match(epgManager, /channel\.epgCurrent = null; try \{ delete channel\.epgProgrammes;/);
  assert.match(controller, /changedChannels \|\| \[\]\)\.forEach\(function \(channel\) \{ if \(!channel\.epgProgrammes \|\| !channel\.epgProgrammes\.length\) clearGuideCache\(channel\); \}\)/);
});

test('a nonzero short TV guide waits for a five-second settle; no-programme channels render immediately', () => {
  assert.match(controller, /count > 0 && count < 12/);
  assert.match(controller, /setTimeout\(function \(\) \{ guideSettleTimer = null;[\s\S]*?\}, 5000\)/);
  assert.match(controller, /renderSettledGuide\(channel\);/);
});

test('settings editor remote navigation falls through to its Save button when the last field has no next target', () => {
  assert.match(controller, /else if \(activeEditor\) document\.getElementById\(activeEditor === epgEditor \? 'save-epg-editor' : 'save-playlist-editor'\)\.focus\(\)/);
  assert.match(controller, /else if \(inEditor\) document\.getElementById\(activeEditor === epgEditor \? 'save-epg-editor' : 'save-playlist-editor'\)\.focus\(\)/);
  assert.match(controller, /remoteControls\.moveFocusInOrder\(selectRoot, key\)/);
  assert.match(controller, /remoteControls\.moveFocusInOrder\(navigationRoot, key\)/);
});
