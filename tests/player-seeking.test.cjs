const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const window = {};
const playerStatus = { textContent:'' };
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../tizen-app/js/player/player.js'), 'utf8'), { window, document:{ getElementById() { return playerStatus; } }, localStorage:{ getItem() { return 'normal'; } }, CustomEvent:function () {} });

test('HTML5 seek respects the current DVR seekable range', () => {
  const video = { currentTime:50, duration:Infinity, paused:false, seekable:{ length:1, start() { return 20; }, end() { return 80; } }, pause(){}, removeAttribute(){}, load(){} };
  const manager = new window.PlayerManager(video, null);
  manager.setContentKind('archive');
  assert.equal(manager.seekBy(10), true);
  assert.equal(video.currentTime, 60);
  assert.equal(manager.seekBy(-100), true);
  assert.equal(video.currentTime, 20);
});

test('live forward seeking stops at a safe point behind the live edge while rewind remains available', () => {
  const video = { currentTime:76, duration:Infinity, paused:false, seekable:{ length:1, start() { return 20; }, end() { return 80; } }, pause(){}, removeAttribute(){}, load(){} };
  const manager = new window.PlayerManager(video, null);
  assert.equal(manager.seekBy(10), true);
  assert.equal(video.currentTime, 77);
  assert.equal(manager.seekBy(10), false);
  assert.equal(video.currentTime, 77);
  assert.equal(manager.seekBy(-10), true);
  assert.equal(video.currentTime, 67);
});

test('live timeline clicks are clamped before the live edge', () => {
  const video = { currentTime:50, duration:Infinity, seekable:{ length:1, start() { return 20; }, end() { return 80; } }, pause(){}, removeAttribute(){}, load(){} };
  const manager = new window.PlayerManager(video, null);
  assert.equal(manager.seekToPosition(79), true);
  assert.equal(video.currentTime, 77);
});

test('browser autoplay denial does not trigger pointless reconnect retries', () => {
  window.TeledenizioTranslate = key => key === 'playbackNeedsInteraction' ? 'Press Play to start video.' : key;
  const video = { currentTime:0, duration:Infinity, paused:true, pause(){}, removeAttribute(){}, load(){} };
  const manager = new window.PlayerManager(video, null);
  manager.currentUrl = 'https://stream.example/live.m3u8';
  manager._scheduleReconnect(Object.assign(new Error('gesture required'), { name:'NotAllowedError' }));
  assert.equal(manager.retryTimer, null);
  assert.equal(manager.retryCount, 0);
  assert.equal(playerStatus.textContent, 'Press Play to start video.');
});

test('archive seeking keeps the programme end behavior without the live edge guard', () => {
  const video = { currentTime:76, duration:Infinity, seekable:{ length:1, start() { return 20; }, end() { return 80; } }, pause(){}, removeAttribute(){}, load(){} };
  const manager = new window.PlayerManager(video, null);
  manager.setContentKind('archive');
  assert.equal(manager.seekBy(3), true);
  assert.equal(video.currentTime, 79);
});

test('HTML5 timeline reports the active DVR window for the seek indicator', () => {
  const video = { currentTime:50, duration:Infinity, paused:false, seekable:{ length:1, start() { return 20; }, end() { return 80; } }, pause(){}, removeAttribute(){}, load(){} };
  const manager = new window.PlayerManager(video, null);
  manager.setContentKind('archive');
  assert.deepEqual(JSON.parse(JSON.stringify(manager.getTimeline())), { start:20, end:80, position:50, duration:60 });
});

test('HTML5 timeline normalizes a live stream without duration or DVR metadata', () => {
  const video = { currentTime:42, duration:Infinity, paused:false, seekable:{ length:0 }, pause(){}, removeAttribute(){}, load(){} };
  const manager = new window.PlayerManager(video, null);
  assert.deepEqual(JSON.parse(JSON.stringify(manager.getTimeline())), { start:0, end:0, position:42, duration:0 });
});

test('HTML5 player restores an absolute position only inside the available timeline', () => {
  const video = { currentTime:50, duration:Infinity, seekable:{ length:1, start() { return 20; }, end() { return 80; } }, pause(){}, removeAttribute(){}, load(){} };
  const manager = new window.PlayerManager(video, null);
  manager.setContentKind('archive');
  assert.equal(manager.seekToPosition(42), true);
  assert.equal(video.currentTime, 42);
  assert.equal(manager.seekToPosition(81), false);
});

test('AVPlay serializes held seek requests and combines queued jumps', () => {
  const pending = [];
  const avplay = {
    jumpBackward(ms, success, error) { pending.push({ direction:'back', ms, success, error }); },
    jumpForward(ms, success, error) { pending.push({ direction:'forward', ms, success, error }); },
    stop(){}, close(){}
  };
  window.webapis = { avplay };
  const manager = new window.PlayerManager({ pause(){}, removeAttribute(){}, load(){} }, null);
  manager.mode = 'AVPlay';
  manager.setContentKind('archive');
  assert.equal(manager.seekBy(-10), true);
  assert.equal(manager.seekBy(10), true);
  assert.equal(manager.seekBy(20), true);
  assert.equal(pending.length, 1);
  assert.equal(pending[0].direction, 'back');
  pending[0].success();
  assert.equal(pending.length, 2);
  assert.equal(pending[1].direction, 'forward');
  assert.equal(pending[1].ms, 30000);
});

test('AVPlay timeline converts its millisecond clock to seconds for the seek indicator', () => {
  window.webapis = { avplay:{ getCurrentTime() { return 90000; }, getDuration() { return 3600000; } } };
  const manager = new window.PlayerManager({ pause(){}, removeAttribute(){}, load(){} }, null);
  manager.mode = 'AVPlay';
  manager.setContentKind('archive');
  assert.deepEqual(JSON.parse(JSON.stringify(manager.getTimeline())), { start:0, end:3600, position:90, duration:3600 });
});

test('AVPlay restores an absolute programme position in milliseconds', () => {
  let target = 0;
  window.webapis = { avplay:{ getCurrentTime() { return 5000; }, getDuration() { return 90000; }, seekTo(value) { target = value; } } };
  const manager = new window.PlayerManager({ pause(){}, removeAttribute(){}, load(){} }, null);
  manager.mode = 'AVPlay';
  manager.setContentKind('archive');
  assert.equal(manager.seekToPosition(42), true);
  assert.equal(target, 42000);
  assert.equal(manager.seekToPosition(91), false);
});

test('current TV Guide programme resolves to live playback even without archive settings', () => {
  const window = {};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../tizen-app/js/guide/programme-action.js'), 'utf8'), { window });
  const action = window.TeledenizioProgrammeAction;
  assert.equal(action.resolve({ start:90, stop:110 }, 100), 'live');
  assert.equal(action.resolve({ start:100, stop:110, synthetic:true }, 100), 'synthetic');
  assert.equal(action.resolve({ start:110, stop:120 }, 100), 'upcoming');
  assert.equal(action.resolve({ start:80, stop:90 }, 100), 'archive');
  const controller = fs.readFileSync(path.join(__dirname, '../tizen-app/js/core/app-controller.js'), 'utf8');
  assert.match(controller, /action === 'live'[\s\S]{0,400}return;[\s\S]{0,220}CatchupURL\.build/);
});

test('remote channel navigation is scoped to the currently rendered group and retains fullscreen', () => {
  const controller = fs.readFileSync(path.join(__dirname, '../tizen-app/js/core/app-controller.js'), 'utf8');
  assert.match(controller, /function switchChannelByRemote\(direction\)[\s\S]{0,700}state\.filtered\.findIndex/);
  assert.match(controller, /key === 'ChannelUp'[\s\S]{0,90}code === 427/);
  assert.match(controller, /key === 'ChannelDown'[\s\S]{0,90}code === 428/);
  assert.match(controller, /if \(keepVideoFocus\) videoShell\.focus\(\)/);
  assert.match(controller, /key === 'MediaRewind'[\s\S]{0,150}seekPlayback\(-seekStepSeconds\(\)\)/);
  assert.match(controller, /key === 'MediaFastForward'[\s\S]{0,150}seekPlayback\(seekStepSeconds\(\)\)/);
  assert.match(controller, /key === 'MediaStop'[\s\S]{0,120}togglePlayback\(\)/);
});

test('Samsung media keys are registered and Play, Pause, and Play/Pause have direct actions', () => {
  const controller = fs.readFileSync(path.join(__dirname, '../tizen-app/js/core/app-controller.js'), 'utf8');
  assert.match(controller, /\['ChannelUp','ChannelDown','MediaPlayPause','MediaPlay','MediaPause','MediaStop','MediaRewind','MediaFastForward'\]/);
  assert.match(controller, /if \(key === 'MediaPlay'\) \{ resumePlayback\(\); return true; \}/);
  assert.match(controller, /if \(key === 'MediaPause'\) \{ pausePlayback\(\); return true; \}/);
  assert.match(controller, /function startSelectedPlayback\(\)[\s\S]{0,150}selectChannel\(channel\)/);
  assert.match(controller, /if \(!manager\.currentUrl\) \{ startSelectedPlayback\(\); return; \}/);
});
