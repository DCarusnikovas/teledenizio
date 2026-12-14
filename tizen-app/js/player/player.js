(function (global) {
  'use strict';

  function reportPlayerError(component, error, details) {
    if (global.TeledenizioDiagnostics) global.TeledenizioDiagnostics.error(component, error, details || (error && error.stack) || '');
  }

  function Html5Player(video) {
    this.name = 'HTML5';
    this.video = video;
  }
  Html5Player.prototype.play = function (url) {
    this.video.onerror = function () {
      var mediaError = this.error, message = 'Ошибка HTML5-плеера: формат потока не поддержан или сервер отказал в доступе';
      reportPlayerError('HTML5 video', message, 'MediaError code: ' + (mediaError ? mediaError.code : 'unknown') + '; networkState: ' + this.networkState);
      document.getElementById('player-status').textContent = message;
    };
    this.video.onplaying = function () { document.getElementById('player-status').textContent = 'Воспроизведение · HTML5'; };
    this.video.onwaiting = function () { document.getElementById('player-status').textContent = 'Буферизация…'; };
    this.video.onloadedmetadata = notifyTrackChange;
    this.video.src = url;
    return this.video.play();
  };
  Html5Player.prototype.stop = function () {
    this.video.pause();
    this.video.onerror = null; this.video.onplaying = null; this.video.onwaiting = null; this.video.onloadedmetadata = null;
    this.video.removeAttribute('src'); this.video.load();
  };
  Html5Player.prototype.pause = function () { this.video.pause(); };
  Html5Player.prototype.resume = function () { return this.video.play(); };
  Html5Player.prototype.isPaused = function () { return this.video.paused; };
  Html5Player.prototype.seekBy = function (seconds) {
    var video = this.video, start = 0, end = Number(video.duration);
    if (video.seekable && video.seekable.length) {
      var last = video.seekable.length - 1;
      start = video.seekable.start(last); end = video.seekable.end(last);
    } else if (!isFinite(end) || end <= 0) return false;
    var target = Math.max(start, Math.min(end - 0.1, Number(video.currentTime) + seconds));
    if (!isFinite(target) || target < start || target > end) return false;
    try { video.currentTime = target; return true; } catch (_) { return false; }
  };
  Html5Player.prototype.getTimeline = function () {
    var video = this.video, start = 0, end = Number(video && video.duration);
    if (video && video.seekable && video.seekable.length) { var last = video.seekable.length - 1; start = video.seekable.start(last); end = video.seekable.end(last); }
    return { start:start, end:end, position:Number(video && video.currentTime), duration:end - start };
  };
  Html5Player.prototype.seekToPosition = function (seconds) {
    var video = this.video, target = Number(seconds), timeline = this.getTimeline();
    if (!isFinite(target) || target < timeline.start || target >= timeline.end) return false;
    try { video.currentTime = target; return true; } catch (_) { return false; }
  };
  Html5Player.prototype.getAudioTracks = function () {
    var tracks = this.video && this.video.audioTracks, result = [];
    if (!tracks) return result;
    for (var i = 0; i < tracks.length; i++) {
      var track = tracks[i];
      result.push({ index:i, label:track.label || track.language || ('Audio ' + (i + 1)), language:track.language || '', channels:'', selected:!!track.enabled });
    }
    return result;
  };
  Html5Player.prototype.selectAudioTrack = function (index) {
    var tracks = this.video && this.video.audioTracks;
    if (!tracks || index < 0 || index >= tracks.length) return false;
    for (var i = 0; i < tracks.length; i++) tracks[i].enabled = i === index;
    return true;
  };

  function HlsPlayer(video) {
    this.name = 'HLS Player';
    this.video = video;
    this.hls = null;
    this.nativeFallback = false;
  }
  HlsPlayer.prototype.play = function (url) {
    var Hls = global.Hls, video = this.video, self = this;
    this.stop();
    if (!Hls) return Promise.reject(new Error('HLS.js не загружен'));
    function bindVideoEvents() {
      video.onerror = function () {
        var error = video.error;
        var message = 'HLS Player: браузер не смог воспроизвести поток';
        reportPlayerError('HLS Player', message, 'MediaError code: ' + (error ? error.code : 'unknown') + '; networkState: ' + video.networkState);
        document.getElementById('player-status').textContent = message;
      };
      video.onplaying = function () { document.getElementById('player-status').textContent = 'Воспроизведение · HLS Player'; };
      video.onwaiting = function () { document.getElementById('player-status').textContent = 'Буферизация · HLS Player'; };
      video.onloadedmetadata = notifyTrackChange;
    }
    bindVideoEvents();
    if (!Hls.isSupported()) {
      var nativeHls = video.canPlayType && (video.canPlayType('application/vnd.apple.mpegurl') || video.canPlayType('application/x-mpegURL'));
      if (!nativeHls) return Promise.reject(new Error('HLS Player требует Media Source Extensions или встроенную поддержку HLS'));
      this.nativeFallback = true;
      video.src = url;
      return Promise.resolve(video.play());
    }
    try { this.hls = new Hls({ enableWorker:true, lowLatencyMode:false }); }
    catch (error) { return Promise.reject(error); }
    return new Promise(function (resolve, reject) {
      var settled = false;
      self.hls.on(Hls.Events.MANIFEST_PARSED, function () {
        notifyTrackChange();
        Promise.resolve(video.play()).then(function () {
          if (!settled) { settled = true; resolve(); }
        }, function (error) {
          if (!settled) { settled = true; reject(error); }
        });
      });
      self.hls.on(Hls.Events.AUDIO_TRACKS_UPDATED, notifyTrackChange);
      self.hls.on(Hls.Events.ERROR, function (event, data) {
        if (!data || !data.fatal) return;
        var details = [data.type, data.details].filter(Boolean).join(' · ') || 'fatal HLS error';
        var error = new Error('HLS Player: ' + details);
        reportPlayerError('HLS Player', error.message, details);
        document.getElementById('player-status').textContent = error.message;
        if (!settled) { settled = true; reject(error); }
      });
      try { self.hls.loadSource(url); self.hls.attachMedia(video); }
      catch (error) { if (!settled) { settled = true; reject(error); } }
    });
  };
  HlsPlayer.prototype.stop = function () {
    if (this.hls) { try { this.hls.destroy(); } catch (_) {} this.hls = null; }
    this.nativeFallback = false;
    this.video.pause();
    this.video.onerror = null; this.video.onplaying = null; this.video.onwaiting = null; this.video.onloadedmetadata = null;
    this.video.removeAttribute('src'); this.video.load();
  };
  HlsPlayer.prototype.pause = function () { this.video.pause(); };
  HlsPlayer.prototype.resume = function () { return this.video.play(); };
  HlsPlayer.prototype.isPaused = function () { return this.video.paused; };
  HlsPlayer.prototype.seekBy = Html5Player.prototype.seekBy;
  HlsPlayer.prototype.getTimeline = Html5Player.prototype.getTimeline;
  HlsPlayer.prototype.getAudioTracks = function () {
    if (this.hls && this.hls.audioTracks) return this.hls.audioTracks.map(function (track, index) {
      return { index:index, label:track.name || track.lang || ('Audio ' + (index + 1)), language:track.lang || '', channels:'', selected:index === this.hls.audioTrack };
    }, this);
    return Html5Player.prototype.getAudioTracks.call(this);
  };
  HlsPlayer.prototype.selectAudioTrack = function (index) {
    if (this.hls && this.hls.audioTracks && index >= 0 && index < this.hls.audioTracks.length) {
      this.hls.audioTrack = Number(index); notifyTrackChange(); return true;
    }
    return Html5Player.prototype.selectAudioTrack.call(this, index);
  };
  HlsPlayer.prototype.getQualityInfo = function () {
    if (!this.hls || !this.hls.levels) return { availableBitrates:[], currentBandwidth:null };
    var levels = this.hls.levels;
    return { availableBitrates:levels.map(function (level) { return Number(level.bitrate) || 0; }).filter(Boolean), currentBandwidth:levels[this.hls.currentLevel] ? Number(levels[this.hls.currentLevel].bitrate) || null : null };
  };

  function AvplayPlayer(video, surface) {
    this.name = 'AVPlay';
    this.video = video;
    this.surface = surface;
    this.avplay = global.webapis && global.webapis.avplay ? global.webapis.avplay : null;
    this.seekPending = false;
    this.queuedSeek = 0;
    this.seekGeneration = 0;
  }
  AvplayPlayer.prototype.play = function (url) {
    if (!this.avplay) return Promise.reject(new Error('AVPlay недоступен в текущем браузере'));
    try {
      var bufferSeconds = { 'very-small':4, small:6, normal:10, medium:15, large:20, 'very-large':30 }[localStorage.getItem('teledenizio.buffer') || 'normal'] || 10;
      this.avplay.open(url);
      var quality = localStorage.getItem('teledenizio.quality') || 'auto';
      if (quality !== 'auto') {
        try { this.avplay.setStreamingProperty('ADAPTIVE_INFO', 'STARTBITRATE=' + quality.toUpperCase()); }
        catch (qualityError) { reportPlayerError('AVPlay · стартовое качество', qualityError); }
      }
      try {
        this.avplay.setBufferingParam('PLAYER_BUFFER_FOR_PLAY', 'PLAYER_BUFFER_SIZE_IN_SECOND', bufferSeconds);
        this.avplay.setBufferingParam('PLAYER_BUFFER_FOR_RESUME', 'PLAYER_BUFFER_SIZE_IN_SECOND', bufferSeconds);
      } catch (bufferError) { reportPlayerError('AVPlay · сетевой буфер', bufferError); }
      this.updateDisplayRect();
      this.avplay.prepareAsync(function () { global.webapis.avplay.play(); document.getElementById('player-status').textContent = 'Воспроизведение · AVPlay'; notifyTrackChange(); }, function (e) { reportPlayerError('Tizen AVPlay', e || 'Не удалось открыть поток'); document.getElementById('player-status').textContent = 'AVPlay: не удалось открыть поток'; });
      return Promise.resolve();
    } catch (e) { return Promise.reject(e); }
  };
  function parseExtraInfo(info) {
    if (!info) return {};
    if (typeof info === 'object') return info;
    try { return JSON.parse(info); } catch (_) { return {}; }
  }
  function trackLabel(info, index) {
    var extra = parseExtraInfo(info.extra_info), language = extra.language || extra.track_lang || '';
    var channels = extra.channels ? String(extra.channels) + ' ch' : '';
    var description = [language, channels].filter(Boolean).join(' · ');
    return { index:Number(info.index), label:description || ('Audio ' + (index + 1)), language:String(language), channels:String(extra.channels || ''), selected:!!info.is_active };
  }
  function notifyTrackChange() {
    try { global.dispatchEvent(new CustomEvent('teledenizio:tracks-changed')); } catch (_) {}
  }
  AvplayPlayer.prototype.updateDisplayRect = function () {
    if (!this.avplay) return;
    var target = this.surface && this.surface.parentElement, rect = target && target.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return;
    var scaleX = 1920 / Math.max(1, global.innerWidth), scaleY = 1080 / Math.max(1, global.innerHeight);
    var x = Math.max(0, Math.round(rect.left * scaleX)), y = Math.max(0, Math.round(rect.top * scaleY));
    var width = Math.max(1, Math.min(1920 - x, Math.round(rect.width * scaleX))), height = Math.max(1, Math.min(1080 - y, Math.round(rect.height * scaleY)));
    try { this.avplay.setDisplayRect(x, y, width, height); } catch (error) { reportPlayerError('AVPlay · область отображения', error); }
  };
  AvplayPlayer.prototype.getAudioTracks = function () {
    if (!this.avplay || typeof this.avplay.getTotalTrackInfo !== 'function') return [];
    try {
      var currentAudioIndex = -1;
      if (typeof this.avplay.getCurrentStreamInfo === 'function') {
        var current = this.avplay.getCurrentStreamInfo() || [];
        var active = current.filter(function (track) { return String(track.type).toUpperCase() === 'AUDIO'; })[0];
        if (active) currentAudioIndex = Number(active.index);
      }
      return (this.avplay.getTotalTrackInfo() || []).filter(function (track) { return String(track.type).toUpperCase() === 'AUDIO'; }).map(function (track, index) {
        var normalized = trackLabel(track, index);
        normalized.selected = normalized.index === currentAudioIndex;
        return normalized;
      });
    }
    catch (_) { return []; }
  };
  AvplayPlayer.prototype.selectAudioTrack = function (index) {
    if (!this.avplay || typeof this.avplay.setSelectTrack !== 'function') return false;
    try { this.avplay.setSelectTrack('AUDIO', Number(index)); notifyTrackChange(); return true; }
    catch (error) { reportPlayerError('AVPlay · аудиодорожка', error); return false; }
  };
  AvplayPlayer.prototype.getQualityInfo = function () {
    if (!this.avplay || typeof this.avplay.getStreamingProperty !== 'function') return { availableBitrates:[], currentBandwidth:null };
    try {
      var raw = this.avplay.getStreamingProperty('AVAILABLE_BITRATE') || '';
      var current = Number(this.avplay.getStreamingProperty('CURRENT_BANDWIDTH')) || null;
      return { availableBitrates:String(raw).split(/[|,]/).map(Number).filter(function (value) { return isFinite(value) && value > 0; }), currentBandwidth:current };
    } catch (_) { return { availableBitrates:[], currentBandwidth:null }; }
  };
  AvplayPlayer.prototype.stop = function () {
    if (!this.avplay) return;
    this.seekGeneration++;
    this.seekPending = false;
    this.queuedSeek = 0;
    var state = '';
    try { state = this.avplay.getState(); } catch (_) {}
    if (state !== 'NONE') {
      try { this.avplay.stop(); } catch (_) {}
      try { this.avplay.close(); } catch (_) {}
    }
  };
  AvplayPlayer.prototype.pause = function () { if (this.avplay) this.avplay.pause(); };
  AvplayPlayer.prototype.resume = function () { if (this.avplay) this.avplay.play(); };
  AvplayPlayer.prototype.isPaused = function () { try { return !this.avplay || this.avplay.getState() !== 'PLAYING'; } catch (_) { return false; } };
  AvplayPlayer.prototype.seekBy = function (seconds) {
    if (!this.avplay) return false;
    if (this.seekPending) { this.queuedSeek += seconds; return true; }
    var self = this, millis = Math.abs(seconds) * 1000, generation = this.seekGeneration;
    this.seekPending = true;
    function complete(error) {
      if (generation !== self.seekGeneration) return;
      self.seekPending = false;
      if (error) {
        reportPlayerError('AVPlay · перемотка', error || 'Seek is not supported by this stream');
        try { global.dispatchEvent(new CustomEvent('teledenizio:seek-error')); } catch (_) {}
        self.queuedSeek = 0;
        return;
      }
      if (self.queuedSeek) { var queued = self.queuedSeek; self.queuedSeek = 0; self.seekBy(queued); }
    }
    try {
      if (seconds < 0 && typeof this.avplay.jumpBackward === 'function') this.avplay.jumpBackward(millis, function () { complete(null); }, complete);
      else if (seconds > 0 && typeof this.avplay.jumpForward === 'function') this.avplay.jumpForward(millis, function () { complete(null); }, complete);
      else {
        var target = this.avplay.getCurrentTime() + seconds * 1000;
        this.avplay.seekTo(Math.max(1, target), function () { complete(null); }, complete);
      }
      return true;
    } catch (error) { complete(error); return false; }
  };
  AvplayPlayer.prototype.getTimeline = function () {
    if (!this.avplay) return { start:0, end:0, position:0, duration:0 };
    try { var duration = Number(this.avplay.getDuration()) / 1000, position = Number(this.avplay.getCurrentTime()) / 1000; return { start:0, end:duration, position:position, duration:duration }; }
    catch (_) { return { start:0, end:0, position:0, duration:0 }; }
  };
  AvplayPlayer.prototype.seekToPosition = function (seconds) {
    if (!this.avplay || typeof this.avplay.seekTo !== 'function') return false;
    var target = Number(seconds), timeline = this.getTimeline();
    if (!isFinite(target) || target < timeline.start || target >= timeline.end) return false;
    try { this.avplay.seekTo(Math.max(1, Math.floor(target * 1000)), function () {}, function (error) { reportPlayerError('AVPlay · восстановление позиции', error || 'Seek failed'); }); return true; }
    catch (error) { reportPlayerError('AVPlay · восстановление позиции', error); return false; }
  };

  global.PlayerManager = function (video, surface) {
    this.players = { HTML5: new Html5Player(video), AVPlay: new AvplayPlayer(video, surface), HLS: new HlsPlayer(video) };
    this.mode = 'HTML5';
    this.contentKind = 'live';
  };
  global.PlayerManager.prototype.setMode = function (mode) { if (this.players[mode] && this.mode !== mode) { this.stop(); this.mode = mode; } };
  global.PlayerManager.prototype.play = function (url) { return this.players[this.mode].play(url); };
  global.PlayerManager.prototype.updateDisplayRect = function () { if (this.players.AVPlay) this.players.AVPlay.updateDisplayRect(); };
  global.PlayerManager.prototype.stop = function () { this.players[this.mode].stop(); };
  global.PlayerManager.prototype.pause = function () { this.players[this.mode].pause(); };
  global.PlayerManager.prototype.resume = function () { return this.players[this.mode].resume(); };
  global.PlayerManager.prototype.isPaused = function () { return this.players[this.mode].isPaused(); };
  global.PlayerManager.prototype.seekBy = function (seconds) { return this.players[this.mode].seekBy ? this.players[this.mode].seekBy(seconds) : false; };
  global.PlayerManager.prototype.getTimeline = function () { return this.players[this.mode].getTimeline ? this.players[this.mode].getTimeline() : { start:0, end:0, position:0, duration:0 }; };
  global.PlayerManager.prototype.seekToPosition = function (seconds) { return this.players[this.mode].seekToPosition ? this.players[this.mode].seekToPosition(seconds) : false; };
  global.PlayerManager.prototype.getAudioTracks = function () { return this.players[this.mode].getAudioTracks ? this.players[this.mode].getAudioTracks() : []; };
  global.PlayerManager.prototype.selectAudioTrack = function (index) { return this.players[this.mode].selectAudioTrack ? this.players[this.mode].selectAudioTrack(index) : false; };
  global.PlayerManager.prototype.getQualityInfo = function () { return this.players[this.mode].getQualityInfo ? this.players[this.mode].getQualityInfo() : { availableBitrates:[], currentBandwidth:null }; };
  global.PlayerManager.prototype.setContentKind = function (kind) { this.contentKind = kind === 'archive' ? 'archive' : 'live'; };
  global.PlayerManager.prototype.getContentKind = function () { return this.contentKind; };
})(window);
