(function (root) {
  'use strict';

  var storageKey = 'teledenizio.mediaLibrary.vportalLink';
  var readyKey = 'teledenizio.mediaLibrary.catalogReady';
  var connectionKey = 'teledenizio.mediaLibrary.connectionState';
  var favoritesKey = 'teledenizio.mediaLibrary.favorites';
  var recentKey = 'teledenizio.mediaLibrary.recent';
  var workspace = document.querySelector('.workspace');
  var linkInput = document.getElementById('media-library-link');
  var status = document.getElementById('media-library-source-status');
  var catalogStatus = document.getElementById('media-library-catalog-status');
  var catalogList = document.getElementById('media-library-list');
  var categoryList = document.getElementById('media-library-categories');
  var button = document.getElementById('media-library-button');
  var tvButton = document.getElementById('tv-return-button');
  var openedFrom = null, draft = '', playerManager = null, requestId = 0, pendingRequest = null;
  var path = [], selectedItem = null, activeLocalKey = '', pendingRemoval = null, localReturn = null, currentPageData = null, currentPage = null;
  var lastCategoryFocusTitle = '';
  var rootNavigationItems = [], rootPageDescriptor = null;

  function tr(key) { return window.teledenizioTranslate ? window.teledenizioTranslate(key) : key; }
  function diagnostic(message, details) {
    if (window.TeledenizioDiagnostics && typeof window.TeledenizioDiagnostics.error === 'function') window.TeledenizioDiagnostics.error(tr('mediaLibraryDiag'), tr(message), details || '');
  }
  function responseShape(data, raw) {
    if (typeof data === 'number' && isFinite(data)) return 'JSON number response code ' + data;
    if (typeof data === 'string') return 'JSON string response';
    if (Array.isArray(data)) return 'JSON array response';
    if (data && typeof data === 'object') return 'JSON object without a recognized VPortal catalog';
    return raw ? 'unrecognized response body' : 'empty response body';
  }
  function storedLink() { try { return localStorage.getItem(storageKey) || ''; } catch (_) { return ''; } }
  function parseLink(value) {
    var match = /^portal::(?:\[|%5b)key:([^\[\]\s<>"\\]{1,1024}?)(?:\]|%5d)(https?:\/\/[^\s<>"\\]+)$/i.exec(String(value || '').trim());
    if (!match || /[\u0000-\u001f\u007f]/.test(value)) return null;
    if (!/^https?:\/\/(?:\[[0-9a-f:.]+\]|[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?)(?::[0-9]{1,5})?(?:[/?][^#]*)?$/i.test(match[2])) return null;
    return { key:match[1], url:match[2] };
  }
  function parseSource(value) {
    var portal = parseLink(value);
    if (portal) return { kind:'vportal', key:portal.key, url:portal.url };
    var text = String(value || '').trim();
    if (!/^https?:\/\//i.test(text) || /[\u0000-\u0020<>"'\\]/.test(text)) return null;
    try { var parsed = new URL(text); if (!/^https?:$/.test(parsed.protocol) || !parsed.hostname) return null; }
    catch (_) { return null; }
    return { kind:'direct', url:text };
  }
  function isValidLink(value) { return !value || !!parseSource(value); }
  function childText(node, name) {
    var child = node.getElementsByTagName(name)[0];
    return child ? String(child.textContent || '').trim() : '';
  }
  function resolveSourceUrl(value, baseUrl) {
    if (!String(value || '').trim()) return '';
    try { var parsed = new URL(String(value || '').trim(), baseUrl); return /^https?:$/.test(parsed.protocol) ? parsed.href : ''; }
    catch (_) { return ''; }
  }
  function parseM3u(text) {
    var lines = String(text || '').replace(/^\uFEFF/, '').split(/\r?\n/), entries = [], current = null, forcedGroup = '';
    function genericGroup(value) { return !value || /^(без группы|ungrouped|no group|unknown)$/i.test(String(value).trim()); }
    lines.forEach(function (line) {
      line = line.trim(); if (!line) return;
      if (/^#EXTGRP:/i.test(line)) { var extGroup = line.slice(line.indexOf(':') + 1).trim(); if (current && genericGroup(current.group)) current.group = extGroup; else if (!current) forcedGroup = extGroup; return; }
      if (/^#EXTINF:/i.test(line)) {
        var comma = line.lastIndexOf(','), title = comma >= 0 ? line.slice(comma + 1).trim() : '';
        var group = /(?:^|\s)group-title="([^"]*)"/i.exec(line), logo = /(?:^|\s)tvg-logo="([^"]*)"/i.exec(line);
        var groupTitle = group && group[1] ? group[1].trim() : '';
        current = { title:title || tr('mediaLibraryUntitled'), group:genericGroup(groupTitle) ? (forcedGroup || groupTitle) : groupTitle, logo:logo ? logo[1] : '' }; forcedGroup = ''; return;
      }
      if (line.charAt(0) === '#') return;
      if (current && /^https?:\/\//i.test(line)) { current.url = line; current.type = 'stream'; current.adult = /\b(?:xxx|adult)\b/i.test(current.title + ' ' + current.group); entries.push(current); }
      current = null;
    });
    if (!entries.length) return null;
    var groups = Object.create(null), order = [];
    entries.forEach(function (entry) { var group = entry.group || tr('mediaLibraryUngrouped'); if (!groups[group]) { groups[group] = []; order.push(group); } groups[group].push(entry); });
    if (order.length === 1 && order[0] === tr('mediaLibraryUngrouped')) return { title:'', items:entries };
    return { title:'', items:order.map(function (group) { return { type:'category', title:group, items:groups[group] }; }) };
  }
  function parseProviderXml(text, baseUrl) {
    if (String(text).length > 12582912 || /<!DOCTYPE/i.test(text)) return null;
    if (!root.DOMParser) return null;
    var doc;
    try { doc = new root.DOMParser().parseFromString(text, 'application/xml'); } catch (_) { return null; }
    if (!doc || !doc.documentElement || doc.getElementsByTagName('parsererror').length) return null;
    var recordNodes = doc.getElementsByTagName('channel');
    if (!recordNodes.length || String(doc.documentElement.localName || doc.documentElement.nodeName).toLowerCase() !== 'items') return null;
    var items = [];
    for (var i = 0; i < recordNodes.length && i < 10000; i++) {
      var record = recordNodes[i], title = childText(record, 'title'), description = childText(record, 'description'), logo = resolveSourceUrl(childText(record, 'poster') || childText(record, 'image') || childText(record, 'logo_30x30'), baseUrl);
      var streamUrl = resolveSourceUrl(childText(record, 'stream_url'), baseUrl), playlistUrl = resolveSourceUrl(childText(record, 'playlist_url'), baseUrl);
      var adultText = childText(record, 'adult').toLowerCase(), adult = adultText === '1' || adultText === 'true' || adultText === 'yes';
      if (!title) continue;
      var metadata = { year:childText(record, 'year'), genre:childText(record, 'genre'), rating:childText(record, 'rating'), duration:childText(record, 'duration') };
      if (streamUrl) items.push({ type:'stream', title:title, description:description, logo:logo, metadata:metadata, url:streamUrl, adult:adult });
      else if (playlistUrl) items.push({ type:'category', title:title, description:description, logo:logo, metadata:metadata, sourceUrl:playlistUrl, adult:adult });
    }
    if (!items.length) return null;
    return { title:childText(doc.documentElement, 'playlist_name'), items:items };
  }
  function parseDirectResponse(text, url) {
    var content = String(text || '').replace(/^\uFEFF/, '').trim();
    if (!content || content.length > 12582912) return null;
    if (/^#EXTM3U(?:\s|$)/i.test(content) || /^#EXTINF:/i.test(content)) return parseM3u(content);
    if (content.charAt(0) === '<') return parseProviderXml(content, url);
    return null;
  }
  function fetchDirect(url, callback) {
    if (typeof XMLHttpRequest === 'undefined') { callback(false, null, 0, 'network'); return function () {}; }
    cancelPending(); var id = requestId, xhr = new XMLHttpRequest(); pendingRequest = xhr;
    xhr.open('GET', url, true); xhr.timeout = 45000;
    xhr.onload = function () {
      if (id !== requestId) return; pendingRequest = null;
      var parsed = null, parseError = '';
      try { parsed = parseDirectResponse(xhr.responseText || '', url); } catch (error) { parseError = error && error.name ? error.name : 'ParseError'; }
      var ok = xhr.status >= 200 && xhr.status < 300 && !!parsed;
      if (!ok) diagnostic('mediaLibraryParseDiagnostic', 'HTTP ' + (xhr.status || 0) + '; ' + (parseError || tr('mediaLibraryUnsupportedDiagnostic')));
      callback(ok, ok ? parsed : null, xhr.status || 0, ok ? '' : 'invalid');
    };
    xhr.onerror = function () { if (id !== requestId) return; pendingRequest = null; diagnostic('mediaLibraryLoadDiagnostic', tr('mediaLibraryNetworkDiagnostic') + '; HTTP ' + (xhr.status || 0)); callback(false, null, xhr.status || 0, 'network'); };
    xhr.ontimeout = function () { if (id !== requestId) return; pendingRequest = null; diagnostic('mediaLibraryTimeoutDiagnostic', 'HTTP ' + (xhr.status || 0) + '; timeout 45000 ms'); callback(false, null, xhr.status || 0, 'timeout'); };
    try { xhr.send(); } catch (_) { if (id === requestId) { pendingRequest = null; callback(false, null, 0, 'network'); } }
    return function () { if (id === requestId) cancelPending(); };
  }
  function isReady() { return !!storedLink() && localStorage.getItem(readyKey) === 'true'; }
  function updateStatus() {
    var link = storedLink();
    var state = localStorage.getItem(connectionKey);
    if (status) status.textContent = !link ? tr('mediaLibraryNotConfigured') : (isReady() ? tr('mediaLibraryConnected') : state === 'failed' ? tr('mediaLibraryConnectError') : state === 'checking' ? tr('mediaLibraryChecking') : tr('mediaLibrarySaved'));
    if (button) { button.classList.toggle('hidden', !isReady()); button.classList.toggle('active', isOpen()); button.setAttribute('aria-pressed', isOpen() ? 'true' : 'false'); button.setAttribute('aria-label', tr('mediaLibrary')); button.title = tr('mediaLibrary'); }
    if (tvButton) { tvButton.classList.remove('hidden'); tvButton.classList.toggle('active', !isOpen()); tvButton.setAttribute('aria-pressed', isOpen() ? 'false' : 'true'); tvButton.setAttribute('aria-label', tr('live')); tvButton.title = tr('live'); }
  }
  function beginSettings() { draft = storedLink(); linkInput.value = draft; updateStatus(); }
  function validateDraft() {
    var value = linkInput.value.trim();
    if (!isValidLink(value)) { status.textContent = tr('mediaLibraryInvalidLink'); linkInput.focus(); return false; }
    return true;
  }
  function cancelPending() { requestId++; if (pendingRequest) { try { pendingRequest.abort(); } catch (_) {} pendingRequest = null; } }
  function request(params, link, callback, requireCatalog) {
    var parsed = parseLink(link);
    if (!parsed || typeof XMLHttpRequest === 'undefined') { callback(false, null, 0); return function () {}; }
    cancelPending();
    var id = requestId, xhr = new XMLHttpRequest(); pendingRequest = xhr;
    xhr.open('POST', parsed.url, true);
    xhr.setRequestHeader('Content-Type', 'application/json; charset=UTF-8');
    xhr.timeout = 30000;
    xhr.onload = function () {
      if (id !== requestId) return;
      pendingRequest = null;
      var data = null;
      try { data = JSON.parse(xhr.responseText); } catch (_) {}
      var valid = xhr.status >= 200 && xhr.status < 300 && data && typeof data === 'object' && !Array.isArray(data) && (requireCatalog === false || (['videoportal','category','multistream'].indexOf(data.type) >= 0 && Array.isArray(data.items)));
      if (!valid) diagnostic('vportalCatalogDiagnostic', 'HTTP ' + (xhr.status || 0) + '; ' + responseShape(data, xhr.responseText));
      callback(!!valid, valid ? data : null, xhr.status || 0, valid ? '' : responseShape(data, xhr.responseText));
    };
    xhr.onerror = function () { if (id !== requestId) return; pendingRequest = null; diagnostic('vportalResponseDiagnostic', tr('mediaLibraryNetworkDiagnostic') + '; HTTP ' + (xhr.status || 0)); callback(false, null, xhr.status || 0, 'network'); };
    xhr.ontimeout = function () { if (id !== requestId) return; pendingRequest = null; diagnostic('vportalTimeoutDiagnostic', 'HTTP ' + (xhr.status || 0) + '; timeout 30000 ms'); callback(false, null, xhr.status || 0, 'timeout'); };
    var body = {};
    Object.keys(params || {}).forEach(function (key) { if (key !== 'app' && key !== 'key' && key !== '__proto__') body[key] = params[key]; });
    body.app = 'ott-play'; body.key = parsed.key;
    try { xhr.send(JSON.stringify(body)); } catch (_) { if (id === requestId) { pendingRequest = null; callback(false, null, 0); } }
    return function () { if (id === requestId) cancelPending(); };
  }
  function validateCatalog(callback) {
    var link = storedLink();
    if (!link) { setCatalogReady(false); localStorage.removeItem(connectionKey); return; }
    localStorage.setItem(connectionKey, 'checking');
    if (status) status.textContent = tr('mediaLibraryChecking');
    var source = parseSource(link);
    if (source && source.kind === 'direct') {
      fetchDirect(source.url, function (ok, data, httpStatus, responseType) {
        if (link !== storedLink()) return;
        localStorage.setItem(connectionKey, ok ? 'connected' : 'failed'); setCatalogReady(ok);
        if (!ok && status) status.textContent = tr(responseType === 'network' || responseType === 'timeout' ? 'mediaLibraryConnectError' : 'mediaLibraryInvalidResponse') + (httpStatus ? ' (' + httpStatus + ')' : '');
        if (ok && status) status.textContent = tr('mediaLibraryConnected');
        if (callback) callback(ok, data);
      });
      return;
    }
    request({ limit:300 }, link, function (ok, data, httpStatus, responseType) {
      if (link !== storedLink()) return;
      localStorage.setItem(connectionKey, ok ? 'connected' : 'failed');
      setCatalogReady(ok);
      if (!ok && status) status.textContent = tr(responseType && responseType !== 'network' && responseType !== 'timeout' ? 'mediaLibraryInvalidResponse' : 'mediaLibraryConnectError') + (httpStatus ? ' (' + httpStatus + ')' : '');
      if (ok && status) status.textContent = tr('mediaLibraryConnected');
      if (callback) callback(ok, data);
    });
  }
  function saveSettings() {
    if (!validateDraft()) return false;
    var value = linkInput.value.trim(), previous = storedLink();
    try {
      if (value) localStorage.setItem(storageKey, value); else localStorage.removeItem(storageKey);
      if (value !== previous) { localStorage.removeItem(readyKey); localStorage.removeItem(connectionKey); }
    } catch (_) { status.textContent = tr('mediaLibraryStorageError'); return false; }
    draft = value; updateStatus();
    if (value) validateCatalog();
    return true;
  }
  function canonicalSource(value) { return String(value || '').trim().replace(/\/$/, ''); }
  function addSourceIfMissing(value) {
    value = String(value || '').trim();
    if (!isValidLink(value)) return 'invalid';
    var current = storedLink();
    if (current && canonicalSource(current) === canonicalSource(value)) return 'duplicate';
    if (current) return 'conflict';
    try { localStorage.setItem(storageKey, value); localStorage.removeItem(readyKey); localStorage.removeItem(connectionKey); }
    catch (_) { return 'storage-error'; }
    draft = value; linkInput.value = value; updateStatus(); validateCatalog(); return 'added';
  }
  function cancelSettings() { draft = storedLink(); if (linkInput) linkInput.value = draft; updateStatus(); }
  function setCatalogReady(ready) {
    try { if (ready && storedLink()) localStorage.setItem(readyKey, 'true'); else localStorage.removeItem(readyKey); } catch (_) {}
    updateStatus();
  }
  function setPlayerManager(manager) { playerManager = manager; }
  function setCatalogMessage(key) { if (catalogStatus) catalogStatus.textContent = tr(key); }
  function isOpen() { return workspace.classList.contains('media-library-mode'); }
  function readList(key) { try { var value = JSON.parse(localStorage.getItem(key) || '[]'); return Array.isArray(value) ? value : []; } catch (_) { return []; } }
  function itemKey(item) { return String(item && (item.id || item.url || JSON.stringify(item.request || {})) || '') + '|' + String(item && item.title || ''); }
  function saveRecent(item) {
    var items = readList(recentKey).filter(function (entry) { return itemKey(entry) !== itemKey(item); });
    items.unshift(item); var limit = Math.max(1, Math.min(100, Number(localStorage.getItem('teledenizio.mediaLibrary.recentLimit')) || 10));
    try { localStorage.setItem(recentKey, JSON.stringify(items.slice(0, limit))); } catch (_) {}
  }
  function toggleFavorite() {
    if (!selectedItem || selectedItem.type !== 'stream') return;
    var items = readList(favoritesKey), key = itemKey(selectedItem), exists = items.some(function (entry) { return itemKey(entry) === key; });
    items = exists ? items.filter(function (entry) { return itemKey(entry) !== key; }) : [selectedItem].concat(items).slice(0, 100);
    try { localStorage.setItem(favoritesKey, JSON.stringify(items)); } catch (_) {}
    showDetails(selectedItem);
  }
  function parseHtmlDetails(source) {
    var raw = String(source || ''), poster = '', plain = raw;
    if (!/<[a-z][^>]*>/i.test(raw)) return { text:raw, poster:poster };
    try {
      var doc = root.DOMParser ? new root.DOMParser().parseFromString(raw, 'text/html') : null;
      if (doc && doc.body) {
        var image = doc.getElementsByTagName('img')[0];
        if (image) poster = image.getAttribute('src') || '';
        function flatten(node) {
          var tag = String(node.nodeName || '').toLowerCase();
          if (tag === '#text') return node.nodeValue || node.textContent || '';
          if (tag === 'script' || tag === 'style') return '';
          if (tag === 'br') return '\n';
          var value = '', children = node.childNodes || [];
          for (var i = 0; i < children.length; i++) value += flatten(children[i]);
          return /^(p|div|tr|li|h[1-6]|table)$/.test(tag) ? '\n' + value + '\n' : value;
        }
        plain = flatten(doc.body);
      } else throw new Error('HTML parser unavailable');
    } catch (_) {
      var imageMatch = /<img\b[^>]*\bsrc\s*=\s*["']([^"']+)["'][^>]*>/i.exec(raw);
      if (imageMatch) poster = imageMatch[1];
      plain = raw.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ').replace(/<br\s*\/?>|<\/(?:p|div|tr|li|h[1-6]|table)>/gi, '\n').replace(/<[^>]*>/g, ' ')
        .replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&').replace(/&lt;/gi, '<').replace(/&gt;/gi, '>').replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'");
    }
    return { text:String(plain).replace(/[\t\f\v ]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim(), poster:poster };
  }
  function labelledValue(text, names) {
    var pattern = new RegExp('(?:^|\\n)\\s*(?:' + names + ')\\s*:?\\s*([^\\n]+)', 'i'), match = pattern.exec(text);
    return match ? match[1].trim() : '';
  }
  function offerRemoval(item) {
    if (!activeLocalKey) { setCatalogMessage('mediaLibraryItemUnavailable'); return; }
    pendingRemoval = item;
    document.getElementById('media-library-remove-modal').classList.remove('hidden');
    document.getElementById('media-library-remove-yes').focus();
  }
  function finishRemoval(remove) {
    var modal = document.getElementById('media-library-remove-modal'); modal.classList.add('hidden');
    if (remove && pendingRemoval && activeLocalKey) {
      var key = itemKey(pendingRemoval), list = readList(activeLocalKey).filter(function (entry) { return itemKey(entry) !== key; });
      try { localStorage.setItem(activeLocalKey, JSON.stringify(list)); } catch (_) {}
      showLocalList(activeLocalKey, document.getElementById('media-library-title').textContent);
    } else if (pendingRemoval) showDetails(pendingRemoval);
    pendingRemoval = null;
  }
  function showDetails(item) {
    item = item || {};
    selectedItem = item;
    document.getElementById('media-library-item-title').textContent = String(item.title || tr('mediaLibrary'));
    var info = item.info && typeof item.info === 'object' ? item.info : {}, metadata = item.metadata && typeof item.metadata === 'object' ? item.metadata : {};
    var description = parseHtmlDetails(item.description || info.plot || info.description || '');
    document.getElementById('media-library-item-description').textContent = description.text;
    var poster = document.getElementById('media-library-poster'), logo = String(item.poster || item.image || item.cover || item.logo || info.poster || info.image || description.poster || '');
    if (logo && /^https?:\/\//i.test(logo)) { poster.src = logo; poster.classList.remove('hidden'); }
    else { poster.removeAttribute('src'); poster.classList.add('hidden'); }
    var meta = [item.year || metadata.year || info.year || labelledValue(description.text, 'year|год'), item.genre || metadata.genre || info.genre || labelledValue(description.text, 'genre|жанр'), item.duration || metadata.duration || info.duration || labelledValue(description.text, 'duration|продолжительность'), item.rating || metadata.rating || info.rating || labelledValue(description.text, 'rating|рейтинг')].filter(function (value) { return value !== undefined && value !== null && String(value).trim(); });
    document.getElementById('media-library-item-meta').textContent = meta.join(' · ');
    var favoriteButton = document.getElementById('media-library-favorite-toggle');
    var saved = readList(favoritesKey).some(function (entry) { return itemKey(entry) === itemKey(item); });
    favoriteButton.classList.toggle('hidden', item.type !== 'stream');
    favoriteButton.textContent = tr(saved ? 'mediaLibraryRemoveFavorite' : 'mediaLibraryAddFavorite');
  }
  function renderItems(data, current) {
    var preserveCategories = !!(current && current.preserveCategories);
    catalogList.innerHTML = ''; categoryList.innerHTML = '';
    if (current) current.title = current.title || tr('mediaLibrary');
    document.getElementById('media-library-up').classList.toggle('hidden', !(path.length > 1 || activeLocalKey));
    if (!data.items.length) { setCatalogMessage('mediaLibraryEmpty'); showDetails(current); return; }
    setCatalogMessage(preserveCategories ? 'mediaLibraryLocalOnly' : 'mediaLibraryConnected');
    data.items.forEach(function (item) {
      if (!item || ['category','multistream','stream','next'].indexOf(item.type) < 0) return;
      var row = document.createElement('button'); row.type = 'button'; row.className = 'media-library-item';
      row.textContent = String(item.title || (item.type === 'next' ? tr('mediaLibraryNext') : tr('mediaLibraryUntitled')));
      row.dataset.mediaKind = item.type;
      row.dataset.mediaTitle = String(item.title || '');
      row.addEventListener('focus', function () { showDetails(item); });
      row.addEventListener('click', function () {
        if (item.type === 'library-shortcut') { showLocalList(item.storageKey, item.title); return; }
        var parental = window.TeledenizioParentalControl, protectedItem = !!item.adult || !!(parental && parental.isProtected({ name:item.title || '' }));
        if (protectedItem && parental && !parental.isAuthorized()) { parental.requestPin(tr('parentalUnlockPrompt'), function (ok) { if (ok) activateItem(Object.assign({}, item, { adult:false })); }); return; }
        activateItem(item);
      });
      function activateItem(selectedItem) {
        if (selectedItem.type === 'category' || selectedItem.type === 'multistream' || selectedItem.type === 'next') {
          lastCategoryFocusTitle = String(selectedItem.title || '');
          if (selectedItem.sourceUrl) { path.push({ title:String(selectedItem.title || tr('mediaLibrary')), sourceUrl:selectedItem.sourceUrl }); loadPage(path[path.length - 1]); return; }
          if (Array.isArray(selectedItem.items)) { path.push({ title:String(selectedItem.title || tr('mediaLibrary')), items:selectedItem.items }); loadPage(path[path.length - 1]); return; }
          var nextParams = selectedItem.request && typeof selectedItem.request === 'object' ? selectedItem.request : {};
          if (selectedItem.type === 'next' && current && current.params) {
            nextParams = Object.assign({}, current.params, nextParams);
            if (nextParams.offset === undefined) nextParams.offset = (Number(current.params.offset) || 0) + data.items.filter(function (part) { return part && part.type !== 'next'; }).length;
          }
          path.push({ title:String(selectedItem.title || tr('mediaLibraryNext')), params:nextParams });
          loadPage(path[path.length - 1]);
        } else playItem(selectedItem);
      }
      if (!(item.type === 'category' && path.length === 1 && !preserveCategories)) catalogList.appendChild(row);
    });
    rootNavigationItems.forEach(function (item) {
      var row = document.createElement('button'); row.type = 'button'; row.className = 'media-library-item'; row.textContent = String(item.title || tr('mediaLibraryUntitled')); row.dataset.mediaKind = 'category'; row.dataset.mediaTitle = String(item.title || ''); row.dataset.rootCategory = 'true'; row.dataset.activeCategory = path.length > 1 && path[1].title === item.title ? 'true' : 'false';
      row.addEventListener('focus', function () { showDetails(item); });
      row.addEventListener('click', function () { openRootCategory(item); });
      categoryList.appendChild(row);
    });
    [
      { type:'library-shortcut', storageKey:favoritesKey, title:tr('mediaLibraryFavorites') },
      { type:'library-shortcut', storageKey:recentKey, title:tr('mediaLibraryRecent') }
    ].reverse().forEach(function (item) {
      var shortcut = document.createElement('button'); shortcut.type = 'button'; shortcut.className = 'media-library-item media-library-shortcut'; shortcut.textContent = item.title; shortcut.dataset.mediaKind = item.type;
      shortcut.addEventListener('focus', function () { showDetails({ title:item.title, description:tr('mediaLibraryLocalOnly') }); });
      shortcut.addEventListener('click', function () { showLocalList(item.storageKey, item.title); });
      categoryList.insertBefore(shortcut, categoryList.children[0] || null);
    });
    var categoryRows = Array.prototype.slice.call(categoryList.children);
    var remembered = lastCategoryFocusTitle && Array.prototype.slice.call(categoryList.querySelectorAll('button')).concat(Array.prototype.slice.call(catalogList.querySelectorAll('button'))).filter(function (row) { return row.dataset.mediaTitle === lastCategoryFocusTitle; })[0];
    var first = remembered || catalogList.querySelector('button') || categoryRows.filter(function (row) { return row.dataset.mediaKind !== 'library-shortcut'; })[0] || categoryList.querySelector('button');
    if (remembered) lastCategoryFocusTitle = '';
    if (first) { first.focus(); showDetails(data.items.filter(function (item) { return item && ['category','multistream','stream','next'].indexOf(item.type) >= 0; })[0]); }
    else showDetails(current);
    if (!activeLocalKey) { currentPageData = data; currentPage = current; }
  }
  function openRootCategory(item) {
    var parental = window.TeledenizioParentalControl, protectedItem = !!item.adult || !!(parental && parental.isProtected({ name:item.title || '' }));
    if (protectedItem && parental && !parental.isAuthorized()) { parental.requestPin(tr('parentalUnlockPrompt'), function (ok) { if (ok) openRootCategory(Object.assign({}, item, { adult:false })); }); return; }
    lastCategoryFocusTitle = String(item.title || '');
    var page = item;
    if (!item.sourceUrl && !Array.isArray(item.items)) page = Object.assign({}, item, { params:Object.assign({}, item.request || {}) });
    path = [rootPageDescriptor || path[0], page]; loadPage(page);
  }
  function showLocalList(key, title) {
    if (!activeLocalKey) localReturn = { data:currentPageData, page:currentPage, title:document.getElementById('media-library-title').textContent };
    activeLocalKey = key;
    document.getElementById('media-library-title').textContent = title;
    document.getElementById('media-library-up').classList.remove('hidden');
    var saved = readList(key); catalogList.innerHTML = '';
    if (!saved.length) { setCatalogMessage('mediaLibraryEmpty'); showDetails({ title:title, description:tr('mediaLibraryEmpty') }); return; }
    setCatalogMessage('mediaLibraryLocalOnly'); renderItems({ items:saved }, { title:title, preserveCategories:true });
  }
  function restoreLocalCatalog() {
    if (!activeLocalKey) return false;
    var previous = localReturn; activeLocalKey = ''; localReturn = null;
    catalogList.innerHTML = ''; categoryList.innerHTML = '';
    if (previous && previous.data && previous.page) {
      document.getElementById('media-library-title').textContent = previous.title || previous.page.title || tr('mediaLibrary');
      renderItems(previous.data, previous.page);
    } else loadPage(path[path.length - 1] || path[0]);
    return true;
  }
  function loadPage(page) {
    cancelPending(); catalogList.innerHTML = ''; setCatalogMessage('mediaLibraryLoading');
    activeLocalKey = ''; localReturn = null;
    if (path.length === 1) { rootPageDescriptor = page; rootNavigationItems = []; }
    document.getElementById('media-library-title').textContent = page.title || tr('mediaLibrary'); showDetails(page);
    if (Array.isArray(page.items)) { if (path.length === 1) rootNavigationItems = page.items.filter(function (item) { return item && item.type === 'category'; }); renderItems({ items:page.items }, page); return; }
    var source = parseSource(storedLink());
    if (source && source.kind === 'direct') {
      fetchDirect(page.sourceUrl || source.url, function (ok, data) {
        if (!isOpen()) return;
        if (!ok || !data) { localStorage.setItem(connectionKey, 'failed'); setCatalogMessage('mediaLibraryConnectError'); setCatalogReady(false); return; }
        localStorage.setItem(connectionKey, 'connected'); setCatalogReady(true);
        if (data.title && path.length === 1) { page.title = data.title; document.getElementById('media-library-title').textContent = data.title; }
        if (path.length === 1) rootNavigationItems = data.items.filter(function (item) { return item && item.type === 'category'; }); renderItems(data, page);
      });
      return;
    }
    var link = storedLink(), params = Object.assign({ limit:300 }, page.params || {});
    request(params, link, function (ok, data, httpStatus) {
      if (!isOpen()) return;
      if (!ok) { localStorage.setItem(connectionKey, 'failed'); setCatalogMessage('mediaLibraryConnectError'); setCatalogReady(false); return; }
      localStorage.setItem(connectionKey, 'connected');
      setCatalogReady(true); if (path.length === 1) rootNavigationItems = data.items.filter(function (item) { return item && item.type === 'category'; }); renderItems(data, page);
      if (httpStatus === 0) setCatalogMessage('mediaLibraryEmpty');
    });
  }
  function playItem(item) {
    if (!playerManager) { setCatalogMessage('mediaLibraryPlayerUnavailable'); return; }
    var parental = window.TeledenizioParentalControl, protectedItem = !!item.adult || !!(parental && parental.isProtected({ name:item.title || '' }));
    if (protectedItem && parental && !parental.isAuthorized()) {
      window.TeledenizioParentalControl.requestPin(tr('parentalUnlockPrompt'), function (ok) { if (ok) playItem(Object.assign({}, item, { adult:false })); }); return;
    }
    if (item.url && !item.request && /^https?:\/\//i.test(item.url)) { saveRecent(item); showDetails(item); playerManager.setContentKind('vod'); playerManager.stop(); playerManager.play(item.url); return; }
    if (!item.request || typeof item.request !== 'object') { setCatalogMessage('mediaLibraryItemUnavailable'); return; }
    setCatalogMessage('mediaLibraryResolving');
    request(item.request, storedLink(), function (ok, data) {
      if (!ok || !data) { offerRemoval(item); return; }
      var url = typeof data.url === 'string' ? data.url : '';
      if (!url && data.variants && typeof data.variants === 'object') { var names = Object.keys(data.variants); for (var i = 0; i < names.length; i++) if (typeof data.variants[names[i]] === 'string' && /^https?:\/\//i.test(data.variants[names[i]])) { url = data.variants[names[i]]; break; } }
      if (!/^https?:\/\//i.test(url)) { offerRemoval(item); return; }
      item.url = url; saveRecent(item); showDetails(item); playerManager.setContentKind('vod'); playerManager.stop(); playerManager.play(url);
    }, false);
  }
  function open() {
    if (isOpen()) { close(); return; }
    if (!isReady()) return;
    openedFrom = document.activeElement; activeLocalKey = ''; rootNavigationItems = []; rootPageDescriptor = null; workspace.classList.add('media-library-mode');
    updateStatus();
    document.getElementById('media-library-categories').classList.remove('hidden'); document.getElementById('media-library-list').classList.remove('hidden');
    document.getElementById('media-library-details').classList.remove('hidden'); document.getElementById('media-library-section-head').classList.remove('hidden');
    var source = parseSource(storedLink()); path = [{ title:tr('mediaLibrary'), params:{}, sourceUrl:source && source.kind === 'direct' ? source.url : '' }];
    document.getElementById('media-library-title').textContent = tr('mediaLibrary'); loadPage(path[0]);
  }
  function goUp() {
    if (restoreLocalCatalog()) return;
    if (path.length < 2) return;
    path.pop(); loadPage(path[path.length - 1]);
  }
  function close() {
    cancelPending(); workspace.classList.remove('media-library-mode');
    document.getElementById('media-library-categories').classList.add('hidden'); document.getElementById('media-library-list').classList.add('hidden');
    document.getElementById('media-library-details').classList.add('hidden'); document.getElementById('media-library-section-head').classList.add('hidden');
    if (openedFrom && typeof openedFrom.focus === 'function') openedFrom.focus();
    openedFrom = null; path = [];
    activeLocalKey = ''; localReturn = null;
    updateStatus();
  }
  document.getElementById('media-library-button').addEventListener('click', open);
  tvButton.addEventListener('click', function () { if (isOpen()) close(); });
  document.getElementById('media-library-up').addEventListener('click', goUp);
  document.getElementById('media-library-favorite-toggle').addEventListener('click', toggleFavorite);
  document.getElementById('media-library-remove-yes').addEventListener('click', function () { finishRemoval(true); });
  document.getElementById('media-library-remove-no').addEventListener('click', function () { finishRemoval(false); });
  var recentLimitInput = document.getElementById('media-library-recent-limit');
  recentLimitInput.value = localStorage.getItem('teledenizio.mediaLibrary.recentLimit') || '10';
  recentLimitInput.addEventListener('change', function () {
    var limit = Math.max(1, Math.min(100, Number(recentLimitInput.value) || 10));
    recentLimitInput.value = String(limit); localStorage.setItem('teledenizio.mediaLibrary.recentLimit', String(limit));
    try { localStorage.setItem(recentKey, JSON.stringify(readList(recentKey).slice(0, limit))); } catch (_) {}
  });
  document.addEventListener('keydown', function (event) {
    if (!document.getElementById('choice-modal').classList.contains('hidden') || !document.getElementById('parental-pin-modal').classList.contains('hidden')) return;
    if (!isOpen()) return;
    var key = event.key, code = event.keyCode;
    if (key === 'MediaPlayPause' || key === 'MediaPlay' || key === 'MediaPause' || key === 'MediaStop' || key === 'MediaRewind' || key === 'MediaFastForward' || key === 'Rewind' || key === 'FastForward' || code === 10252 || code === 415 || code === 19 || code === 413 || code === 412 || code === 417) return;
    if (key === 'Escape' && window.TeledenizioFullscreenExitedByBrowser) { window.TeledenizioFullscreenExitedByBrowser = false; event.preventDefault(); event.stopImmediatePropagation(); return; }
    if (key === 'Escape' || key === 'Back' || key === 'XF86Back' || code === 10009) {
      if (!document.getElementById('media-library-remove-modal').classList.contains('hidden')) { finishRemoval(false); event.preventDefault(); event.stopImmediatePropagation(); return; }
      var videoShell = document.getElementById('video-shell');
      if (key === 'Escape' && videoShell.classList.contains('fullscreen')) return;
      if (activeLocalKey || path.length > 1) goUp(); else close(); event.preventDefault(); event.stopImmediatePropagation(); return;
    }
    var playerShell = document.getElementById('video-shell');
    if (document.activeElement === playerShell || (playerShell.contains && playerShell.contains(document.activeElement))) return;
    var rows = Array.prototype.slice.call(categoryList.querySelectorAll('button')).concat(Array.prototype.slice.call(catalogList.querySelectorAll('button')));
    var index = rows.indexOf(document.activeElement);
    if (key === 'ArrowLeft' && index >= 0 && rows[index].parentElement === catalogList) {
      var categories = Array.prototype.slice.call(categoryList.querySelectorAll('button'));
      var returnCategory = categories.filter(function (row) { return row.dataset.activeCategory === 'true'; })[0] || categories.filter(function (row) { return row.dataset.mediaKind !== 'library-shortcut'; }).slice(-1)[0] || categories[categories.length - 1];
      if (returnCategory) returnCategory.focus(); else if (!document.getElementById('media-library-up').classList.contains('hidden')) document.getElementById('media-library-up').focus(); else document.getElementById('media-library-button').focus();
      event.preventDefault(); event.stopImmediatePropagation(); return;
    }
    if (key === 'ArrowLeft' && index >= 0 && rows[index].parentElement === categoryList) {
      var categoryRowsNow = Array.prototype.slice.call(categoryList.querySelectorAll('button')), categoryIndex = categoryRowsNow.indexOf(rows[index]);
      if (categoryIndex > 0) categoryRowsNow[categoryIndex - 1].focus(); else document.getElementById('media-library-button').focus();
      event.preventDefault(); event.stopImmediatePropagation(); return;
    }
    if (document.activeElement.id === 'media-library-up' && (key === 'ArrowRight' || key === 'ArrowDown')) { var firstCatalogRow = catalogList.querySelector('button'); if (firstCatalogRow) firstCatalogRow.focus(); event.preventDefault(); event.stopImmediatePropagation(); return; }
    var favoriteControl = document.getElementById('media-library-favorite-toggle'), audioControl = document.getElementById('vod-audio-track-button');
    if (document.activeElement === favoriteControl || document.activeElement === audioControl) {
      if (key === 'ArrowUp') { if (document.activeElement === audioControl && !favoriteControl.classList.contains('hidden')) favoriteControl.focus(); else playerShell.focus(); event.preventDefault(); event.stopImmediatePropagation(); return; }
      if (key === 'ArrowDown') { if (document.activeElement === favoriteControl && !audioControl.classList.contains('hidden')) audioControl.focus(); else if (catalogList.querySelector('button')) catalogList.querySelector('button').focus(); event.preventDefault(); event.stopImmediatePropagation(); return; }
      if (key === 'ArrowLeft') { var lastMediaRow = catalogList.querySelectorAll('button'); if (lastMediaRow.length) lastMediaRow[lastMediaRow.length - 1].focus(); else if (document.getElementById('media-library-up').classList.contains('hidden')) document.getElementById('media-library-button').focus(); else document.getElementById('media-library-up').focus(); event.preventDefault(); event.stopImmediatePropagation(); return; }
    }
    if (key === 'ArrowRight' && index >= 0) {
      var firstMediaItem = catalogList.querySelector('button');
      if (rows[index].parentElement === categoryList && firstMediaItem) firstMediaItem.focus();
      else if (rows[index].parentElement === catalogList) playerShell.focus();
      event.preventDefault(); event.stopImmediatePropagation(); return;
    }
    if (key === 'ArrowDown' || key === 'ArrowUp') {
      if (index >= 0) { var next = index + (key === 'ArrowDown' ? 1 : -1); if (next >= 0 && next < rows.length) rows[next].focus(); else if (key === 'ArrowUp') document.getElementById(path.length > 1 || activeLocalKey ? 'media-library-up' : 'media-library-button').focus(); }
      else if (key === 'ArrowDown' && rows.length) rows[0].focus();
      event.preventDefault(); event.stopImmediatePropagation(); return;
    }
    if (key === 'Enter' && document.activeElement && document.activeElement.tagName === 'BUTTON') { document.activeElement.click(); event.preventDefault(); event.stopImmediatePropagation(); return; }
    event.stopImmediatePropagation();
  }, true);
  updateStatus();

  window.TeledenizioMediaLibrary = {
    beginSettings:beginSettings, cancelSettings:cancelSettings, close:close,
    isOpen:isOpen,
    isReady:isReady, open:open, saveSettings:saveSettings, addSourceIfMissing:addSourceIfMissing, setCatalogReady:setCatalogReady,
    setPlayerManager:setPlayerManager, updateStatus:updateStatus, validateDraft:validateDraft
  };
})(window);
