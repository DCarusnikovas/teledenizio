(function (root) {
  'use strict';

  var urls = {
    sharavozPlaylist: 'https://link-pile.ch/iptv/p/{key}/Playlist.ott.m3u',
    sharavozMedia: 'https://app.media24.cc/xml/{key}/c.xml',
    epg: {
      sharavoz: { nameKey:'sharavozEpg', url:'https://iptv-content.rv77.pw/guide.xml' },
      uspeh: { nameKey:'uspehEpg', url:'http://epg.uspeh.my/epg.xml.gz' }
    }
  };
  function tr(key) { return root.teledenizioTranslate ? root.teledenizioTranslate(key) : key; }
  function makePlaylistUrls(template, key) {
    key = String(key || '').trim();
    if (template !== 'sharavoz' || !/^[A-Za-z0-9._~-]{1,128}$/.test(key)) return null;
    key = encodeURIComponent(key);
    return { playlist:urls.sharavozPlaylist.replace('{key}', key), media:urls.sharavozMedia.replace('{key}', key) };
  }
  function openModal(id, focusInput) {
    var modal = document.getElementById(id); modal.classList.remove('hidden');
    if (focusInput) {
      var input = document.getElementById(focusInput); input.value = '';
      if (root.TeledenizioRemoteControls && root.TeledenizioRemoteControls.beginEdit) root.TeledenizioRemoteControls.beginEdit(input); else input.focus();
    } else {
      var select = modal.querySelector('select'); if (select) select.focus();
    }
  }
  function closeModal(id, returnTo) {
    document.getElementById(id).classList.add('hidden');
    if (returnTo) document.getElementById(returnTo).focus();
  }
  function addPlaylistTemplate() {
    var keyInput = document.getElementById('playlist-template-key'), status = document.getElementById('playlist-template-status');
    var built = makePlaylistUrls(document.getElementById('playlist-template-provider').value, keyInput.value);
    if (!built) { status.textContent = tr('templateInvalidKey'); keyInput.focus(); return; }
    var playlistStatus = root.TeledenizioPlaylistSettings.addIfMissing({ name:tr('providerSharavoz'), url:built.playlist, type:'m3u', refresh:'weekly', archiveType:'flussonic', archiveDays:0, loadEpg:true, allEpg:true });
    var mediaStatus = root.TeledenizioMediaLibrary.addSourceIfMissing(built.media);
    var playlistKey = playlistStatus === 'added' ? 'templatePlaylistAdded' : 'templatePlaylistExists';
    var mediaKey = mediaStatus === 'added' ? 'templateMediaAdded' : mediaStatus === 'duplicate' ? 'templateMediaExists' : mediaStatus === 'conflict' ? 'templateMediaConflict' : mediaStatus === 'invalid' ? 'templateInvalidKey' : 'templateMediaSaveFailed';
    status.textContent = tr(playlistKey) + ' ' + tr(mediaKey);
    keyInput.value = '';
    if ((playlistStatus === 'added' || playlistStatus === 'duplicate') && (mediaStatus === 'added' || mediaStatus === 'duplicate')) closeModal('playlist-template-modal', 'add-playlist-template');
    if (playlistStatus === 'added') root.dispatchEvent(new CustomEvent('teledenizio:playlist-template-added', { detail:{ url:built.playlist } }));
  }
  function addEpgTemplate() {
    var id = document.getElementById('epg-template-provider').value, item = urls.epg[id], status = document.getElementById('epg-template-status');
    if (!item) { status.textContent = tr('templateUnavailable'); return; }
    var result = root.TeledenizioEPGSettings.addKnownSource(tr(item.nameKey), item.url);
    if (result === 'added') {
      closeModal('epg-template-modal', 'add-epg-template');
      document.getElementById('epg-status').textContent = tr('loadingXmltv');
      root.setTimeout(function () { document.getElementById('refresh-epg').click(); }, 100);
      return;
    }
    status.textContent = tr(result === 'duplicate' ? 'templateEpgExists' : result === 'limit' ? 'templateEpgLimit' : 'templateUnavailable');
  }
  function initialize() {
    document.getElementById('add-playlist-template').addEventListener('click', function () { document.getElementById('playlist-template-status').textContent = ''; openModal('playlist-template-modal', 'playlist-template-key'); });
    document.getElementById('cancel-playlist-template').addEventListener('click', function () { closeModal('playlist-template-modal', 'add-playlist-template'); });
    document.getElementById('close-playlist-template').addEventListener('click', function () { closeModal('playlist-template-modal', 'add-playlist-template'); });
    document.getElementById('apply-playlist-template').addEventListener('click', addPlaylistTemplate);
    document.getElementById('add-epg-template').addEventListener('click', function () { document.getElementById('epg-template-status').textContent = ''; openModal('epg-template-modal'); });
    document.getElementById('cancel-epg-template').addEventListener('click', function () { closeModal('epg-template-modal', 'add-epg-template'); });
    document.getElementById('close-epg-template').addEventListener('click', function () { closeModal('epg-template-modal', 'add-epg-template'); });
    document.getElementById('apply-epg-template').addEventListener('click', addEpgTemplate);
  }
  root.TeledenizioProviderTemplates = { urls:urls, makePlaylistUrls:makePlaylistUrls, addEpgTemplate:addEpgTemplate, initialize:initialize };
})(window);
