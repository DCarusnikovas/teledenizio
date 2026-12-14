(function (root) {
  'use strict';
  var KEY = 'teledenizio.playlists', ACTIVE_KEY = 'teledenizio.activePlaylistId', draft = [], activeId = '', list, editorIndex = -1, editorSourceIds = [];
  function tr(key) { return root.teledenizioTranslate ? root.teledenizioTranslate(key) : key; }
  function id() { return 'playlist-' + Date.now() + '-' + Math.floor(Math.random() * 10000); }
  function readStored() {
    try { var saved = JSON.parse(localStorage.getItem(KEY) || 'null'); if (Array.isArray(saved)) { var changed = false; saved.forEach(function (item) { if (!item.refresh || item.refresh === 'startup') { item.refresh = 'weekly'; changed = true; } if (/^https?:\/\/link-pile\.ch\/iptv\/p\//i.test(item.url || '')) { if (!item.archiveType || item.archiveType === 'auto') { item.archiveType = 'flussonic'; changed = true; } if (item.archiveType === 'flussonic' && !Number(item.archiveDays)) { item.archiveDays = 6; changed = true; } } }); if (changed) localStorage.setItem(KEY, JSON.stringify(saved)); return saved; } } catch (_) {}
    var oldUrl = localStorage.getItem('teledenizio.playlistUrl') || '';
    if (!oldUrl) return [];
    return [{ id:'playlist-legacy', name:tr('myPlaylist'), url:oldUrl, type:'m3u', refresh:'weekly', archiveType:'auto', archiveDays:0, loadEpg:true, allEpg:true, epgUrl:localStorage.getItem('teledenizio.epgUrl') || '' }];
  }
  function clone(value) { return JSON.parse(JSON.stringify(value)); }
  function canonicalUrl(value) { return String(value || '').trim().replace(/\/$/, ''); }
  function addIfMissing(item) {
    var saved = readStored(), wanted = canonicalUrl(item.url), duplicate = saved.some(function (entry) { return canonicalUrl(entry.url) === wanted; });
    if (duplicate) { draft = clone(saved); activeId = localStorage.getItem(ACTIVE_KEY) || (draft[0] && draft[0].id) || ''; render(); return 'duplicate'; }
    item = Object.assign({ id:id(), type:'m3u', refresh:'weekly', archiveType:'auto', archiveDays:0, loadEpg:true, allEpg:true, epgUrl:'', lastUpdated:0 }, item);
    saved.push(item);
    var storedActiveId = localStorage.getItem(ACTIVE_KEY) || '';
    if (!storedActiveId || !saved.some(function (entry) { return entry.id === storedActiveId; })) storedActiveId = item.id;
    localStorage.setItem(KEY, JSON.stringify(saved)); localStorage.setItem(ACTIVE_KEY, storedActiveId);
    if (storedActiveId === item.id) { localStorage.setItem('teledenizio.playlistUrl', item.url); localStorage.setItem('teledenizio.refresh', item.refresh); }
    draft = clone(saved); activeId = storedActiveId; render(); return 'added';
  }
  function begin() {
    draft = clone(readStored()); activeId = localStorage.getItem(ACTIVE_KEY) || (draft[0] && draft[0].id) || '';
    if (activeId && !draft.some(function (item) { return item.id === activeId; })) activeId = draft[0] ? draft[0].id : '';
    render();
  }
  function render() {
    if (!list) return;
    list.innerHTML = '';
    if (!draft.length) { var empty = document.createElement('p'); empty.className = 'empty-playlists'; empty.textContent = tr('playlistEmpty'); list.appendChild(empty); return; }
    draft.forEach(function (playlist, index) {
      var row = document.createElement('div'); row.className = 'saved-playlist-row' + (activeId === playlist.id ? ' active' : '');
      var radio = document.createElement('input'); radio.type = 'checkbox'; radio.checked = activeId === playlist.id; radio.setAttribute('aria-label', tr('activePlaylist') + ': ' + playlist.name); radio.addEventListener('change', function () { if (radio.checked) activeId = playlist.id; else radio.checked = true; render(); });
      var info = document.createElement('button'); info.className = 'saved-playlist-info'; info.innerHTML = '<strong></strong><span class="saved-playlist-url"></span><small></small>'; info.children[0].textContent = playlist.name || tr('untitledPlaylist'); info.children[1].textContent = playlist.url || tr('playlistUrl'); info.children[2].textContent = playlist.lastUpdated ? tr('updated') + new Date(playlist.lastUpdated).toLocaleString() : (activeId === playlist.id ? tr('activePlaylist') : tr('inactivePlaylist')); info.addEventListener('click', function () { activeId = playlist.id; editorIndex = index; showEditor(playlist); render(); });
      var edit = document.createElement('button'); edit.className = 'playlist-edit-arrow'; edit.textContent = '›'; edit.setAttribute('aria-label', tr('playlistEditAria').replace('{name}', playlist.name)); edit.addEventListener('click', function () { editorIndex = index; showEditor(playlist); });
      row.appendChild(radio); row.appendChild(info); row.appendChild(edit); list.appendChild(row);
    });
  }
  function showEditor(item) {
    item = item || { id:id(), name:'', url:'', type:'m3u', refresh:'weekly', archiveType:'auto', archiveDays:0, loadEpg:true, allEpg:true };
    editorIndex = item.id ? draft.findIndex(function (entry) { return entry.id === item.id; }) : -1;
    document.getElementById('playlist-editor-title').textContent = editorIndex < 0 ? tr('addPlaylist') : tr('editPlaylist');
    document.getElementById('playlist-editor-name').value = item.name || '';
    document.getElementById('playlist-editor-url').value = item.url || '';
    document.getElementById('playlist-editor-type').value = item.type || 'm3u';
    document.getElementById('playlist-editor-active').checked = !activeId || activeId === item.id;
    document.getElementById('playlist-editor-refresh').value = item.refresh || 'startup';
    var archiveType = item.archiveType || 'auto', archiveDays = Number(item.archiveDays) || 0;
    if (archiveType === 'flussonic' && !archiveDays) archiveDays = 6;
    document.getElementById('playlist-editor-archive').value = archiveType;
    document.getElementById('playlist-editor-archive-days').value = String(archiveDays);
    document.getElementById('playlist-editor-load-epg').checked = item.loadEpg !== false;
    document.getElementById('playlist-editor-all-epg').checked = item.allEpg !== false;
    editorSourceIds = (item.epgSourceIds || []).slice(); renderEpgAssignments(editorSourceIds);
    document.getElementById('delete-playlist-editor').classList.toggle('hidden', editorIndex < 0);
    document.getElementById('playlist-editor-modal').classList.remove('hidden'); document.getElementById('playlist-editor-name').focus();
  }
  function closeEditor() { document.getElementById('playlist-editor-modal').classList.add('hidden'); render(); var target = list.querySelector('.saved-playlist-row.active .saved-playlist-info') || document.getElementById('add-playlist'); if (target) target.focus(); }
  function renderEpgAssignments(selectedIds) {
    var container = document.getElementById('playlist-editor-epg-sources'), useAll = document.getElementById('playlist-editor-all-epg').checked;
    container.innerHTML = ''; container.classList.toggle('hidden', useAll);
    var available = root.TeledenizioEPGSettings.getDraft().filter(function (source) { return source.enabled !== false && source.url; });
    if (!available.length) { container.textContent = tr('playlistEpgNeedSource'); return; }
    available.forEach(function (source) {
      var label = document.createElement('label'); label.className = 'check-row';
      var input = document.createElement('input'); input.type = 'checkbox'; input.dataset.epgSource = source.id; input.checked = selectedIds.indexOf(source.id) >= 0;
      input.addEventListener('change', function () { editorSourceIds = Array.prototype.map.call(container.querySelectorAll('[data-epg-source]:checked'), function (entry) { return entry.dataset.epgSource; }); });
      var text = document.createElement('span'); text.textContent = source.name || source.url;
      label.appendChild(input); label.appendChild(text); container.appendChild(label);
    });
  }
  function saveEditor() {
    var name = document.getElementById('playlist-editor-name').value.trim(), url = document.getElementById('playlist-editor-url').value.trim();
    if (!name || !url) { document.getElementById('playlist-editor-name').focus(); return; }
    var previous = editorIndex < 0 ? {} : draft[editorIndex];
    var useAllEpg = document.getElementById('playlist-editor-all-epg').checked;
    var selectedEpgIds = Array.prototype.map.call(document.querySelectorAll('#playlist-editor-epg-sources [data-epg-source]:checked'), function (input) { return input.dataset.epgSource; }); editorSourceIds = selectedEpgIds;
    var archiveType = document.getElementById('playlist-editor-archive').value, archiveDays = Number(document.getElementById('playlist-editor-archive-days').value) || 0;
    if (archiveType === 'flussonic' && !archiveDays) archiveDays = 6;
    var item = { id:previous.id || id(), name:name, url:url, type:document.getElementById('playlist-editor-type').value, refresh:document.getElementById('playlist-editor-refresh').value, archiveType:archiveType, archiveDays:archiveDays, loadEpg:document.getElementById('playlist-editor-load-epg').checked, allEpg:useAllEpg, epgSourceIds:selectedEpgIds, epgUrl:previous.epgUrl || '', lastUpdated:previous.lastUpdated || 0 };
    if (editorIndex < 0) { draft.push(item); editorIndex = draft.length - 1; } else draft[editorIndex] = item;
    if (document.getElementById('playlist-editor-active').checked || !activeId) activeId = item.id;
    closeEditor();
  }
  function removeEditorItem() { if (editorIndex < 0) return; var removed = draft.splice(editorIndex, 1)[0]; if (activeId === removed.id) activeId = draft[0] ? draft[0].id : ''; closeEditor(); }
  function save() {
    localStorage.setItem(KEY, JSON.stringify(draft)); localStorage.setItem(ACTIVE_KEY, activeId);
    var active = draft.find(function (item) { return item.id === activeId; });
    localStorage.setItem('teledenizio.playlistUrl', active ? active.url : ''); localStorage.setItem('teledenizio.refresh', active ? active.refresh : 'manual');
    return active || null;
  }
  function init() {
    list = document.getElementById('settings-playlist-list');
    document.getElementById('add-playlist').addEventListener('click', function () { editorIndex = -1; showEditor(null); });
    document.getElementById('close-playlist-editor').addEventListener('click', closeEditor);
    document.getElementById('save-playlist-editor').addEventListener('click', saveEditor);
    document.getElementById('delete-playlist-editor').addEventListener('click', removeEditorItem);
    document.getElementById('playlist-editor-all-epg').addEventListener('change', function () { renderEpgAssignments(editorSourceIds); });
    begin();
  }
  root.TeledenizioPlaylistSettings = { init:init, begin:begin, render:render, save:save, addIfMissing:addIfMissing, getDraft:function () { return draft; }, getActive:function () { return draft.find(function (item) { return item.id === activeId; }) || null; }, getActiveId:function () { return activeId; }, setActive:function (value) { activeId=value; render(); } };
})(window);
