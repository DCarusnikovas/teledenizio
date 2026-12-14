(function (root) {
  'use strict';

  var STORAGE_KEY = 'teledenizio.diagnostics';
  var MAX_ENTRIES = 80;
  var MAX_DETAILS = 5000;
  var RETENTION_MS = 7 * 24 * 60 * 60 * 1000;
  var listeners = [];
  var entries = read();

  function read() {
    try { var saved = JSON.parse(root.localStorage.getItem(STORAGE_KEY) || '[]'); return Array.isArray(saved) ? saved.filter(function (entry) { return entry && entry.lastAt >= Date.now() - RETENTION_MS; }) : []; }
    catch (_) { return []; }
  }
  function text(value) {
    if (value instanceof Error) return value.stack || (value.name + ': ' + value.message);
    if (typeof value === 'string') return value;
    try { return JSON.stringify(value); } catch (_) { return String(value); }
  }
  function redact(value) {
    var output = String(value || '');
    if (/#EXTM3U|#EXTINF|<programme\b|<channel\b/i.test(output)) return '[playlist or EPG payload redacted]';
    return output.replace(/portal::\[key:[^\]]+\][^\s"'<>]*/gi, '[VPortal URL redacted]')
      .replace(/\bhttps?:\/\/[^\s"'<>]+/gi, '[URL redacted]')
      .replace(/((?:token|key|password|passwd|authorization|auth|secret|username|user)=)[^&\s"'<>]+/gi, '$1[redacted]');
  }
  function notify() { listeners.slice().forEach(function (listener) { try { listener(entries); } catch (_) {} }); }
  function save() {
    var cutoff = Date.now() - RETENTION_MS;
    entries = entries.filter(function (entry) { return entry.lastAt >= cutoff; });
    entries.sort(function (a, b) { return b.lastAt - a.lastAt; });
    if (entries.length > MAX_ENTRIES) entries.length = MAX_ENTRIES;
    try { root.localStorage.setItem(STORAGE_KEY, JSON.stringify(entries)); } catch (_) {}
    notify();
  }
  function record(level, component, message, details) {
    var title = redact(message || 'Unknown error').slice(0, 500), source = redact(component || 'App').slice(0, 80);
    var detailText = redact(details || '').slice(0, MAX_DETAILS), key = level + '|' + source + '|' + title;
    var now = Date.now(), existing = entries.filter(function (entry) { return entry.key === key; })[0];
    if (existing && now - existing.lastAt <= RETENTION_MS) { if (now - existing.firstAt > RETENTION_MS) { existing.count = 1; existing.firstAt = now; } else existing.count++; existing.lastAt = now; existing.details = detailText || existing.details; }
    else entries.push({ key:key, id:String(now) + '-' + Math.floor(Math.random() * 100000), level:level, component:source, message:title, details:detailText, count:1, firstAt:now, lastAt:now });
    save();
  }
  function error(component, value, details) { record('error', component, text(value), details || (value instanceof Error ? value.stack : '')); }
  function clear() { entries = []; try { root.localStorage.removeItem(STORAGE_KEY); } catch (_) {} notify(); }
  function subscribe(listener) { if (typeof listener === 'function') listeners.push(listener); }
  function all() { return entries.slice().sort(function (a, b) { return b.lastAt - a.lastAt; }); }

  root.TeledenizioDiagnostics = { record:record, error:error, clear:clear, all:all, subscribe:subscribe };

  root.onerror = function (message, source, line, column, exception) {
    error('JavaScript', message, String(source || '') + (line ? ':' + line : '') + (column ? ':' + column : '') + (exception && exception.stack ? '\n' + exception.stack : ''));
    return false;
  };
  if (root.addEventListener) root.addEventListener('unhandledrejection', function (event) { error('Promise', event.reason || 'Unhandled promise rejection'); });
  if (root.console && typeof root.console.error === 'function') {
    var originalError = root.console.error;
    root.console.error = function () {
      var args = Array.prototype.slice.call(arguments), details = args.map(text).join('\n');
      error('console.error', details.split('\n')[0], details);
      originalError.call(root.console, redact(details));
    };
  }
})(window);
