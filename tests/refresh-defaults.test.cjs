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

test('Sharavoz defaults to Flussonic method while archive depth stays per channel', () => {
  assert.match(providerTemplates, /archiveType:'flussonic', archiveDays:0/);
  const values = { 'teledenizio.playlists': JSON.stringify([{ id:'shara', name:'Sharavoz', url:'https://link-pile.ch/iptv/p/example/Playlist.ott.m3u', refresh:'weekly', archiveType:'auto', archiveDays:0 }]) };
  const localStorage = { getItem(key) { return values[key] || null; }, setItem(key, value) { values[key] = String(value); }, removeItem(key) { delete values[key]; } };
  const app = loadBrowserScript(path.join(root, 'tizen-app/js/settings/playlist-settings.js'), { localStorage, document:{ getElementById() { return null; } } });
  app.TeledenizioPlaylistSettings.addIfMissing({ id:'other', url:'https://example.test/other.m3u' });
  const migrated = app.TeledenizioPlaylistSettings.getDraft()[0];
  assert.equal(migrated.archiveType, 'flussonic');
  assert.equal(migrated.archiveDays, 0);
  const legacyForcedSix = { 'teledenizio.playlists': JSON.stringify([{ id:'legacy-shara', url:'https://link-pile.ch/iptv/p/old/Playlist.ott.m3u', archiveType:'flussonic', archiveDays:6 }]) };
  const migratedApp = loadBrowserScript(path.join(root, 'tizen-app/js/settings/playlist-settings.js'), { localStorage:{ getItem(key) { return legacyForcedSix[key] || null; }, setItem(key, value) { legacyForcedSix[key] = String(value); }, removeItem(key) { delete legacyForcedSix[key]; } }, document:{ getElementById() { return null; } } });
  migratedApp.TeledenizioPlaylistSettings.addIfMissing({ id:'other2', url:'https://example.test/other2.m3u' });
  assert.equal(migratedApp.TeledenizioPlaylistSettings.getDraft()[0].archiveDays, 0);
});

test('archive parser revision triggers one channel refresh after per-channel archive metadata changes', () => {
  assert.match(controller, /playlistParserRevision'\) !== '7'/);
  assert.match(controller, /setItem\('teledenizio\.playlistParserRevision', '7'\)/);
  const playlistSettings = fs.readFileSync(path.join(root, 'tizen-app/js/settings/playlist-settings.js'), 'utf8');
  assert.doesNotMatch(playlistSettings, /archiveType === 'flussonic' && !archiveDays\) archiveDays = 6/);
});

test('archive depth follows playlist metadata by default and a manually entered six-day value overrides it', () => {
  const start = controller.indexOf('  function archiveDaysFor(channel) {');
  const end = controller.indexOf('\n  function programmesFor(channel) {', start);
  assert.ok(start >= 0 && end > start);
  const getDays = new Function('window', controller.slice(start, end) + '\nreturn archiveDaysFor;');
  let active = { archiveDays:0 };
  const daysFor = getDays({ TeledenizioPlaylistSettings:{ getActive(){ return active; } } });
  assert.equal(daysFor({ catchupDays:6 }), 6);
  assert.equal(daysFor({ catchupDays:0 }), 0);
  active = { archiveDays:6 };
  assert.equal(daysFor({ catchupDays:0 }), 6);
});

test('closing settings restores focus to the selected channel or the active group', () => {
  assert.match(controller, /function closeSettings\(\)[\s\S]*?focusWorkspaceSelection\(\)/);
  assert.match(controller, /function focusWorkspaceSelection\(\)[\s\S]*?state\.screen === 'channels'[\s\S]*?selected\.focus\(\)[\s\S]*?\.group\.active[\s\S]*?activeGroup\.focus\(\)/);
  assert.match(controller, /reset-success-ok'\)\.addEventListener\('click',[\s\S]*?focusWorkspaceSelection\(\)/);
});

test('settings left/right navigation keeps the current pane and remembered control across visits', () => {
  assert.match(controller, /var lastSettingsPane = 'playlists', settingsPaneFocus/);
  assert.match(controller, /showSettingsPane\(lastSettingsPane, false\)/);
  assert.match(controller, /function rememberSettingsPaneFocus\(pane\)/);
  assert.match(controller, /function focusSettingsPane\(target\)/);
  assert.match(controller, /key === 'ArrowRight' && focusedSettingsNav[\s\S]*?showSettingsPane\(active\.dataset\.settings, false\)/);
  assert.match(controller, /key === 'ArrowLeft' && focusedSettingsPane[\s\S]*?showSettingsPane\(focusedSettingsPane\.id\.replace\('settings-pane-', ''\), true\)/);
  assert.match(controller, /currentSettingsPane[\s\S]*?showSettingsPane\(currentSettingsPane\.id\.replace\('settings-pane-', ''\), true\)/);
});

test('playlist refresh stores the current parser revision after parsing M3U metadata', () => {
  assert.match(controller, /setItem\('teledenizio\.playlistParserRevision', '7'\)/);
  assert.match(controller, /var archiveCounts = Object\.create\(null\), archiveChannels = 0/);
  assert.match(controller, /playlistArchiveMetadataLoaded/);
  assert.match(controller, /archive\.textContent = '◷'/);
});

test('M3U archive markers include catchup-time and catchup-enable, with header inheritance only when no channel markers exist', () => {
  const start = controller.indexOf('  function parseM3U(text) {');
  const end = controller.indexOf('\n  function replaceWithPlaylist(text) {', start);
  assert.ok(start >= 0 && end > start);
  const parse = new Function('window', 'tr', controller.slice(start, end) + '\nreturn parseM3U;')({ TeledenizioPlaylistSettings:{ getActive(){ return { archiveType:'flussonic', archiveDays:0 }; } } }, key => key);
  const perChannel = parse('#EXTM3U\n#EXTINF:-1 catchup-time="10800",Marked\nhttps://stream.test/a.m3u8\n#EXTINF:-1 catchup-enable="0",Disabled\nhttps://stream.test/b.m3u8\n#EXTINF:-1,Unmarked\nhttps://stream.test/c.m3u8');
  assert.equal(perChannel[0].archiveAvailable, true);
  assert.equal(perChannel[0].catchupDays, 0.125);
  assert.equal(perChannel[1].archiveAvailable, false);
  assert.equal(perChannel[1].archiveDisabled, true);
  assert.equal(perChannel[1].catchupDays, 0);
  assert.equal(perChannel[2].archiveAvailable, false);
  const header = parse('#EXTM3U catchup="flussonic" catchup-days="6"\n#EXTINF:-1,Inherited\nhttps://stream.test/d.m3u8');
  assert.equal(header[0].archiveAvailable, true);
  assert.equal(header[0].catchupDays, 6);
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
