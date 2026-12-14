(function (root) {
  'use strict';
  var element = document.getElementById('fullscreen-clock');
  var selectedZone = 'auto';
  function apply(settings) {
    settings = settings || {};
    selectedZone = settings.timeZone || 'auto';
    if (element) {
      element.classList.toggle('visible', !!settings.fullscreenClock);
      element.classList.toggle('left', settings.clockPosition === 'left');
      element.classList.toggle('right', settings.clockPosition !== 'left');
    }
    refresh();
  }
  function format(timestamp, locale) {
    var date = new Date(Number(timestamp) || Date.now());
    try {
      var options = { hour:'2-digit', minute:'2-digit', hourCycle:'h23' };
      if (selectedZone !== 'auto') options.timeZone = selectedZone;
      return new Intl.DateTimeFormat(locale || 'ru-RU', options).format(date);
    } catch (_) {
      var hours = date.getHours(), minutes = date.getMinutes();
      return (hours < 10 ? '0' : '') + hours + ':' + (minutes < 10 ? '0' : '') + minutes;
    }
  }
  function dateOptions(options) {
    var value = Object.assign({}, options || {});
    if (selectedZone !== 'auto') value.timeZone = selectedZone;
    return value;
  }
  function formatDate(timestamp, locale, options) {
    try { return new Intl.DateTimeFormat(locale || 'ru-RU', dateOptions(options)).format(new Date(timestamp)); }
    catch (_) { return new Date(timestamp).toLocaleDateString(locale || 'ru-RU', options || {}); }
  }
  function dayDifference(timestamp, reference) {
    try {
      var opts = dateOptions({ year:'numeric', month:'2-digit', day:'2-digit' });
      var get = function (value) {
        var parts = new Intl.DateTimeFormat('en-CA', opts).formatToParts(new Date(value)), out = {};
        parts.forEach(function (part) { if (part.type !== 'literal') out[part.type] = Number(part.value); });
        return Date.UTC(out.year, out.month - 1, out.day);
      };
      return Math.round((get(timestamp) - get(reference)) / 86400000);
    } catch (_) {
      var date = new Date(timestamp), now = new Date(reference);
      return Math.round((new Date(date.getFullYear(), date.getMonth(), date.getDate()) - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000);
    }
  }
  function refresh() { if (element) element.textContent = format(Date.now(), document.documentElement.lang || 'ru'); }
  root.TeledenizioFullscreenClock = { apply:apply, dayDifference:dayDifference, format:format, formatDate:formatDate, refresh:refresh };
})(window);
