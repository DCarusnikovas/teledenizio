(function (root) {
  'use strict';

  function createHourlyGuide(now, count, title, description) {
    var hour = new Date(Number(now) || Date.now());
    hour.setMinutes(0, 0, 0);
    var firstStart = hour.getTime(), result = [];
    for (var index = 0; index < Math.max(1, Number(count) || 36); index++) {
      var start = firstStart + index * 3600000;
      result.push({ start:start, stop:start + 3600000, title:title, description:description, synthetic:true });
    }
    return result;
  }

  root.TeledenizioSyntheticGuide = { createHourly:createHourlyGuide };
})(window);
