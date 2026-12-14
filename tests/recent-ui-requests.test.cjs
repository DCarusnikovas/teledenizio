const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadBrowserScript } = require('./helpers/load-browser-script.cjs');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'tizen-app/index.html'), 'utf8');

function node(id) {
  const classes = new Set(['hidden']);
  return { id, value:'', textContent:'', focus(){}, addEventListener(){}, classList:{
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
});

test('new time and loading labels exist in all four language packs', () => {
  for (const language of ['ru', 'en', 'lt', 'lv']) {
    const app = loadBrowserScript(path.join(root, 'tizen-app/js/i18n', language + '.js'));
    const pack = app.TELEDENIZIO_LANG_PACKS[language];
    for (const key of ['startupLoading','timeZoneAuto','timeZoneVilnius','fullscreenClockLabel','epgOffsetEnabled','epgTimeZoneHelp','emptyChannelList']) {
      assert.ok(pack[key], `${language}: missing ${key}`);
    }
  }
});

test('TV Guide marks the current real programme LIVE and retains archive clocks on channel rows', () => {
  const controller = fs.readFileSync(path.join(root, 'tizen-app/js/core/app-controller.js'), 'utf8');
  const css = fs.readFileSync(path.join(root, 'tizen-app/css/app.css'), 'utf8');
  assert.match(controller, /isCurrentProgramme && !item\.synthetic \? ' live-now'/);
  assert.match(controller, /archive\.textContent = '◷'/);
  assert.match(css, /\.programme-entry\.live-now span::after \{ content:'  LIVE'/);
  assert.match(css, /\.programme-entry\.past span::after \{ content:'  ◷'/);
  assert.doesNotMatch(controller, /nowPlaying/);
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
  const elements = Object.fromEntries(['media-library-screen','media-library-link','media-library-source-status','media-library-button','media-library-back'].map(id => [id, node(id)]));
  const listeners = {};
  const app = loadBrowserScript(path.join(root, 'tizen-app/js/media-library/media-library.js'), {
    document:{ getElementById(id){ return elements[id]; }, addEventListener(type, fn){ listeners[type] = fn; } }
  });
  app.localStorage.setItem('teledenizio.mediaLibrary.vportalLink', 'portal::[key:sample]https://example.test/vportal');
  app.TeledenizioMediaLibrary.beginSettings();
  assert.ok(elements['media-library-button'].classList.contains('hidden'));
  app.TeledenizioMediaLibrary.setCatalogReady(true);
  assert.ok(!elements['media-library-button'].classList.contains('hidden'));
});
