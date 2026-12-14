(function (global) {
  'use strict';

  function reportPlayerError(component, error, details) {
    if (global.TeledenizioDiagnostics) global.TeledenizioDiagnostics.error(component, error, details || (error && error.stack) || '');
  }
  function playerText(key) { return global.TeledenizioTranslate ? global.TeledenizioTranslate(key) : key; }

  function Html5Player(video, onFailure) {
    this.name = 'HTML5';
    this.video = video;
    this.onFailure = onFailure;
  }
  Html5Player.prototype.play = function (url) {
    var self = this;
    this.video.onerror = function () {
      var mediaError = this.error, message = playerText('html5Unsupported');
      reportPlayerError('HTML5 video', message, 'MediaError code: ' + (mediaError ? mediaError.code : 'unknown') + '; networkState: ' + this.networkState);
      document.getElementById('player-status').textContent = message;
      if (self.onFailure) self.onFailure(new Error(message));
    };
    this.video.onplaying = function () { document.getElementById('player-status').textContent = playerText('playerPlayingHtml5'); try { global.dispatchEvent(new CustomEvent('teledenizio:player-playing')); } catch (_) {} };
    this.video.onwaiting = function () { document.getElementById('player-status').textContent = playerText('playerBuffering'); };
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
    else if (!isFinite(end) || end <= 0) end = 0;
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

  function HlsPlayer(video, onFailure) {
    this.name = 'HLS Player';
    this.video = video;
    this.hls = null;
    this.nativeFallback = false;
    this.onFailure = onFailure;
  }
  HlsPlayer.prototype.play = function (url) {
    var Hls = global.Hls, video = this.video, self = this;
    this.stop();
    if (!Hls) return Promise.reject(new Error(playerText('playerHlsMissing')));
    function bindVideoEvents() {
      video.onerror = function () {
        var error = video.error;
        var message = playerText('playerHlsError');
        reportPlayerError('HLS Player', message, 'MediaError code: ' + (error ? error.code : 'unknown') + '; networkState: ' + video.networkState);
        document.getElementById('player-status').textContent = message;
        if (self.onFailure) self.onFailure(new Error(message));
      };
      video.onplaying = function () { document.getElementById('player-status').textContent = playerText('playerPlayingHls'); try { global.dispatchEvent(new CustomEvent('teledenizio:player-playing')); } catch (_) {} };
      video.onwaiting = function () { document.getElementById('player-status').textContent = playerText('playerBufferingHls'); };
      video.onloadedmetadata = notifyTrackChange;
    }
    bindVideoEvents();
    if (!Hls.isSupported()) {
      var nativeHls = video.canPlayType && (video.canPlayType('application/vnd.apple.mpegurl') || video.canPlayType('application/x-mpegURL'));
      if (!nativeHls) return Promise.reject(new Error(playerText('playerHlsUnsupported')));
      this.nativeFallback = true;
      video.src = url;
      return Promise.resolve(video.play());
    }
    try { this.hls = new Hls({ enableWorker:true, lowLatencyMode:false, maxBufferLength:30, backBufferLength:30, maxMaxBufferLength:60 }); }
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
        else if (self.onFailure) self.onFailure(error);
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

  function AvplayPlayer(video, surface, onFailure) {
    this.name = 'AVPlay';
    this.video = video;
    this.surface = surface;
    this.onFailure = onFailure;
    this.avplay = global.webapis && global.webapis.avplay ? global.webapis.avplay : null;
    this.seekPending = false;
    this.queuedSeek = 0;
    this.seekGeneration = 0;
  }
  AvplayPlayer.prototype.play = function (url) {
    if (!this.avplay) return Promise.reject(new Error(playerText('playerAvplayUnavailable')));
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
      this.avplay.prepareAsync(function () { this.updateDisplayRect(); this.avplay.play(); document.getElementById('player-status').textContent = 'AVPlay'; try { global.dispatchEvent(new CustomEvent('teledenizio:player-playing')); } catch (_) {} notifyTrackChange(); }.bind(this), function (e) { reportPlayerError('Tizen AVPlay', e || playerText('playerAvplayOpenFailed')); document.getElementById('player-status').textContent = playerText('playerAvplayOpenFailed'); if (this.onFailure) this.onFailure(e instanceof Error ? e : new Error(String(e || 'AVPlay prepare failed'))); }.bind(this));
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
    if (!this.avplay || typeof this.avplay.getState !== 'function') return;
    var state = '';
    try { state = this.avplay.getState(); } catch (_) { return; }
    if (state !== 'READY' && state !== 'PLAYING' && state !== 'PAUSED') return;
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
    var self = this;
    this.retryTimer = null; this.retryCount = 0; this.retryGeneration = 0; this.currentUrl = '';
    if (global.addEventListener) global.addEventListener('teledenizio:player-playing', function () { self._cancelReconnect(false); });
    this.players = { HTML5: new Html5Player(video, function (e) { self._scheduleReconnect(e); }), AVPlay: new AvplayPlayer(video, surface, function (e) { self._scheduleReconnect(e); }), HLS: new HlsPlayer(video, function (e) { self._scheduleReconnect(e); }) };
    this.mode = 'HTML5';
    this.contentKind = 'live';
  };
  var LIVE_EDGE_GUARD_SECONDS = 3;
  global.PlayerManager.prototype._cancelReconnect = function (clearUrl) { this.retryGeneration++; if (this.retryTimer) { clearTimeout(this.retryTimer); this.retryTimer = null; } this.retryCount = 0; if (clearUrl) this.currentUrl = ''; };
  global.PlayerManager.prototype._scheduleReconnect = function (error) {
    if (!this.currentUrl || this.retryTimer) return;
    if (error && error.name === 'NotAllowedError') {
      this._cancelReconnect(false);
      document.getElementById('player-status').textContent = playerText('playbackNeedsInteraction');
      return;
    }
    var attempts = Math.max(1, Math.min(100, Number(localStorage.getItem('teledenizio.reconnectAttempts')) || 5));
    var interval = Math.max(1, Math.min(60, Number(localStorage.getItem('teledenizio.reconnectInterval')) || 5));
    if (this.retryCount >= attempts) { document.getElementById('player-status').textContent = playerText('reconnectFailedStatus').replace('{count}', attempts); reportPlayerError('Переподключение', error, 'Исчерпаны попытки переподключения'); this._cancelReconnect(true); return; }
    var self = this, generation = this.retryGeneration, nextAttempt = this.retryCount + 1;
    document.getElementById('player-status').textContent = playerText('reconnectingStatus').replace('{attempt}', nextAttempt).replace('{total}', attempts);
    this.retryTimer = setTimeout(function () {
      self.retryTimer = null;
      if (generation !== self.retryGeneration || !self.currentUrl) return;
      self.retryCount++;
      var url = self.currentUrl;
      try {
        var result = self.players[self.mode].play(url);
        if (result && typeof result.catch === 'function') result.catch(function (retryError) { self._scheduleReconnect(retryError); });
      } catch (retryError) { self._scheduleReconnect(retryError); }
    }, interval * 1000);
  };
  global.PlayerManager.prototype.setMode = function (mode) { if (this.players[mode] && this.mode !== mode) { this.stop(); this.mode = mode; } };
  global.PlayerManager.prototype.play = function (url) { this._cancelReconnect(false); this.currentUrl = url; var self = this; try { var result = this.players[this.mode].play(url); return result && typeof result.catch === 'function' ? result.catch(function (error) { reportPlayerError('Плеер · ' + self.mode, error); self._scheduleReconnect(error); }) : result; } catch (error) { reportPlayerError('Плеер · ' + self.mode, error); this._scheduleReconnect(error); return Promise.resolve(); } };
  global.PlayerManager.prototype.updateDisplayRect = function () { if (this.players.AVPlay) this.players.AVPlay.updateDisplayRect(); };
  global.PlayerManager.prototype.stop = function () { this._cancelReconnect(true); this.players[this.mode].stop(); };
  global.PlayerManager.prototype.pause = function () { this.players[this.mode].pause(); };
  global.PlayerManager.prototype.resume = function () { return this.players[this.mode].resume(); };
  global.PlayerManager.prototype.isPaused = function () { return this.players[this.mode].isPaused(); };
  global.PlayerManager.prototype.seekBy = function (seconds) {
    var amount = Number(seconds), player = this.players[this.mode];
    if (!player.seekBy || !isFinite(amount)) return false;
    if (this.contentKind === 'live' && amount > 0) {
      var timeline = player.getTimeline ? player.getTimeline() : null;
      var start = Number(timeline && timeline.start) || 0, end = Number(timeline && timeline.end), position = Number(timeline && timeline.position);
      var safeLiveEdge = end - LIVE_EDGE_GUARD_SECONDS;
      if (!isFinite(end) || !isFinite(position) || safeLiveEdge <= start || position >= safeLiveEdge) return false;
      amount = Math.min(amount, safeLiveEdge - position);
      if (amount <= 0) return false;
    }
    return player.seekBy(amount);
  };
  global.PlayerManager.prototype.getTimeline = function () { return this.players[this.mode].getTimeline ? this.players[this.mode].getTimeline() : { start:0, end:0, position:0, duration:0 }; };
  global.PlayerManager.prototype.seekToPosition = function (seconds) {
    var player = this.players[this.mode], target = Number(seconds);
    if (!player.seekToPosition || !isFinite(target)) return false;
    if (this.contentKind === 'live') {
      var timeline = player.getTimeline ? player.getTimeline() : null;
      var start = Number(timeline && timeline.start) || 0, end = Number(timeline && timeline.end), position = Number(timeline && timeline.position);
      var safeLiveEdge = end - LIVE_EDGE_GUARD_SECONDS;
      if (!isFinite(end) || !isFinite(position) || safeLiveEdge <= start) return false;
      if (target > position) target = Math.min(target, safeLiveEdge);
    }
    return player.seekToPosition(target);
  };
  global.PlayerManager.prototype.getAudioTracks = function () { return this.players[this.mode].getAudioTracks ? this.players[this.mode].getAudioTracks() : []; };
  global.PlayerManager.prototype.selectAudioTrack = function (index) { return this.players[this.mode].selectAudioTrack ? this.players[this.mode].selectAudioTrack(index) : false; };
  global.PlayerManager.prototype.getQualityInfo = function () { return this.players[this.mode].getQualityInfo ? this.players[this.mode].getQualityInfo() : { availableBitrates:[], currentBandwidth:null }; };
  global.PlayerManager.prototype.setContentKind = function (kind) { this.contentKind = kind === 'archive' || kind === 'vod' ? kind : 'live'; };
  global.PlayerManager.prototype.getContentKind = function () { return this.contentKind; };
})(window);
