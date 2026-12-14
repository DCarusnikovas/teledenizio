(function (root) {
  'use strict';
  var scope = '', saved = Object.create(null), draft = null;
  function storageKey(id) { return 'teledenizio.hiddenChannels.' + (id || 'default'); }
  function readScope(id) {
    scope = id || 'default';
    try { saved = JSON.parse(root.localStorage.getItem(storageKey(scope)) || '{}') || Object.create(null); }
    catch (_) { saved = Object.create(null); }
  }
  function identity(channel) {
    if (channel && channel.tvgId) return 'id:' + String(channel.tvgId).trim().toLowerCase();
    return 'name:' + String(channel && channel.name || '').trim().toLowerCase() + '|group:' + String(channel && channel.group || '').trim().toLowerCase();
  }
  function begin(id) {
    readScope(id);
    draft = Object.assign(Object.create(null), saved);
  }
  function isHidden(channel) {
    if (!draft) {
      var activeId = root.localStorage.getItem('teledenizio.activePlaylistId') || 'default';
      if (activeId !== scope) readScope(activeId);
    }
    return !!(draft || saved)[identity(channel)];
  }
  function isSavedHidden(channel) {
    var activeId = draft ? scope : (root.localStorage.getItem('teledenizio.activePlaylistId') || 'default');
    if (activeId !== scope) readScope(activeId);
    return !!saved[identity(channel)];
  }
  function setHidden(channel, hidden) {
    if (!draft) return;
    var key = identity(channel);
    if (hidden) draft[key] = true; else delete draft[key];
  }
  function setMany(channels, hidden) { (channels || []).forEach(function (channel) { setHidden(channel, hidden); }); }
  function save() {
    if (!draft) return;
    try { root.localStorage.setItem(storageKey(scope), JSON.stringify(draft)); saved = draft; }
    finally { draft = null; }
  }
  function cancel() { draft = null; }
  root.TeledenizioChannelVisibility = { begin:begin, isHidden:isHidden, isSavedHidden:isSavedHidden, setHidden:setHidden, setMany:setMany, save:save, cancel:cancel, identity:identity };
})(window);
