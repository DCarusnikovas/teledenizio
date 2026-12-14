(function (root) {
  'use strict';

  function resolve(programme, now) {
    if (!programme) return 'unavailable';
    if (programme.synthetic) return 'synthetic';
    now = Number(now) || Date.now();
    if (programme.start <= now && programme.stop > now) return 'live';
    if (programme.start > now) return 'upcoming';
    return 'archive';
  }

  root.TeledenizioProgrammeAction = { resolve:resolve };
})(window);
