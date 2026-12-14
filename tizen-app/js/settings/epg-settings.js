(function (root) {
  'use strict';
  var manager = root.TeledenizioEPG, draft = [], editorIndex = -1;
  function tr(key) { return root.teledenizioTranslate ? root.teledenizioTranslate(key) : key; }
  function begin() { draft = JSON.parse(JSON.stringify(manager.readSources())); render(); }
  function syncStatus() {
    var latest = manager.readSources();
    draft.forEach(function (source) {
      var saved = latest.filter(function (candidate) { return candidate.id === source.id; })[0];
      if (saved) { source.lastUpdated = saved.lastUpdated || source.lastUpdated || 0; source.lastError = saved.lastError || ''; source.lastSizeBytes = Number(saved.lastSizeBytes) || 0; source.xmltvChannelCount = Number(saved.xmltvChannelCount) || 0; source.xmltvProgrammeRecords = Number(saved.xmltvProgrammeRecords) || 0; source.storedProgrammeCount = Number(saved.storedProgrammeCount) || 0; source.programmeLimitDropped = Number(saved.programmeLimitDropped) || 0; source.irrelevantProgrammeCount = Number(saved.irrelevantProgrammeCount) || 0; source.outsideWindowProgrammeCount = Number(saved.outsideWindowProgrammeCount) || 0; source.invalidProgrammeCount = Number(saved.invalidProgrammeCount) || 0; }
    });
    render();
  }
  function formatBytes(bytes) {
    bytes = Math.max(0, Number(bytes) || 0);
    if (bytes >= 1000000) return (bytes / 1000000).toFixed(1) + ' MB';
    if (bytes >= 1000) return (bytes / 1000).toFixed(1) + ' KB';
    return bytes + ' B';
  }
  function renderMatchSummary() {
    var target = document.getElementById('epg-match-summary'), stats = null;
    try { stats = JSON.parse(localStorage.getItem('teledenizio.epgMatchStats') || 'null'); } catch (_) {}
    var active = root.TeledenizioPlaylistSettings && root.TeledenizioPlaylistSettings.getActive(), activeId = active && active.id || 'default';
    if (stats && stats.playlistId && stats.playlistId !== activeId) stats = null;
    if (!stats || !stats.updatedAt) { target.textContent = tr('epgNoMatchStats'); return; }
    var date = new Date(stats.updatedAt).toLocaleString();
    var examples = Array.isArray(stats.unmatchedSample) && stats.unmatchedSample.length ? ' · ' + tr('epgUnmatchedSample') + ': ' + stats.unmatchedSample.slice(0, 8).join(', ') : '';
    target.textContent = tr('epgLastMatch') + ': ' + date + ' · ' + tr('matchCount') + Number(stats.matched || 0) + tr('of') + Number(stats.available || 0) + examples;
  }
  function render() {
    var list = document.getElementById('epg-source-list');
    list.innerHTML = '';
    renderMatchSummary();
    var active = draft.filter(function (source) { return source.enabled !== false; }).length;
    document.getElementById('epg-active-count').textContent = active + ' / 2';
    if (!draft.length) { var empty = document.createElement('p'); empty.className = 'empty-playlists'; empty.textContent = tr('epgListEmpty'); list.appendChild(empty); return; }
    draft.forEach(function (source, index) {
      var row = document.createElement('button'); row.type = 'button'; row.className = 'epg-entry-card'; row.dataset.epgIndex = index;
      var name = document.createElement('strong'); name.textContent = source.name || tr('untitledEpg');
      var url = document.createElement('span'); url.className = 'epg-entry-url'; url.textContent = source.url || tr('xmltvUrl');
      var updated = document.createElement('small'); updated.textContent = source.lastUpdated ? tr('updated') + new Date(source.lastUpdated).toLocaleString() : tr('notUpdatedYet');
      var arrow = document.createElement('span'); arrow.className = 'playlist-edit-arrow'; arrow.textContent = '›';
      var details = document.createElement('span'); details.className = 'epg-entry-details'; details.appendChild(name); details.appendChild(url); details.appendChild(updated);
      if (source.lastUpdated) {
        var size = document.createElement('small'); size.textContent = source.lastSizeBytes ? tr('epgFileSize') + ': ' + formatBytes(source.lastSizeBytes) + ' · ' + tr('epgDecompressedXml') : tr('epgSizeNotRecorded'); details.appendChild(size);
        if (source.lastSizeBytes) { var counts = document.createElement('small'); counts.textContent = tr('epgSourceStats').replace('{channels}', source.xmltvChannelCount || 0).replace('{records}', source.xmltvProgrammeRecords || 0).replace('{stored}', source.storedProgrammeCount || 0).replace('{irrelevant}', source.irrelevantProgrammeCount || 0).replace('{outside}', source.outsideWindowProgrammeCount || 0).replace('{invalid}', source.invalidProgrammeCount || 0).replace('{dropped}', source.programmeLimitDropped || 0); details.appendChild(counts); }
      }
      if (source.lastError) { var lastError = document.createElement('small'); lastError.className = 'epg-entry-error'; lastError.textContent = tr('lastError') + source.lastError; details.appendChild(lastError); }
      row.appendChild(details); row.appendChild(arrow); row.addEventListener('click', function () { showEditor(index); });
      list.appendChild(row);
    });
  }
  function showEditor(index) {
    editorIndex = typeof index === 'number' ? index : -1;
    var source = editorIndex >= 0 ? draft[editorIndex] : { name:'', url:'', enabled:true, updateFrequency:'startup', timeOffset:0, timeOffsetEnabled:false, dstOffset:0 };
    document.getElementById('epg-editor-title').textContent = editorIndex < 0 ? tr('addEpgSourceTitle') : tr('editEpgSourceTitle');
    document.getElementById('epg-editor-name').value = source.name || '';
    document.getElementById('epg-editor-url').value = source.url || '';
    document.getElementById('epg-editor-enabled').checked = source.enabled !== false;
    document.getElementById('epg-editor-error').classList.add('hidden');
    document.getElementById('epg-editor-frequency').value = source.updateFrequency || 'startup';
    document.getElementById('epg-editor-offset').value = String(source.timeOffset || 0);
    document.getElementById('epg-editor-offset-enabled').checked = source.timeOffsetEnabled === undefined ? Number(source.timeOffset || 0) !== 0 : source.timeOffsetEnabled === true;
    document.getElementById('epg-editor-dst-offset').value = String(Number(source.dstOffset) || 0);
    document.getElementById('delete-epg-editor').classList.toggle('hidden', editorIndex < 0);
    document.getElementById('epg-editor-modal').classList.remove('hidden');
    document.getElementById('epg-editor-name').focus();
  }
  function closeEditor() {
    document.getElementById('epg-editor-modal').classList.add('hidden'); render();
    var target = document.querySelector('#epg-source-list .epg-entry-card') || document.getElementById('add-epg-source');
    if (target) target.focus();
  }
  function saveEditor() {
    var name = document.getElementById('epg-editor-name').value.trim(), url = document.getElementById('epg-editor-url').value.trim();
    if (!name || !/^https?:\/\//i.test(url)) { var error = document.getElementById('epg-editor-error'); error.textContent = !name ? tr('epgNameRequired') : tr('epgUrlRequired'); error.classList.remove('hidden'); (name ? document.getElementById('epg-editor-url') : document.getElementById('epg-editor-name')).focus(); return; }
    var old = editorIndex >= 0 ? draft[editorIndex] : {};
    var enable = document.getElementById('epg-editor-enabled').checked, activeCount = draft.filter(function (source, index) { return index !== editorIndex && source.enabled !== false; }).length;
    if (enable && activeCount >= 2) { var limitError = document.getElementById('epg-editor-error'); limitError.textContent = tr('epgMaxActiveWarning'); limitError.classList.remove('hidden'); document.getElementById('epg-editor-enabled').focus(); return; }
    var item = { id:old.id || 'epg-' + Date.now(), name:name, url:url, enabled:enable, updateFrequency:document.getElementById('epg-editor-frequency').value, timeOffset:Number(document.getElementById('epg-editor-offset').value) || 0, timeOffsetEnabled:document.getElementById('epg-editor-offset-enabled').checked, dstOffset:Number(document.getElementById('epg-editor-dst-offset').value) || 0, lastUpdated:old.lastUpdated || 0, lastError:old.lastError || '', playlist:!!old.playlist };
    if (editorIndex >= 0) draft[editorIndex] = item; else draft.push(item);
    closeEditor();
  }
  function deleteEditor() { if (editorIndex < 0) return; draft.splice(editorIndex, 1); closeEditor(); }
  function addKnownSource(name, url) {
    var saved = manager.readSources(), canonical = function (value) { return String(value || '').trim().replace(/\/$/, ''); };
    if (saved.some(function (source) { return canonical(source.url) === canonical(url); })) { draft = JSON.parse(JSON.stringify(saved)); render(); return 'duplicate'; }
    if (saved.filter(function (source) { return source.enabled !== false && source.url; }).length >= 2) return 'limit';
    saved.push({ id:'epg-' + Date.now(), name:name, url:url, enabled:true, updateFrequency:'startup', timeOffset:0, timeOffsetEnabled:false, dstOffset:0, lastUpdated:0 });
    manager.writeSources(saved); draft = JSON.parse(JSON.stringify(saved)); render(); return 'added';
  }
  function init() {
    document.getElementById('add-epg-source').addEventListener('click', function () { showEditor(-1); });
    document.getElementById('close-epg-editor').addEventListener('click', closeEditor);
    document.getElementById('save-epg-editor').addEventListener('click', saveEditor);
    document.getElementById('delete-epg-editor').addEventListener('click', deleteEditor);
    begin();
  }
  root.TeledenizioEPGSettings = { init:init, begin:begin, render:render, syncStatus:syncStatus, addKnownSource:addKnownSource, readDraft:function () { return draft; }, selectedIds:function () { return draft.filter(function (source) { return source.enabled !== false && source.url; }).map(function (source) { return source.id; }); }, save:function () { manager.writeSources(draft); return draft; }, getDraft:function () { return draft; }, editorOpen:function () { return !document.getElementById('epg-editor-modal').classList.contains('hidden'); }, closeEditor:closeEditor };
})(window);
