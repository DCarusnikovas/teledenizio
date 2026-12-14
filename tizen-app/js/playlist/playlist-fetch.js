(function (root) {
  'use strict';

  function relayUrl() {
    var config = root.TELEDENIZIO_CONFIG;
    return config && String(config.playlistRelayUrl || '').replace(/\/+$/, '');
  }

  function readResponse(response, operation) {
    if (!response.ok) throw new Error(operation + ' HTTP ' + response.status);
    return response.text();
  }

  function fetchText(url) {
    return root.fetch(url).then(function (response) { return readResponse(response, 'Playlist'); }).catch(function (error) {
      var relay = relayUrl();
      if (!relay || !error || error.name !== 'TypeError') throw error;
      return root.fetch(relay + '/playlist', {
        method:'POST',
        headers:{ 'Content-Type':'text/plain;charset=UTF-8' },
        body:String(url),
        cache:'no-store'
      }).then(function (response) { return readResponse(response, 'Playlist relay'); });
    });
  }

  root.TeledenizioPlaylistFetch = Object.freeze({ fetchText:fetchText });
})(window);
