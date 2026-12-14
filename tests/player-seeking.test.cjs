const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const window = {};
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../tizen-app/js/player/player.js'), 'utf8'), { window, document:{ getElementById() { return { textContent:'' }; } }, localStorage:{ getItem() { return 'normal'; } }, CustomEvent:function () {} });

test('HTML5 seek respects the current DVR seekable range', () => {
  const video = { currentTime:50, duration:Infinity, paused:false, seekable:{ length:1, start() { return 20; }, end() { return 80; } }, pause(){}, removeAttribute(){}, load(){} };
  const manager = new window.PlayerManager(video, null);
  assert.equal(manager.seekBy(10), true);
  assert.equal(video.currentTime, 60);
  assert.equal(manager.seekBy(-100), true);
  assert.equal(video.currentTime, 20);
});

test('HTML5 timeline reports the active DVR window for the seek indicator', () => {
  const video = { currentTime:50, duration:Infinity, paused:false, seekable:{ length:1, start() { return 20; }, end() { return 80; } }, pause(){}, removeAttribute(){}, load(){} };
  const manager = new window.PlayerManager(video, null);
  assert.deepEqual(JSON.parse(JSON.stringify(manager.getTimeline())), { start:20, end:80, position:50, duration:60 });
});

test('HTML5 player restores an absolute position only inside the available timeline', () => {
  const video = { currentTime:50, duration:Infinity, seekable:{ length:1, start() { return 20; }, end() { return 80; } }, pause(){}, removeAttribute(){}, load(){} };
  const manager = new window.PlayerManager(video, null);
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
  assert.deepEqual(JSON.parse(JSON.stringify(manager.getTimeline())), { start:0, end:3600, position:90, duration:3600 });
});

test('AVPlay restores an absolute programme position in milliseconds', () => {
  let target = 0;
  window.webapis = { avplay:{ getCurrentTime() { return 5000; }, getDuration() { return 90000; }, seekTo(value) { target = value; } } };
  const manager = new window.PlayerManager({ pause(){}, removeAttribute(){}, load(){} }, null);
  manager.mode = 'AVPlay';
  assert.equal(manager.seekToPosition(42), true);
  assert.equal(target, 42000);
  assert.equal(manager.seekToPosition(91), false);
});
