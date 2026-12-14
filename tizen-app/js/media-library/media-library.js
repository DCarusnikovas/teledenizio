(function () {
  'use strict';

  var storageKey = 'teledenizio.mediaLibrary.vportalLink';
  var readyKey = 'teledenizio.mediaLibrary.catalogReady';
  var screen = document.getElementById('media-library-screen');
  var linkInput = document.getElementById('media-library-link');
  var status = document.getElementById('media-library-source-status');
  var button = document.getElementById('media-library-button');
  var openedFrom = null, draft = '';

  function tr(key) { return window.teledenizioTranslate ? window.teledenizioTranslate(key) : key; }
  function storedLink() { try { return localStorage.getItem(storageKey) || ''; } catch (_) { return ''; } }
  function isValidLink(value) { return !value || /^portal::(?:\[key:[^\]\s]+\]|%5bkey:[^%\s]+%5d)https?:\/\/[^\s]+$/i.test(value); }
  function isReady() { return !!storedLink() && localStorage.getItem(readyKey) === 'true'; }
  function updateStatus() {
    var link = storedLink();
    if (status) status.textContent = !link ? tr('mediaLibraryNotConfigured') : (isReady() ? tr('mediaLibraryConnected') : tr('mediaLibrarySaved'));
    if (button) button.classList.toggle('hidden', !isReady());
  }
  function beginSettings() { draft = storedLink(); linkInput.value = draft; updateStatus(); }
  function validateDraft() {
    var value = linkInput.value.trim();
    if (!isValidLink(value)) { status.textContent = tr('mediaLibraryInvalidLink'); linkInput.focus(); return false; }
    return true;
  }
  function saveSettings() {
    if (!validateDraft()) return false;
    var value = linkInput.value.trim(), previous = storedLink();
    try {
      if (value) localStorage.setItem(storageKey, value); else localStorage.removeItem(storageKey);
      if (value !== previous) localStorage.removeItem(readyKey);
    } catch (_) { status.textContent = tr('mediaLibraryStorageError'); return false; }
    draft = value; updateStatus(); return true;
  }
  function cancelSettings() { draft = storedLink(); if (linkInput) linkInput.value = draft; updateStatus(); }
  function setCatalogReady(ready) {
    try { if (ready && storedLink()) localStorage.setItem(readyKey, 'true'); else localStorage.removeItem(readyKey); }
    catch (_) {}
    updateStatus();
  }
  function open() {
    if (!isReady()) return;
    openedFrom = document.activeElement; screen.classList.remove('hidden');
    document.getElementById('media-library-back').focus();
  }
  function close() {
    screen.classList.add('hidden');
    if (openedFrom && typeof openedFrom.focus === 'function') openedFrom.focus();
    openedFrom = null;
  }
  document.getElementById('media-library-button').addEventListener('click', open);
  document.getElementById('media-library-back').addEventListener('click', close);
  document.addEventListener('keydown', function (event) {
    if (screen.classList.contains('hidden')) return;
    var key = event.key, code = event.keyCode;
    if (key === 'Escape' || key === 'Back' || key === 'XF86Back' || code === 10009) { close(); event.preventDefault(); event.stopImmediatePropagation(); }
  }, true);
  updateStatus();

  window.TeledenizioMediaLibrary = {
    beginSettings:beginSettings,
    cancelSettings:cancelSettings,
    close:close,
    isOpen:function () { return !screen.classList.contains('hidden'); },
    isReady:isReady,
    open:open,
    saveSettings:saveSettings,
    setCatalogReady:setCatalogReady,
    updateStatus:updateStatus,
    validateDraft:validateDraft
  };
})();
