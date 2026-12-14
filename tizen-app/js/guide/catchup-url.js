(function (root) {
  'use strict';

  function dateParts(timestamp) {
    var date = new Date(timestamp);
    function two(value) { return value < 10 ? '0' + value : String(value); }
    return { Y:String(date.getFullYear()), m:two(date.getMonth() + 1), d:two(date.getDate()), H:two(date.getHours()), M:two(date.getMinutes()), S:two(date.getSeconds()) };
  }
  function expand(template, programme, type) {
    var start = Math.floor(programme.start / 1000), end = Math.floor(programme.stop / 1000), duration = Math.max(1, Math.ceil((programme.stop - programme.start) / 60000));
    var parts = dateParts(programme.start), endParts = dateParts(programme.stop);
    var values = { utc:start, from:start, start:start, lutc:end, utcend:end, end:end, duration:type === 'xc' || type === 'xtream' ? duration : end - start, duration_seconds:end - start,
      Y:parts.Y, m:parts.m, d:parts.d, H:parts.H, M:parts.M, S:parts.S,
      endY:endParts.Y, endm:endParts.m, endd:endParts.d, endH:endParts.H, endM:endParts.M, endS:endParts.S };
    return String(template || '').replace(/\{(duration_seconds|utcend|endY|endm|endd|endH|endM|endS|duration|utc|lutc|from|start|end|Y|m|d|H|M|S)\}/g, function (match, key) { return Object.prototype.hasOwnProperty.call(values, key) ? values[key] : match; });
  }
  function xtreamFallback(channel, programme) {
    try {
      var url = new URL(channel.url), parts = url.pathname.split('/').filter(Boolean), live = parts.indexOf('live');
      if (live < 0 || parts.length < live + 4) return '';
      var stream = parts[live + 3], ext = /\.(m3u8|ts)$/i.exec(stream), suffix = ext ? '.' + ext[1].toLowerCase() : '.ts';
      stream = stream.replace(/\.(m3u8|ts)$/i, '');
      var p = dateParts(programme.start), minutes = Math.max(1, Math.ceil((programme.stop - programme.start) / 60000));
      return url.origin + '/timeshift/' + parts[live + 1] + '/' + parts[live + 2] + '/' + minutes + '/' + p.Y + '-' + p.m + '-' + p.d + ':' + p.H + '-' + p.M + '/' + stream + suffix;
    } catch (_) { return ''; }
  }
  function flussonicFallback(channel, programme) {
    try {
      var url = new URL(channel.url), path = url.pathname.replace(/\/(?:index|mono)\.m3u8$/i, '').replace(/\/$/, '');
      var start = Math.floor(programme.start / 1000), depth = Math.max(1, Math.ceil((programme.stop - programme.start) / 1000));
      url.pathname = path + '/archive-' + start + '-' + depth + '.m3u8';
      url.hash = ''; return url.toString();
    } catch (_) { return ''; }
  }
  function build(channel, programme) {
    if (!channel || !programme || !channel.url) return '';
    var type = String(channel.catchupType || '').toLowerCase(), source = channel.catchupSource || '';
    if (source) {
      var expanded = expand(source, programme, type);
      if (type === 'append' || ((type === 'default' || !type) && /^[?&]/.test(expanded))) return channel.url + expanded;
      try { return new URL(expanded, channel.url).toString(); } catch (_) { return expanded; }
    }
    if (type === 'shift') {
      var separator = channel.url.indexOf('?') >= 0 ? '&' : '?';
      return channel.url + separator + 'utc=' + Math.floor(programme.start / 1000) + '&lutc=' + Math.floor(programme.stop / 1000);
    }
    if (type === 'xc' || type === 'xtream') return xtreamFallback(channel, programme);
    if (type === 'flussonic' || type === 'fs') return flussonicFallback(channel, programme);
    return '';
  }
  root.TeledenizioCatchupURL = { build:build, expand:expand };
})(window);
