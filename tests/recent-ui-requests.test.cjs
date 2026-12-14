const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadBrowserScript } = require('./helpers/load-browser-script.cjs');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'tizen-app/index.html'), 'utf8');

function node(id) {
  const classes = new Set(['hidden']);
  return { id, value:'', textContent:'', focus(){}, addEventListener(){}, setAttribute(){}, classList:{
    contains(name){ return classes.has(name); }, add(name){ classes.add(name); }, remove(name){ classes.delete(name); },
    toggle(name, force){ if (force === undefined) force = !classes.has(name); force ? classes.add(name) : classes.delete(name); }
  } };
}

test('channel list uses the global search and no unreachable inline search field', () => {
  assert.doesNotMatch(html, /id="channel-search"/);
  assert.match(html, /id="global-search-input"/);
});

test('startup splash, fullscreen clock, and media library settings are present', () => {
  assert.match(html, /id="startup-loading"/);
  assert.match(html, /id="fullscreen-clock"/);
  assert.match(html, /data-settings="media"/);
  assert.match(html, /id="settings-timezone"/);
  assert.match(html, /id="settings-fullscreen-clock"/);
  assert.match(html, /id="media-library-button" class="icon-button hidden"/);
  assert.match(html, /id="tv-return-button" class="icon-button"/);
});

test('new time and loading labels exist in all five language packs', () => {
  for (const language of ['ru', 'en', 'lt', 'lv', 'ro']) {
    const app = loadBrowserScript(path.join(root, 'tizen-app/js/i18n', language + '.js'));
    const pack = app.TELEDENIZIO_LANG_PACKS[language];
    for (const key of ['startupLoading','timeZoneAuto','timeZoneVilnius','fullscreenClockLabel','epgOffsetEnabled','epgTimeZoneHelp','emptyChannelList']) {
      assert.ok(pack[key], `${language}: missing ${key}`);
    }
  }
});

test('Romanian language pack covers every Russian UI key and preserves interpolation fields', () => {
  const load = language => loadBrowserScript(path.join(root, 'tizen-app/js/i18n', language + '.js')).TELEDENIZIO_LANG_PACKS[language];
  const russian = load('ru'), romanian = load('ro');
  for (const key of Object.keys(russian)) {
    assert.ok(typeof romanian[key] === 'string' && romanian[key].length, `Romanian label missing: ${key}`);
    const placeholders = value => (String(value).match(/\{[a-zA-Z0-9_]+\}/g) || []).sort().join('|');
    assert.equal(placeholders(romanian[key]), placeholders(russian[key]), `Romanian label changed placeholders: ${key}`);
  }
  assert.equal(romanian.settings, 'Setări');
  assert.equal(romanian.groups, 'GRUPURI');
  assert.equal(romanian.now, 'ACUM');
});

test('all UI translation packs contain the same complete keys and all marked HTML labels resolve', () => {
  const load = language => loadBrowserScript(path.join(root, 'tizen-app/js/i18n', language + '.js')).TELEDENIZIO_LANG_PACKS[language];
  const languages = ['en', 'ru', 'lt', 'lv', 'ro'];
  const reference = Object.keys(load('en')).sort();
  for (const language of languages) {
    const pack = load(language);
    assert.deepEqual(Object.keys(pack).sort(), reference, `${language}: translation key set differs`);
    for (const [key, value] of Object.entries(pack)) assert.ok(typeof value === 'string' && value.trim(), `${language}: empty translation for ${key}`);
  }
  const keys = [...html.matchAll(/data-i18n(?:-placeholder)?="([^"]+)"/g)].map(match => match[1]);
  for (const language of languages) {
    const pack = load(language);
    for (const key of keys) assert.ok(pack[key], `${language}: HTML translation key ${key} is missing`);
  }
  const controller = fs.readFileSync(path.join(root, 'tizen-app/js/core/app-controller.js'), 'utf8');
  assert.match(controller, /localStorage\.getItem\('teledenizio\.lang'\) \|\| 'en'/);
  assert.match(controller, /LANG\.en\[key\] \|\| key/);
});

test('TV Guide marks the current real programme LIVE and retains archive clocks on channel rows', () => {
  const controller = fs.readFileSync(path.join(root, 'tizen-app/js/core/app-controller.js'), 'utf8');
  const css = fs.readFileSync(path.join(root, 'tizen-app/css/app.css'), 'utf8');
  assert.match(controller, /isCurrentProgramme && !item\.synthetic \? ' live-now'/);
  assert.match(controller, /archiveIcon\.className = 'programme-archive-indicator'/);
  assert.match(controller, /scrollProgrammeIntoView\(state\.programmeIndex, false\)/);
  assert.match(controller, /archive\.textContent = '◷'/);
  assert.match(controller, /programme-live-indicator.*aria-label', 'LIVE'/);
  assert.match(css, /\.programme-live-indicator svg/);
  assert.match(css, /\.programme-archive-indicator/);
  assert.match(controller, /scrollProgrammeIntoView\(state\.programmeIndex, true\)/);
  assert.doesNotMatch(controller, /nowPlaying/);
});

test('choosing the live programme in TV Guide always tunes the channel, including the already-selected channel', () => {
  const controller = fs.readFileSync(path.join(root, 'tizen-app/js/core/app-controller.js'), 'utf8');
  const start = controller.indexOf('  function chooseProgramme(channel, programme) {');
  const end = controller.indexOf('\n  function moveProgrammeSelection', start);
  assert.ok(start >= 0 && end > start);
  const handler = controller.slice(start, end);
  assert.match(handler, /if \(alreadySelected && archivePlayback\) fallbackToLive\(channel\);\s*else selectChannel\(channel\);/);
  assert.doesNotMatch(handler, /else \{ discardLastArchive\(\); activeProgramme = null; manager\.setContentKind\('live'\)/);
});

test('Escape and browser fullscreenchange both clear the player fullscreen layout', () => {
  const controller = fs.readFileSync(path.join(root, 'tizen-app/js/core/app-controller.js'), 'utf8');
  const mediaLibrary = fs.readFileSync(path.join(root, 'tizen-app/js/media-library/media-library.js'), 'utf8');
  assert.match(controller, /addEventListener\('fullscreenchange'/);
  assert.match(controller, /shell\.classList\.remove\('fullscreen'\)/);
  assert.match(mediaLibrary, /key === 'Escape' && videoShell\.classList\.contains\('fullscreen'\)\) return/);
  assert.match(mediaLibrary, /TeledenizioFullscreenExitedByBrowser/);
  assert.match(controller, /addEventListener\('dblclick'/);
});

test('startup splash can be shown and hidden without coupling to the channel list', () => {
  const classes = new Set(['hidden']);
  const element = { classList:{ contains(name){ return classes.has(name); }, add(name){ classes.add(name); }, remove(name){ classes.delete(name); } } };
  const app = loadBrowserScript(path.join(root, 'tizen-app/js/core/startup-screen.js'), { document:{ getElementById(){ return element; } } });
  assert.equal(app.TeledenizioStartupScreen.isVisible(), false);
  app.TeledenizioStartupScreen.show();
  assert.equal(app.TeledenizioStartupScreen.isVisible(), true);
  app.TeledenizioStartupScreen.hide();
  assert.equal(app.TeledenizioStartupScreen.isVisible(), false);
});

test('media library shortcut stays hidden until its catalog is explicitly marked ready', () => {
  const elements = Object.fromEntries(['workspace','media-library-link','media-library-source-status','media-library-catalog-status','media-library-list','media-library-categories','media-library-title','media-library-button','tv-return-button','media-library-up','media-library-details','media-library-section-head','media-library-item-title','media-library-item-meta','media-library-item-description','media-library-poster','media-library-favorite-toggle','media-library-recent-limit','media-library-remove-modal','media-library-remove-yes','media-library-remove-no'].map(id => [id, node(id)]));
  const listeners = {};
  const app = loadBrowserScript(path.join(root, 'tizen-app/js/media-library/media-library.js'), {
    document:{ getElementById(id){ return elements[id]; }, querySelector(selector){ return selector === '.workspace' ? elements.workspace : null; }, addEventListener(type, fn){ listeners[type] = fn; } }
  });
  app.localStorage.setItem('teledenizio.mediaLibrary.vportalLink', 'portal::[key:sample]https://example.test/vportal');
  app.TeledenizioMediaLibrary.beginSettings();
  assert.ok(elements['media-library-button'].classList.contains('hidden'));
  app.TeledenizioMediaLibrary.setCatalogReady(true);
  assert.ok(!elements['media-library-button'].classList.contains('hidden'));
});
