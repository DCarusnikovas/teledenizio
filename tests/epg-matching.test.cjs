const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { loadBrowserScript } = require('./helpers/load-browser-script.cjs');

const root = path.resolve(__dirname, '..');
const app = loadBrowserScript(path.join(root, 'tizen-app/js/epg/epg-manager.js'));
const match = app.TeledenizioEPG.chooseFeed;
const feed = {
  namesById: {
    '19159': ['LRT televizija HD [LT]'],
    '789': ['LRT televizija [LT]'],
    '19190': ['LNK HD [LT]'],
    '781': ['LNK [LT]']
  },
  programsById: { '19159':[{}], '789':[{}], '19190':[{}], '781':[{}] }
};

test('auto mode honors an exact tvg-id before a conflicting name', () => {
  const result = match({ name:'LRT televizija HD [LT]', tvgId:'789' }, [feed], 'auto');
  assert.equal(result.id, '789');
  assert.equal(result.method, 'tvg-id');
});

test('auto mode uses exact full names and keeps HD and SD identities separate', () => {
  assert.equal(match({ name:'LRT televizija HD [LT]' }, [feed], 'auto').id, '19159');
  assert.equal(match({ name:'LRT televizija [LT]' }, [feed], 'auto').id, '789');
  assert.equal(match({ name:'LNK HD [LT]' }, [feed], 'auto').id, '19190');
});

test('auto mode uses channel names before a shared tvg-id so standard and HD variants can map separately', () => {
  const variantFeed = {
    namesById:{ 'shared':['Первый канал HD'], 'standard':['Первый канал'] },
    programsById:{ 'shared':[{ title:'HD schedule' }], 'standard':[{ title:'Standard schedule' }] }
  };
  const sharedIds = { shared:true };
  const hd = match({ name:'Первый канал HD', tvgId:'shared' }, [variantFeed], 'auto', false, sharedIds);
  const standard = match({ name:'Первый канал', tvgId:'shared' }, [variantFeed], 'auto', false, sharedIds);
  assert.equal(hd.id, 'shared');
  assert.equal(standard.id, 'standard');
  assert.equal(standard.method, 'exact-name');
});

test('full EPG refresh computes shared-ID context before batched matching runs', async () => {
  const now = Date.now();
  const feed = {
    sourceId:'test-source', sourceName:'Test EPG', timeOffset:0,
    namesById:{ 'xml-hd':['Первый канал HD'], 'xml-standard':['Первый канал'] },
    programsById:{
      'xml-hd':[{ start:now - 1000, stop:now + 600000, title:'HD programme', description:'' }],
      'xml-standard':[{ start:now - 1000, stop:now + 600000, title:'Standard programme', description:'' }]
    }
  };
  const app = loadBrowserScript(path.join(root, 'tizen-app/js/epg/epg-manager.js'), {
    TeledenizioXMLTV:{ load() { return Promise.resolve(feed); } }
  });
  app.TeledenizioEPG.writeSources([{ id:'test-source', name:'Test EPG', url:'https://example.test/guide.xml', enabled:true, updateFrequency:'daily', lastUpdated:0 }]);
  const channels = [
    { name:'Первый канал HD', tvgId:'shared-id', program:'' },
    { name:'Первый канал', tvgId:'shared-id', program:'' }
  ];
  const result = await app.TeledenizioEPG.refresh(channels, { loadFromPlaylist:false });
  assert.equal(result.matched, 2);
  assert.equal(channels[0].epgChannelId, 'xml-hd');
  assert.equal(channels[1].epgChannelId, 'xml-standard');
});

test('normalization ignores punctuation but preserves country and quality tokens', () => {
  const result = match({ name:'LRT televizija—HD [LT]' }, [feed], 'normalized-name');
  assert.equal(result.id, '19159');
  assert.equal(result.method, 'normalized-name');
  assert.equal(match({ name:'LRT televizija SD [LT]' }, [feed], 'normalized-name'), null);
});

test('exact-name mode compares full labels without punctuation normalization', () => {
  assert.equal(match({ name:'lrt televizija hd [lt]' }, [feed], 'exact-name').id, '19159');
  assert.equal(match({ name:'LRT televizija—HD [LT]' }, [feed], 'exact-name'), null);
});

test('ID-only mode never falls back to a name', () => {
  assert.equal(match({ name:'LRT televizija HD [LT]', tvgId:'wrong-id' }, [feed], 'tvg-id'), null);
});

test('diagnostic matching can distinguish a recognized XMLTV channel with no retained programmes', () => {
  const noSchedule = { namesById:{ '19232':['Seimas tiesiogiai [LT]'] }, programsById:{} };
  assert.equal(match({ name:'Seimas tiesiogiai [LT]' }, [noSchedule], 'auto'), null);
  const diagnosticMatch = match({ name:'Seimas tiesiogiai [LT]' }, [noSchedule], 'auto', true);
  assert.equal(diagnosticMatch.id, '19232');
  assert.equal(diagnosticMatch.method, 'exact-name');
  assert.equal(diagnosticMatch.hasProgrammes, false);
});

test('manual EPG adjustment is opt-in and combines the custom offset with a one-hour DST correction', () => {
  assert.equal(app.TeledenizioEPG.calculateTimeOffset({ timeOffset:2, dstOffset:1, timeOffsetEnabled:false }), 0);
  assert.equal(app.TeledenizioEPG.calculateTimeOffset({ timeOffset:2, dstOffset:1, timeOffsetEnabled:true }), 3);
  assert.equal(app.TeledenizioEPG.calculateTimeOffset({ timeOffset:-2, dstOffset:-1, timeOffsetEnabled:true }), -3);
  assert.equal(app.TeledenizioEPG.calculateTimeOffset({ timeOffset:1 }), 1);
});

test('HD/SD fallback is explicit and reports its method', () => {
  const noQuality = { namesById:{ '500':['LRT televizija [LT]'] }, programsById:{ '500':[{}] } };
  const result = match({ name:'LRT televizija SD [LT]' }, [noQuality], 'name-hd-sd');
  assert.equal(result.id, '500');
  assert.equal(result.method, 'name-hd-sd-fallback');
});

test('stream prefilter keeps quality and country identity until the configured fallback stage', () => {
  const channels = [{ name:'LRT televizija HD [LT]', tvgId:'19159' }];
  assert.equal(app.TeledenizioEPG.createChannelMatcher(channels, 'normalized-name')('789', ['LRT televizija [LT]']), false);
  assert.equal(app.TeledenizioEPG.createChannelMatcher(channels, 'auto')('19159', ['Other label']), true);
  assert.equal(app.TeledenizioEPG.createChannelMatcher(channels, 'auto')('789', ['LRT televizija [LT]']), true);
  assert.equal(app.TeledenizioEPG.createChannelMatcher(channels, 'exact-name')('789', ['lrt televizija hd [lt]']), true);
});
