const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function makePlayer(localValues = {}) {
  const dispatched = [];
  const window = {
    innerWidth:1920, innerHeight:1080,
    dispatchEvent(event) { dispatched.push(event.type); }
  };
  const localStorage = { getItem(key) { return localValues[key] || (key === 'teledenizio.buffer' ? 'normal' : null); } };
  const document = { getElementById() { return { textContent:'' }; } };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../tizen-app/js/player/player.js'), 'utf8'), {
    window, document, localStorage, CustomEvent:function (type) { this.type = type; }
  });
  return { window, localStorage, dispatched };
}

test('AVPlay exposes stream audio tracks and selects by AVPlay track index', () => {
  const calls = [];
  const tracks = [
    { type:'VIDEO', index:0, extra_info:'{"Width":"1920","Height":"1080"}' },
    { type:'AUDIO', index:2, extra_info:'{"language":"rus","channels":"2"}' },
    { type:'AUDIO', index:5, extra_info:'{"language":"eng","channels":"6"}' }
  ];
  const { window } = makePlayer();
  window.webapis = { avplay:{ getTotalTrackInfo(){ return tracks; }, getCurrentStreamInfo(){ return [{ type:'AUDIO', index:2 }]; }, setSelectTrack(...args){ calls.push(args); } } };
  const manager = new window.PlayerManager({}, null);
  manager.mode = 'AVPlay';
  assert.deepEqual(JSON.parse(JSON.stringify(manager.getAudioTracks())), [
    { index:2, label:'rus · 2 ch', language:'rus', channels:'2', selected:true },
    { index:5, label:'eng · 6 ch', language:'eng', channels:'6', selected:false }
  ]);
  assert.equal(manager.selectAudioTrack(5), true);
  assert.deepEqual(calls, [['AUDIO', 5]]);
});

test('HTML5 player enumerates and switches browser-exposed audio tracks', () => {
  const { window } = makePlayer();
  const video = { audioTracks:[
    { label:'Russian', language:'ru', enabled:true },
    { label:'English', language:'en', enabled:false }
  ] };
  const manager = new window.PlayerManager(video, null);
  assert.equal(manager.getAudioTracks().length, 2);
  assert.equal(manager.selectAudioTrack(1), true);
  assert.deepEqual(video.audioTracks.map(track => track.enabled), [false, true]);
  assert.equal(manager.selectAudioTrack(4), false);
});

test('HLS Player loads a manifest with hls.js and exposes audio tracks', async () => {
  const { window } = makePlayer();
  const video = {
    paused:true, audioTracks:[],
    pause(){ this.paused = true; },
    play(){ this.paused = false; return Promise.resolve(); },
    removeAttribute(){}, load(){},
  };
  class FakeHls {
    constructor() { this.handlers = {}; this.audioTracks = [{ name:'English', lang:'en' }, { name:'Russian', lang:'ru' }]; this.audioTrack = 0; this.levels = [{ bitrate:700000 }, { bitrate:1500000 }]; this.currentLevel = 1; FakeHls.instance = this; }
    on(name, callback) { this.handlers[name] = callback; }
    loadSource(url) { this.url = url; }
    attachMedia(target) { this.video = target; }
    destroy() { this.destroyed = true; }
  }
  FakeHls.isSupported = () => true;
  FakeHls.Events = { MANIFEST_PARSED:'manifestParsed', AUDIO_TRACKS_UPDATED:'audioTracksUpdated', ERROR:'error' };
  window.Hls = FakeHls;
  const manager = new window.PlayerManager(video, null);
  manager.setMode('HLS');
  const playback = manager.play('https://stream.invalid/live.m3u8');
  assert.equal(FakeHls.instance.url, 'https://stream.invalid/live.m3u8');
  assert.equal(FakeHls.instance.video, video);
  FakeHls.instance.handlers[FakeHls.Events.MANIFEST_PARSED]();
  await playback;
  assert.equal(video.paused, false);
  assert.deepEqual(JSON.parse(JSON.stringify(manager.getAudioTracks())).map(track => track.label), ['English', 'Russian']);
  assert.equal(manager.selectAudioTrack(1), true);
  assert.equal(FakeHls.instance.audioTrack, 1);
  assert.deepEqual(JSON.parse(JSON.stringify(manager.getQualityInfo())), { availableBitrates:[700000,1500000], currentBandwidth:1500000 });
  manager.stop();
  assert.equal(FakeHls.instance.destroyed, true);
});

test('AVPlay applies selected adaptive HLS starting bitrate before preparing', async () => {
  const calls = [];
  const avplay = {
    open(url){ calls.push(['open', url]); },
    setStreamingProperty(name, value){ calls.push(['property', name, value]); },
    setBufferingParam(){}, prepareAsync(success){ calls.push(['prepare']); success(); },
    play(){ calls.push(['play']); }, getTotalTrackInfo(){ return [] }
  };
  const { window } = makePlayer({ 'teledenizio.quality':'highest' });
  window.webapis = { avplay };
  const manager = new window.PlayerManager({}, null);
  manager.mode = 'AVPlay';
  await manager.play('https://stream.invalid/master.m3u8');
  assert.ok(calls.some(call => call[0] === 'property' && call[1] === 'ADAPTIVE_INFO' && call[2] === 'STARTBITRATE=HIGHEST'));
  assert.ok(calls.findIndex(call => call[0] === 'property') < calls.findIndex(call => call[0] === 'prepare'));
});

test('AVPlay changes its display rectangle only after preparation and while active', async () => {
  const calls = [];
  let state = 'IDLE';
  const avplay = {
    getState(){ return state; },
    open(){ state = 'IDLE'; },
    setDisplayRect(...args){ calls.push({ state, args }); },
    setBufferingParam(){},
    prepareAsync(success){ state = 'READY'; success(); },
    play(){ state = 'PLAYING'; },
    stop(){ state = 'IDLE'; }, close(){ state = 'NONE'; }
  };
  const surface = { parentElement:{ getBoundingClientRect(){ return { left:0, top:0, width:960, height:540 }; } } };
  const { window } = makePlayer();
  window.webapis = { avplay };
  const manager = new window.PlayerManager({}, surface);
  manager.mode = 'AVPlay';

  manager.updateDisplayRect();
  assert.equal(calls.length, 0, 'idle AVPlay must not receive setDisplayRect');

  await manager.play('https://stream.invalid/live.m3u8');
  assert.equal(calls.length, 1, 'rectangle is set after AVPlay enters READY');
  assert.equal(calls[0].state, 'READY');
  manager.updateDisplayRect();
  assert.equal(calls.length, 2, 'active AVPlay can update its rectangle');
  manager.stop();
  manager.updateDisplayRect();
  assert.equal(calls.length, 2, 'stopped AVPlay must not receive setDisplayRect');
});

test('AVPlay reports adaptive stream bitrates and current bandwidth when available', () => {
  const { window } = makePlayer();
  window.webapis = { avplay:{ getStreamingProperty(name){ return name === 'AVAILABLE_BITRATE' ? '400000|800000,1200000' : '760000'; } } };
  const manager = new window.PlayerManager({}, null);
  manager.mode = 'AVPlay';
  assert.deepEqual(JSON.parse(JSON.stringify(manager.getQualityInfo())), { availableBitrates:[400000,800000,1200000], currentBandwidth:760000 });
});

test('saving the current player mode does not stop its active playback', () => {
  let stopCount = 0;
  const { window } = makePlayer();
  const video = { pause(){ stopCount++; }, removeAttribute(){}, load(){ stopCount++; } };
  const manager = new window.PlayerManager(video, null);
  manager.setMode('HTML5');
  assert.equal(stopCount, 0);
});
