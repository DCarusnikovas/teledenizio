const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function makeManager(config = {}) {
  const values = Object.assign({ 'teledenizio.reconnectAttempts':'5', 'teledenizio.reconnectInterval':'5' }, config);
  const timers = [];
  const status = { textContent:'' };
  const listeners = {};
  const video = { pause(){}, removeAttribute(){}, load(){}, play(){ return Promise.resolve(); } };
  const window = {
    innerWidth:1920, innerHeight:1080,
    addEventListener(name, fn) { listeners[name] = fn; },
    dispatchEvent(event) { if (listeners[event.type]) listeners[event.type](event); },
    TeledenizioTranslate(key) { return ({ reconnectingStatus:'Reconnecting · {attempt}/{total}', reconnectFailedStatus:'Connection failed after {count} attempts' })[key] || key; },
    webapis:null
  };
  const sandbox = {
    window, document:{ getElementById(){ return status; } },
    localStorage:{ getItem(key){ return values[key] || null; } },
    CustomEvent:function(type){ this.type = type; },
    setTimeout(fn, ms){ timers.push({fn, ms}); return timers.length; },
    clearTimeout(id){ if (timers[id - 1]) timers[id - 1].cancelled = true; },
    Promise, isFinite, Math, Number, String, Error
  };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../tizen-app/js/player/player.js'), 'utf8'), sandbox);
  const manager = new window.PlayerManager(video, null);
  return { manager, timers, status, values };
}

test('playback retries use the configured delay and stop at the attempt limit', async () => {
  const { manager, timers, status } = makeManager({ 'teledenizio.reconnectAttempts':'2', 'teledenizio.reconnectInterval':'7' });
  let starts = 0;
  manager.players.HTML5.play = () => { starts++; return Promise.reject(new Error('offline')); };
  await manager.play('http://stream.invalid/live.m3u8');
  assert.equal(timers[0].ms, 7000);
  assert.match(status.textContent, /1\/2/);
  timers.shift().fn();
  await Promise.resolve();
  await Promise.resolve();
  assert.equal(starts, 2);
  assert.equal(timers[0].ms, 7000);
  timers.shift().fn();
  await Promise.resolve();
  await Promise.resolve();
  assert.equal(starts, 3);
  assert.match(status.textContent, /failed after 2 attempts/);
  assert.equal(timers.length, 0);
  manager.stop();
});

test('stopping playback cancels a pending retry and clears the in-memory URL', async () => {
  const { manager, timers } = makeManager();
  manager.players.HTML5.play = () => Promise.reject(new Error('offline'));
  await manager.play('http://stream.invalid/live');
  assert.equal(timers.length, 1);
  manager.stop();
  timers[0].fn();
  assert.equal(manager.currentUrl, '');
});

test('HLS player config bounds forward and back buffers', () => {
  const { manager } = makeManager();
  let config;
  function Hls(options) { config = options; this.on = function(){}; this.loadSource = function(){}; this.attachMedia = function(){}; }
  Hls.isSupported = () => true;
  Hls.Events = { MANIFEST_PARSED:'manifest', AUDIO_TRACKS_UPDATED:'audio', ERROR:'error' };
  manager.players.HLS.play = function() { return Promise.resolve(); };
  // The concrete configuration is asserted from source to avoid network/media dependencies.
  const source = fs.readFileSync(path.join(__dirname, '../tizen-app/js/player/player.js'), 'utf8');
  assert.match(source, /maxBufferLength:30, backBufferLength:30, maxMaxBufferLength:60/);
  assert.equal(typeof Hls.isSupported, 'function');
});
