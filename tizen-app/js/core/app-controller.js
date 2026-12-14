(function () {
  'use strict';

  function configuredPlaylistUrl() {
    try { var items = JSON.parse(localStorage.getItem('teledenizio.playlists') || '[]'), activeId = localStorage.getItem('teledenizio.activePlaylistId'), active = items.filter(function (item) { return item.id === activeId; })[0]; if (active && active.url) return active.url; } catch (_) {}
    return localStorage.getItem('teledenizio.playlistUrl') || '';
  }
  var firstLaunch = localStorage.getItem('teledenizio.initialized') !== 'true';
  var resetCompleted = false;
  try { resetCompleted = sessionStorage.getItem('teledenizio.resetCompleted') === 'true'; if (resetCompleted) sessionStorage.removeItem('teledenizio.resetCompleted'); } catch (_) {}
  var initialChannels = loadSavedChannels(), startupPending = !initialChannels && !!configuredPlaylistUrl();
  var channels = initialChannels || [];
  if (startupPending) window.TeledenizioStartupScreen.show(); else window.TeledenizioStartupScreen.hide();
  var state = { group:'recent', index:0, filtered:channels.slice(), screen:'groups', programmeIndex:0 };
  var settingsDraft = {};
  var lastSettingsPane = 'playlists', settingsPaneFocus = Object.create(null);
  var currentChannel = null;
  var suppressChannelPreview = false;
  var guideChannel = null;
  var guideSettleTimer = null;
  var activeProgramme = null;
  var archivePlayback = null;
  var guideEntries = [];
  var globalSearchScope = 'all';
  var globalSearchIndex = null;
  var favoriteScope = '';
  var favoriteChannels = Object.create(null);
  var hiddenGroupScope = '';
  var hiddenGroups = Object.create(null);
  var hiddenGroupsDraft = null;
  var hiddenGroupsDraftScope = '';
  var groupVisibilityExpanded = Object.create(null);
  var groupVisibilityQuery = '';
  var recentScope = '';
  var recentChannels = [];
  var recentFilter = Object.create(null);
  var favoriteDraft = null;
  var favoriteDraftGroup = null;
  var favoriteDraftIndex = 0;
  var controlsHideTimer = null;
  var selectedDiagnosticId = '';
  var seekHoldDelay = null, seekHoldTimer = null;
  var seekFeedbackTimer = null, seekFeedbackHideTimer = null;
  var LANG = window.TELEDENIZIO_LANG_PACKS || {};
  function tr(key) { var lang = localStorage.getItem('teledenizio.lang') || 'en'; return (LANG[lang] || LANG.en)[key] || LANG.en[key] || key; }
  window.TeledenizioTranslate = tr;
  window.TeledenizioRemoteControls.initializeInputs(document);
  window.teledenizioTranslate = tr;
  function applyLanguage(lang) {
    if (!LANG[lang]) lang = 'en'; localStorage.setItem('teledenizio.lang', lang); document.documentElement.lang = lang;
    document.getElementById('groups-title').textContent = tr('groups'); document.getElementById('live-label').textContent = tr('live'); document.getElementById('now-label').textContent = tr('now'); document.getElementById('settings-button').setAttribute('aria-label', tr('settings')); document.getElementById('settings-button').title = tr('settings'); document.getElementById('global-search-button').setAttribute('aria-label', tr('searchTitle')); document.getElementById('global-search-button').title = tr('searchTitle'); document.getElementById('close-global-search').setAttribute('aria-label', tr('searchClose')); document.getElementById('favorites-mode-toggle').setAttribute('aria-label', tr('fav')); document.getElementById('favorites-mode-toggle').title = tr('fav'); document.getElementById('global-search-input').placeholder = tr('searchPrompt'); document.getElementById('program-info').setAttribute('aria-label', tr('programDescriptionRegion'));
    document.getElementById('video-shell').setAttribute('aria-label', tr('videoPlayer')); document.getElementById('video-transport').setAttribute('aria-label', tr('videoControls')); document.getElementById('video-exit-fullscreen').setAttribute('aria-label', tr('exitFullscreen')); document.getElementById('seek-feedback').setAttribute('aria-label', tr('seekPosition')); updateSeekButtonLabels(); updatePlayPauseButton();
    var navLabels = ['playlists','manageGroupsTitle','parentalControl','guide','playback','advanced','appearance','mediaLibrary','language','diagnostics']; document.querySelectorAll('.settings-nav-item').forEach(function (item, i) { if (item.childNodes[0]) item.childNodes[0].nodeValue = ' ' + tr(navLabels[i]) + ' '; }); document.getElementById('save-settings').textContent = tr('save'); document.getElementById('cancel-settings').textContent = tr('cancel');
    var fieldLabels = { 'settings-language-choice':'interfaceLanguage', 'settings-player':'player', 'settings-font':'font' }; Object.keys(fieldLabels).forEach(function (id) { var label = document.querySelector('label[for="' + id + '"]'); if (label) label.textContent = tr(fieldLabels[id]); });
    document.getElementById('choice-title').textContent = tr('selectValue');
    document.querySelectorAll('[data-i18n]').forEach(function (element) { element.textContent = tr(element.dataset.i18n); });
    document.querySelectorAll('[data-i18n-placeholder]').forEach(function (element) { element.placeholder = tr(element.dataset.i18nPlaceholder); });
    document.querySelectorAll('[data-i18n-aria-label]').forEach(function (element) { element.setAttribute('aria-label', tr(element.dataset.i18nAriaLabel)); });
    document.getElementById('add-playlist').setAttribute('aria-label', tr('addPlaylist'));
    document.getElementById('add-epg-source').setAttribute('aria-label', tr('addEpgSource'));
    if (window.TeledenizioMediaLibrary) window.TeledenizioMediaLibrary.updateStatus();
    document.querySelectorAll('#playlist-editor-type option,#playlist-editor-refresh option,#playlist-editor-archive option,#playlist-editor-archive-days option').forEach(function (option) { if (option.dataset.i18n) option.textContent = tr(option.dataset.i18n); });
    document.querySelectorAll('#settings-buffer option').forEach(function (option) { if (option.dataset.i18n) option.textContent = tr(option.dataset.i18n); });
    document.querySelectorAll('#settings-seek-step option,#settings-controls-hide option,#parental-expiry option').forEach(function (option) { if (option.dataset.i18n) option.textContent = tr(option.dataset.i18n); });
    document.querySelectorAll('#settings-quality option').forEach(function (option) { if (option.dataset.i18n) option.textContent = tr(option.dataset.i18n); });
    document.getElementById('audio-track-button').setAttribute('aria-label', tr('audioTrack'));
    document.getElementById('buffer-choice-list').setAttribute('aria-label', tr('networkBuffer'));
    var allButton = document.querySelector('#group-list [data-group="all"]'); if (allButton && allButton.firstChild) allButton.firstChild.nodeValue = tr('all') + ' ';
    var favoritesButton = document.querySelector('#group-list [data-group="favorites"]'); if (favoritesButton && favoritesButton.firstChild) favoritesButton.firstChild.nodeValue = '★ ' + tr('fav') + ' ';
    var recentButton = document.querySelector('#group-list [data-group="recent"]'); if (recentButton && recentButton.firstChild) recentButton.firstChild.nodeValue = tr('recentlyViewed') + ' ';
    if (state.group === 'favorites' || state.group === 'recent' || state.group === 'all') document.getElementById('group-title').textContent = state.group === 'favorites' ? tr('fav') : (state.group === 'recent' ? tr('recentlyViewed') : tr('all'));
    document.getElementById('hint-move').innerHTML = '<b>↑ ↓</b> ' + tr('select'); document.getElementById('hint-open').innerHTML = '<b>OK</b> ' + tr(favoriteDraft ? 'toggleFavorite' : 'open'); document.getElementById('hint-groups').innerHTML = '<b>← →</b> ' + tr('group'); document.getElementById('hint-settings').innerHTML = '<b>↑</b> ' + tr('top'); document.getElementById('hint-back').innerHTML = favoriteDraft ? '<b>BACK</b> ' + tr('save') : '<b>BACK</b> ' + tr('exit');
    renderGroups();
    if (guideChannel || currentChannel) renderProgramInfo(guideChannel || currentChannel);
    renderAudioTrackButton();
  }
  var manager = new PlayerManager(document.getElementById('html5-video'), document.getElementById('avplay-surface'));
  window.TeledenizioMediaLibrary.setPlayerManager(manager);
  var list = document.getElementById('channel-list');

  function refreshFavoriteScope() {
    var activeId = localStorage.getItem('teledenizio.activePlaylistId') || 'default';
    if (activeId !== favoriteScope) { favoriteScope = activeId; try { favoriteChannels = JSON.parse(localStorage.getItem('teledenizio.favorites.' + favoriteScope) || '{}') || {}; } catch (_) { favoriteChannels = {}; } }
    if (activeId !== recentScope) { recentScope = activeId; try { var savedRecent = JSON.parse(localStorage.getItem('teledenizio.recent.' + recentScope) || '[]'); recentChannels = Array.isArray(savedRecent) ? savedRecent.filter(function (id, index, list) { return typeof id === 'string' && list.indexOf(id) === index; }) : []; } catch (_) { recentChannels = []; } }
  }
  function favoriteKey(channel) {
    var name = (channel.name || '').trim().toLowerCase(), group = (channel.group || '').trim().toLowerCase();
    return channel.tvgId ? 'id:' + channel.tvgId.trim().toLowerCase() + '|name:' + name + '|group:' + group : 'name:' + name + '|group:' + group;
  }
  function migrateFavoriteKeys() {
    var groups = Object.create(null), changed = false;
    channels.forEach(function (channel) { if (channel.tvgId) { var id = channel.tvgId.trim().toLowerCase(); (groups[id] || (groups[id] = [])).push(channel); } });
    Object.keys(favoriteChannels).forEach(function (key) {
      var match = /^id:([^|]+)$/.exec(key);
      if (!match || !favoriteChannels[key]) return;
      var matches = groups[match[1]] || [];
      if (!matches.length) return;
      favoriteChannels[favoriteKey(matches[0])] = true;
      delete favoriteChannels[key];
      changed = true;
    });
    if (changed && favoriteScope) { try { localStorage.setItem('teledenizio.favorites.' + favoriteScope, JSON.stringify(favoriteChannels)); } catch (_) {} }
  }
  function lastChannelIdentity(channel) { return channelIdentity(channel); }
  function recentIdentity(channel) { return channelIdentity(channel); }
  function channelIdentity(channel) { return 'channel:' + (channel && channel.tvgId || '').trim().toLowerCase() + '|name:' + (channel && channel.name || '').trim().toLowerCase() + '|group:' + (channel && channel.group || '').trim().toLowerCase(); }
  function recentLimit() { return Math.max(1, Math.min(100, Number(localStorage.getItem('teledenizio.recentLimit')) || 10)); }
  function recentEnabled() { return localStorage.getItem('teledenizio.recentEnabled') !== 'false'; }
  function refreshHiddenGroupScope() {
    var activeId = localStorage.getItem('teledenizio.activePlaylistId') || 'default';
    if (activeId !== hiddenGroupScope) { hiddenGroupScope = activeId; try { hiddenGroups = JSON.parse(localStorage.getItem('teledenizio.hiddenGroups.' + hiddenGroupScope) || '{}') || {}; } catch (_) { hiddenGroups = Object.create(null); } }
  }
  function isGroupHidden(group) { refreshHiddenGroupScope(); return !!hiddenGroups[group || 'ungrouped']; }
  function isChannelHidden(channel) { return window.TeledenizioChannelVisibility && window.TeledenizioChannelVisibility.isHidden(channel); }
  function getEpgChannels() { return window.TeledenizioEPGChannelScope.visible(channels, function (channel) { return window.TeledenizioChannelVisibility.isSavedHidden(channel); }, isGroupHidden); }
  function channelVisibilityMatches(channel, query) { return [channel.name, channel.groupLabel, channel.group, channel.tvgId, channel.tvgName].join(' ').toLowerCase().indexOf(query) >= 0; }
  function focusVisibilityControl(className, dataName, value) {
    var controls = document.querySelectorAll('#group-visibility-list .' + className);
    for (var i = 0; i < controls.length; i++) if (controls[i].dataset[dataName] === value) { controls[i].focus(); return; }
  }
  function renderGroupVisibility() {
    var container = document.getElementById('group-visibility-list');
    if (!container) return;
    container.innerHTML = '';
    var groups = Object.create(null), query = groupVisibilityQuery.trim().toLowerCase(), matches = channels.filter(function (channel) { return !query || channelVisibilityMatches(channel, query); });
    matches.forEach(function (channel) { var key = channel.group || 'ungrouped'; if (!groups[key]) groups[key] = { label:channel.groupLabel || key, channels:[] }; groups[key].channels.push(channel); });
    var bulk = document.getElementById('channel-visibility-bulk'), matchCount = document.getElementById('channel-visibility-match-count'), hiddenMatches = matches.filter(isChannelHidden).length;
    if (bulk) { bulk.disabled = !query || !matches.length; bulk.textContent = tr(query && matches.length && hiddenMatches === matches.length ? 'showSearchMatches' : 'hideSearchMatches'); }
    if (matchCount) matchCount.textContent = query ? tr('channelFilterCount').replace('{count}', matches.length) : '';
    var keys = Object.keys(groups);
    if (!keys.length) { var empty = document.createElement('p'); empty.className = 'modal-message'; empty.textContent = tr('groupManagementEmpty'); container.appendChild(empty); return; }
    keys.forEach(function (key) {
      var hidden = !!(hiddenGroupsDraft || {})[key], section = document.createElement('section'), row = document.createElement('div'), toggle = document.createElement('button'), name = document.createElement('span'), status = document.createElement('span'), label = document.createElement('strong'), count = document.createElement('small'), expand = document.createElement('button');
      section.className = 'group-visibility-section'; row.className = 'group-visibility-row';
      toggle.type = 'button'; toggle.className = 'group-visibility-item group-visibility-toggle' + (hidden ? ' is-hidden' : ''); toggle.dataset.groupKey = key;
      label.textContent = groups[key].label; count.textContent = tr('channelCount').replace('{count}', groups[key].channels.length); status.className = 'group-visibility-state'; status.textContent = tr(hidden ? 'groupIsHidden' : 'groupIsVisible');
      name.className = 'group-visibility-name'; name.appendChild(label); name.appendChild(count); toggle.appendChild(name); toggle.appendChild(status);
      toggle.addEventListener('click', function () { if (!hiddenGroupsDraft) return; if (hiddenGroupsDraft[key]) delete hiddenGroupsDraft[key]; else hiddenGroupsDraft[key] = true; renderGroupVisibility(); focusVisibilityControl('group-visibility-toggle', 'groupKey', key); });
      var expanded = Object.prototype.hasOwnProperty.call(groupVisibilityExpanded, key) ? !!groupVisibilityExpanded[key] : !!query;
      expand.type = 'button'; expand.className = 'group-visibility-expand'; expand.dataset.groupExpand = key; expand.textContent = (expanded ? '⌄ ' : '› ') + tr('manageChannels').replace('{count}', groups[key].channels.length); expand.setAttribute('aria-expanded', expanded ? 'true' : 'false');
      expand.addEventListener('click', function () { groupVisibilityExpanded[key] = !expanded; renderGroupVisibility(); focusVisibilityControl('group-visibility-expand', 'groupExpand', key); });
      row.appendChild(toggle); row.appendChild(expand); section.appendChild(row);
      if (expanded) {
        var channelList = document.createElement('div'); channelList.className = 'channel-visibility-list';
        groups[key].channels.forEach(function (channel) {
          var channelKey = window.TeledenizioChannelVisibility.identity(channel), isHidden = isChannelHidden(channel), channelRow = document.createElement('button'), channelName = document.createElement('span'), channelStatus = document.createElement('span');
          channelRow.type = 'button'; channelRow.className = 'channel-visibility-item' + (isHidden ? ' is-hidden' : ''); channelRow.dataset.channelKey = channelKey;
          channelName.className = 'channel-visibility-name'; channelName.textContent = channel.name; channelStatus.className = 'group-visibility-state'; channelStatus.textContent = tr(isHidden ? 'groupIsHidden' : 'groupIsVisible');
          channelRow.appendChild(channelName); channelRow.appendChild(channelStatus);
          channelRow.addEventListener('click', function () { window.TeledenizioChannelVisibility.setHidden(channel, !isChannelHidden(channel)); renderGroupVisibility(); focusVisibilityControl('channel-visibility-item', 'channelKey', channelKey); });
          channelList.appendChild(channelRow);
        });
        section.appendChild(channelList);
      }
      container.appendChild(section);
    });
  }
  function renderParentalSettings(focusTarget) {
    window.TeledenizioParentalControl.render(document.getElementById('parental-lock-list'), channels, tr, focusTarget);
  }
  function setParentalSettingsUnlocked(unlocked) {
    document.getElementById('parental-access-gate').classList.toggle('hidden', !!unlocked);
    document.getElementById('parental-settings-content').classList.toggle('hidden', !unlocked);
    var parentalActive = !document.getElementById('settings-pane-parental').classList.contains('hidden');
    document.getElementById('save-settings').disabled = parentalActive && !unlocked;
    if (unlocked) { renderParentalSettings(); document.getElementById('parental-new-pin').focus(); }
    else if (parentalActive) { var pin = document.getElementById('parental-settings-pin'); pin.value = ''; document.getElementById('parental-settings-pin-error').textContent = ''; pin.focus(); }
  }
  function recentList() { refreshFavoriteScope(); var known = Object.create(null), legacy = Object.create(null); channels.forEach(function (channel) { known[recentIdentity(channel)] = channel; if (channel.tvgId) legacy['id:' + channel.tvgId.trim().toLowerCase()] = legacy['id:' + channel.tvgId.trim().toLowerCase()] || recentIdentity(channel); legacy['name:' + (channel.name || '').trim().toLowerCase()] = legacy['name:' + (channel.name || '').trim().toLowerCase()] || recentIdentity(channel); }); var migrated = recentChannels.map(function (identity) { return known[identity] ? identity : (legacy[identity] || ''); }).filter(function (identity, index, list) { return identity && list.indexOf(identity) === index; }); if (migrated.join('\n') !== recentChannels.join('\n')) { recentChannels = migrated; try { localStorage.setItem('teledenizio.recent.' + recentScope, JSON.stringify(recentChannels)); } catch (_) {} } return recentChannels.filter(function (identity) { return !!known[identity]; }).slice(0, recentLimit()).map(function (identity) { return known[identity]; }); }
  function selectRecentView() {
    state.group = recentEnabled() ? 'recent' : 'all';
    state.index = 0;
    if (state.group === 'recent') {
      var saved = null;
      try { saved = JSON.parse(localStorage.getItem(lastChannelStorageKey()) || 'null'); } catch (_) {}
      var list = recentList(), index = saved && saved.identity ? list.findIndex(function (channel) { return lastChannelIdentity(channel) === saved.identity; }) : -1;
      if (index >= 0) state.index = index;
    }
    document.getElementById('group-title').textContent = state.group === 'recent' ? tr('recentlyViewed') : tr('all');
    render();
  }
  function selectRecentIfIdle() { if (manager.currentUrl && currentChannel) return; currentChannel = null; selectRecentView(); }
  function addRecentlyViewed(channel) { refreshFavoriteScope(); var identity = recentIdentity(channel); recentChannels = [identity].concat(recentChannels.filter(function (item) { return item !== identity; })).slice(0, recentLimit()); try { localStorage.setItem('teledenizio.recent.' + recentScope, JSON.stringify(recentChannels)); } catch (error) { logError(tr('recentlyViewed'), error); } renderGroups(); }
  function lastChannelStorageKey() { return 'teledenizio.lastChannel.' + (localStorage.getItem('teledenizio.activePlaylistId') || 'default'); }
  function lastArchiveStorageKey() { return 'teledenizio.lastArchive.' + (localStorage.getItem('teledenizio.activePlaylistId') || 'default'); }
  function saveArchiveProgress() {
    if (!archivePlayback || manager.getContentKind() !== 'archive') return;
    var timeline = manager.getTimeline(), position = Number(timeline.position) - (Number(timeline.start) || 0);
    if (!isFinite(position) || position < 0) return;
    archivePlayback.position = position;
    archivePlayback.savedAt = Date.now();
    try { localStorage.setItem(lastArchiveStorageKey(), JSON.stringify(archivePlayback)); } catch (_) {}
  }
  function isFavorite(channel) { refreshFavoriteScope(); return !!(favoriteDraft || favoriteChannels)[favoriteKey(channel)]; }
  function toggleFavorite(channel) {
    refreshFavoriteScope();
    var target = favoriteDraft || favoriteChannels, key = favoriteKey(channel), added = !target[key];
    if (added) target[key] = true; else delete target[key];
    if (!favoriteDraft) localStorage.setItem('teledenizio.favorites.' + favoriteScope, JSON.stringify(favoriteChannels));
    if (favoriteDraft) {
      var row = list.querySelector('[data-index="' + state.index + '"]'), star = row && row.querySelector('.favorite-star');
      if (star) { star.classList.toggle('active', added); star.textContent = added ? '★' : '☆'; star.setAttribute('aria-label', tr(added ? 'favorite' : 'notFavorite')); }
      updateFavoriteCount();
    }
    else showToast(tr(added ? 'favoriteAdded' : 'favoriteRemoved') + ': ' + channel.name);
  }
  function startFavoriteMode() {
    if (favoriteDraft) return;
    refreshFavoriteScope(); favoriteDraft = JSON.parse(JSON.stringify(favoriteChannels));
    favoriteDraftGroup = state.group; favoriteDraftIndex = state.index;
    document.getElementById('favorites-mode-toggle').classList.add('active'); document.getElementById('favorites-mode-toggle').textContent = '★'; document.getElementById('favorites-mode-toggle').setAttribute('aria-pressed', 'true');
    render(); var row = list.querySelector('[data-index="' + state.index + '"]'); if (row) row.focus(); applyLanguage(localStorage.getItem('teledenizio.lang') || 'en');
  }
  function finishFavoriteMode() {
    if (!favoriteDraft) return;
    favoriteChannels = favoriteDraft; favoriteDraft = null;
    localStorage.setItem('teledenizio.favorites.' + favoriteScope, JSON.stringify(favoriteChannels));
    var previousGroup = favoriteDraftGroup, previousIndex = favoriteDraftIndex; favoriteDraftGroup = null;
    document.getElementById('favorites-mode-toggle').classList.remove('active'); document.getElementById('favorites-mode-toggle').textContent = '☆'; document.getElementById('favorites-mode-toggle').setAttribute('aria-pressed', 'false');
    state.group = previousGroup || 'all'; state.index = previousIndex;
    if (state.group === 'favorites' || (state.group !== 'all' && state.group !== 'recent' && !channels.some(function (channel) { return channel.group === state.group && !isGroupHidden(state.group); }))) { state.group = 'all'; state.index = 0; }
    document.getElementById('group-title').textContent = state.group === 'all' ? tr('all') : state.group === 'favorites' ? tr('fav') : state.group === 'recent' ? tr('recentlyViewed') : ((channels.filter(function (channel) { return channel.group === state.group; })[0] || {}).groupLabel || state.group);
    render(); updateFavoriteCount(); showToast(tr('favoritesSaved'));
    var selected = list.querySelector('[data-index="' + state.index + '"]'); if (selected) selected.focus();
    applyLanguage(localStorage.getItem('teledenizio.lang') || 'en');
  }
  function updateFavoriteCount() {
    var button = document.querySelector('#group-list [data-group="favorites"] span');
    if (button) button.textContent = channels.filter(function (channel) { return !isChannelHidden(channel) && !isGroupHidden(channel.group) && isFavorite(channel); }).length;
  }
  function channelMatchesGroup(channel) { return !isChannelHidden(channel) && !isGroupHidden(channel.group) && (state.group === 'favorites' ? isFavorite(channel) : (state.group === 'recent' ? !!recentFilter[recentIdentity(channel)] : (state.group === 'all' || channel.group === state.group))); }

  function render() {
    refreshHiddenGroupScope();
    if (state.group !== 'all' && state.group !== 'favorites' && state.group !== 'recent' && isGroupHidden(state.group)) { state.group = 'all'; document.getElementById('group-title').textContent = tr('all'); }
    recentFilter = Object.create(null); recentList().forEach(function (channel) { recentFilter[recentIdentity(channel)] = true; });
    renderGroups();
    state.filtered = state.group === 'recent'
      ? recentList().filter(function (channel) { return !isChannelHidden(channel) && !isGroupHidden(channel.group); })
      : channels.filter(channelMatchesGroup);
    if (state.index >= state.filtered.length) state.index = Math.max(0, state.filtered.length - 1);
    renderChannelWindow();
  }

  function renderWithoutPreview() {
    suppressChannelPreview = true;
    try { render(); } finally { suppressChannelPreview = false; }
  }

  function renderChannelWindow() {
    list.innerHTML = '';
    if (!state.filtered.length) { var empty = document.createElement('p'); empty.className = 'empty-channel-list'; empty.textContent = tr('emptyChannelList'); list.appendChild(empty); return; }
    var windowSize = 40, start = Math.max(0, Math.min(state.index - 8, state.filtered.length - windowSize)), end = Math.min(state.filtered.length, start + windowSize);
    for (var i = start; i < end; i++) {
      var channel = state.filtered[i];
      var button = document.createElement('button');
      button.className = 'channel' + (currentChannel && favoriteKey(currentChannel) === favoriteKey(channel) ? ' is-playing' : ''); button._channel = channel; button.dataset.index = i;
      button.tabIndex = -1;
      var logo = document.createElement('span'); logo.className = 'channel-logo'; logo.textContent = channel.name.charAt(0);
      var channelName = document.createElement('span'); channelName.className = 'channel-name'; channelName.textContent = channel.name;
      button.appendChild(logo); button.appendChild(channelName);
      if (favoriteDraft) {
        var star = document.createElement('span'); star.className = 'favorite-star' + (isFavorite(channel) ? ' active' : ''); star.textContent = isFavorite(channel) ? '★' : '☆'; star.setAttribute('aria-label', tr(isFavorite(channel) ? 'favorite' : 'notFavorite')); button.appendChild(star);
      } else if (channel.archiveAvailable || archiveDaysFor(channel) > 0) {
        var archive = document.createElement('span'); archive.className = 'archive-indicator'; archive.textContent = '◷'; archive.setAttribute('aria-label', tr('archiveAvailable')); archive.title = tr('archiveAvailable'); button.appendChild(archive);
      }
      button.addEventListener('click', function () { state.index = Number(this.dataset.index); if (favoriteDraft) toggleFavorite(this._channel); else { selectChannel(this._channel); updatePlayingHighlight(); } });
      button.addEventListener('focus', function () { state.index = Number(this.dataset.index); if (!favoriteDraft && !suppressChannelPreview) previewChannel(this._channel); });
      list.appendChild(button);
    }
    list.scrollTop = 0;
    var focused = list.querySelector('[data-index="' + state.index + '"]');
    if (focused) focused.focus();
  }

  function updatePlayingHighlight() {
    list.querySelectorAll('.channel').forEach(function (button) { button.classList.toggle('is-playing', !!currentChannel && favoriteKey(currentChannel) === favoriteKey(button._channel)); });
  }

  function moveChannelSelection(delta) {
    if (!state.filtered.length) return;
    state.index = Math.max(0, Math.min(state.filtered.length - 1, state.index + delta));
    var visible = list.querySelector('[data-index="' + state.index + '"]');
    if (visible) visible.focus(); else renderChannelWindow();
  }

  function renderGroups() {
    var container = document.getElementById('group-list');
    if (!container) return;
    refreshFavoriteScope(); refreshHiddenGroupScope();
    var totals = {}, labels = {}, favoriteCount = channels.filter(function (channel) { return !isChannelHidden(channel) && !isGroupHidden(channel.group) && isFavorite(channel); }).length, recents = recentList().filter(function (channel) { return !isChannelHidden(channel) && !isGroupHidden(channel.group); }), visibleCount = 0;
    channels.forEach(function (channel) { if (isChannelHidden(channel)) return; var key = channel.group || 'ungrouped'; totals[key] = (totals[key] || 0) + 1; labels[key] = channel.groupLabel || (key === 'ungrouped' ? tr('ungrouped') : key); if (!isGroupHidden(key)) visibleCount++; });
    labels.all = tr('all'); labels.favorites = tr('fav'); labels.recent = tr('recentlyViewed');
    container.innerHTML = '';
    var favorites = document.createElement('button'); favorites.className = 'group' + (state.group === 'favorites' ? ' active' : ''); favorites.dataset.group = 'favorites'; favorites.innerHTML = '★ ' + tr('fav') + ' <span>' + favoriteCount + '</span>'; container.appendChild(favorites);
    if (recentEnabled()) { var recent = document.createElement('button'); recent.className = 'group' + (state.group === 'recent' ? ' active' : ''); recent.dataset.group = 'recent'; recent.innerHTML = tr('recentlyViewed') + ' <span>' + recents.length + '</span>'; container.appendChild(recent); }
    var all = document.createElement('button'); all.className = 'group' + (state.group === 'all' ? ' active' : ''); all.dataset.group = 'all'; all.innerHTML = tr('all') + ' <span>' + visibleCount + '</span>'; container.appendChild(all);
    Object.keys(totals).forEach(function (key) {
      if (isGroupHidden(key)) return;
      var button = document.createElement('button'); button.className = 'group' + (state.group === key ? ' active' : ''); button.dataset.group = key;
      var label = document.createElement('span'); label.className = 'group-name'; label.textContent = labels[key];
      var count = document.createElement('span'); count.className = 'group-count'; count.textContent = totals[key];
      button.textContent = ''; button.appendChild(label); button.appendChild(count);
      container.appendChild(button);
    });
    container.querySelectorAll('.group').forEach(function (button) { button.addEventListener('click', function () { activateGroup(button.dataset.group, labels[button.dataset.group] || button.dataset.group); }); });
  }

  function activateGroup(group, label) {
    function enter() { state.group = group; state.index = 0; window.TeledenizioViewState.enterChannels(state, document.querySelector('.workspace')); document.getElementById('group-title').textContent = label || group; render(); focusFirstChannel(); setTimeout(function () { manager.updateDisplayRect(); }, 0); }
    if (group !== 'all' && group !== 'favorites' && group !== 'recent' && window.TeledenizioParentalControl.isGroupLocked(group, label) && !window.TeledenizioParentalControl.isAuthorized()) {
      window.TeledenizioParentalControl.requestPin(tr('parentalUnlockPrompt'), function (ok) { if (ok) enter(); });
      return;
    }
    enter();
  }

  function loadSavedChannels() {
    try { var activeId = localStorage.getItem('teledenizio.activePlaylistId'), scoped = activeId ? JSON.parse(localStorage.getItem('teledenizio.channels.' + activeId) || 'null') : null; if (Array.isArray(scoped) && scoped.length) return scoped; var saved = JSON.parse(localStorage.getItem('teledenizio.channels') || 'null'); return Array.isArray(saved) && saved.length ? saved : null; } catch (_) { return null; }
  }

  function showPlaylistResult(title, message) {
    document.getElementById('playlist-result-title').textContent = title;
    document.getElementById('playlist-result-summary').textContent = message;
    document.getElementById('playlist-save-modal').classList.remove('hidden');
    document.getElementById('close-playlist-result').focus();
  }
  var toastTimer = null;
  function showToast(message) {
    var toast = document.getElementById('toast-notice');
    toast.textContent = message; toast.classList.add('visible');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toast.classList.remove('visible'); }, 4200);
  }
  function logError(component, error, details) { if (window.TeledenizioDiagnostics) window.TeledenizioDiagnostics.error(localizedDiagnosticComponent(component), error, details || (error && error.stack) || ''); }
  function localizedDiagnosticComponent(component) {
    var labels = { 'Плейлист':'diagPlaylist', 'Сброс данных':'diagDataReset', 'Кэш телепрограммы':'diagGuideCache', 'Скрытые группы':'diagHiddenGroups', 'EPG при запуске':'diagStartupEpg', 'EPG':'diagEpg', 'Кэш EPG':'diagEpgCache', 'Возобновление архива':'diagArchiveResume', 'Возврат к прямому эфиру':'diagReturnLive', 'Переподключение':'diagReconnect' };
    return labels[component] ? tr(labels[component]) : component;
  }
  function updateEpgProgressUI() {
    var progress = window.TeledenizioEPG.getProgress(), button = document.getElementById('refresh-epg'), panel = document.getElementById('epg-progress');
    if (!button || !panel) return;
    button.disabled = !!progress.active;
    button.textContent = progress.active ? (progress.total > 0 ? tr('epgProgressPercent').replace('{percent}', progress.percent) : tr('epgProgressBusy')) : tr('refreshEpg');
    panel.classList.toggle('hidden', !progress.active);
    if (!progress.active) return;
    var phaseKey = progress.phase === 'parse' ? 'epgProgressParsing' : progress.phase === 'match' ? 'epgProgressMatching' : 'epgProgressDownloading';
    var detail = tr(phaseKey);
    if (progress.sourceCount) detail += ' · ' + progress.sourceIndex + '/' + progress.sourceCount + (progress.sourceName ? ' · ' + progress.sourceName : '');
    if (progress.total > 0 && progress.phase === 'download') detail += ' · ' + (progress.loaded / 1048576).toFixed(1) + ' / ' + (progress.total / 1048576).toFixed(1) + ' MB';
    else if (progress.total === 0 && progress.phase === 'download' && progress.loaded > 0) detail += ' · ' + (progress.loaded / 1048576).toFixed(1) + ' MB';
    document.getElementById('epg-progress-text').textContent = detail;
    document.getElementById('epg-progress-percent').textContent = progress.total > 0 || progress.phase !== 'download' ? progress.percent + '%' : '…';
    var track = document.getElementById('epg-progress-track'), fill = document.getElementById('epg-progress-value');
    track.classList.toggle('indeterminate', progress.total === 0 && progress.phase === 'download');
    track.setAttribute('aria-valuenow', String(progress.percent)); fill.style.width = progress.percent + '%';
  }
  var hadActiveEpgProgress = false;
  function pollEpgProgress() { var active = window.TeledenizioEPG.getProgress().active; if (active || hadActiveEpgProgress) updateEpgProgressUI(); hadActiveEpgProgress = active; }
  function renderDiagnostics() {
    var module = window.TeledenizioDiagnostics, list = document.getElementById('diagnostics-list');
    if (!module || !list) return;
    var focusedId = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.diagnosticId : '', entries = module.all();
    document.getElementById('diagnostics-summary').textContent = tr('diagnosticsSummary').replace('{count}', entries.length);
    var runtimeInfo = window.TeledenizioPlatform && window.TeledenizioPlatform.getInfo();
    if (runtimeInfo) document.getElementById('runtime-diagnostics').textContent = tr('runtimeInfo').replace('{platform}', runtimeInfo.platform).replace('{msx}', runtimeInfo.msxLaunch ? tr('runtimeYes') : tr('runtimeNo')).replace('{apis}', runtimeInfo.detectedApis.join(', ') || tr('runtimeNone')).replace('{hls}', runtimeInfo.nativeHls ? tr('runtimeYes') : tr('runtimeNo')).replace('{mse}', runtimeInfo.mediaSourceExtensions ? tr('runtimeYes') : tr('runtimeNo')).replace('{hlsjs}', runtimeInfo.hlsJs ? tr('runtimeYes') : tr('runtimeNo'));
    list.innerHTML = '';
    if (!entries.length) {
      var empty = document.createElement('p'); empty.className = 'diagnostics-empty'; empty.textContent = tr('noDiagnostics'); list.appendChild(empty);
      selectedDiagnosticId = ''; document.getElementById('diagnostics-detail-title').textContent = tr('noDiagnostics'); document.getElementById('diagnostics-detail-text').textContent = ''; return;
    }
    if (!entries.some(function (entry) { return entry.id === selectedDiagnosticId; })) selectedDiagnosticId = entries[0].id;
    entries.forEach(function (entry) {
      var button = document.createElement('button'); button.className = 'diagnostic-entry' + (entry.id === selectedDiagnosticId ? ' selected' : ''); button.dataset.diagnosticId = entry.id;
      var severity = document.createElement('span'); severity.className = 'diagnostic-severity ' + entry.level; severity.textContent = entry.level === 'error' ? '×' : (entry.level === 'warning' ? '!' : 'i');
      var main = document.createElement('span'); main.className = 'diagnostic-entry-main';
      var title = document.createElement('span'); title.className = 'diagnostic-entry-title'; title.textContent = entry.message;
      var meta = document.createElement('span'); meta.className = 'diagnostic-entry-meta'; meta.textContent = entry.component + ' · ' + new Date(entry.lastAt).toLocaleString();
      var count = document.createElement('span'); count.className = 'diagnostic-count'; count.textContent = entry.count > 1 ? '×' + entry.count : '';
      main.appendChild(title); main.appendChild(meta); button.appendChild(severity); button.appendChild(main); button.appendChild(count);
      button.addEventListener('click', function () { selectedDiagnosticId = entry.id; renderDiagnostics(); }); list.appendChild(button);
    });
    var selected = entries.filter(function (entry) { return entry.id === selectedDiagnosticId; })[0];
    document.getElementById('diagnostics-detail-title').textContent = selected.component + ' · ' + selected.message;
    document.getElementById('diagnostics-detail-text').textContent = tr('diagnosticRepeated').replace('{count}', selected.count) + '\n' + tr('diagnosticFirst') + new Date(selected.firstAt).toLocaleString() + '\n' + tr('diagnosticLast') + new Date(selected.lastAt).toLocaleString() + (selected.details ? '\n\n' + selected.details : '');
    if (focusedId) { var focused = Array.prototype.slice.call(list.querySelectorAll('.diagnostic-entry')).filter(function (button) { return button.dataset.diagnosticId === focusedId; })[0]; if (focused) focused.focus(); }
  }
  function refreshPlaylist(url, closeSettingsAfter, silent) {
    var target = (url || '').trim();
    if (!target) { showPlaylistResult(tr('playlistNotSet'), tr('playlistUrlRequired')); return Promise.reject(new Error(tr('playlistUrlRequired'))); }
    var playbackToKeep = manager.currentUrl && currentChannel ? { identity:lastChannelIdentity(currentChannel), group:currentChannel.group || '' } : null;
    var guideToKeep = guideChannel ? { identity:lastChannelIdentity(guideChannel), group:guideChannel.group || '' } : null;
    var focusBeforeRefresh = document.activeElement;
    if (!playbackToKeep) document.getElementById('player-status').textContent = tr('playlistLoading');
    return window.TeledenizioPlaylistFetch.fetchText(target).then(function (text) {
      var parsed = parseM3U(text);
      if (!parsed.length) throw new Error(tr('playlistNoChannels'));
      channels = parsed;
      var archiveCounts = Object.create(null), archiveChannels = 0;
      parsed.forEach(function (channel) { var days = Number(channel.catchupDays) || 0; if (channel.archiveAvailable || days > 0) archiveChannels++; if (days > 0) archiveCounts[days] = (archiveCounts[days] || 0) + 1; });
      var archiveDepthSummary = Object.keys(archiveCounts).sort(function (a, b) { return Number(a) - Number(b); }).map(function (days) { return days + 'd: ' + archiveCounts[days]; }).join(', ') || '0';
      if (window.TeledenizioDiagnostics) window.TeledenizioDiagnostics.record('info', tr('diagPlaylist'), tr('playlistArchiveMetadataLoaded').replace('{channels}', archiveChannels).replace('{total}', parsed.length).replace('{depths}', archiveDepthSummary));
      startupPending = false; window.TeledenizioStartupScreen.hide();
      localStorage.setItem('teledenizio.channels', JSON.stringify(channels));
      localStorage.setItem('teledenizio.playlistParserRevision', '7');
      var activePlaylist = window.TeledenizioPlaylistSettings && window.TeledenizioPlaylistSettings.getActive();
      if (activePlaylist) { activePlaylist.epgUrl = parsed.epgUrl || ''; activePlaylist.lastUpdated = Date.now(); window.TeledenizioPlaylistSettings.save(); }
      if (parsed.epgUrl) localStorage.setItem('teledenizio.epgUrl', parsed.epgUrl);
      if (activePlaylist) localStorage.setItem('teledenizio.channels.' + activePlaylist.id, JSON.stringify(channels));
      localStorage.setItem('teledenizio.playlistCacheAt', String(Date.now()));
      renderPlaylistCacheStatus();
      if (activePlaylist) window.TeledenizioPlaylistSettings.render();
      if (playbackToKeep) {
        var updatedCurrent = channels.filter(function (candidate) { return lastChannelIdentity(candidate) === playbackToKeep.identity && (!playbackToKeep.group || candidate.group === playbackToKeep.group); })[0]
          || channels.filter(function (candidate) { return lastChannelIdentity(candidate) === playbackToKeep.identity; })[0];
        if (updatedCurrent) currentChannel = updatedCurrent;
        else { manager.stop(); currentChannel = null; selectRecentView(); }
        var groupStillExists = state.group === 'all' || state.group === 'favorites' || state.group === 'recent' || channels.some(function (candidate) { return candidate.group === state.group; });
        if (!groupStillExists) state.group = 'all';
        render();
        var playingIndex = state.filtered.findIndex(function (candidate) { return currentChannel && favoriteKey(candidate) === favoriteKey(currentChannel); });
        if (playingIndex >= 0) state.index = playingIndex;
        renderChannelWindow(); updatePlayingHighlight();
        if (updatedCurrent) saveGuideCache(currentChannel);
        if (guideToKeep) {
          var updatedGuideChannel = channels.filter(function (candidate) { return lastChannelIdentity(candidate) === guideToKeep.identity && (!guideToKeep.group || candidate.group === guideToKeep.group); })[0]
            || channels.filter(function (candidate) { return lastChannelIdentity(candidate) === guideToKeep.identity; })[0];
          if (updatedGuideChannel) { guideChannel = updatedGuideChannel; activeProgramme = null; renderProgramInfo(guideChannel); renderProgrammeGuide(guideChannel); saveGuideCache(guideChannel); }
        }
        var settingsModal = document.getElementById('settings-modal');
        if (focusBeforeRefresh && settingsModal && settingsModal.contains(focusBeforeRefresh) && (list.contains(document.activeElement) || document.activeElement === document.body)) focusBeforeRefresh.focus();
      } else {
        currentChannel = null;
        selectRecentView();
      }
      if (!activePlaylist || activePlaylist.loadEpg !== false) {
        window.TeledenizioEPG.refresh(getEpgChannels(), { playlistEpgUrl:activePlaylist ? activePlaylist.epgUrl : parsed.epgUrl, loadFromPlaylist:!activePlaylist || activePlaylist.loadEpg !== false, assignment:activePlaylist && activePlaylist.allEpg === false ? 'selected' : 'all', selectedIds:activePlaylist && activePlaylist.epgSourceIds || [] }).then(function (result) { persistEpgChanges(result, activePlaylist); document.getElementById('epg-status').textContent = result.message; window.TeledenizioEPGSettings.syncStatus(); }).catch(function (error) { logError('EPG', error); });
      }
      if (closeSettingsAfter) closeSettings();
      var groups = {}; parsed.forEach(function (channel) { groups[channel.group] = true; });
      var summary = tr('playlistSummary').replace('{channels}', parsed.length).replace('{groups}', Object.keys(groups).length);
      if (silent) showToast(tr('playlistUpdatedCount').replace('{count}', parsed.length)); else showPlaylistResult(tr('playlistLoaded'), summary);
      if (!playbackToKeep) document.getElementById('player-status').textContent = tr('playlistChannelsLoaded').replace('{count}', parsed.length);
      return parsed;
    }).catch(function (error) {
      startupPending = false; window.TeledenizioStartupScreen.hide();
      logError('Плейлист', error);
      document.getElementById('player-status').textContent = tr('playlistUsingCache');
      if (silent) showToast(tr('playlistLoadFailed')); else showPlaylistResult(tr('playlistLoadError'), error.message + '. ' + tr('playlistCachePreserved'));
      throw error;
    });
  }
  function refreshDue(policy, activePlaylist) {
    var last = activePlaylist ? Number(activePlaylist.lastUpdated || 0) : Number(localStorage.getItem('teledenizio.playlistCacheAt') || 0), age = Date.now() - last;
    return (policy === 'hourly' && age >= 3600000) || (policy === 'daily' && age >= 86400000) || ((policy === 'weekly' || policy === 'startup') && age >= 604800000);
  }
  function refreshOnLaunch() {
    var active = window.TeledenizioPlaylistSettings && window.TeledenizioPlaylistSettings.getActive();
    var url = active ? active.url : (localStorage.getItem('teledenizio.playlistUrl') || ''), policy = active ? active.refresh : (localStorage.getItem('teledenizio.refresh') || 'startup');
    var parserNeedsRefresh = localStorage.getItem('teledenizio.playlistParserRevision') !== '7';
    if (url && (startupPending || parserNeedsRefresh || refreshDue(policy, active))) refreshPlaylist(url, false, true).catch(function () {});
    else if (active && active.loadEpg !== false && channels.length) window.TeledenizioEPG.refresh(getEpgChannels(), { playlistEpgUrl:active.epgUrl || '', loadFromPlaylist:true, assignment:active.allEpg === false ? 'selected' : 'all', selectedIds:active.epgSourceIds || [] }).then(function (result) { persistEpgChanges(result, active); window.TeledenizioEPGSettings.syncStatus(); }).catch(function (error) { logError('EPG при запуске', error); });
    else window.TeledenizioStartupScreen.hide();
  }


  function applyVisualSettings(values) {
    document.body.classList.remove('layout-grid');
    document.body.classList.toggle('font-large', values.font === 'large');
    window.TeledenizioFullscreenClock.apply(values);
  }
  function renderPlaylistCacheStatus() {
    var cached = loadSavedChannels(), cachedAt = Number(localStorage.getItem('teledenizio.playlistCacheAt') || 0);
    document.getElementById('playlist-cache-status').textContent = cached ? tr('playlistCacheStatus').replace('{count}', cached.length).replace('{updated}', cachedAt ? ' · ' + tr('updated') + ' ' + new Date(cachedAt).toLocaleString() : '') : tr('playlistCacheEmpty');
  }
  function openSettings() {
    window.TeledenizioPlaylistSettings.begin(); window.TeledenizioEPGSettings.begin();
    refreshHiddenGroupScope(); hiddenGroupsDraftScope = hiddenGroupScope; hiddenGroupsDraft = Object.assign(Object.create(null), hiddenGroups);
    window.TeledenizioChannelVisibility.begin(localStorage.getItem('teledenizio.activePlaylistId') || 'default');
    window.TeledenizioParentalControl.begin(localStorage.getItem('teledenizio.activePlaylistId') || 'default');
    setParentalSettingsUnlocked(false);
    groupVisibilityQuery = ''; document.getElementById('channel-visibility-search').value = '';
    document.getElementById('parental-search').value = '';
    document.getElementById('parental-expiry').value = localStorage.getItem('teledenizio.parental.expiry') || '8h';
    settingsDraft = { player:localStorage.getItem('teledenizio.player') || 'HTML5', buffer:localStorage.getItem('teledenizio.buffer') || 'normal', reconnectAttempts:Math.max(1, Math.min(100, Number(localStorage.getItem('teledenizio.reconnectAttempts')) || 5)), reconnectInterval:Math.max(1, Math.min(60, Number(localStorage.getItem('teledenizio.reconnectInterval')) || 5)), font:localStorage.getItem('teledenizio.font') || 'normal', lang:localStorage.getItem('teledenizio.lang') || 'en', epgMatchMode:localStorage.getItem('teledenizio.epgMatchMode') || 'auto', syntheticGuide:localStorage.getItem('teledenizio.syntheticGuide') === 'true', liveSeek:localStorage.getItem('teledenizio.liveSeek') === 'true', seekStep:Math.max(10, Math.min(60, Number(localStorage.getItem('teledenizio.seekStep')) || 10)), controlsHide: [5,10,15,20,30].indexOf(Number(localStorage.getItem('teledenizio.controlsHide'))) >= 0 ? Number(localStorage.getItem('teledenizio.controlsHide')) : 5, quality:localStorage.getItem('teledenizio.quality') || 'auto', timeZone:localStorage.getItem('teledenizio.timeZone') || 'auto', fullscreenClock:localStorage.getItem('teledenizio.fullscreenClock') === 'true', clockPosition:localStorage.getItem('teledenizio.clockPosition') || 'right' };
    renderPlaylistCacheStatus();
    document.getElementById('settings-player').value = settingsDraft.player;
    populateReconnectChoices();
    document.getElementById('settings-reconnect-attempts').value = String(settingsDraft.reconnectAttempts);
    document.getElementById('settings-reconnect-interval').value = String(settingsDraft.reconnectInterval);
    document.getElementById('settings-live-seek').checked = settingsDraft.liveSeek;
    document.getElementById('settings-seek-step').value = String(settingsDraft.seekStep);
    document.getElementById('settings-controls-hide').value = String(settingsDraft.controlsHide);
    document.getElementById('settings-quality').value = settingsDraft.quality;
    document.getElementById('settings-buffer').value = settingsDraft.buffer === 'auto' ? 'normal' : settingsDraft.buffer;
    updateBufferChoices(document.getElementById('settings-buffer').value);
    document.getElementById('settings-font').value = settingsDraft.font;
    document.getElementById('settings-timezone').value = settingsDraft.timeZone;
    document.getElementById('settings-fullscreen-clock').checked = settingsDraft.fullscreenClock;
    document.getElementById('settings-fullscreen-clock-position').value = settingsDraft.clockPosition;
    window.TeledenizioMediaLibrary.beginSettings();
    document.getElementById('settings-epg-match-mode').value = settingsDraft.epgMatchMode;
    document.getElementById('epg-relay-setting').classList.toggle('hidden', !(window.TELEDENIZIO_CONFIG && window.TELEDENIZIO_CONFIG.epgRelayUrl));
    document.getElementById('settings-epg-relay-always').checked = localStorage.getItem('teledenizio.epgRelayAlways') === 'true';
    document.getElementById('settings-synthetic-guide').checked = settingsDraft.syntheticGuide;
    document.getElementById('settings-recent-enabled').checked = recentEnabled();
    document.getElementById('settings-recent-limit').value = String(recentLimit());
    setLanguageChoice(settingsDraft.lang);
    renderGroupVisibility();
    renderParentalSettings();
    document.getElementById('settings-modal').classList.remove('hidden');
    showSettingsPane(lastSettingsPane, false);
  }

  function closeSettings() { setParentalSettingsUnlocked(false); hiddenGroupsDraft = null; hiddenGroupsDraftScope = ''; window.TeledenizioChannelVisibility.cancel(); window.TeledenizioParentalControl.cancel(); window.TeledenizioMediaLibrary.cancelSettings(); document.getElementById('settings-modal').classList.add('hidden'); focusWorkspaceSelection(); }
  function updateBufferChoices(value) { document.querySelectorAll('.buffer-choice').forEach(function (button) { var selected = button.dataset.buffer === value; button.setAttribute('aria-checked', selected ? 'true' : 'false'); }); }
  function populateReconnectChoices() {
    var attempts = document.getElementById('settings-reconnect-attempts'), interval = document.getElementById('settings-reconnect-interval');
    if (!attempts.options.length) for (var a = 1; a <= 100; a++) { var attemptOption = document.createElement('option'); attemptOption.value = String(a); attemptOption.textContent = String(a); attempts.appendChild(attemptOption); }
    if (!interval.options.length) for (var s = 1; s <= 60; s++) { var intervalOption = document.createElement('option'); intervalOption.value = String(s); intervalOption.textContent = s + ' ' + tr('secondsShort'); interval.appendChild(intervalOption); }
  }
  function saveSettings() {
    if (!window.TeledenizioMediaLibrary.validateDraft()) return;
    var viewSnapshot = window.TeledenizioViewState.capture(state);
    var recentCount = Math.max(1, Math.min(100, parseInt(document.getElementById('settings-recent-limit').value, 10) || 10));
    document.getElementById('settings-recent-limit').value = String(recentCount);
    var values = { player:document.getElementById('settings-player').value, buffer:document.getElementById('settings-buffer').value, reconnectAttempts:String(Math.max(1, Math.min(100, Number(document.getElementById('settings-reconnect-attempts').value) || 5))), reconnectInterval:String(Math.max(1, Math.min(60, Number(document.getElementById('settings-reconnect-interval').value) || 5))), font:document.getElementById('settings-font').value, lang:document.getElementById('settings-language-choice').dataset.value || 'en', recentEnabled:String(document.getElementById('settings-recent-enabled').checked), recentLimit:String(recentCount), epgMatchMode:document.getElementById('settings-epg-match-mode').value || 'auto', epgRelayAlways:String(document.getElementById('settings-epg-relay-always').checked), syntheticGuide:String(document.getElementById('settings-synthetic-guide').checked), liveSeek:String(document.getElementById('settings-live-seek').checked), seekStep:String(Math.max(10, Math.min(60, Number(document.getElementById('settings-seek-step').value) || 10))), controlsHide:String([5,10,15,20,30].indexOf(Number(document.getElementById('settings-controls-hide').value)) >= 0 ? Number(document.getElementById('settings-controls-hide').value) : 5), quality:document.getElementById('settings-quality').value || 'auto', timeZone:document.getElementById('settings-timezone').value || 'auto', fullscreenClock:String(document.getElementById('settings-fullscreen-clock').checked), clockPosition:document.getElementById('settings-fullscreen-clock-position').value || 'right' };
    localStorage.setItem('teledenizio.layout', 'list');
    var previousActiveId = localStorage.getItem('teledenizio.activePlaylistId') || (localStorage.getItem('teledenizio.playlistUrl') ? 'playlist-legacy' : '');
    var previousActive = null, previousSources = JSON.stringify(window.TeledenizioEPG.readSources());
    try { var storedPlaylists = JSON.parse(localStorage.getItem('teledenizio.playlists') || '[]'); previousActive = storedPlaylists.find(function (item) { return item.id === previousActiveId; }) || null; } catch (_) {}
    if (!previousActive && previousActiveId === 'playlist-legacy') previousActive = { id:previousActiveId, url:localStorage.getItem('teledenizio.playlistUrl') || '' };
    if (hiddenGroupsDraft) {
      try { localStorage.setItem('teledenizio.hiddenGroups.' + hiddenGroupsDraftScope, JSON.stringify(hiddenGroupsDraft)); if (hiddenGroupsDraftScope === (localStorage.getItem('teledenizio.activePlaylistId') || 'default')) hiddenGroups = hiddenGroupsDraft; }
      catch (hiddenError) { logError('Скрытые группы', hiddenError); }
      hiddenGroupsDraft = null; hiddenGroupsDraftScope = '';
    }
    window.TeledenizioChannelVisibility.save(); window.TeledenizioParentalControl.save();
    Object.keys(values).forEach(function (key) { localStorage.setItem('teledenizio.' + key, values[key]); });
    localStorage.setItem('teledenizio.parental.expiry', document.getElementById('parental-expiry').value || '8h');
    var active = window.TeledenizioPlaylistSettings.save(); refreshFavoriteScope(); window.TeledenizioEPGSettings.save();
    recentChannels = recentChannels.slice(0, recentCount);
    try { localStorage.setItem('teledenizio.recent.' + recentScope, JSON.stringify(recentChannels)); } catch (error) { logError(tr('recentlyViewed'), error); }
    if (!recentEnabled() && state.group === 'recent') { state.group = 'all'; state.screen = 'groups'; document.querySelector('.workspace').classList.remove('channel-mode'); }
    renderWithoutPreview();
    manager.setMode(values.player); applyVisualSettings(values); window.TeledenizioMediaLibrary.saveSettings(); applyLanguage(values.lang);
    var switchedActive = !!active && active.id !== previousActiveId;
    if (switchedActive) {
      try { var savedForActive = JSON.parse(localStorage.getItem('teledenizio.channels.' + active.id) || 'null'); if (Array.isArray(savedForActive) && savedForActive.length) { channels = savedForActive; localStorage.setItem('teledenizio.channels', JSON.stringify(channels)); selectRecentView(); } else { channels = []; localStorage.removeItem('teledenizio.channels'); selectRecentView(); } } catch (_) {}
    } else {
      window.TeledenizioViewState.restore(state, viewSnapshot, function (group) {
      if (group === 'all' || group === 'favorites') return true;
        if (group === 'recent') return recentEnabled();
        return !isGroupHidden(group) && channels.some(function (channel) { return channel.group === group; });
      });
      var selectedGroupChannel = channels.filter(function (channel) { return channel.group === state.group; })[0];
      document.getElementById('group-title').textContent = state.group === 'all' ? tr('all') : state.group === 'favorites' ? tr('fav') : state.group === 'recent' ? tr('recentlyViewed') : selectedGroupChannel ? (selectedGroupChannel.groupLabel || state.group) : state.group;
      document.querySelector('.workspace').classList.toggle('channel-mode', state.screen !== 'groups');
      renderWithoutPreview();
    }
    var archiveSettingsChanged = !!(active && previousActive && (active.archiveType !== previousActive.archiveType || Number(active.archiveDays || 0) !== Number(previousActive.archiveDays || 0)));
    var reloadActive = active && active.url && (switchedActive || (!!previousActive && previousActive.url !== active.url) || archiveSettingsChanged);
    var epgChanged = previousSources !== JSON.stringify(window.TeledenizioEPG.readSources()) || settingsDraft.epgMatchMode !== values.epgMatchMode || !!(active && previousActive && (active.loadEpg !== previousActive.loadEpg || active.allEpg !== previousActive.allEpg || JSON.stringify(active.epgSourceIds || []) !== JSON.stringify(previousActive.epgSourceIds || [])));
    if (reloadActive) refreshPlaylist(active.url, true).catch(function () {});
    else {
      closeSettings();
      if (epgChanged && active && active.loadEpg !== false && channels.length) window.TeledenizioEPG.refresh(getEpgChannels(), { playlistEpgUrl:active.epgUrl || '', loadFromPlaylist:active.loadEpg !== false, assignment:active.allEpg === false ? 'selected' : 'all', selectedIds:active.epgSourceIds || [], force:true }).then(function (result) { persistEpgChanges(result, active); selectRecentIfIdle(); showToast(result.message); window.TeledenizioEPGSettings.syncStatus(); }).catch(function (error) { logError('EPG', error); });
      showPlaylistResult(tr('settingsSaved'), tr(active ? 'playlistSettingsSavedActive' : 'playlistSettingsSavedNone'));
    }
  }
  function languageName(code) { return ({ru:'Русский',en:'English',lt:'Lietuvių',lv:'Latviešu',ro:'Română'})[code] || 'English'; }
  function setLanguageChoice(code) { var button = document.getElementById('settings-language-choice'); if (button) { button.dataset.value = code; button.innerHTML = languageName(code) + ' <span>›</span>'; } }
  function openChoice(target, options) { window.TeledenizioRemoteControls.openChoice(target, options, tr('selectValue'), function (option) { if (target.id === 'settings-language-choice') target.innerHTML = languageName(option.value) + ' <span>›</span>'; }); }
  function closeChoice() { window.TeledenizioRemoteControls.closeChoice(); }

  function parseM3U(text) {
    var lines = text.replace(/^\uFEFF/, '').split(/\r?\n/), result = [], item = null, epgUrl = '', pendingGroup = '', hasGroupTitle = false, hasExtgrp = false, archiveDaysDefault = 0, headerArchiveEnabled = false, hasChannelArchiveMarker = false;
    var activeSettings = window.TeledenizioPlaylistSettings && window.TeledenizioPlaylistSettings.getActive(), archiveDefault = activeSettings ? activeSettings.archiveType : 'auto';
    function genericGroup(value) { return !value || /^(без группы|ungrouped|no group|unknown)$/i.test(value.trim()); }
    function attributes(line) {
      var values = Object.create(null), pattern = /([^\s,=]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s,]+))/g, match;
      while ((match = pattern.exec(line))) values[match[1].toLowerCase()] = match[2] !== undefined ? match[2] : match[3] !== undefined ? match[3] : match[4];
      return values;
    }
    function has(values, name) { return Object.prototype.hasOwnProperty.call(values, name); }
    function archiveMetadata(values, inheritedDays) {
      var daysCandidates = [Number(values['catchup-days']), Number(values['tvg-rec']), Number(values.timeshift)].filter(function (value) { return isFinite(value) && value > 0; });
      var catchupTime = Number(values['catchup-time']);
      if (isFinite(catchupTime) && catchupTime > 0) daysCandidates.push(catchupTime / 86400);
      var hasDurationAttribute = has(values, 'catchup-days') || has(values, 'catchup-time') || has(values, 'tvg-rec') || has(values, 'timeshift');
      var type = String(values['catchup-type'] || values.catchup || '').toLowerCase();
      var hasPositiveMarker = !!type && !/^(?:0|false|off|none|disabled)$/i.test(type)
        || has(values, 'catchup-source')
        || (has(values, 'catchup-enable') && String(values['catchup-enable']) === '1')
        || daysCandidates.length > 0
        || (has(values, 'tvg-rec') && Number(values['tvg-rec']) === 1);
      var explicitlyDisabled = (has(values, 'catchup-enable') && String(values['catchup-enable']) === '0')
        || (has(values, 'catchup-days') && Number(values['catchup-days']) === 0)
        || (has(values, 'catchup-time') && Number(values['catchup-time']) === 0)
        || (has(values, 'timeshift') && Number(values.timeshift) === 0)
        || (has(values, 'tvg-rec') && Number(values['tvg-rec']) === 0)
        || /^(?:0|false|off|none|disabled)$/i.test(type);
      var days = explicitlyDisabled ? 0 : daysCandidates.length ? Math.max.apply(Math, daysCandidates) : hasDurationAttribute ? 0 : inheritedDays;
      return { days:days, marker:has(values, 'catchup') || has(values, 'catchup-type') || has(values, 'catchup-days') || has(values, 'catchup-time') || has(values, 'catchup-source') || has(values, 'catchup-enable') || has(values, 'tvg-rec') || has(values, 'timeshift'), available:!explicitlyDisabled && hasPositiveMarker, disabled:explicitlyDisabled };
    }
    lines.forEach(function (line) {
      line = line.trim();
      if (!line) return;
      if (/^#EXTM3U/i.test(line)) {
        var headerAttrs = attributes(line), epg = headerAttrs['x-tvg-url'] || headerAttrs['url-tvg']; if (epg) epgUrl = epg;
        var playlistCatchup = String(headerAttrs['catchup-type'] || headerAttrs.catchup || '').toLowerCase();
        if (archiveDefault === 'auto' && playlistCatchup) archiveDefault = playlistCatchup === 'fs' || playlistCatchup.indexOf('flussonic') === 0 ? 'flussonic' : (playlistCatchup === 'xc' || playlistCatchup === 'xtream' ? 'xc' : playlistCatchup);
        var headerMetadata = archiveMetadata(headerAttrs, 0);
        archiveDaysDefault = headerMetadata.days || 0;
        headerArchiveEnabled = headerMetadata.available;
        if (archiveDaysDefault > 0 && archiveDefault === 'auto' && !playlistCatchup) archiveDefault = 'flussonic';
        return;
      }
      if (/^#EXTGRP:/i.test(line)) {
        hasExtgrp = true;
        var extGroup = line.replace(/^#EXTGRP:/i, '').trim();
        // Providers may place EXTGRP after EXTINF and before that item's URL.
        if (item && !item.url) {
          if (genericGroup(item.groupTitle) && extGroup) { item.group = extGroup.toLowerCase().replace(/\s+/g, '_'); item.groupLabel = extGroup; }
        } else pendingGroup = extGroup;
        return;
      }
      if (line.indexOf('#EXTINF:') === 0) {
        var comma = line.indexOf(','), attrs = line.slice(0, comma > -1 ? comma : line.length), attrValues = attributes(attrs), name = comma > -1 ? line.slice(comma + 1).trim() : tr('unnamed');
        var groupTitle = String(attrValues['group-title'] || '').trim();
        if (groupTitle) hasGroupTitle = true;
        var group = genericGroup(groupTitle) ? (pendingGroup || groupTitle || tr('ungrouped')) : groupTitle;
        var logo = attrValues['tvg-logo'] || '';
        var catchupAttr = String(attrValues['catchup-type'] || attrValues.catchup || '').toLowerCase();
        if (catchupAttr === 'fs' || catchupAttr.indexOf('flussonic') === 0) catchupAttr = 'flussonic';
        else if (catchupAttr === 'shift') catchupAttr = 'shift';
        else if (catchupAttr === 'xtream') catchupAttr = 'xc';
        var catchupSource = attrValues['catchup-source'] || '';
        var archiveInfo = archiveMetadata(attrValues, archiveDaysDefault);
        var catchupDays = archiveInfo.days;
        if (archiveInfo.marker) hasChannelArchiveMarker = true;
        if (!catchupAttr && Number(attrValues.timeshift) > 0 && archiveDefault === 'auto') catchupAttr = 'flussonic';
        item = { name:name, group:group.toLowerCase().replace(/\s+/g,'_'), groupLabel:group, groupTitle:groupTitle, groupTitlePresent:!!groupTitle, type:'M3U/M3U8', logo:logo, tvgId:attrValues['tvg-id'] || '', tvgName:attrValues['tvg-name'] || '', tvgShift:Number(attrValues['tvg-shift']) || 0, url:'', program:tr('epgNotLoaded'), catchupType:archiveDefault !== 'auto' ? archiveDefault : (catchupAttr || archiveDefault), catchupSource:catchupSource, catchupDays:catchupDays, archiveAvailable:archiveInfo.available, archiveDisabled:archiveInfo.disabled, archiveMarkerPresent:archiveInfo.marker };
        pendingGroup = '';
      } else if (line.charAt(0) !== '#' && item) { item.url = line; result.push(item); item = null; }
    });
    result.epgUrl = epgUrl;
    result.forEach(function (channel) {
      if (!channel.archiveMarkerPresent) channel.archiveAvailable = headerArchiveEnabled && !hasChannelArchiveMarker;
      delete channel.archiveMarkerPresent; delete channel.groupTitlePresent; delete channel.groupTitle;
    });
    result.groupMode = hasGroupTitle && hasExtgrp ? 'group-title+extgrp-fallback' : (hasGroupTitle ? 'group-title' : (hasExtgrp ? 'extgrp' : 'none'));
    return result;
  }

  function replaceWithPlaylist(text) {
    var parsed = parseM3U(text);
    if (!parsed.length) throw new Error(tr('playlistFormatNotRecognized'));
    channels = parsed;
    refreshFavoriteScope(); migrateFavoriteKeys();
    state.group = 'all'; state.index = 0;
    localStorage.setItem('teledenizio.channels', JSON.stringify(channels));
      localStorage.setItem('teledenizio.playlistParserRevision', '7');
    localStorage.setItem('teledenizio.playlistCacheAt', String(Date.now()));
    document.getElementById('playlist-modal').classList.add('hidden');
    document.getElementById('player-status').textContent = tr('playlistChannelsLoaded').replace('{count}', channels.length);
    render();
  }

  function focusFirstChannel() { if (list.children.length) { state.index = Math.min(state.index, list.children.length - 1); list.children[state.index].focus(); } }
  function focusFirstGroup() { var first = document.querySelector('.group'); if (first) first.focus(); }
  function focusWorkspaceSelection() {
    if (state.screen === 'channels' && list && list.children.length) { state.index = Math.max(0, Math.min(state.index, list.children.length - 1)); var selected = list.querySelector('[data-index="' + state.index + '"]'); if (selected) { selected.focus(); return; } }
    var activeGroup = document.querySelector('#group-list .group.active');
    if (activeGroup) activeGroup.focus(); else if (document.querySelector('.group')) focusFirstGroup(); else document.getElementById('app').focus();
  }
  function focusSettings() { document.getElementById('settings-button').focus(); }
  function toggleFullscreen() {
    var shell = document.getElementById('video-shell');
    var isFull = shell.classList.toggle('fullscreen');
    shell.classList.remove('controls-hidden'); shell.focus(); if (controlsHideTimer) clearTimeout(controlsHideTimer); controlsHideTimer = null; resetControlsHideTimer();
    if (isFull) startTimelineRefresh(); else stopTimelineRefresh();
    window.TeledenizioFullscreenClock.refresh();
    if (!isFull && document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(function () {});
    else if (isFull && shell.requestFullscreen) shell.requestFullscreen().catch(function () {});
    setTimeout(function () { manager.updateDisplayRect(); }, 80);
  }
  document.addEventListener('fullscreenchange', function () {
    var shell = document.getElementById('video-shell');
    if (!document.fullscreenElement && shell.classList.contains('fullscreen')) {
      shell.classList.remove('fullscreen'); shell.focus(); stopTimelineRefresh(); if (controlsHideTimer) clearTimeout(controlsHideTimer); window.TeledenizioFullscreenClock.refresh();
      window.TeledenizioFullscreenExitedByBrowser = true;
      setTimeout(function () { window.TeledenizioFullscreenExitedByBrowser = false; }, 500);
      setTimeout(function () { manager.updateDisplayRect(); }, 80);
    }
  });
  document.addEventListener('webkitfullscreenchange', function () {
    var shell = document.getElementById('video-shell');
    if (!document.webkitFullscreenElement && shell.classList.contains('fullscreen')) {
      shell.classList.remove('fullscreen'); shell.focus(); stopTimelineRefresh(); if (controlsHideTimer) clearTimeout(controlsHideTimer); window.TeledenizioFullscreenClock.refresh();
      window.TeledenizioFullscreenExitedByBrowser = true;
      setTimeout(function () { window.TeledenizioFullscreenExitedByBrowser = false; }, 500);
      setTimeout(function () { manager.updateDisplayRect(); }, 80);
    }
  });
  function moveGroup(delta) { var groups = Array.prototype.slice.call(document.querySelectorAll('.group')), current = groups.indexOf(document.activeElement), next = current + delta; if (next >= 0 && next < groups.length) groups[next].focus(); else if (delta < 0) focusSettings(); }
  function showSettingsPane(target, focusSidebar) {
    var previousPane = document.querySelector('.settings-pane:not(.hidden)');
    if (previousPane) rememberSettingsPaneFocus(previousPane);
    var leavingParental = !document.getElementById('settings-pane-parental').classList.contains('hidden') && target !== 'parental';
    if (leavingParental) setParentalSettingsUnlocked(false);
    lastSettingsPane = target;
    document.querySelectorAll('.settings-nav-item').forEach(function (nav) { nav.classList.toggle('active', nav.dataset.settings === target); });
    document.querySelectorAll('.settings-pane').forEach(function (pane) { pane.classList.toggle('hidden', pane.id !== 'settings-pane-' + target); });
    if (target === 'guide') { updateEpgProgressUI(); window.TeledenizioEPGSettings.syncStatus(); }
    if (target === 'groups') renderGroupVisibility();
    if (target === 'parental') setParentalSettingsUnlocked(false);
    else document.getElementById('save-settings').disabled = false;
    if (target === 'diagnostics') renderDiagnostics();
    if (focusSidebar) { var navItem = document.querySelector('.settings-nav-item[data-settings="' + target + '"]'); if (navItem) navItem.focus(); }
    else focusSettingsPane(target);
  }
  function settingsPaneControls(pane) { return pane ? Array.prototype.slice.call(pane.querySelectorAll('input:not([type="hidden"]),select,button,textarea,[tabindex]')).filter(function (control) { return !control.disabled && control.tabIndex >= 0 && !control.classList.contains('hidden') && !(control.parentElement && control.parentElement.closest('.hidden')); }) : []; }
  function rememberSettingsPaneFocus(pane) {
    if (!pane || !pane.contains(document.activeElement)) return;
    var controls = settingsPaneControls(pane), active = document.activeElement;
    settingsPaneFocus[pane.id.replace('settings-pane-', '')] = { id:active.id || '', index:controls.indexOf(active) };
  }
  function focusSettingsPane(target) {
    var pane = document.getElementById('settings-pane-' + target), controls = settingsPaneControls(pane), saved = settingsPaneFocus[target], targetControl = null;
    if (saved) targetControl = controls.filter(function (control) { return control.id && control.id === saved.id; })[0] || controls[saved.index];
    (targetControl || controls[0] || document.querySelector('.settings-nav-item[data-settings="' + target + '"]') || document.getElementById('save-settings')).focus();
  }
  function showExitDialog() { document.getElementById('exit-modal').classList.remove('hidden'); document.getElementById('cancel-exit').focus(); }
  function hideExitDialog() { document.getElementById('exit-modal').classList.add('hidden'); document.getElementById('app').focus(); }
  function confirmExit() { manager.stop(); try { if (window.tizen && tizen.application) tizen.application.getCurrentApplication().exit(); else window.close(); } catch (_) { document.getElementById('player-status').textContent = tr('playerStopped'); hideExitDialog(); } }
  function closeResetDialog() { document.getElementById('reset-data-modal').classList.add('hidden'); }
  function resetAllAppData() {
    document.getElementById('confirm-reset-data').disabled = true;
    document.getElementById('reset-progress-modal').classList.remove('hidden');
    setTimeout(function () {
      try { manager.stop(); } catch (stopError) { try { logError('Остановка плеера перед сбросом', stopError); } catch (_) {} }
      try {
        var keys = [];
        for (var i = 0; i < localStorage.length; i++) { var key = localStorage.key(i); if (key && key.indexOf('teledenizio.') === 0) keys.push(key); }
        keys.forEach(function (key) { localStorage.removeItem(key); });
        try { for (var j = sessionStorage.length - 1; j >= 0; j--) { var sessionKey = sessionStorage.key(j); if (sessionKey && sessionKey.indexOf('teledenizio.') === 0) sessionStorage.removeItem(sessionKey); } sessionStorage.setItem('teledenizio.resetCompleted', 'true'); }
        catch (sessionError) { logError('Флаг завершения сброса', sessionError); }
        location.reload();
      } catch (error) {
        document.getElementById('reset-progress-modal').classList.add('hidden');
        document.getElementById('confirm-reset-data').disabled = false;
        closeResetDialog(); logError('Сброс данных', error); showToast(tr('resetDataFailed'));
      }
    }, 80);
  }

  function guideCacheKey() { return 'teledenizio.guideCache.' + (localStorage.getItem('teledenizio.activePlaylistId') || 'default'); }
  function attachGuide(channel, programmes) { try { Object.defineProperty(channel, 'epgProgrammes', { value:programmes, writable:true, configurable:true, enumerable:false }); } catch (_) { channel.epgProgrammes = programmes; } }
  function restoreGuideCache(channel) {
    if (channel.epgProgrammes) return;
    try { var saved = JSON.parse(localStorage.getItem(guideCacheKey()) || 'null'), legacyId = channel.tvgId && saved && saved.identity === 'id:' + channel.tvgId.trim().toLowerCase(), legacyName = saved && saved.identity === 'name:' + (channel.name || '').trim().toLowerCase(); if (saved && (saved.identity === lastChannelIdentity(channel) || legacyId || legacyName) && Array.isArray(saved.programmes)) attachGuide(channel, saved.programmes); } catch (_) {}
  }
  function saveGuideCache(channel) {
    if (!channel || !channel.epgProgrammes || !channel.epgProgrammes.length) return;
    try { localStorage.setItem(guideCacheKey(), JSON.stringify({ identity:lastChannelIdentity(channel), programmes:channel.epgProgrammes })); } catch (error) { logError('Кэш телепрограммы', error); }
  }
  function clearGuideCache(channel) {
    if (!channel) return;
    try { var saved = JSON.parse(localStorage.getItem(guideCacheKey()) || 'null'); if (saved && saved.identity === lastChannelIdentity(channel)) localStorage.removeItem(guideCacheKey()); } catch (_) {}
  }
  function archiveDaysFor(channel) {
    if (channel && channel.archiveDisabled) return 0;
    var active = window.TeledenizioPlaylistSettings && window.TeledenizioPlaylistSettings.getActive();
    var configured = Number(active && active.archiveDays) || 0;
    return Math.min(7, Math.max(0, configured || Number(channel && channel.catchupDays) || 0));
  }
  function programmesFor(channel) {
    restoreGuideCache(channel);
    var now = Date.now(), days = archiveDaysFor(channel), source = Array.isArray(channel.epgProgrammes) ? channel.epgProgrammes : [];
    if (!source.length && channel.epgCurrent) source = [channel.epgCurrent.current, channel.epgCurrent.next].filter(Boolean);
    var hasGuideData = source.length > 0;
    var available = source.filter(function (item) { return item && item.stop > now - days * 86400000 && item.start <= now + 48 * 3600000; })
      .sort(function (a, b) { return a.start - b.start; });
    if (available.length || hasGuideData || localStorage.getItem('teledenizio.syntheticGuide') !== 'true') return available;
    return window.TeledenizioSyntheticGuide.createHourly(now, 36, tr('syntheticGuideSlot'), tr('syntheticGuideNotice'));
  }
  function buildGlobalSearchIndex() {
    globalSearchIndex = { channels:[], programmes:[] };
    channels.forEach(function (channel) {
      if (isChannelHidden(channel) || isGroupHidden(channel.group)) return;
      globalSearchIndex.channels.push({ channel:channel, text:[channel.name, channel.groupLabel, channel.group, channel.tvgId].join(' ').toLowerCase() });
      restoreGuideCache(channel);
      var source = Array.isArray(channel.epgProgrammes) ? channel.epgProgrammes : (channel.epgCurrent ? [channel.epgCurrent.current, channel.epgCurrent.next].filter(Boolean) : []);
      var now = Date.now(), days = archiveDaysFor(channel), earliest = now - days * 86400000, latest = now + 48 * 3600000;
      source.forEach(function (programme) { if (programme && programme.stop > earliest && programme.start <= latest) globalSearchIndex.programmes.push({ channel:channel, programme:programme, text:[programme.title, programme.description, channel.name].join(' ').toLowerCase() }); });
    });
  }
  function renderGlobalSearchResults() {
    var query = document.getElementById('global-search-input').value.trim().toLowerCase(), results = document.getElementById('global-search-results'), status = document.getElementById('global-search-status');
    results.innerHTML = '';
    if (!query) { status.textContent = tr('searchTypeToStart'); return; }
    if (!globalSearchIndex) buildGlobalSearchIndex();
    var channelMatches = [], programmeMatches = [], matches = [];
    if (globalSearchScope !== 'guide') globalSearchIndex.channels.forEach(function (entry) { if (entry.text.indexOf(query) >= 0) channelMatches.push({ type:'channel', channel:entry.channel }); });
    if (globalSearchScope !== 'channels') globalSearchIndex.programmes.forEach(function (entry) { if (entry.text.indexOf(query) >= 0) programmeMatches.push({ type:'programme', channel:entry.channel, programme:entry.programme }); });
    if (globalSearchScope === 'all') matches = channelMatches.slice(0, 25).concat(programmeMatches.slice(0, 55));
    else matches = globalSearchScope === 'guide' ? programmeMatches : channelMatches;
    if (matches.length > 80) matches.length = 80;
    status.textContent = matches.length ? (matches.length + ' · ' + (globalSearchScope === 'guide' ? tr('searchGuide') : globalSearchScope === 'channels' ? tr('searchChannels') : tr('searchAll'))) : (globalSearchScope === 'guide' && !globalSearchIndex.programmes.length ? tr('searchNoGuide') : tr('searchNoResults'));
    matches.forEach(function (match) {
      var button = document.createElement('button'), title = document.createElement('span'), meta = document.createElement('small');
      button.className = 'global-search-result';
      if (match.type === 'channel') { title.textContent = match.channel.name; meta.textContent = tr('searchResultChannel') + ' · ' + (match.channel.groupLabel || match.channel.group || ''); }
      else { title.textContent = match.programme.title || tr('searchResultProgramme'); meta.textContent = match.channel.name + ' · ' + dateTimeText(match.programme.start); }
      button.appendChild(title); button.appendChild(meta); button.addEventListener('click', function () { activateGlobalSearchResult(match); }); results.appendChild(button);
    });
  }
  function openGlobalSearch() {
    globalSearchScope = 'all'; globalSearchIndex = null;
    document.getElementById('global-search-input').value = '';
    document.querySelectorAll('.search-scope').forEach(function (button) { button.classList.toggle('active', button.dataset.searchScope === globalSearchScope); });
    document.getElementById('global-search-modal').classList.remove('hidden'); renderGlobalSearchResults(); document.getElementById('global-search-input').focus();
  }
  function closeGlobalSearch() { document.getElementById('global-search-modal').classList.add('hidden'); globalSearchIndex = null; document.getElementById('global-search-button').focus(); }
  function activateGlobalSearchResult(match) {
    closeGlobalSearch(); state.screen = 'channels'; state.group = 'all'; state.index = 0;
    document.querySelector('.workspace').classList.add('channel-mode');
    document.getElementById('group-title').textContent = tr('all'); render();
    var index = state.filtered.findIndex(function (channel) { return favoriteKey(channel) === favoriteKey(match.channel); });
    if (index >= 0) state.index = index;
    renderChannelWindow(); selectChannel(match.channel);
    if (match.programme) {
      var programmeIndex = guideEntries.findIndex(function (item) { return item.start === match.programme.start && item.title === match.programme.title; });
      if (programmeIndex >= 0) { state.programmeIndex = programmeIndex; previewProgramme(match.channel, guideEntries[programmeIndex]); var entry = document.querySelector('#programme-list [data-programme-index="' + programmeIndex + '"]'); if (entry) entry.focus(); }
    }
    setTimeout(function () { manager.updateDisplayRect(); }, 0);
  }
  function dateTimeText(timestamp) {
    var difference = window.TeledenizioFullscreenClock.dayDifference(timestamp, Date.now()), language = localStorage.getItem('teledenizio.lang') || 'en', locales = { ru:'ru-RU', en:'en-GB', lt:'lt-LT', lv:'lv-LV', ro:'ro-RO' }, locale = locales[language] || 'en-GB';
    if (difference === 0) return tr('today') + ' · ' + clockText(timestamp);
    if (difference === 1) return tr('tomorrow') + ' · ' + clockText(timestamp);
    if (difference >= -6 && difference <= 6) { var weekday = window.TeledenizioFullscreenClock.formatDate(timestamp, locale, { weekday:'long' }); return weekday.charAt(0).toLocaleUpperCase(locale) + weekday.slice(1) + ' · ' + clockText(timestamp); }
    return window.TeledenizioFullscreenClock.formatDate(timestamp, locale, { day:'2-digit', month:'2-digit' }) + ' · ' + clockText(timestamp);
  }
  function previewProgramme(channel, programme) {
    guideChannel = channel || null;
    activeProgramme = programme;
    document.getElementById('now-label').textContent = 'TV GUIDE';
    document.getElementById('now-title').textContent = channel ? channel.name : tr('choose');
    document.getElementById('local-clock').textContent = clockText(Date.now());
    document.getElementById('program-time').textContent = dateTimeText(programme.start) + tr('timeRangeSeparator') + clockText(programme.stop);
    document.getElementById('program-until').textContent = '';
    document.getElementById('program-title').textContent = programme.title || tr('noCurrentProgram');
    document.getElementById('program-description').textContent = programme.description || tr('noProgramDescription');
    document.getElementById('program-next').textContent = programme.start > Date.now() ? tr('guideNotStarted') : tr('guideSelectOk');
    var progress = programme.start <= Date.now() ? Math.max(0, Math.min(100, ((Date.now() - programme.start) / Math.max(1, programme.stop - programme.start)) * 100)) : 0;
    document.getElementById('program-progress-value').style.width = progress + '%';
  }
  function renderProgrammeGuide(channel) {
    guideChannel = channel || null;
    activeProgramme = null;
    var title = document.getElementById('programme-pane-title'), status = document.getElementById('programme-pane-status'), listElement = document.getElementById('programme-list');
    title.textContent = channel ? channel.name : tr('programme'); listElement.innerHTML = ''; guideEntries = [];
    if (!channel) { status.textContent = tr('guideChooseChannel'); return; }
    guideEntries = programmesFor(channel); var days = archiveDaysFor(channel);
    var synthetic = guideEntries.length && guideEntries[0].synthetic;
    status.textContent = synthetic ? tr('syntheticGuideNotice') : (days ? tr('guideArchiveDays').replace('{days}', days) : tr('guideArchiveUnavailable'));
    if (!guideEntries.length) { status.textContent += ' ' + tr('guideNoPrograms'); return; }
    var now = Date.now(), currentIndex = guideEntries.findIndex(function (item) { return item.start <= now && item.stop > now; });
    var playingArchive = archivePlayback && lastChannelIdentity(channel) === archivePlayback.identity;
    var archiveIndex = playingArchive ? guideEntries.findIndex(function (item) { return item.start === archivePlayback.start && item.stop === archivePlayback.stop; }) : -1;
    if (archiveIndex < 0 && playingArchive) archiveIndex = guideEntries.findIndex(function (item) { return item.start <= archivePlayback.start && item.stop > archivePlayback.start; });
    var nextIndex = guideEntries.findIndex(function (item) { return item.start >= now; });
    state.programmeIndex = archiveIndex >= 0 ? archiveIndex : currentIndex >= 0 ? currentIndex : nextIndex >= 0 ? nextIndex : 0;
    guideEntries.forEach(function (item, index) {
      var entry = document.createElement('button'), time = document.createElement('time'), label = document.createElement('span'), liveBadge = document.createElement('span'), archiveIcon = document.createElement('span');
      var isCurrentProgramme = item.start <= now && item.stop > now;
      entry.className = 'programme-entry' + (isCurrentProgramme ? ' current' : '') + (item.start < now ? ' past' : '') + (isCurrentProgramme && !item.synthetic ? ' live-now' : '') + (index === state.programmeIndex ? ' selected' : '');
      entry.dataset.programmeIndex = index; time.textContent = dateTimeText(item.start); label.className = 'programme-title'; label.textContent = item.title || tr('unnamed'); entry.appendChild(time); entry.appendChild(label);
      if (isCurrentProgramme && !item.synthetic) { liveBadge.className = 'programme-live-indicator'; liveBadge.setAttribute('aria-label', 'LIVE'); liveBadge.title = 'LIVE'; liveBadge.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M7.1 7.1a7 7 0 0 0 0 9.8M16.9 7.1a7 7 0 0 1 0 9.8M3.8 3.8a11.6 11.6 0 0 0 0 16.4M20.2 3.8a11.6 11.6 0 0 1 0 16.4"/><circle cx="12" cy="12" r="1.7"/></svg>'; entry.appendChild(liveBadge); }
      if (days > 0 && item.start < now && !item.synthetic) { archiveIcon.className = 'programme-archive-indicator'; archiveIcon.textContent = '◷'; archiveIcon.setAttribute('aria-label', tr('archiveAvailable')); archiveIcon.title = tr('archiveAvailable'); entry.appendChild(archiveIcon); }
      entry.addEventListener('focus', function () { state.programmeIndex = index; previewProgramme(channel, item); });
      entry.addEventListener('click', function () { chooseProgramme(channel, item); });
      listElement.appendChild(entry);
    });
    previewProgramme(channel, guideEntries[state.programmeIndex]);
    scrollProgrammeIntoView(state.programmeIndex, false);
  }
  function scrollProgrammeIntoView(index, focusEntry) {
    var listElement = document.getElementById('programme-list'), entry = document.querySelector('#programme-list [data-programme-index="' + index + '"]');
    if (!listElement || !entry) return;
    var top = entry.offsetTop - listElement.offsetTop, bottom = top + entry.offsetHeight;
    if (top < listElement.scrollTop) listElement.scrollTop = top;
    else if (bottom > listElement.scrollTop + listElement.clientHeight) listElement.scrollTop = bottom - listElement.clientHeight;
    if (focusEntry) entry.focus();
  }
  function previewChannel(channel) {
    if (!channel || guideChannel === channel) return;
    guideChannel = channel;
    activeProgramme = null;
    renderProgramInfo(channel);
    renderProgrammeGuide(channel);
  }
  function chooseProgramme(channel, programme) {
    if (window.TeledenizioParentalControl.isProtected(channel) && !window.TeledenizioParentalControl.isAuthorized()) {
      window.TeledenizioParentalControl.requestPin(tr('parentalUnlockPrompt'), function (ok) { if (ok) chooseProgramme(channel, programme); });
      return;
    }
    previewProgramme(channel, programme);
    var action = window.TeledenizioProgrammeAction.resolve(programme, Date.now());
    if (action === 'synthetic') { showToast(tr('syntheticGuideNotPlayable')); return; }
    var now = Date.now();
    if (action === 'live') {
      var alreadySelected = currentChannel && favoriteKey(channel) === favoriteKey(currentChannel);
      if (alreadySelected && archivePlayback) fallbackToLive(channel);
      else selectChannel(channel);
      return;
    }
    if (action === 'upcoming') { showToast(tr('guideNotStarted')); return; }
    var url = window.TeledenizioCatchupURL.build(channel, programme);
    if (!url) { showToast(tr('guideArchiveMissing')); return; }
    activeProgramme = programme; currentChannel = channel; archivePlayback = { identity:lastChannelIdentity(channel), start:programme.start, stop:programme.stop, title:programme.title || '', position:0, savedAt:Date.now() };
    addRecentlyViewed(channel);
    try { localStorage.setItem(lastChannelStorageKey(), JSON.stringify({ identity:lastChannelIdentity(channel), group:'recent' })); localStorage.setItem(lastArchiveStorageKey(), JSON.stringify(archivePlayback)); } catch (_) {}
    manager.stop(); manager.setContentKind('archive'); manager.play(url).then(function () { setTimeout(saveArchiveProgress, 1000); }).catch(function (error) { logError('Архив · ' + channel.name, error); document.getElementById('player-status').textContent = tr('playbackFailed'); });
  }
  function moveProgrammeSelection(delta) {
    if (!guideEntries.length) return;
    state.programmeIndex = Math.max(0, Math.min(guideEntries.length - 1, state.programmeIndex + delta));
    var entry = document.querySelector('#programme-list [data-programme-index="' + state.programmeIndex + '"]'); if (entry) entry.focus();
  }
  function returnToGroups() {
    window.TeledenizioViewState.enterGroups(state, document.querySelector('.workspace'));
    var selectedGroup = document.querySelector('#group-list [data-group="' + state.group + '"]'); if (selectedGroup) selectedGroup.focus();
    setTimeout(function () { manager.updateDisplayRect(); }, 0);
  }
  function refreshCurrentGuide(channel) {
    channel = channel || guideChannel || currentChannel; if (!channel) return;
    var isVisible = guideChannel === channel, count = programmesFor(channel).length;
    if (guideSettleTimer) { clearTimeout(guideSettleTimer); guideSettleTimer = null; }
    if (isVisible && count > 0 && count < 12) {
      var identity = lastChannelIdentity(channel);
      guideSettleTimer = setTimeout(function () { guideSettleTimer = null; if (guideChannel && lastChannelIdentity(guideChannel) === identity) renderSettledGuide(channel); }, 5000);
      return;
    }
    renderSettledGuide(channel);
  }
  function renderSettledGuide(channel) {
    var isVisible = guideChannel === channel, restoreFocus = isVisible && document.activeElement && document.activeElement.classList.contains('programme-entry'), previous = isVisible ? activeProgramme : null;
    if (isVisible) { renderProgramInfo(channel); renderProgrammeGuide(channel); if (previous && guideEntries.length) { var match = guideEntries.findIndex(function (item) { return item.start === previous.start && item.title === previous.title; }); if (match >= 0) { state.programmeIndex = match; previewProgramme(channel, guideEntries[match]); } } }
    saveGuideCache(channel);
    if (restoreFocus) { var entry = document.querySelector('#programme-list [data-programme-index="' + state.programmeIndex + '"]'); if (entry) entry.focus(); }
  }
  function persistEpgChanges(result, playlist) {
    if (!result) return false;
    if (result.changed) { try { localStorage.setItem('teledenizio.channels', JSON.stringify(channels)); if (playlist && playlist.id) localStorage.setItem('teledenizio.channels.' + playlist.id, JSON.stringify(channels)); } catch (error) { logError('Кэш EPG', error); } }
    (result.changedChannels || []).forEach(function (channel) { if (!channel.epgProgrammes || !channel.epgProgrammes.length) clearGuideCache(channel); });
    if (guideChannel && result.changedChannels && result.changedChannels.indexOf(guideChannel) >= 0) refreshCurrentGuide(guideChannel);
    if (currentChannel && currentChannel !== guideChannel && result.changedChannels && result.changedChannels.indexOf(currentChannel) >= 0) saveGuideCache(currentChannel);
    return !!result.changed;
  }

  function selectChannel(channel, onReady) {
    if (window.TeledenizioParentalControl.isProtected(channel) && !window.TeledenizioParentalControl.isAuthorized()) {
      window.TeledenizioParentalControl.requestPin(tr('parentalUnlockPrompt'), function (ok) { if (ok) selectChannel(channel, onReady); });
      return false;
    }
    var sameChannel = !!currentChannel && favoriteKey(channel) === favoriteKey(currentChannel);
    var preserveArchive = sameChannel && archivePlayback && archivePlayback.identity === lastChannelIdentity(channel);
    currentChannel = channel;
    guideChannel = channel;
    addRecentlyViewed(channel);
    if (!preserveArchive) { archivePlayback = null; try { localStorage.removeItem(lastArchiveStorageKey()); } catch (_) {} }
    try { localStorage.setItem(lastChannelStorageKey(), JSON.stringify({ identity:lastChannelIdentity(channel), group:state.group })); } catch (_) {}
    updatePlayingHighlight();
    renderProgramInfo(channel);
    renderProgrammeGuide(channel); saveGuideCache(channel);
    manager.setContentKind('live');
    if (!preserveArchive && channel.url) { manager.stop(); manager.play(channel.url).catch(function (e) { logError('Плеер · ' + manager.mode, e); document.getElementById('player-status').textContent = tr('playbackFailed'); }); }
    else if (!channel.url) document.getElementById('player-status').textContent = tr('testChannelReady');
    if (guideEntries.length) scrollProgrammeIntoView(state.programmeIndex, true);
    if (typeof onReady === 'function') onReady();
    return true;
  }
  function renderAudioTrackButton() {
    var tracks = manager.getAudioTracks();
    ['audio-track-button','vod-audio-track-button'].forEach(function (id) {
      var button = document.getElementById(id); if (!button) return;
      if (tracks.length < 2) { button.classList.add('hidden'); return; }
      var selected = tracks.filter(function (track) { return track.selected; })[0] || tracks.filter(function (track) { return String(track.index) === button.dataset.value; })[0] || tracks[0];
      button.dataset.value = String(selected.index);
      button.textContent = tr('audioTrack') + ': ' + selected.label + '  ›';
      button.setAttribute('aria-label', tr('audioTrack') + ': ' + selected.label);
      button.classList.remove('hidden');
    });
  }
  function chooseAudioTrack(button) {
    var tracks = manager.getAudioTracks();
    if (tracks.length < 2) { button.classList.add('hidden'); return; }
    window.TeledenizioRemoteControls.openChoice(button, tracks.map(function (track) { return { value:String(track.index), label:track.label.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;') }; }), tr('audioTrack'), function (option) {
      if (manager.selectAudioTrack(option.value)) { button.dataset.value = String(option.value); setTimeout(renderAudioTrackButton, 0); }
    });
  }
  function restoreLastChannel() {
    var saved;
    try { saved = JSON.parse(localStorage.getItem(lastChannelStorageKey()) || 'null'); } catch (_) { saved = null; }
    if (!saved || !saved.identity || !channels.length) return false;
    var channel = channels.filter(function (candidate) { return lastChannelIdentity(candidate) === saved.identity; })[0];
    if (!channel && /^id:/.test(saved.identity)) channel = channels.filter(function (candidate) { return candidate.tvgId && 'id:' + candidate.tvgId.trim().toLowerCase() === saved.identity; })[0];
    if (!channel && /^name:/.test(saved.identity)) channel = channels.filter(function (candidate) { return 'name:' + (candidate.name || '').trim().toLowerCase() === saved.identity; })[0];
    if (!channel) return false;
    var group = recentEnabled() && recentList().some(function (item) { return recentIdentity(item) === recentIdentity(channel); }) ? 'recent' : 'all';
    state.group = group;
    document.getElementById('group-title').textContent = group === 'all' ? tr('all') : group === 'favorites' ? tr('fav') : group === 'recent' ? tr('recentlyViewed') : (channel.groupLabel || group);
    render();
    var index = state.filtered.findIndex(function (candidate) { return lastChannelIdentity(candidate) === saved.identity; });
    if (index < 0 && state.group !== 'all') { state.group = 'all'; document.getElementById('group-title').textContent = tr('all'); render(); index = state.filtered.findIndex(function (candidate) { return lastChannelIdentity(candidate) === saved.identity; }); }
    if (index < 0) return false;
    state.index = index; window.TeledenizioViewState.enterChannels(state, document.querySelector('.workspace')); renderChannelWindow();
    var resumeArchive = null; try { resumeArchive = JSON.parse(localStorage.getItem(lastArchiveStorageKey()) || 'null'); } catch (_) {}
    selectChannel(state.filtered[index], function () { if (resumeArchive && resumeArchive.identity === lastChannelIdentity(channel)) resumeLastArchive(channel, resumeArchive); });
    setTimeout(function () { manager.updateDisplayRect(); }, 0);
    return true;
  }
  function resumeLastArchive(channel, saved) {
    restoreGuideCache(channel);
    var now = Date.now(), days = archiveDaysFor(channel), programmes = Array.isArray(channel.epgProgrammes) ? channel.epgProgrammes : [];
    if (!days || !saved.start || !saved.stop || saved.start >= now || now - saved.stop > days * 86400000) { discardLastArchive(); return; }
    var programme = programmes.filter(function (item) { return item.start === saved.start && item.stop === saved.stop && item.start < now; })[0];
    if (!programme) { discardLastArchive(); return; }
    var url = window.TeledenizioCatchupURL.build(channel, programme);
    if (!url) { discardLastArchive(); return; }
    activeProgramme = programme; currentChannel = channel; archivePlayback = saved; manager.stop(); manager.setContentKind('archive');
    previewProgramme(channel, programme);
    var programmeIndex = guideEntries.findIndex(function (item) { return item.start === programme.start && item.stop === programme.stop; });
    if (programmeIndex >= 0) { state.programmeIndex = programmeIndex; scrollProgrammeIntoView(programmeIndex, true); }
    manager.play(url).then(function () {
      var attempts = 0, target = Math.max(0, Number(saved.position) || 0), timer = setInterval(function () {
        if (archivePlayback !== saved || currentChannel !== channel) { clearInterval(timer); return; }
        attempts++;
        var timeline = manager.getTimeline(), end = Number(timeline.end), start = Number(timeline.start) || 0;
        if (isFinite(end) && end > start + target + 2) {
          clearInterval(timer);
          if (target > 2 && manager.seekToPosition(start + target)) { document.getElementById('player-status').textContent = tr('playbackResumed'); return; }
          if (target <= 2) return;
          fallbackToLive(channel); return;
        }
        if (attempts >= 20) { clearInterval(timer); fallbackToLive(channel); }
      }, 1000);
    }).catch(function (error) { logError('Возобновление архива', error); fallbackToLive(channel); });
  }
  function discardLastArchive() { archivePlayback = null; try { localStorage.removeItem(lastArchiveStorageKey()); } catch (_) {} }
  function fallbackToLive(channel) {
    discardLastArchive(); activeProgramme = null; renderProgramInfo(channel); renderProgrammeGuide(channel); manager.stop(); manager.setContentKind('live');
    if (channel.url) manager.play(channel.url).catch(function (error) { logError('Возврат к прямому эфиру', error); });
  }
  function clockText(timestamp) { var language = localStorage.getItem('teledenizio.lang') || 'en', locales = { ru:'ru-RU', en:'en-GB', lt:'lt-LT', lv:'lv-LV', ro:'ro-RO' }; return window.TeledenizioFullscreenClock.format(timestamp, locales[language] || 'en-GB'); }
  function renderProgramInfo(channel) {
    activeProgramme = null;
    document.getElementById('now-label').textContent = tr('now');
    document.getElementById('now-title').textContent = channel ? channel.name : tr('choose');
    document.getElementById('local-clock').textContent = clockText(Date.now());
    var info = channel && channel.epgCurrent, current = info && info.current, next = info && info.next;
    document.getElementById('program-time').textContent = current ? clockText(current.start) + tr('timeRangeSeparator') + clockText(current.stop) : '--:--' + tr('timeRangeSeparator') + '--:--';
    document.getElementById('program-until').textContent = current ? tr('untilTime') + clockText(current.stop) : '';
    document.getElementById('program-title').textContent = current ? current.title : tr('noCurrentProgram');
    document.getElementById('program-description').textContent = current ? (current.description || tr('noProgramDescription')) : '';
    document.getElementById('program-next').textContent = next ? tr('nextAt') + clockText(next.start) + ' · ' + next.title : '';
    var progress = current ? Math.max(0, Math.min(100, ((Date.now() - current.start) / Math.max(1, current.stop - current.start)) * 100)) : 0;
    document.getElementById('program-progress-value').style.width = progress + '%';
  }
  function updateProgramClock() {
    window.TeledenizioFullscreenClock.refresh();
    var displayChannel = guideChannel || currentChannel;
    if (!displayChannel) { document.getElementById('local-clock').textContent = clockText(Date.now()); return; }
    if (activeProgramme) { document.getElementById('local-clock').textContent = clockText(Date.now()); return; }
    var info = displayChannel.epgCurrent;
    if (info && info.next && info.current && Date.now() >= info.current.stop) {
      displayChannel.epgCurrent = { current:info.next, next:null };
      displayChannel.program = info.next.title;
      try { localStorage.setItem('teledenizio.channels', JSON.stringify(channels)); } catch (_) {}
    }
    renderProgramInfo(displayChannel);
  }
  function togglePlayback() {
    if (!manager.currentUrl) { startSelectedPlayback(); return; }
    if (manager.isPaused()) resumePlayback(); else pausePlayback();
  }
  function startSelectedPlayback() { var channel = currentChannel || state.filtered[state.index]; if (channel) selectChannel(channel); }
  function resumePlayback() {
    if (!manager.currentUrl) { startSelectedPlayback(); return; }
    var resumed = manager.resume();
    if (resumed && typeof resumed.catch === 'function') resumed.catch(function (error) { logError('Плеер · продолжение', error); document.getElementById('player-status').textContent = tr('playbackResumeFailed'); });
    document.getElementById('player-status').textContent = tr('playbackStarted'); updatePlayPauseButton();
  }
  function pausePlayback() {
    if (manager.currentUrl && !manager.isPaused()) { manager.pause(); document.getElementById('player-status').textContent = tr('playbackPaused'); }
    updatePlayPauseButton();
  }
  function updatePlayPauseButton() { var button = document.getElementById('video-play-pause'); if (!button) return; var paused = manager.isPaused(); button.textContent = paused ? '▶' : 'Ⅱ'; button.setAttribute('aria-label', tr(paused ? 'resume' : 'pause')); }
  function seekStepSeconds() { return Math.max(10, Math.min(60, Number(localStorage.getItem('teledenizio.seekStep')) || 10)); }
  function formatSeekTime(value) { value = Math.max(0, Math.floor(Number(value) || 0)); var hours = Math.floor(value / 3600), minutes = Math.floor((value % 3600) / 60), seconds = value % 60, pad = function (number) { return number < 10 ? '0' + number : String(number); }; return hours ? hours + ':' + pad(minutes) + ':' + pad(seconds) : minutes + ':' + pad(seconds); }
  function updateSeekFeedback() {
    var timeline = manager.getTimeline(), position = Number(timeline.position), start = Number(timeline.start) || 0, duration = Number(timeline.duration), end = Number(timeline.end);
    if (!isFinite(position)) position = 0;
    var total = isFinite(duration) && duration > 0 ? duration : (isFinite(end) ? Math.max(0, end - start) : 0);
    var slider = document.getElementById('seek-feedback'), track = slider.querySelector('.seek-feedback-track'), hasRange = total > 0 && isFinite(position), percent = hasRange ? Math.max(0, Math.min(100, ((position - start) / total) * 100)) : 0;
    var clock = new Date(), pad = function (number) { return number < 10 ? '0' + number : String(number); }, label = hasRange ? formatSeekTime(position - start) + ' / ' + formatSeekTime(total) : (manager.getContentKind() === 'live' ? 'LIVE · ' + pad(clock.getHours()) + ':' + pad(clock.getMinutes()) : '--:-- / --:--');
    document.getElementById('seek-position').textContent = label; document.getElementById('seek-feedback-value').style.width = percent + '%';
    track.classList.toggle('unavailable', !hasRange); slider.setAttribute('aria-disabled', hasRange ? 'false' : 'true');
    slider.setAttribute('aria-valuemax', String(Math.max(0, total))); slider.setAttribute('aria-valuenow', String(Math.max(0, position - start))); slider.setAttribute('aria-valuetext', label);
  }
  function startTimelineRefresh() { updateSeekFeedback(); if (seekFeedbackTimer) clearInterval(seekFeedbackTimer); seekFeedbackTimer = setInterval(updateSeekFeedback, 1000); }
  function stopTimelineRefresh() { if (seekFeedbackTimer) clearInterval(seekFeedbackTimer); seekFeedbackTimer = null; if (seekFeedbackHideTimer) clearTimeout(seekFeedbackHideTimer); seekFeedbackHideTimer = null; }
  function resetControlsHideTimer() {
    var shell = document.getElementById('video-shell'); if (!shell || !shell.classList.contains('fullscreen')) return;
    shell.classList.remove('controls-hidden'); if (controlsHideTimer) clearTimeout(controlsHideTimer);
    var delay = [5,10,15,20,30].indexOf(Number(localStorage.getItem('teledenizio.controlsHide'))) >= 0 ? Number(localStorage.getItem('teledenizio.controlsHide')) : 5;
    controlsHideTimer = setTimeout(function () { if (!shell.classList.contains('fullscreen')) return; if (document.activeElement && (document.activeElement.id === 'seek-feedback' || document.activeElement.closest && document.activeElement.closest('#video-transport'))) shell.focus(); shell.classList.add('controls-hidden'); }, delay * 1000);
  }
  function showSeekFeedback() {
    var feedback = document.getElementById('seek-feedback');
    feedback.classList.add('visible'); updateSeekFeedback();
    if (seekFeedbackTimer) clearInterval(seekFeedbackTimer);
    if (seekFeedbackHideTimer) clearTimeout(seekFeedbackHideTimer);
    seekFeedbackTimer = setInterval(updateSeekFeedback, 1000);
    seekFeedbackHideTimer = setTimeout(function () { feedback.classList.remove('visible'); if (!document.getElementById('video-shell').classList.contains('fullscreen')) { if (seekFeedbackTimer) clearInterval(seekFeedbackTimer); seekFeedbackTimer = null; } }, 2500);
  }
  function updateSeekButtonLabels() { var step = seekStepSeconds(), backward = document.getElementById('seek-backward'), forward = document.getElementById('seek-forward'); if (!backward || !forward) return; var suffix = tr('secondsShort'); backward.textContent = '−' + step + suffix; forward.textContent = '+' + step + suffix; backward.setAttribute('aria-label', tr('seekBackward').replace('{seconds}', step)); forward.setAttribute('aria-label', tr('seekForward').replace('{seconds}', step)); }
  function seekPlayback(seconds) {
    if (manager.getContentKind() === 'live' && localStorage.getItem('teledenizio.liveSeek') !== 'true') { showToast(tr('liveSeekDisabled')); return false; }
    if (!manager.seekBy(seconds)) { showToast(tr('seekUnavailable')); return false; }
    showSeekFeedback();
    return true;
  }
  function startSeekHold(direction) {
    if (seekHoldDelay || seekHoldTimer) return;
    if (!seekPlayback(direction * seekStepSeconds())) return;
    seekHoldDelay = setTimeout(function () {
      seekHoldDelay = null;
      seekHoldTimer = setInterval(function () { if (!seekPlayback(direction * seekStepSeconds() * 3)) stopSeekHold(); }, 240);
    }, 500);
  }
  function stopSeekHold() {
    if (seekHoldDelay) { clearTimeout(seekHoldDelay); seekHoldDelay = null; }
    if (seekHoldTimer) { clearInterval(seekHoldTimer); seekHoldTimer = null; }
  }
  function mediaKeyAction(key) {
    if (key === 'MediaPlay') { resumePlayback(); return true; }
    if (key === 'MediaPause') { pausePlayback(); return true; }
    if (key === 'MediaPlayPause' || key === 'PlayPause' || key === 'MediaStop') {
      togglePlayback(); return true;
    }
    if (key === 'MediaRewind' || key === 'Rewind') { seekPlayback(-seekStepSeconds()); return true; }
    if (key === 'MediaFastForward' || key === 'FastForward') { seekPlayback(seekStepSeconds()); return true; }
    return false;
  }
  function switchChannelByRemote(direction) {
    if (!state.filtered.length || window.TeledenizioMediaLibrary.isOpen()) return false;
    var videoShell = document.getElementById('video-shell'), keepVideoFocus = document.activeElement === videoShell;
    var playingIndex = currentChannel ? state.filtered.findIndex(function (channel) { return favoriteKey(channel) === favoriteKey(currentChannel); }) : -1;
    var baseIndex = playingIndex >= 0 ? playingIndex : state.index;
    var nextIndex = Math.max(0, Math.min(state.filtered.length - 1, baseIndex + direction));
    if (nextIndex === baseIndex && playingIndex >= 0) return true;
    state.index = nextIndex;
    var row = list.querySelector('[data-index="' + nextIndex + '"]');
    if (!row) { renderChannelWindow(); row = list.querySelector('[data-index="' + nextIndex + '"]'); }
    if (!keepVideoFocus && row) row.focus();
    selectChannel(state.filtered[nextIndex]);
    if (keepVideoFocus) videoShell.focus();
    return true;
  }
  document.getElementById('audio-track-button').addEventListener('click', function () { chooseAudioTrack(this); });
  document.getElementById('vod-audio-track-button').addEventListener('click', function () { chooseAudioTrack(this); });
  window.addEventListener('teledenizio:tracks-changed', function () { setTimeout(renderAudioTrackButton, 0); });
  document.getElementById('channel-visibility-search').addEventListener('input', function () { groupVisibilityQuery = this.value || ''; renderGroupVisibility(); });
  document.getElementById('channel-visibility-bulk').addEventListener('click', function () {
    var query = groupVisibilityQuery.trim().toLowerCase(); if (!query) return;
    var matches = channels.filter(function (channel) { return channelVisibilityMatches(channel, query); });
    if (!matches.length) return;
    var hide = matches.some(function (channel) { return !isChannelHidden(channel); });
    window.TeledenizioChannelVisibility.setMany(matches, hide); renderGroupVisibility(); this.focus();
  });
  document.getElementById('global-search-button').addEventListener('click', openGlobalSearch);
  document.getElementById('close-global-search').addEventListener('click', closeGlobalSearch);
  document.getElementById('global-search-input').addEventListener('input', renderGlobalSearchResults);
  document.querySelectorAll('.search-scope').forEach(function (button) { button.addEventListener('click', function () { globalSearchScope = this.dataset.searchScope; document.querySelectorAll('.search-scope').forEach(function (item) { item.classList.toggle('active', item === button); }); renderGlobalSearchResults(); button.focus(); }); });
  window.addEventListener('resize', function () { manager.updateDisplayRect(); });
  document.querySelectorAll('.buffer-choice').forEach(function (button) { button.addEventListener('click', function () { document.getElementById('settings-buffer').value = button.dataset.buffer; updateBufferChoices(button.dataset.buffer); }); });
  document.getElementById('video-shell').addEventListener('click', function (event) { if (event.target && event.target.closest && (event.target.closest('.video-transport-button') || event.target.closest('#seek-feedback'))) return; this.focus(); });
  var videoShellElement = document.getElementById('video-shell');
  ['pointermove','pointerdown','mousemove','touchstart'].forEach(function (name) { videoShellElement.addEventListener(name, resetControlsHideTimer, { passive:true }); });
  function seekToPointer(event) {
    var slider = document.getElementById('seek-feedback'), rect = slider.querySelector('.seek-feedback-track').getBoundingClientRect(), timeline = manager.getTimeline(), start = Number(timeline.start) || 0, end = Number(timeline.end), ratio = Math.max(0, Math.min(1, (event.clientX - rect.left) / Math.max(1, rect.width)));
    if (manager.getContentKind() === 'live' && localStorage.getItem('teledenizio.liveSeek') !== 'true') { showToast(tr('liveSeekDisabled')); return false; }
    if (!isFinite(end) || end <= start || !manager.seekToPosition(start + ratio * (end - start))) { showToast(tr('seekUnavailable')); return false; }
    showSeekFeedback(); resetControlsHideTimer(); return true;
  }
  var seekingWithPointer = false, lastPointerSeek = 0;
  document.getElementById('seek-feedback').addEventListener('pointerdown', function (event) {
    if (event.button !== undefined && event.button !== 0) return;
    this.focus(); resetControlsHideTimer();
    if (!event.target.closest || !event.target.closest('.seek-feedback-track')) return;
    seekingWithPointer = true; lastPointerSeek = Date.now(); if (this.setPointerCapture && event.pointerId !== undefined) this.setPointerCapture(event.pointerId);
    seekToPointer(event); event.preventDefault();
  });
  document.getElementById('seek-feedback').addEventListener('pointermove', function (event) {
    if (!seekingWithPointer) return;
    if (Date.now() - lastPointerSeek >= 120) { lastPointerSeek = Date.now(); seekToPointer(event); }
  });
  document.getElementById('seek-feedback').addEventListener('pointerup', function (event) { if (seekingWithPointer) seekToPointer(event); seekingWithPointer = false; });
  document.getElementById('seek-feedback').addEventListener('pointercancel', function () { seekingWithPointer = false; });
  document.getElementById('seek-feedback').addEventListener('click', function (event) {
    if (!event.target.closest || !event.target.closest('.seek-feedback-track')) return;
    if (Date.now() - lastPointerSeek < 300) return;
    seekToPointer(event);
  });
  document.getElementById('video-shell').addEventListener('dblclick', function (event) { if (event.target && event.target.closest && event.target.closest('.video-transport-button')) return; toggleFullscreen(); });
  document.getElementById('seek-backward').addEventListener('click', function () { seekPlayback(-seekStepSeconds()); });
  document.getElementById('seek-forward').addEventListener('click', function () { seekPlayback(seekStepSeconds()); });
  document.getElementById('video-play-pause').addEventListener('click', togglePlayback);
  document.getElementById('video-exit-fullscreen').addEventListener('click', toggleFullscreen);
  window.addEventListener('teledenizio:seek-error', function () { stopSeekHold(); showToast(tr('seekUnavailable')); });
  document.getElementById('settings-button').addEventListener('click', openSettings);
  document.getElementById('favorites-mode-toggle').addEventListener('click', function () { if (favoriteDraft) finishFavoriteMode(); else startFavoriteMode(); });
  document.getElementById('close-settings').addEventListener('click', closeSettings);
  document.getElementById('cancel-settings').addEventListener('click', closeSettings);
  document.getElementById('save-settings').addEventListener('click', saveSettings);
  window.TeledenizioPlaylistSettings.init(); window.TeledenizioEPGSettings.init(); window.TeledenizioProviderTemplates.initialize();
  window.addEventListener('teledenizio:playlist-template-added', function (event) {
    var active = window.TeledenizioPlaylistSettings.getActive();
    if (active && event.detail && active.url === event.detail.url) refreshPlaylist(active.url, false, true).catch(function () {});
  });
  window.TeledenizioDiagnostics.subscribe(renderDiagnostics);
  document.getElementById('clear-diagnostics').addEventListener('click', function () { selectedDiagnosticId = ''; window.TeledenizioDiagnostics.clear(); });
  document.getElementById('reset-all-data').addEventListener('click', function () {
    window.TeledenizioParentalControl.requestPin(tr('resetDataPinPrompt'), function (accepted) {
      if (!accepted) return;
      document.getElementById('reset-data-modal').classList.remove('hidden'); document.getElementById('cancel-reset-data').focus();
    });
  });
  document.getElementById('cancel-reset-data').addEventListener('click', closeResetDialog);
  document.getElementById('confirm-reset-data').addEventListener('click', resetAllAppData);
  document.getElementById('reset-success-ok').addEventListener('click', function () { document.getElementById('reset-success-modal').classList.add('hidden'); focusWorkspaceSelection(); });
  window.addEventListener('teledenizio:epg-progress', updateEpgProgressUI);
  document.querySelectorAll('.settings-nav-item').forEach(function (item) { item.addEventListener('click', function () {
    showSettingsPane(item.dataset.settings, false);
  }); });
  document.getElementById('parental-settings-unlock').addEventListener('click', function () {
    if (window.TeledenizioParentalControl.authorizeSettingsEntry(document.getElementById('parental-settings-pin').value)) setParentalSettingsUnlocked(true);
    else { document.getElementById('parental-settings-pin-error').textContent = tr('parentalPinIncorrect'); document.getElementById('parental-settings-pin').focus(); }
  });
  document.getElementById('parental-settings-cancel').addEventListener('click', function () { showSettingsPane('playlists', true); });
  document.getElementById('parental-settings-pin').addEventListener('input', function () { this.value = this.value.replace(/\D/g, '').slice(0, 4); });
  document.getElementById('parental-pin-submit').addEventListener('click', function () { window.TeledenizioParentalControl.submitPin(); });
  document.getElementById('parental-pin-cancel').addEventListener('click', function () { window.TeledenizioParentalControl.cancelPin(); });
  document.getElementById('parental-pin-input').addEventListener('input', function () { this.value = this.value.replace(/\D/g, '').slice(0, 4); });
  document.getElementById('parental-search').addEventListener('input', function () { renderParentalSettings(); });
  document.getElementById('parental-save-pin').addEventListener('click', function () {
    var result = window.TeledenizioParentalControl.changePin(document.getElementById('parental-new-pin').value, document.getElementById('parental-confirm-pin').value), status = document.getElementById('parental-pin-change-status');
    status.textContent = result.ok ? tr('parentalPinChanged') : tr(result.reason === 'mismatch' ? 'parentalPinMismatch' : 'parentalPinFourDigits');
    if (result.ok) { document.getElementById('parental-new-pin').value = ''; document.getElementById('parental-confirm-pin').value = ''; }
  });
    document.getElementById('settings-language-choice').addEventListener('click', function () { openChoice(this, [{value:'ru',label:'Русский'},{value:'en',label:'English'},{value:'lt',label:'Lietuvių'},{value:'lv',label:'Latviešu'},{value:'ro',label:'Română'}]); });
  document.getElementById('refresh-playlist').addEventListener('click', function () {
    var button = this, active = window.TeledenizioPlaylistSettings.getActive();
    if (button.disabled) return;
    clearTimeout(button.feedbackTimer); button.disabled = true; button.textContent = tr('playlistUpdating');
    refreshPlaylist(active && active.url || '', false, true).then(function () {
      button.textContent = tr('playlistUpdatedButton');
      button.feedbackTimer = setTimeout(function () { button.textContent = tr('refresh'); button.disabled = false; }, 2500);
    }).catch(function () {
      button.textContent = tr('playlistUpdateFailedButton');
      button.feedbackTimer = setTimeout(function () { button.textContent = tr('refresh'); button.disabled = false; }, 3000);
    });
  });
  document.getElementById('refresh-epg').addEventListener('click', function () {
    if (window.TeledenizioEPG.getProgress().active) return;
    var active = window.TeledenizioPlaylistSettings.getActive(), sourceSettings = window.TeledenizioEPGSettings.readDraft();
    var selectedIds = active && active.allEpg === false ? (active.epgSourceIds || []) : sourceSettings.filter(function (source) { return source.enabled && source.url; }).map(function (source) { return source.id; });
    var status = document.getElementById('epg-status'); status.textContent = tr('loadingXmltv');
    window.TeledenizioEPG.refresh(getEpgChannels(), { playlistEpgUrl:active && active.epgUrl || '', loadFromPlaylist:!active || active.loadEpg !== false, assignment:active && active.allEpg === false ? 'selected' : 'all', selectedIds:selectedIds, force:true }).then(function (result) { status.textContent = result.message; persistEpgChanges(result, active); selectRecentIfIdle(); window.TeledenizioEPGSettings.syncStatus(); updateEpgProgressUI(); }).catch(function (error) { logError('EPG', error); status.textContent = error.message; updateEpgProgressUI(); });
    updateEpgProgressUI();
  });
  document.getElementById('close-playlist-result').addEventListener('click', function () { document.getElementById('playlist-save-modal').classList.add('hidden'); });
  document.getElementById('close-modal').addEventListener('click', function () { document.getElementById('playlist-modal').classList.add('hidden'); });
  document.getElementById('clear-playlist').addEventListener('click', function () { localStorage.removeItem('teledenizio.channels'); channels = []; manager.stop(); currentChannel = null; state.group = 'recent'; state.index = 0; render(); document.getElementById('playlist-message').textContent = tr('playlistCleared'); });
  document.getElementById('load-url').addEventListener('click', function () {
    var url = document.getElementById('playlist-url').value.trim(), message = document.getElementById('playlist-message');
    if (!url) { message.textContent = tr('playlistUrlRequired'); return; }
    message.textContent = tr('playlistLoading');
    localStorage.setItem('teledenizio.playlistUrl', url);
    refreshPlaylist(url, false).then(function () { document.getElementById('playlist-modal').classList.add('hidden'); }).catch(function () { message.textContent = tr('playlistLoadFailed'); });
  });
  document.getElementById('cancel-exit').addEventListener('click', hideExitDialog);
  document.getElementById('confirm-exit').addEventListener('click', confirmExit);
  // Tizen remotes can deliver key events to the focused control instead of
  // the app root.  AquaPlay normalises them at document level, so do the
  // same here and keep focus movement under our control.
  document.addEventListener('keydown', function (event) {
    var key = event.key, code = event.keyCode;
    var resetProgress = document.getElementById('reset-progress-modal'), resetSuccess = document.getElementById('reset-success-modal');
    if (!resetProgress.classList.contains('hidden')) { event.preventDefault(); return; }
    if (!resetSuccess.classList.contains('hidden')) { if (key === 'Enter' || code === 13) document.getElementById('reset-success-ok').click(); else if (key.indexOf('Arrow') === 0) document.getElementById('reset-success-ok').focus(); event.preventDefault(); return; }
    if (document.getElementById('video-shell').classList.contains('fullscreen')) resetControlsHideTimer();
    var isChannelUp = key === 'ChannelUp' || key === 'TVChannelUp' || code === 427, isChannelDown = key === 'ChannelDown' || key === 'TVChannelDown' || code === 428;
    if ((isChannelUp || isChannelDown) && document.getElementById('settings-modal').classList.contains('hidden') && document.getElementById('global-search-modal').classList.contains('hidden') && document.getElementById('parental-pin-modal').classList.contains('hidden') && !window.TeledenizioRemoteControls.isTextInput(document.activeElement)) { if (switchChannelByRemote(isChannelUp ? 1 : -1)) { event.preventDefault(); return; } }
    if (key === 'MediaPlayPause' || key === 'MediaPlay' || key === 'MediaPause' || key === 'MediaStop' || key === 'MediaRewind' || key === 'MediaFastForward' || key === 'Rewind' || key === 'FastForward' || code === 10252 || code === 415 || code === 19 || code === 413 || code === 412 || code === 417) { mediaKeyAction(code === 413 || key === 'MediaStop' ? 'MediaStop' : code === 412 || key === 'MediaRewind' || key === 'Rewind' ? 'MediaRewind' : code === 417 || key === 'MediaFastForward' || key === 'FastForward' ? 'MediaFastForward' : key === 'MediaPlay' || code === 415 ? 'MediaPlay' : key === 'MediaPause' || code === 19 ? 'MediaPause' : 'MediaPlayPause'); event.preventDefault(); return; }
    var exitKey = key === 'Escape' || key === 'Back' || key === 'XF86Back' || code === 10009;
    var resetDialog = document.getElementById('reset-data-modal');
    if (!resetDialog.classList.contains('hidden')) {
      var resetButtons = [document.getElementById('cancel-reset-data'), document.getElementById('confirm-reset-data')], resetIndex = resetButtons.indexOf(document.activeElement);
      if (exitKey) closeResetDialog();
      else if (key === 'Enter' || code === 13) { if (resetIndex < 0) resetButtons[0].focus(); else resetButtons[resetIndex].click(); }
      else if (key === 'ArrowLeft' || key === 'ArrowUp') resetButtons[Math.max(0, resetIndex - 1)].focus();
      else if (key === 'ArrowRight' || key === 'ArrowDown') resetButtons[Math.min(resetButtons.length - 1, resetIndex + 1)].focus();
      event.preventDefault(); return;
    }
    var focusedInput = document.activeElement, remoteControls = window.TeledenizioRemoteControls;
    if (remoteControls.isTextInput(focusedInput)) {
      if (exitKey && remoteControls.isEditing(focusedInput)) { remoteControls.endEdit(focusedInput); event.preventDefault(); return; }
      if (key === 'Enter' || code === 13) {
        if (remoteControls.isEditing(focusedInput)) remoteControls.endEdit(focusedInput);
        else remoteControls.beginEdit(focusedInput);
        event.preventDefault(); return;
      }
      if (remoteControls.isEditing(focusedInput) && (key === 'ArrowUp' || key === 'ArrowDown')) remoteControls.endEdit(focusedInput);
      else if (!remoteControls.isEditing(focusedInput) && (key === 'ArrowLeft' || key === 'ArrowRight')) { remoteControls.moveFromInput(focusedInput, key); event.preventDefault(); return; }
      // While an input is in edit mode, leave printable keys, deletion and
      // horizontal caret movement to the browser/TV keyboard. Modal-specific
      // navigation must not cancel native text entry.
      if (remoteControls.isEditing(focusedInput)) return;
    }
    var activeVideoShell = document.getElementById('video-shell');
    if (exitKey && activeVideoShell.classList.contains('fullscreen')) { toggleFullscreen(); event.preventDefault(); return; }
    var transport = document.getElementById('video-transport'), transportButtons = Array.prototype.slice.call(transport.querySelectorAll('button')), transportIndex = transportButtons.indexOf(document.activeElement), seekSlider = document.getElementById('seek-feedback');
    if (activeVideoShell.classList.contains('fullscreen') && document.activeElement === seekSlider) {
      if (key === 'ArrowLeft' || key === 'ArrowRight') seekPlayback((key === 'ArrowRight' ? 1 : -1) * seekStepSeconds());
      else if (key === 'ArrowDown') document.getElementById('seek-backward').focus();
      else if (key === 'ArrowUp') activeVideoShell.focus();
      event.preventDefault(); return;
    }
    if (activeVideoShell.classList.contains('fullscreen') && transportIndex >= 0) {
      if (key === 'Enter' || code === 13) transportButtons[transportIndex].click();
      else if (key === 'ArrowLeft' || key === 'ArrowRight') transportButtons[Math.max(0, Math.min(transportButtons.length - 1, transportIndex + (key === 'ArrowRight' ? 1 : -1)))].focus();
      else if (key === 'ArrowUp') seekSlider.focus();
      else if (key === 'ArrowDown') activeVideoShell.focus();
      event.preventDefault(); return;
    }
    if (window.TeledenizioRemoteControls.handleChoiceKey(event, exitKey)) return;
    var parentalPinModal = document.getElementById('parental-pin-modal');
    if (!parentalPinModal.classList.contains('hidden')) {
      if (exitKey) { window.TeledenizioParentalControl.cancelPin(); event.preventDefault(); }
      else if (key === 'Enter' && document.activeElement && document.activeElement.tagName === 'BUTTON') { document.activeElement.click(); event.preventDefault(); }
      else if (key === 'ArrowUp' || key === 'ArrowDown' || key === 'ArrowLeft' || key === 'ArrowRight') { remoteControls.moveFocus(parentalPinModal, key); event.preventDefault(); }
      return;
    }
    var playlistTemplateModal = document.getElementById('playlist-template-modal'), epgTemplateModal = document.getElementById('epg-template-modal');
    if (!playlistTemplateModal.classList.contains('hidden') || !epgTemplateModal.classList.contains('hidden')) {
      var activeTemplateModal = !playlistTemplateModal.classList.contains('hidden') ? playlistTemplateModal : epgTemplateModal;
      if (exitKey) activeTemplateModal.querySelector('.modal-actions .ghost').click();
      else if (key === 'Enter' && document.activeElement && document.activeElement.tagName === 'BUTTON') document.activeElement.click();
      else if (key === 'ArrowUp' || key === 'ArrowDown' || key === 'ArrowLeft' || key === 'ArrowRight') remoteControls.moveFocus(activeTemplateModal, key);
      event.preventDefault(); return;
    }
    if (!document.getElementById('playlist-save-modal').classList.contains('hidden')) {
      if (key === 'Enter' || exitKey) { document.getElementById('playlist-save-modal').classList.add('hidden'); if (!document.getElementById('settings-modal').classList.contains('hidden')) document.getElementById('refresh-playlist').focus(); event.preventDefault(); return; }
    }
    if (!document.getElementById('playlist-modal').classList.contains('hidden') && remoteControls.isTextInput(focusedInput) && !remoteControls.isEditing(focusedInput) && (key === 'ArrowUp' || key === 'ArrowDown')) { remoteControls.moveFromInput(focusedInput, key); event.preventDefault(); return; }
    var globalSearchModal = document.getElementById('global-search-modal');
    if (!globalSearchModal.classList.contains('hidden')) {
      var searchScopeButtons = Array.prototype.slice.call(globalSearchModal.querySelectorAll('.search-scope')), activeScopeIndex = searchScopeButtons.indexOf(document.activeElement);
      if (exitKey) { closeGlobalSearch(); event.preventDefault(); return; }
      if (key === 'ArrowDown' && document.activeElement === document.getElementById('global-search-input')) { var firstResult = document.querySelector('#global-search-results .global-search-result'); if (firstResult) firstResult.focus(); else searchScopeButtons[0].focus(); event.preventDefault(); return; }
      if (key === 'ArrowUp' && document.activeElement === document.getElementById('global-search-input')) { searchScopeButtons[searchScopeButtons.length - 1].focus(); event.preventDefault(); return; }
      if (key === 'ArrowUp' && document.activeElement && document.activeElement.classList.contains('global-search-result')) { var resultsList = Array.prototype.slice.call(document.querySelectorAll('.global-search-result')), resultIndex = resultsList.indexOf(document.activeElement); if (resultIndex <= 0) document.getElementById('global-search-input').focus(); else resultsList[resultIndex - 1].focus(); event.preventDefault(); return; }
      if ((key === 'ArrowLeft' || key === 'ArrowRight') && activeScopeIndex >= 0) { var scopeNext = activeScopeIndex + (key === 'ArrowRight' ? 1 : -1); if (scopeNext >= 0 && scopeNext < searchScopeButtons.length) searchScopeButtons[scopeNext].focus(); event.preventDefault(); return; }
      if (key === 'Enter' && document.activeElement && (document.activeElement.classList.contains('search-scope') || document.activeElement.classList.contains('global-search-result') || document.activeElement.id === 'close-global-search')) { document.activeElement.click(); event.preventDefault(); return; }
      return;
    }
    var playlistEditor = document.getElementById('playlist-editor-modal'), epgEditor = document.getElementById('epg-editor-modal');
    if (!epgEditor.classList.contains('hidden') && exitKey) { window.TeledenizioEPGSettings.closeEditor(); event.preventDefault(); return; }
    if (!playlistEditor.classList.contains('hidden') && exitKey) { document.getElementById('close-playlist-editor').click(); event.preventDefault(); return; }
    if (exitKey && favoriteDraft) { finishFavoriteMode(); event.preventDefault(); return; }
    if (exitKey) {
      if (window.TeledenizioMediaLibrary && window.TeledenizioMediaLibrary.isOpen()) { window.TeledenizioMediaLibrary.close(); event.preventDefault(); return; }
      if (!document.getElementById('exit-modal').classList.contains('hidden')) { var exitButtons = [document.getElementById('cancel-exit'), document.getElementById('confirm-exit')], exitIndex = exitButtons.indexOf(document.activeElement); if (key === 'Back' || key === 'Escape' || key === 'XF86Back' || code === 10009) { hideExitDialog(); } else if (exitIndex > -1 && (key === 'ArrowLeft' || key === 'ArrowUp')) { exitButtons[Math.max(0, exitIndex - 1)].focus(); } else if (exitIndex > -1 && (key === 'ArrowRight' || key === 'ArrowDown')) { exitButtons[Math.min(exitButtons.length - 1, exitIndex + 1)].focus(); } event.preventDefault(); return; }
      if (!document.getElementById('settings-modal').classList.contains('hidden')) {
        var currentSettingsPane = document.querySelector('.settings-pane:not(.hidden)');
        if (currentSettingsPane && !document.querySelector('.settings-nav-item:focus')) showSettingsPane(currentSettingsPane.id.replace('settings-pane-', ''), true);
        else closeSettings();
        event.preventDefault(); return;
      }
      if (!document.getElementById('exit-modal').classList.contains('hidden')) { hideExitDialog(); }
      else if (!document.getElementById('playlist-modal').classList.contains('hidden')) { document.getElementById('playlist-modal').classList.add('hidden'); document.getElementById('app').focus(); }
      else if (state.screen === 'channels' && document.activeElement && (document.activeElement.classList.contains('programme-entry') || document.activeElement.id === 'video-shell' || document.activeElement.id === 'program-info')) { focusFirstChannel(); }
      else if (state.screen === 'channels') { returnToGroups(); }
      else {
        if (state.group !== 'all') { state.group = 'all'; state.index = 0; document.getElementById('group-title').textContent = tr('all'); render(); var allGroup = document.querySelector('#group-list [data-group="all"]'); if (allGroup) allGroup.focus(); }
        else showExitDialog();
      }
      event.preventDefault(); return;
    }
    if (!document.getElementById('exit-modal').classList.contains('hidden')) { var exitButtons2 = [document.getElementById('cancel-exit'), document.getElementById('confirm-exit')], exitIndex2 = exitButtons2.indexOf(document.activeElement); if (key === 'ArrowLeft' || key === 'ArrowUp') exitButtons2[Math.max(0, exitIndex2 - 1)].focus(); if (key === 'ArrowRight' || key === 'ArrowDown') exitButtons2[Math.min(exitButtons2.length - 1, exitIndex2 + 1)].focus(); if (key === 'Enter' && document.activeElement && document.activeElement.tagName === 'BUTTON') document.activeElement.click(); event.preventDefault(); return; }
    if (!document.getElementById('settings-modal').classList.contains('hidden')) {
      var active = document.activeElement;
      var activeEditor = !epgEditor.classList.contains('hidden') ? epgEditor : (!playlistEditor.classList.contains('hidden') ? playlistEditor : null);
      var focusedSettingsNav = active && active.classList && active.classList.contains('settings-nav-item');
      var focusedSettingsPane = active && active.closest && active.closest('.settings-pane:not(.hidden)');
      if (!activeEditor && key === 'ArrowRight' && focusedSettingsNav) { showSettingsPane(active.dataset.settings, false); event.preventDefault(); return; }
      if (!activeEditor && key === 'ArrowLeft' && focusedSettingsPane && !(remoteControls.isEditing(active) && remoteControls.isTextInput(active))) { showSettingsPane(focusedSettingsPane.id.replace('settings-pane-', ''), true); event.preventDefault(); return; }
      if (activeEditor && activeEditor.contains(active)) {
        if (active && active.tagName === 'SELECT' && key === 'Enter') { openChoice(active); event.preventDefault(); return; }
        if (active && active.type === 'checkbox' && key === 'Enter') { active.checked = !active.checked; active.dispatchEvent(new Event('change', { bubbles:true })); event.preventDefault(); return; }
        if (key === 'Enter' && active && active.tagName === 'BUTTON') { active.click(); event.preventDefault(); return; }
      }
      // A setting changes only after OK opens the choice window and OK
      // confirms an item.  Do not let the browser change a native select
      // while the user is merely moving the remote.
      if (active && active.tagName === 'SELECT') {
        if (key === 'Enter' || key === 'ArrowLeft' || key === 'ArrowRight' || key === 'ArrowUp' || key === 'ArrowDown') {
          if (key === 'Enter') openChoice(active);
          else {
            var selectPane = document.querySelector('.settings-pane:not(.hidden)'), selectInPane = selectPane && selectPane.contains(active);
            var selectRoot = activeEditor && activeEditor.contains(active) ? activeEditor : (selectInPane ? selectPane : document.getElementById('settings-modal'));
            var movedInSelect = (key === 'ArrowUp' || key === 'ArrowDown') ? remoteControls.moveFocusInOrder(selectRoot, key) : remoteControls.moveFocus(selectRoot, key);
            if (!movedInSelect && key === 'ArrowDown') {
              if (selectInPane) document.getElementById('save-settings').focus();
              else if (activeEditor) document.getElementById(activeEditor === epgEditor ? 'save-epg-editor' : 'save-playlist-editor').focus();
            }
          }
          event.preventDefault();
          return;
        }
      }
      if (active && active.type === 'checkbox' && key === 'Enter') { active.checked = !active.checked; active.dispatchEvent(new Event('change', { bubbles:true })); event.preventDefault(); return; }
      var arrowKey = key === 'ArrowLeft' || key === 'ArrowRight' || key === 'ArrowUp' || key === 'ArrowDown';
      if (arrowKey && !(remoteControls.isEditing(active) && (key === 'ArrowLeft' || key === 'ArrowRight'))) {
        var currentPane = document.querySelector('.settings-pane:not(.hidden)');
        var inEditor = activeEditor && activeEditor.contains(active);
        var inPane = currentPane && currentPane.contains(active);
        var navigationRoot = inEditor ? activeEditor : (inPane ? currentPane : document.getElementById('settings-modal'));
        var saveButton = document.getElementById('save-settings'), cancelButton = document.getElementById('cancel-settings');
        if (!inEditor && active === saveButton && key === 'ArrowRight') cancelButton.focus();
        else if (!inEditor && active === cancelButton && key === 'ArrowLeft') saveButton.focus();
        else if (!inEditor && active === saveButton && key === 'ArrowUp') {
          var paneControls = currentPane ? Array.prototype.slice.call(currentPane.querySelectorAll('button,input,select,textarea,[tabindex]')).filter(function (control) { return !control.disabled && control.tabIndex >= 0 && !control.classList.contains('hidden') && !(control.parentElement && control.parentElement.closest('.hidden')); }) : [];
          if (paneControls.length) paneControls[paneControls.length - 1].focus();
        } else if (!((key === 'ArrowUp' || key === 'ArrowDown') ? remoteControls.moveFocusInOrder(navigationRoot, key) : remoteControls.moveFocus(navigationRoot, key)) && key === 'ArrowDown') {
          if (inPane) saveButton.focus();
          else if (inEditor) document.getElementById(activeEditor === epgEditor ? 'save-epg-editor' : 'save-playlist-editor').focus();
        }
        event.preventDefault(); return;
      }
      if (key === 'Enter' && active && active.tagName === 'BUTTON') { active.click(); event.preventDefault(); return; }
      return;
    }
    if ((key === 'Enter' || code === 13) && document.activeElement && document.activeElement.classList.contains('programme-entry')) {
      if (!event.repeat) chooseProgramme(guideChannel, guideEntries[Number(document.activeElement.dataset.programmeIndex)]);
      event.preventDefault(); return;
    }
    if ((key === 'Enter' || code === 13) && document.activeElement && document.activeElement.classList.contains('group')) { document.activeElement.click(); event.preventDefault(); return; }
    if ((key === 'Enter' || code === 13) && document.activeElement && document.activeElement.classList.contains('channel')) {
      if (event.repeat) { event.preventDefault(); return; }
      var chosenChannel = document.activeElement._channel;
      if (favoriteDraft) toggleFavorite(chosenChannel);
      else if (currentChannel && favoriteKey(currentChannel) === favoriteKey(chosenChannel)) { document.getElementById('video-shell').focus(); toggleFullscreen(); }
      else selectChannel(chosenChannel);
      event.preventDefault(); return;
    }
    if (key === 'ArrowLeft') {
      if (document.activeElement && document.activeElement.classList.contains('programme-entry')) { focusFirstChannel(); event.preventDefault(); return; }
      if (document.activeElement && document.activeElement.classList.contains('channel')) { if (state.screen === 'channels') returnToGroups(); else focusFirstGroup(); event.preventDefault(); return; }
    }
    if (key === 'ArrowRight') {
      if (document.activeElement && document.activeElement.classList.contains('programme-entry')) { document.getElementById('video-shell').focus(); event.preventDefault(); return; }
      if (document.activeElement === document.getElementById('global-search-button')) { document.getElementById('settings-button').focus(); event.preventDefault(); return; }
      if (document.activeElement === document.getElementById('settings-button')) { document.getElementById('favorites-mode-toggle').focus(); event.preventDefault(); return; }
      if (document.activeElement === document.getElementById('favorites-mode-toggle')) { var mediaButton = document.getElementById('media-library-button'); if (!mediaButton.classList.contains('hidden')) mediaButton.focus(); else document.getElementById('tv-return-button').focus(); event.preventDefault(); return; }
      if (favoriteDraft && document.activeElement && document.activeElement.classList.contains('channel')) { event.preventDefault(); return; }
      if (document.activeElement && document.activeElement.classList.contains('group')) { document.activeElement.click(); event.preventDefault(); return; }
      if (document.activeElement && document.activeElement.classList.contains('channel')) {
        if (state.screen === 'channels') { var firstProgramme = document.querySelector('#programme-list [data-programme-index="' + state.programmeIndex + '"]') || document.querySelector('#programme-list .programme-entry'); if (firstProgramme) firstProgramme.focus(); else document.getElementById('video-shell').focus(); }
        else document.getElementById('video-shell').focus();
        event.preventDefault(); return;
      }
    }
    if (document.activeElement && document.activeElement.classList.contains('programme-entry') && key === 'ArrowDown') { moveProgrammeSelection(1); event.preventDefault(); return; }
    if (document.activeElement && document.activeElement.classList.contains('programme-entry') && key === 'ArrowUp') { moveProgrammeSelection(-1); event.preventDefault(); return; }
    if (key === 'ArrowRight' && document.activeElement === document.getElementById('media-library-button')) { document.getElementById('tv-return-button').focus(); event.preventDefault(); return; }
    if (key === 'ArrowLeft' && document.activeElement === document.getElementById('tv-return-button')) { var mediaNav = document.getElementById('media-library-button'); if (!mediaNav.classList.contains('hidden')) mediaNav.focus(); else document.getElementById('favorites-mode-toggle').focus(); event.preventDefault(); return; }
    if (key === 'ArrowLeft' && document.activeElement === document.getElementById('media-library-button')) { document.getElementById('favorites-mode-toggle').focus(); event.preventDefault(); return; }
    if (key === 'ArrowLeft' && document.activeElement === document.getElementById('favorites-mode-toggle')) { document.getElementById('settings-button').focus(); event.preventDefault(); return; }
    if (key === 'ArrowLeft' && document.activeElement === document.getElementById('settings-button')) { document.getElementById('global-search-button').focus(); event.preventDefault(); return; }
    var videoShell = document.getElementById('video-shell');
    var programInfo = document.getElementById('program-info');
    if (document.activeElement === programInfo && (key === 'ArrowDown' || key === 'ArrowUp')) {
      var trackButton = document.getElementById('audio-track-button');
      if (key === 'ArrowDown' && !trackButton.classList.contains('hidden') && programInfo.scrollTop + programInfo.clientHeight >= programInfo.scrollHeight - 8) { trackButton.focus(); event.preventDefault(); return; }
      var scrollDelta = Math.max(100, Math.round(programInfo.clientHeight * 0.7));
      programInfo.scrollTop += key === 'ArrowDown' ? scrollDelta : -scrollDelta;
      event.preventDefault(); return;
    }
    if (document.activeElement && document.activeElement.classList.contains('audio-track-button')) {
      if (key === 'Enter') { document.activeElement.click(); event.preventDefault(); return; }
      if (key === 'ArrowUp') { if (document.activeElement.id === 'vod-audio-track-button') document.getElementById('media-library-favorite-toggle').focus(); else programInfo.focus(); event.preventDefault(); return; }
      if (key === 'ArrowLeft') { if (window.TeledenizioMediaLibrary.isOpen()) { var vodRows = document.querySelectorAll('#media-library-list .media-library-item'); if (vodRows.length) vodRows[vodRows.length - 1].focus(); } else { var audioProgramme = document.querySelector('#programme-list .programme-entry.selected') || document.querySelector('#programme-list .programme-entry'); if (audioProgramme) audioProgramme.focus(); else focusFirstChannel(); } event.preventDefault(); return; }
    }
    if (document.activeElement === programInfo && key === 'ArrowLeft') {
      var selectedProgramme = document.querySelector('#programme-list .programme-entry.selected') || document.querySelector('#programme-list .programme-entry');
      if (selectedProgramme) selectedProgramme.focus(); else focusFirstChannel();
      event.preventDefault(); return;
    }
    if (document.activeElement === videoShell) {
      if (key === 'Enter') { if (videoShell.classList.contains('fullscreen')) togglePlayback(); else toggleFullscreen(); event.preventDefault(); return; }
      if (key === 'ArrowLeft' && videoShell.classList.contains('fullscreen')) { startSeekHold(-1); event.preventDefault(); return; }
      if (key === 'ArrowRight' && videoShell.classList.contains('fullscreen')) { startSeekHold(1); event.preventDefault(); return; }
      if (key === 'ArrowLeft') { if (window.TeledenizioMediaLibrary.isOpen()) { var mediaRows = document.querySelectorAll('#media-library-list .media-library-item'); if (mediaRows.length) mediaRows[mediaRows.length - 1].focus(); } else focusFirstChannel(); event.preventDefault(); return; }
      if (key === 'ArrowUp' && videoShell.classList.contains('fullscreen')) { document.getElementById('seek-feedback').focus(); event.preventDefault(); return; }
      if (key === 'ArrowDown' && videoShell.classList.contains('fullscreen')) { var firstTransport = document.getElementById('seek-backward'); firstTransport.focus(); event.preventDefault(); return; }
      if (key === 'ArrowDown') { if (window.TeledenizioMediaLibrary.isOpen()) { var vodFavorite = document.getElementById('media-library-favorite-toggle'), vodAudio = document.getElementById('vod-audio-track-button'); if (!vodFavorite.classList.contains('hidden')) vodFavorite.focus(); else if (!vodAudio.classList.contains('hidden')) vodAudio.focus(); } else programInfo.focus(); event.preventDefault(); return; }
    }
    if (key === 'ArrowDown') {
      if (document.activeElement && document.activeElement.classList.contains('group')) { moveGroup(1); event.preventDefault(); return; }
      if (document.activeElement === document.getElementById('global-search-button') || document.activeElement === document.getElementById('settings-button') || document.activeElement === document.getElementById('favorites-mode-toggle') || document.activeElement === document.getElementById('media-library-button') || document.activeElement === document.getElementById('tv-return-button')) { focusFirstChannel(); event.preventDefault(); return; }
      moveChannelSelection(1); event.preventDefault(); return;
    }
    if (key === 'ArrowUp') {
      if (document.activeElement && document.activeElement.classList.contains('channel')) {
        if (state.index === 0) focusSettings(); else moveChannelSelection(-1);
        event.preventDefault(); return;
      }
      if (document.activeElement && document.activeElement.classList.contains('group')) { moveGroup(-1); event.preventDefault(); return; }
    }
  });
  document.addEventListener('keyup', function (event) { if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') stopSeekHold(); });
  window.addEventListener('blur', stopSeekHold);
  document.addEventListener('visibilitychange', function () { if (document.hidden) { saveArchiveProgress(); manager.stop(); } });
  try { if (window.tizen && tizen.tvinputdevice) ['ChannelUp','ChannelDown','MediaPlayPause','MediaPlay','MediaPause','MediaStop','MediaRewind','MediaFastForward'].forEach(function (keyName) { try { tizen.tvinputdevice.registerKey(keyName); } catch (_) {} }); } catch (_) {}
  applyVisualSettings({ font:localStorage.getItem('teledenizio.font') || 'normal', timeZone:localStorage.getItem('teledenizio.timeZone') || 'auto', fullscreenClock:localStorage.getItem('teledenizio.fullscreenClock') === 'true', clockPosition:localStorage.getItem('teledenizio.clockPosition') || 'right' }); localStorage.setItem('teledenizio.layout', 'list'); applyLanguage(localStorage.getItem('teledenizio.lang') || 'en'); render(); if (!firstLaunch) restoreLastChannel(); else { try { localStorage.setItem('teledenizio.initialized', 'true'); } catch (_) {} } updateProgramClock(); updateEpgProgressUI(); setInterval(updateProgramClock, 30000); setInterval(pollEpgProgress, 500); setInterval(saveArchiveProgress, 5000); refreshOnLaunch(); if (resetCompleted) { document.getElementById('reset-success-modal').classList.remove('hidden'); document.getElementById('reset-success-ok').focus(); }
})();

