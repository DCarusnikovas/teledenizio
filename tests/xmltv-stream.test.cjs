const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { loadBrowserScript } = require('./helpers/load-browser-script.cjs');

const root = path.resolve(__dirname, '..');
const epgManager = loadBrowserScript(path.join(root, 'tizen-app/js/epg/epg-manager.js'));

function xmltvTime(timestamp) {
  return new Date(timestamp).toISOString().replace('T', '').replace(/[-:]/g, '').replace(/\.\d{3}Z$/, ' +0000');
}

test('streams XMLTV in small chunks, keeps raw display names and parses UTC times', async () => {
  const now = Date.now();
  const start = now - 60_000;
  const stop = now + 3_540_000;
  const xml = '<tv><channel id="19159"><display-name>LRT televizija HD [LT]</display-name></channel>' +
    '<programme start="' + xmltvTime(start) + '" stop="' + xmltvTime(stop) + '" channel="19159">' +
    '<title>Dabartinė laida</title><desc>Test description</desc></programme></tv>';
  const bytes = new TextEncoder().encode(xml);
  const chunks = [];
  for (let i = 0; i < bytes.length; i += 23) chunks.push(bytes.slice(i, i + 23));
  const app = loadBrowserScript(path.join(root, 'tizen-app/js/epg/xmltv-stream.js'), {
    fetch: async () => ({
      ok: true,
      headers: { get(name) { return name.toLowerCase() === 'content-length' ? String(bytes.length) : 'application/xml'; } },
      body: { getReader() { return { async read() { return chunks.length ? { done:false, value:chunks.shift() } : { done:true }; } }; } }
    })
  });
  const feed = await app.TeledenizioXMLTV.load('https://example.invalid/guide.xml', { name:'fixture' }, 0, 1, () => {});
  assert.deepEqual(Array.from(feed.namesById['19159']), ['LRT televizija HD [LT]']);
  assert.equal(feed.xmltvChannelCount, 1);
  assert.equal(feed.xmltvProgrammeRecords, 1);
  assert.equal(feed.storedProgrammeCount, 1);
  assert.equal(feed.programmeLimitDropped, 0);
  assert.equal(feed.xmlSizeBytes, bytes.length);
  assert.equal(feed.programsById['19159'].length, 1);
  assert.equal(feed.programsById['19159'][0].title, 'Dabartinė laida');
  assert.ok(Math.abs(feed.programsById['19159'][0].start - start) < 1000);
});

test('tries a configured EPG relay after a direct browser fetch is blocked', async () => {
  const now = Date.now(), start = now - 60_000, stop = now + 3_540_000;
  const xml = '<tv><channel id="relay"><display-name>Relay News</display-name></channel><programme start="' + xmltvTime(start) + '" stop="' + xmltvTime(stop) + '" channel="relay"><title>Relay programme</title></programme></tv>';
  const bytes = new TextEncoder().encode(xml), requests = [];
  const app = loadBrowserScript(path.join(root, 'tizen-app/js/epg/xmltv-stream.js'), {
    fetch: async url => {
      requests.push(url);
      if (url === 'https://provider.invalid/guide.xml') throw new TypeError('Failed to fetch');
      return { ok:true, headers:{ get(name) { return name.toLowerCase() === 'content-length' ? String(bytes.length) : 'application/xml'; } }, body:{ getReader() { let sent = false; return { async read() { if (sent) return { done:true }; sent = true; return { done:false, value:bytes }; } }; } } };
    }
  });
  const feed = await app.TeledenizioXMLTV.load('https://provider.invalid/guide.xml', { name:'fixture' }, 0, 1, () => {}, { fallbackUrl:'https://relay.invalid/?source=sharavoz' });
  assert.deepEqual(requests, ['https://provider.invalid/guide.xml', 'https://relay.invalid/?source=sharavoz']);
  assert.equal(feed.programsById.relay[0].title, 'Relay programme');
});

test('can prefer the configured EPG relay without first contacting the provider', async () => {
  const now = Date.now(), xml = '<tv><channel id="relay"><display-name>Relay News</display-name></channel><programme start="' + xmltvTime(now - 60_000) + '" stop="' + xmltvTime(now + 3_540_000) + '" channel="relay"><title>Show</title></programme></tv>', bytes = new TextEncoder().encode(xml), requests = [];
  const app = loadBrowserScript(path.join(root, 'tizen-app/js/epg/xmltv-stream.js'), {
    fetch: async url => { requests.push(url); return { ok:true, headers:{ get() { return String(bytes.length); } }, body:{ getReader() { let sent = false; return { async read() { if (sent) return { done:true }; sent = true; return { done:false, value:bytes }; } }; } } }; }
  });
  await app.TeledenizioXMLTV.load('https://provider.invalid/guide.xml', { name:'fixture' }, 0, 1, () => {}, { fallbackUrl:'https://relay.invalid/?source=sharavoz', preferFallback:true });
  assert.deepEqual(requests, ['https://relay.invalid/?source=sharavoz']);
});

test('retains only playlist-relevant XMLTV IDs while counting skipped source programmes', async () => {
  const now = Date.now(), start = now - 60_000, stop = now + 3_540_000;
  const xml = '<tv><channel id="wanted"><display-name>Selected News HD</display-name></channel>' +
    '<channel id="other"><display-name>Unrelated Movie</display-name></channel>' +
    ['wanted', 'other'].map(id => '<programme start="' + xmltvTime(start) + '" stop="' + xmltvTime(stop) + '" channel="' + id + '"><title>Show</title></programme>').join('') + '</tv>';
  const bytes = new TextEncoder().encode(xml), chunks = [bytes];
  const matcher = epgManager.TeledenizioEPG.createChannelMatcher([{ name:'Selected News HD' }], 'auto');
  const xmltv = loadBrowserScript(path.join(root, 'tizen-app/js/epg/xmltv-stream.js'), {
    fetch: async () => ({ ok:true, headers:{ get(name) { return name.toLowerCase() === 'content-length' ? String(bytes.length) : 'application/xml'; } }, body:{ getReader() { return { async read() { return chunks.length ? { done:false, value:chunks.shift() } : { done:true }; } }; } } })
  });
  const feed = await xmltv.TeledenizioXMLTV.load('https://example.invalid/guide.xml', { name:'fixture' }, 0, 1, () => {}, { channelMatcher:matcher });
  assert.equal(feed.xmltvChannelCount, 2);
  assert.equal(feed.xmltvProgrammeRecords, 2);
  assert.equal(feed.storedProgrammeCount, 1);
  assert.equal(feed.irrelevantProgrammeCount, 1);
  assert.equal(Object.keys(feed.programsById).length, 1);
  assert.equal(feed.programsById.wanted[0].title, 'Show');
});

test('the global EPG cap does not starve channels that appear later in the XML', async () => {
  const now = Date.now(), start = now - 60_000, stop = now + 3_540_000;
  const names = [], channelXml = [], programmeParts = [];
  for (let channel = 0; channel < 76; channel++) {
    const id = 'early-' + channel, name = 'Early channel ' + channel;
    names.push({ name }); channelXml.push('<channel id="' + id + '"><display-name>' + name + '</display-name></channel>');
    for (let item = 0; item < 400; item++) programmeParts.push('<programme start="' + xmltvTime(start) + '" stop="' + xmltvTime(stop) + '" channel="' + id + '"><title>Show</title></programme>');
  }
  names.push({ name:'Seimas tiesiogiai [LT]' });
  channelXml.push('<channel id="19232"><display-name>Seimas tiesiogiai [LT]</display-name></channel>');
  programmeParts.push('<programme start="' + xmltvTime(start) + '" stop="' + xmltvTime(stop) + '" channel="19232"><title>Seimas</title></programme>');
  const bytes = new TextEncoder().encode('<tv>' + channelXml.join('') + programmeParts.join('') + '</tv>'), chunks = [bytes];
  const matcher = epgManager.TeledenizioEPG.createChannelMatcher(names, 'auto');
  const xmltv = loadBrowserScript(path.join(root, 'tizen-app/js/epg/xmltv-stream.js'), {
    fetch: async () => ({ ok:true, headers:{ get(name) { return name.toLowerCase() === 'content-length' ? String(bytes.length) : 'application/xml'; } }, body:{ getReader() { return { async read() { return chunks.length ? { done:false, value:chunks.shift() } : { done:true }; } }; } } })
  });
  const parsed = await xmltv.TeledenizioXMLTV.load('https://example.invalid/large.xml', { name:'fixture' }, 0, 1, () => {}, { channelMatcher:matcher });
  assert.equal(parsed.programsById['19232'].length, 1);
  assert.ok(parsed.storedProgrammeCount > 30000);
  assert.equal(parsed.programmeLimitDropped, 0);
});
