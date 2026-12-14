const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { loadBrowserScript } = require('./helpers/load-browser-script.cjs');

let relayModule;
test('loads the relay module', async () => {
  relayModule = await import('../scripts/epg-relay.mjs');
  assert.equal(relayModule.MAX_BYTES, 500 * 1024 * 1024);
  assert.deepEqual(Object.keys(relayModule.SOURCES).sort(), ['sharavoz', 'uspeh']);
});

test('only maps the two known feeds to the relay when the MSX build config enables it', () => {
  const filename = path.resolve(__dirname, '../tizen-app/js/epg/epg-manager.js');
  const standalone = loadBrowserScript(filename);
  assert.equal(standalone.TeledenizioEPG.relaySourceUrl('https://iptv-content.rv77.pw/guide.xml'), '');
  const msx = loadBrowserScript(filename, { TELEDENIZIO_CONFIG:{ epgRelayUrl:'https://relay.example' } });
  assert.equal(msx.TeledenizioEPG.relaySourceUrl('https://iptv-content.rv77.pw/guide.xml'), 'https://relay.example/?source=sharavoz');
  assert.equal(msx.TeledenizioEPG.relaySourceUrl('http://epg.uspeh.my/epg.xml.gz'), 'https://relay.example/?source=uspeh');
  assert.equal(msx.TeledenizioEPG.relaySourceUrl('https://custom.example/guide.xml'), '');
  assert.equal(msx.TeledenizioEPG.relaySourceUrl('https://iptv-content.rv77.pw/guide.xml?token=x'), '');
});

test('relay only fetches allowlisted EPG sources and adds CORS for the configured app origin', async () => {
  const originalFetch = global.fetch, requested = [];
  global.fetch = async (url, options) => {
    requested.push({ url, options });
    return new Response('<tv/>', { status:200, headers:{ 'Content-Type':'application/xml', 'Content-Length':'5' } });
  };
  try {
    const handler = relayModule.default.fetch;
    const env = {
      ALLOWED_ORIGINS:'https://app.example', CLIENT_IP_HEADER:'x-client-ip',
      DAILY_LIMITER:{ idFromName(name) { return name; }, get() { return { fetch:async () => new Response('{}', { status:200 }) }; } }
    };
    const allowed = await handler(new Request('https://relay.example/?source=sharavoz', { headers:{ Origin:'https://app.example', 'x-client-ip':'192.0.2.1' } }), env);
    assert.equal(allowed.status, 200);
    assert.equal(allowed.headers.get('Access-Control-Allow-Origin'), 'https://app.example');
    assert.equal(await allowed.text(), '<tv/>');
    const rejected = await handler(new Request('https://relay.example/?source=https://attacker.example/file', { headers:{ Origin:'https://app.example', 'x-client-ip':'192.0.2.1' } }), env);
    assert.equal(rejected.status, 404);
    assert.equal(requested.length, 1);
    assert.equal(requested[0].url, 'https://iptv-content.rv77.pw/guide.xml');
    assert.equal(requested[0].options.redirect, 'follow');
  } finally { global.fetch = originalFetch; }
});

test('relay rejects requests from unconfigured origins before contacting an EPG source', async () => {
  const originalFetch = global.fetch;
  global.fetch = async () => { throw new Error('unexpected upstream request'); };
  try {
    const response = await relayModule.default.fetch(new Request('https://relay.example/?source=sharavoz', { headers:{ Origin:'https://other.example' } }), { ALLOWED_ORIGINS:'https://app.example' });
    assert.equal(response.status, 403);
  } finally { global.fetch = originalFetch; }
});

test('relay rejects an advertised response above the configured 500 MiB maximum', async () => {
  const originalFetch = global.fetch;
  global.fetch = async () => new Response(null, { status:200, headers:{ 'Content-Length':String(relayModule.MAX_BYTES + 1) } });
  try {
    const env = {
      ALLOWED_ORIGINS:'https://app.example', CLIENT_IP_HEADER:'x-client-ip',
      DAILY_LIMITER:{ idFromName(name) { return name; }, get() { return { fetch:async () => new Response('{}', { status:200 }) }; } }
    };
    const response = await relayModule.default.fetch(new Request('https://relay.example/?source=sharavoz', { headers:{ Origin:'https://app.example', 'x-client-ip':'192.0.2.3' } }), env);
    assert.equal(response.status, 413);
    assert.match(await response.text(), /500 MiB/);
  } finally { global.fetch = originalFetch; }
});

test('stream size guard stops forwarding bytes past the configured limit', async () => {
  const source = new ReadableStream({ start(controller) { controller.enqueue(new Uint8Array([1, 2])); controller.enqueue(new Uint8Array([3])); controller.close(); } });
  const reader = relayModule.limitedBody(source, 2).getReader();
  assert.deepEqual(Array.from((await reader.read()).value), [1, 2]);
  await assert.rejects(reader.read(), /size limit/);
});

test('per-IP daily quota is serialized, capped at 100, and resets on the next UTC day', async () => {
  const state = new Map(), ctx = {
    storage:{ async get(key) { return state.get(key); }, async put(key, value) { state.set(key, value); } },
    async blockConcurrencyWhile(callback) { return callback(); }
  };
  const limiter = new relayModule.DailyIpQuota(ctx);
  for (let i = 0; i < 100; i++) assert.equal((await limiter.fetch(new Request('https://quota.internal/2026-12-14'))).status, 200);
  assert.equal((await limiter.fetch(new Request('https://quota.internal/2026-12-14'))).status, 429);
  assert.equal((await limiter.fetch(new Request('https://quota.internal/2026-12-15'))).status, 200);
  assert.deepEqual(state.get('quota'), { day:'2026-12-15', count:1 });
});
