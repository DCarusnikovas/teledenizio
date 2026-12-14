const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const window = {};
vm.runInNewContext(fs.readFileSync('tizen-app/js/epg/channel-scope.js', 'utf8'), { window });

test('EPG scope excludes individually hidden channels and channels in hidden groups', () => {
  const channels = [
    { name:'Visible', group:'news' },
    { name:'Hidden channel', group:'news' },
    { name:'Hidden group channel', group:'adult' }
  ];
  const result = window.TeledenizioEPGChannelScope.visible(
    channels,
    channel => channel.name === 'Hidden channel',
    group => group === 'adult'
  );
  assert.deepEqual(result.map(channel => channel.name), ['Visible']);
});

test('EPG scope returns an empty list when all channels are hidden', () => {
  assert.deepEqual(window.TeledenizioEPGChannelScope.visible([{ group:'adult' }], null, () => true), []);
});
