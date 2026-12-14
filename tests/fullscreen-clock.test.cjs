const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { loadBrowserScript } = require('./helpers/load-browser-script.cjs');

const root = path.resolve(__dirname, '..');
const classes = new Set();
const clockElement = { textContent:'', classList:{ toggle(name, on) { on ? classes.add(name) : classes.delete(name); } } };
const app = loadBrowserScript(path.join(root, 'tizen-app/js/player/fullscreen-clock.js'), {
  document:{ getElementById() { return clockElement; }, documentElement:{ lang:'ru' } }
});
const clock = app.TeledenizioFullscreenClock;

test('IANA time zone formatting applies winter and summer daylight offsets', () => {
  clock.apply({ timeZone:'Europe/Vilnius', fullscreenClock:true, clockPosition:'left' });
  assert.equal(clock.format(Date.parse('2026-01-15T12:00:00Z'), 'en-GB'), '14:00');
  assert.equal(clock.format(Date.parse('2026-07-15T12:00:00Z'), 'en-GB'), '15:00');
  assert.ok(classes.has('visible'));
  assert.ok(classes.has('left'));
  assert.ok(!classes.has('right'));
});

test('date difference and date labels use the selected time zone', () => {
  clock.apply({ timeZone:'Europe/Vilnius' });
  assert.equal(clock.dayDifference(Date.parse('2026-03-29T01:30:00Z'), Date.parse('2026-03-29T00:30:00Z')), 0);
  assert.equal(clock.formatDate(Date.parse('2026-07-15T12:00:00Z'), 'en-GB', { weekday:'long' }), 'Wednesday');
});
