(function (root) {
  'use strict';
  var video = null;
  try { video = root.document.createElement('video'); } catch (_) {}
  var detected = [];
  if (root.webapis && root.webapis.avplay) detected.push('Samsung Tizen AVPlay API');
  if (root.webOS || root.PalmSystem) detected.push('LG webOS API');
  if (root.MSX || root.msx) detected.push('MSX bridge');
  if (root.tizen && detected.indexOf('Samsung Tizen AVPlay API') < 0) detected.push('Tizen API');
  var ua = String(root.navigator && root.navigator.userAgent || '').toLowerCase();
  var platform = detected.indexOf('Samsung Tizen AVPlay API') >= 0 || detected.indexOf('Tizen API') >= 0 ? 'tizen' :
    detected.indexOf('LG webOS API') >= 0 || /web0s|webos/.test(ua) ? 'webos' :
    /android/.test(ua) ? 'android' : /vidaa/.test(ua) ? 'vidaa' : 'browser';
  var nativeHls = !!(video && typeof video.canPlayType === 'function' && video.canPlayType('application/vnd.apple.mpegurl'));
  var mse = !!(root.MediaSource && typeof root.MediaSource.isTypeSupported === 'function');
  var hlsJs = !!(root.Hls && typeof root.Hls.isSupported === 'function' && root.Hls.isSupported());
  var msxLaunch = false;
  try { msxLaunch = new URL(root.location.href).searchParams.get('msx') === '1'; } catch (_) {}
  var info = { platform:platform, detectedApis:detected.slice(), nativeHls:nativeHls, mediaSourceExtensions:mse, hlsJs:hlsJs, msxLaunch:msxLaunch, msxBridge:detected.indexOf('MSX bridge') >= 0 };
  root.TeledenizioPlatform = { getInfo:function () { return JSON.parse(JSON.stringify(info)); } };

})(window);
