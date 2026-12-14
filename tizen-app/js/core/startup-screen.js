(function (root) {
  'use strict';
  var element = document.getElementById('startup-loading');
  function show() { if (element) element.classList.remove('hidden'); }
  function hide() { if (element) element.classList.add('hidden'); }
  root.TeledenizioStartupScreen = { show:show, hide:hide, isVisible:function () { return !!element && !element.classList.contains('hidden'); } };
})(window);
