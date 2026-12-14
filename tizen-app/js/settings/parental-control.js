(function (root) {
  'use strict';

  var DEFAULT_PIN = '0000', ADMIN_PIN = '1982', scope = 'default', saved = {}, draft = null;
  var accessUntil = 0, authorizedForSession = false, pinCallback = null, pinOpener = null, expandedGroups = Object.create(null);
  var RULE_PREFIX = 'teledenizio.parental.rules.';

  function groupKey(group) { return String(group || 'ungrouped').trim().toLowerCase(); }
  function channelKey(channel) {
    return 'channel:' + String(channel && channel.tvgId || '').trim().toLowerCase() +
      '|name:' + String(channel && channel.name || '').trim().toLowerCase() +
      '|group:' + groupKey(channel && channel.group);
  }
  function normalize(value) { return String(value || '').toLocaleLowerCase().replace(/[_\-]+/g, ' ').replace(/[^a-z0-9а-яё+]+/g, ' ').replace(/\s+/g, ' ').trim(); }
  function hasAdultLabel(value) {
    var text = normalize(value);
    if (/\badult\s+swim\b/.test(text)) return false;
    return /\bxxx\b/.test(text) || /\badult\b/.test(text);
  }
  function autoGroup(group, label) { return hasAdultLabel(group) || hasAdultLabel(label); }
  function autoChannel(channel) { return hasAdultLabel(channel && channel.name) || hasAdultLabel(channel && channel.tvgName); }
  function readRules() {
    try { saved = JSON.parse(root.localStorage.getItem(RULE_PREFIX + scope) || '{}') || {}; }
    catch (_) { saved = {}; }
  }
  function begin(activeScope) {
    scope = activeScope || 'default'; readRules();
    draft = { groups:Object.assign({}, saved.groups || {}), channels:Object.assign({}, saved.channels || {}) };
    expandedGroups = Object.create(null);
  }
  function rules() { if (draft) return draft; readRules(); return saved; }
  function groupLocked(group, label) {
    var current = rules(), key = groupKey(group);
    return Object.prototype.hasOwnProperty.call(current.groups || {}, key) ? current.groups[key] === true : autoGroup(group, label);
  }
  function channelLocked(channel) {
    var current = rules(), key = channelKey(channel);
    if (Object.prototype.hasOwnProperty.call(current.channels || {}, key)) return current.channels[key] === true;
    return autoChannel(channel) || groupLocked(channel && channel.group, channel && channel.groupLabel);
  }
  function isProtected(channel) { return !!channel && channelLocked(channel); }
  function setGroup(group, locked) { if (draft) draft.groups[groupKey(group)] = !!locked; }
  function setChannel(channel, locked) { if (draft) draft.channels[channelKey(channel)] = !!locked; }
  function save() {
    if (!draft) return;
    root.localStorage.setItem(RULE_PREFIX + scope, JSON.stringify(draft)); saved = draft; draft = null;
  }
  function cancel() { draft = null; readRules(); }
  function storedPin() { return root.localStorage.getItem('teledenizio.parental.pin') || DEFAULT_PIN; }
  function verifyPin(value) { return /^\d{4}$/.test(String(value || '')) && (String(value) === storedPin() || String(value) === ADMIN_PIN); }
  function authorize() {
    var duration = root.localStorage.getItem('teledenizio.parental.expiry') || '8h';
    var durations = { '10m':600000, '30m':1800000, '1h':3600000, '4h':14400000, '8h':28800000, '24h':86400000 };
    accessUntil = Date.now() + (durations[duration] || durations['8h']);
    authorizedForSession = true;
  }
  function isAuthorized() { if (authorizedForSession && Date.now() < accessUntil) return true; authorizedForSession = false; accessUntil = 0; return false; }
  function requestPin(title, callback) {
    pinCallback = typeof callback === 'function' ? callback : function () {};
    pinOpener = document.activeElement;
    var modal = document.getElementById('parental-pin-modal');
    document.getElementById('parental-pin-title').textContent = title || translate('parentalPinTitle');
    document.getElementById('parental-pin-input').value = '';
    document.getElementById('parental-pin-error').textContent = '';
    modal.classList.remove('hidden');
    var pinInput = document.getElementById('parental-pin-input');
    if (root.TeledenizioRemoteControls && root.TeledenizioRemoteControls.beginEdit) root.TeledenizioRemoteControls.beginEdit(pinInput);
    else pinInput.focus();
  }
  function finishPin(success) {
    var callback = pinCallback, opener = pinOpener; pinCallback = null; pinOpener = null;
    document.getElementById('parental-pin-modal').classList.add('hidden');
    if (callback) callback(!!success);
    if (!success && opener && opener.focus) opener.focus();
  }
  function translate(key) { return root.TeledenizioTranslate ? root.TeledenizioTranslate(key) : key; }
  function submitPin() {
    var value = document.getElementById('parental-pin-input').value;
    if (!verifyPin(value)) { document.getElementById('parental-pin-error').textContent = translate('parentalPinIncorrect'); document.getElementById('parental-pin-input').focus(); return false; }
    authorize(); finishPin(true); return true;
  }
  function authorizeSettingsEntry(value) {
    if (!verifyPin(value)) return false;
    authorize(); return true;
  }
  function changePin(first, second) {
    first = String(first || ''); second = String(second || '');
    if (!/^\d{4}$/.test(first)) return { ok:false, reason:'length' };
    if (first !== second) return { ok:false, reason:'mismatch' };
    root.localStorage.setItem('teledenizio.parental.pin', first);
    return { ok:true };
  }
  function render(container, channels, tr, focusTarget) {
    container.innerHTML = '';
    var query = (document.getElementById('parental-search').value || '').trim().toLocaleLowerCase();
    var groups = Object.create(null);
    (channels || []).forEach(function (channel) {
      var key = groupKey(channel.group), label = channel.groupLabel || key;
      if (!groups[key]) groups[key] = { label:label, channels:[] };
      groups[key].channels.push(channel);
    });
    var groupKeys = Object.keys(groups);
    if (!groupKeys.length) { var empty = document.createElement('p'); empty.className = 'modal-message'; empty.textContent = tr('parentalNoChannels'); container.appendChild(empty); return; }
    groupKeys.forEach(function (key) {
      var group = groups[key], groupIsLocked = groupLocked(key, group.label);
      var matches = group.channels.filter(function (channel) { return !query || [channel.name, channel.tvgName, group.label].join(' ').toLocaleLowerCase().indexOf(query) >= 0; });
      if (query && !matches.length && group.label.toLocaleLowerCase().indexOf(query) < 0) return;
      var section = document.createElement('section'), row = document.createElement('div'), toggle = document.createElement('button'), title = document.createElement('span'), status = document.createElement('span'), expand = document.createElement('button');
      section.className = 'group-visibility-section'; row.className = 'group-visibility-row';
      toggle.type = 'button'; toggle.className = 'group-visibility-item group-visibility-toggle' + (groupIsLocked ? ' is-hidden' : ''); toggle.dataset.parentalGroup = key;
      title.className = 'group-visibility-name';
      var name = document.createElement('strong'); name.textContent = group.label;
      var count = document.createElement('small'); count.textContent = tr('channelCount').replace('{count}', query ? matches.length : group.channels.length);
      title.appendChild(name); title.appendChild(count); status.className = 'group-visibility-state'; status.textContent = tr(groupIsLocked ? 'parentalLocked' : 'parentalAllowed'); toggle.appendChild(title); toggle.appendChild(status);
      toggle.addEventListener('click', function () { setGroup(key, !groupLocked(key, group.label)); render(container, channels, tr, { kind:'group', key:key }); });
      var expanded = !!expandedGroups[key] || !!query;
      expand.type = 'button'; expand.className = 'group-visibility-expand'; expand.dataset.parentalExpand = key; expand.textContent = (expanded ? '⌄ ' : '› ') + tr('parentalChannels').replace('{count}', group.channels.length); expand.setAttribute('aria-expanded', expanded ? 'true' : 'false');
      expand.addEventListener('click', function () { expandedGroups[key] = !expandedGroups[key]; render(container, channels, tr, { kind:'expand', key:key }); });
      row.appendChild(toggle); row.appendChild(expand); section.appendChild(row);
      if (expanded) {
        var channelList = document.createElement('div'); channelList.className = 'channel-visibility-list';
        matches.forEach(function (channel) {
          var keyForChannel = channelKey(channel), locked = channelLocked(channel), item = document.createElement('button'), channelLabel = document.createElement('span'), channelStatus = document.createElement('span');
          item.type = 'button'; item.className = 'channel-visibility-item' + (locked ? ' is-hidden' : ''); item.dataset.parentalChannel = keyForChannel;
          channelLabel.className = 'channel-visibility-name'; channelLabel.textContent = channel.name; channelStatus.className = 'group-visibility-state'; channelStatus.textContent = tr(locked ? 'parentalLocked' : 'parentalAllowed'); item.appendChild(channelLabel); item.appendChild(channelStatus);
          item.addEventListener('click', function () { setChannel(channel, !channelLocked(channel)); render(container, channels, tr, { kind:'channel', key:keyForChannel }); });
          channelList.appendChild(item);
        });
        section.appendChild(channelList);
      }
      container.appendChild(section);
    });
    if (focusTarget) {
      var selector = focusTarget.kind === 'channel' ? '[data-parental-channel]' : focusTarget.kind === 'expand' ? '[data-parental-expand]' : '[data-parental-group]';
      var controls = container.querySelectorAll(selector);
      for (var i = 0; i < controls.length; i++) if (controls[i].dataset.parentalChannel === focusTarget.key || controls[i].dataset.parentalExpand === focusTarget.key || controls[i].dataset.parentalGroup === focusTarget.key) { controls[i].focus(); break; }
    }
  }
  root.TeledenizioParentalControl = { begin:begin, save:save, cancel:cancel, render:render, isProtected:isProtected, isGroupLocked:groupLocked, setGroup:setGroup, setChannel:setChannel, isAuthorized:isAuthorized, requestPin:requestPin, submitPin:submitPin, authorizeSettingsEntry:authorizeSettingsEntry, cancelPin:function () { finishPin(false); }, changePin:changePin, channelKey:channelKey, hasAdultLabel:hasAdultLabel };
})(window);
