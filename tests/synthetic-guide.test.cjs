const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const window = {};
vm.runInNewContext(fs.readFileSync('tizen-app/js/epg/synthetic-guide.js', 'utf8'), { window, Date });

test('synthetic guide creates labelled hourly placeholders and never marks them real', () => {
  const now = new Date(2026, 11, 13, 14, 37, 22).getTime();
  const items = window.TeledenizioSyntheticGuide.createHourly(now, 36, 'No EPG', 'Placeholder');
  assert.equal(items.length, 36);
  assert.equal(items[0].start, new Date(2026, 11, 13, 14, 0, 0).getTime());
  assert.equal(items[0].stop - items[0].start, 3600000);
  assert.equal(items[0].synthetic, true);
  assert.equal(items[35].start - items[0].start, 35 * 3600000);
});
