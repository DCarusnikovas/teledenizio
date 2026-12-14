(function (root) {
  'use strict';

  var FALLBACK_TEXT_LIMIT = 128 * 1024 * 1024;
  // The XMLTV may list hundreds of channels before the requested Baltic feeds.
  // Keep a high global ceiling together with a per-channel ceiling so source
  // ordering cannot starve every later channel (especially Lithuanian IDs).
  var MAX_PROGRAMMES = 200000;
  var MAX_PER_CHANNEL = 400;
  function tr(key) { return root.TeledenizioTranslate ? root.TeledenizioTranslate(key) : key; }
  function normalize(value) {
    var text = String(value || '');
    if (text.normalize) text = text.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    return text.toLowerCase().replace(/\b(hd|fhd|uhd|4k|sd)\b/g, ' ').replace(/[^a-z0-9а-яё]+/gi, ' ').trim().replace(/\s+/g, ' ');
  }
  function parseTime(value) {
    var match = String(value || '').match(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(?:\s*([+-])(\d{2}):?(\d{2}))?/);
    if (!match) return NaN;
    var millis = Date.UTC(+match[1], +match[2] - 1, +match[3], +match[4], +match[5], +match[6]);
    if (match[7]) { var offset = (+match[8] * 60 + +match[9]) * 60000; millis += match[7] === '+' ? -offset : offset; }
    return millis;
  }
  function makeParser(options) {
    options = options || {};
    var channelMatcher = options.channelMatcher || null;
    var pending = '', namesById = Object.create(null), programsById = Object.create(null), seenChannelIds = Object.create(null), xmltvChannelCount = 0;
    var relevantIds = Object.create(null), now = Date.now(), records = 0, programmes = 0, accepted = 0, programmeLimitDropped = 0, irrelevantProgrammeCount = 0, outsideWindowProgrammeCount = 0, invalidProgrammeCount = 0;
    function decode(value) {
      return String(value || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/<[^>]*>/g, '').replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos);/gi, function (match, entity) {
        var lower = entity.toLowerCase();
        if (lower === 'amp') return '&'; if (lower === 'lt') return '<'; if (lower === 'gt') return '>'; if (lower === 'quot') return '"'; if (lower === 'apos') return "'";
        var code = lower.indexOf('#x') === 0 ? parseInt(lower.slice(2), 16) : parseInt(lower.slice(1), 10);
        if (!isFinite(code) || code < 0 || code > 0x10ffff) return match;
        if (code <= 0xffff) return String.fromCharCode(code);
        code -= 0x10000; return String.fromCharCode(0xd800 + (code >> 10), 0xdc00 + (code & 1023));
      }).trim();
    }
    function attr(attributes, name) {
      var expression = new RegExp("(?:^|\\s)" + name + "\\s*=\\s*([\"'])([\\s\\S]*?)\\1", 'i'), match = expression.exec(attributes);
      return match ? decode(match[2]) : '';
    }
    function child(body, name) {
      var expression = new RegExp('<' + name + '(?:\\s[^>]*)?>([\\s\\S]*?)<\\/' + name + '\\s*>', 'i'), match = expression.exec(body);
      return match ? decode(match[1]) : '';
    }
    function record(tag, attributes, body) {
      records++;
      if (tag === 'channel') {
        var id = attr(attributes, 'id').toLowerCase();
        if (!id) return;
        var displayNames = [], expression = /<display-name(?:\s[^>]*)?>([\s\S]*?)<\/display-name\s*>/gi, found;
        while ((found = expression.exec(body))) { var value = decode(found[1]); if (value) displayNames.push(value); }
        if (!seenChannelIds[id]) { seenChannelIds[id] = true; xmltvChannelCount++; }
        if (!channelMatcher || channelMatcher(id, displayNames)) { relevantIds[id] = true; namesById[id] = displayNames; }
        return;
      }
      programmes++;
      var channelId = attr(attributes, 'channel').toLowerCase();
      if (!channelId) { invalidProgrammeCount++; return; }
      if (!relevantIds[channelId] && !(channelMatcher && channelMatcher.isIdRelevant && channelMatcher.isIdRelevant(channelId))) { irrelevantProgrammeCount++; return; }
      var start = parseTime(attr(attributes, 'start')), stop = parseTime(attr(attributes, 'stop'));
      if (!isFinite(start) || !isFinite(stop) || stop <= start) { invalidProgrammeCount++; return; }
      if (stop <= now - 7 * 86400000 || start >= now + 48 * 3600000) { outsideWindowProgrammeCount++; return; }
      if (accepted >= MAX_PROGRAMMES) { programmeLimitDropped++; return; }
      var list = programsById[channelId] || (programsById[channelId] = []);
      if (list.length >= MAX_PER_CHANNEL) { programmeLimitDropped++; return; }
      list.push({ start:start, stop:stop, title:child(body, 'title').slice(0, 240), description:child(body, 'desc').slice(0, 600) });
      accepted++;
    }
    function drain() {
      return new Promise(function (resolve) {
        function run() {
          var startTime = Date.now(), processed = 0;
          while (Date.now() - startTime < 10 && processed < 200) {
            var found = /<(channel|programme)\b/i.exec(pending);
            if (!found) { pending = pending.slice(-32); break; }
            if (found.index > 0) pending = pending.slice(found.index);
            var tag = found[1].toLowerCase(), openEnd = pending.indexOf('>');
            if (openEnd < 0) break;
            var closeStart = pending.indexOf('</' + tag, openEnd + 1);
            if (closeStart < 0) break;
            var closeEnd = pending.indexOf('>', closeStart);
            if (closeEnd < 0) break;
            var attributes = pending.slice(tag.length + 1, openEnd), body = pending.slice(openEnd + 1, closeStart);
            record(tag, attributes, body);
            pending = pending.slice(closeEnd + 1); processed++;
          }
          if (processed >= 200 || Date.now() - startTime >= 10) setTimeout(run, 0);
          else resolve();
        }
        run();
      });
    }
    return {
      feed:function (chunk) { pending += String(chunk || ''); return drain(); },
      finish:function () {
        return drain().then(function () {
          if (!records || !programmes || /<(?:channel|programme)\b/i.test(pending)) throw new Error(tr('xmltvNoComplete'));
          return { namesById:namesById, programsById:programsById, xmltvChannelCount:xmltvChannelCount, xmltvProgrammeRecords:programmes, storedProgrammeCount:accepted, programmeLimitDropped:programmeLimitDropped, irrelevantProgrammeCount:irrelevantProgrammeCount, outsideWindowProgrammeCount:outsideWindowProgrammeCount, invalidProgrammeCount:invalidProgrammeCount };
        });
      }
    };
  }
  function fetchStream(url, parser, source, sourceIndex, sourceCount, onProgress) {
    return root.fetch(url).then(function (response) {
      if (!response.ok) throw new Error('HTTP ' + response.status);
      if (!response.body || typeof response.body.getReader !== 'function' || !root.TextDecoder) return xhrFallback(url, parser, source, sourceIndex, sourceCount, onProgress);
      var gzipUrl = /\.gz(?:[?#]|$)/i.test(url), contentType = response.headers && response.headers.get ? response.headers.get('content-type') || '' : '';
      var contentEncoding = response.headers && response.headers.get ? response.headers.get('content-encoding') || '' : '';
      var manualGzip = /application\/gzip|application\/x-gzip/i.test(contentType) || (gzipUrl && !contentEncoding), stream = response.body;
      if (manualGzip) {
        if (!root.DecompressionStream) throw new Error(tr('xmltvGzipUnsupported'));
        stream = stream.pipeThrough(new root.DecompressionStream('gzip'));
      }
      var reader = stream.getReader(), decoder = new root.TextDecoder('utf-8'), loaded = 0;
      var headerLength = !manualGzip && !contentEncoding && response.headers && response.headers.get ? Number(response.headers.get('content-length') || 0) : 0;
      var knownTotal = headerLength > 0 ? headerLength : 0;
      var basePercent = sourceIndex / sourceCount * 88, sourceShare = 88 / sourceCount;
      function readNext() {
        return reader.read().then(function (part) {
          if (part.done) {
            var tail = decoder.decode();
            return parser.feed(tail).then(function () { onProgress({ percent:Math.floor(basePercent + sourceShare * 0.88), loaded:loaded, total:knownTotal, sourceIndex:sourceIndex + 1, sourceCount:sourceCount, sourceName:source.name || '', phase:'parse' }); return parser.finish(); }).then(function (feed) { feed.xmlSizeBytes = loaded; feed.advertisedBytes = knownTotal; return feed; });
          }
          loaded += part.value.byteLength;
          var chunk = decoder.decode(part.value, { stream:true });
          var fraction = knownTotal ? Math.min(1, loaded / knownTotal) : 0;
          onProgress({ percent:knownTotal ? Math.floor(basePercent + sourceShare * fraction * 0.85) : Math.floor(basePercent), loaded:loaded, total:knownTotal, sourceIndex:sourceIndex + 1, sourceCount:sourceCount, sourceName:source.name || '', phase:'download' });
          return parser.feed(chunk).then(readNext);
        });
      }
      return readNext();
    });
  }
  function xhrFallback(url, parser, source, sourceIndex, sourceCount, onProgress) {
    if (/\.gz(?:[?#]|$)/i.test(url)) return Promise.reject(new Error(tr('xmltvGzipFallbackUnsupported')));
    return new Promise(function (resolve, reject) {
      var request = new XMLHttpRequest(), consumed = 0, queued = Promise.resolve(), tooLarge = false, loadedBytes = 0, totalBytes = 0;
      var basePercent = sourceIndex / sourceCount * 88, sourceShare = 88 / sourceCount;
      request.open('GET', url, true); request.responseType = 'text';
      request.onprogress = function (event) {
        loadedBytes = Math.max(loadedBytes, Number(event.loaded) || 0);
        if (event.lengthComputable && event.total > 0) totalBytes = event.total;
        if (event.loaded > FALLBACK_TEXT_LIMIT) { tooLarge = true; request.abort(); return; }
        var known = event.lengthComputable && event.total > 0, text = request.responseText || '', chunk = text.slice(consumed); consumed = text.length;
        if (chunk) queued = queued.then(function () { return parser.feed(chunk); });
        var fraction = known ? Math.min(1, event.loaded / event.total) : 0;
        onProgress({ percent:known ? Math.floor(basePercent + sourceShare * fraction * 0.85) : Math.floor(basePercent), loaded:event.loaded || 0, total:known ? event.total : 0, sourceIndex:sourceIndex + 1, sourceCount:sourceCount, sourceName:source.name || '', phase:'download' });
      };
      request.onerror = function () { reject(new Error(tr('xmltvLoadFailed'))); };
      request.onabort = function () { reject(new Error(tooLarge ? tr('xmltvTooLarge') : tr('xmltvCancelled'))); };
      request.onload = function (event) {
        loadedBytes = Math.max(loadedBytes, Number(event && event.loaded) || 0);
        if (request.status < 200 || request.status >= 300) { reject(new Error('HTTP ' + request.status)); return; }
        queued.then(function () { var text = request.responseText || '', tail = text.slice(consumed); consumed = text.length; return parser.feed(tail); }).then(function () {
          onProgress({ percent:Math.floor(basePercent + sourceShare * 0.88), loaded:request.responseText.length, total:request.responseText.length, sourceIndex:sourceIndex + 1, sourceCount:sourceCount, sourceName:source.name || '', phase:'parse' });
          return parser.finish();
        }).then(function (feed) { feed.xmlSizeBytes = loadedBytes || Number(request.responseText.length) || 0; feed.advertisedBytes = totalBytes; resolve(feed); }, reject);
      };
      try { request.send(); } catch (error) { reject(error); }
    });
  }
  function loadXmltv(url, source, sourceIndex, sourceCount, onProgress, options) {
    options = options || {};
    function loadFrom(target) {
      var parser = makeParser(options);
      if (root.fetch) return fetchStream(target, parser, source, sourceIndex, sourceCount, onProgress);
      return xhrFallback(target, parser, source, sourceIndex, sourceCount, onProgress);
    }
    var fallbackUrl = options.fallbackUrl && options.fallbackUrl !== url ? options.fallbackUrl : '';
    if (!fallbackUrl) return loadFrom(url);
    if (options.preferFallback) return loadFrom(fallbackUrl);
    return loadFrom(url).catch(function (error) {
      var message = String(error && error.message || ''), networkFailure = error && error.name === 'TypeError' || message === tr('xmltvLoadFailed') || /failed to fetch|networkerror|network request failed|load failed/i.test(message);
      if (!networkFailure) throw error;
      return loadFrom(fallbackUrl);
    });
  }
  root.TeledenizioXMLTV = { load:loadXmltv };
})(window);
