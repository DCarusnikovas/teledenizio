const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { loadBrowserScript } = require('./helpers/load-browser-script.cjs');

const runtimePath = path.resolve(__dirname, '../tizen-app/js/platform/runtime.js');

test('runtime detection prefers feature APIs and reports native media capabilities', () => {
  const video = { canPlayType(type) { return type.indexOf('mpegurl') >= 0 ? 'maybe' : ''; } };
  function Hls() {}
  Hls.isSupported = () => true;
  const app = loadBrowserScript(runtimePath, {
    document:{ createElement() { return video; } },
    navigator:{ userAgent:'Mozilla/5.0 (webOS)', serviceWorker:null },
    location:{ href:'https://tv.example/?msx=1', protocol:'https:' },
    webOS:{},
    MediaSource:{ isTypeSupported() { return true; } },
    Hls
  });
  assert.deepEqual(JSON.parse(JSON.stringify(app.TeledenizioPlatform.getInfo())), {
    platform:'webos', detectedApis:['LG webOS API'], nativeHls:true,
    mediaSourceExtensions:true, hlsJs:true, msxLaunch:true, msxBridge:false
  });
});

test('runtime detection identifies Tizen AVPlay from its API, without depending on user agent', () => {
  const app = loadBrowserScript(runtimePath, {
    document:{ createElement() { return { canPlayType() { return ''; } }; } },
    navigator:{ userAgent:'Generic Smart TV' },
    location:{ href:'http://127.0.0.1/', protocol:'http:' },
    webapis:{ avplay:{} }
  });
  assert.equal(app.TeledenizioPlatform.getInfo().platform, 'tizen');
  assert.equal(app.TeledenizioPlatform.getInfo().detectedApis[0], 'Samsung Tizen AVPlay API');
});
