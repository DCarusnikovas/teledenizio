(function (root) {
  'use strict';

  var STORAGE_KEY = 'teledenizio.epgSources';
  var progressState = { active:false, percent:0, loaded:0, total:0, sourceIndex:0, sourceCount:0, sourceName:'', phase:'idle' };
  function tr(key) { return root.teledenizioTranslate ? root.teledenizioTranslate(key) : key; }
  function diagnostic(level, component, message, details) { if (root.TeledenizioDiagnostics) root.TeledenizioDiagnostics.record(level, component, message, details || ''); }
  function publishProgress(update) {
    Object.keys(update).forEach(function (key) { progressState[key] = update[key]; });
    try { root.dispatchEvent(new CustomEvent('teledenizio:epg-progress')); } catch (_) {}
  }
  function readSources() {
    try { var value = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'); if (!Array.isArray(value)) return []; var changed = false, allowed = { '6h':true, '12h':true, '18h':true, daily:true, '2d':true, '3d':true, '4d':true, '5d':true, '6d':true, '7d':true }; value.forEach(function (source) { if (!allowed[source.updateFrequency]) { source.updateFrequency = 'daily'; changed = true; } }); if (changed) localStorage.setItem(STORAGE_KEY, JSON.stringify(value)); return value; }
    catch (_) { return []; }
  }
  function writeSources(sources) { localStorage.setItem(STORAGE_KEY, JSON.stringify(sources)); }
  function normalize(value) {
    var text = String(value || '');
    if (text.normalize) text = text.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    return text.toLowerCase().replace(/[^a-z0-9а-яё]+/gi, ' ').trim().replace(/\s+/g, ' ');
  }
  function relaxedName(value) { return normalize(value).replace(/\b(hd|fhd|uhd|4k|sd)\b/g, ' ').replace(/\s+/g, ' ').trim(); }
  function exact(value) { return String(value || '').trim().toLowerCase(); }
  function quality(value) { var match = String(value || '').match(/\b(fhd|uhd|4k|hd|sd)\b/i); return match ? match[1].toLowerCase() : ''; }
  function channelNames(channel) {
    return [channel.tvgName, channel.name].filter(Boolean).map(normalize).filter(Boolean);
  }
  function chooseFeed(channel, feeds, mode, includeChannelsWithoutProgrammes, sharedTvgIds) {
    mode = mode || 'auto';
    var names = [channel.tvgName, channel.name].filter(Boolean), id = exact(channel.tvgId);
    function byId() {
      if (!id) return null;
      for (var i = 0; i < feeds.length; i++) {
        if (feeds[i].programsById[id]) return { feed:feeds[i], id:id, method:'tvg-id', hasProgrammes:true };
        if (includeChannelsWithoutProgrammes && feeds[i].namesById[id]) return { feed:feeds[i], id:id, method:'tvg-id', hasProgrammes:false };
      }
      return null;
    }
    function byName(kind, relaxed) {
      var sourceIds, fallback = null, noProgrammeData = null;
      for (var n = 0; n < names.length; n++) {
        var target = kind === 'exact' ? exact(names[n]) : (relaxed ? relaxedName(names[n]) : normalize(names[n]));
        if (!target) continue;
        for (var f = 0; f < feeds.length; f++) {
          sourceIds = Object.keys(feeds[f].namesById);
          for (var s = 0; s < sourceIds.length; s++) {
            var candidateId = sourceIds[s], labels = feeds[f].namesById[candidateId] || [];
            for (var l = 0; l < labels.length; l++) {
              var candidate = kind === 'exact' ? exact(labels[l]) : (relaxed ? relaxedName(labels[l]) : normalize(labels[l]));
              if (candidate !== target) continue;
              var hasProgrammes = !!feeds[f].programsById[candidateId];
              if (!hasProgrammes && !includeChannelsWithoutProgrammes) continue;
              var found = { feed:feeds[f], id:candidateId, method:relaxed ? 'name-hd-sd-fallback' : (kind === 'exact' ? 'exact-name' : 'normalized-name'), matchedName:labels[l], hasProgrammes:hasProgrammes };
              if (!hasProgrammes) { if (!noProgrammeData) noProgrammeData = found; continue; }
              if (!relaxed || !quality(names[n]) || !quality(labels[l]) || quality(names[n]) === quality(labels[l])) return found;
              if (!fallback) fallback = found;
            }
          }
        }
      }
      return fallback || noProgrammeData;
    }
    var result, noProgrammeData = null;
    function firstWithProgrammes(candidates) {
      for (var index = 0; index < candidates.length; index++) {
        if (candidates[index] && candidates[index].hasProgrammes) return candidates[index];
        if (!noProgrammeData && candidates[index]) noProgrammeData = candidates[index];
      }
      return null;
    }
    if (mode === 'tvg-id') return byId();
    if (mode === 'exact-name') { result = byName('exact', false); return result; }
    if (mode === 'normalized-name') { result = byName('normalized', false); return result; }
    if (mode === 'name-hd-sd') result = firstWithProgrammes([byName('exact', false), byName('normalized', false), byName('normalized', true)]);
    else if (sharedTvgIds && id && sharedTvgIds[id]) result = firstWithProgrammes([byName('exact', false), byName('normalized', false), byId(), byName('normalized', true)]);
    else result = firstWithProgrammes([byId(), byName('exact', false), byName('normalized', false), byName('normalized', true)]);
    return result || noProgrammeData;
  }
  function createChannelMatcher(channels, mode) {
    mode = mode || 'auto';
    var ids = Object.create(null), exactNames = Object.create(null), normalizedNames = Object.create(null), relaxedNames = Object.create(null);
    function add(index, key) { if (key) index[key] = true; }
    (channels || []).forEach(function (channel) {
      var id = exact(channel.tvgId); if (id) ids[id] = true;
      [channel.tvgName, channel.name].filter(Boolean).forEach(function (name) {
        add(exactNames, exact(name)); add(normalizedNames, normalize(name)); add(relaxedNames, relaxedName(name));
      });
    });
    function resolve(xmlId, labels) {
      if ((mode === 'auto' || mode === 'tvg-id') && ids[exact(xmlId)]) return true;
      if (mode === 'tvg-id') return false;
      labels = Array.isArray(labels) ? labels : [];
      if (mode === 'exact-name') return labels.some(function (label) { return !!exactNames[exact(label)]; });
      if (mode === 'normalized-name') return labels.some(function (label) { return !!normalizedNames[normalize(label)]; });
      if (labels.some(function (label) { return !!exactNames[exact(label)]; })) return true;
      if (labels.some(function (label) { return !!normalizedNames[normalize(label)]; })) return true;
      return (mode === 'auto' || mode === 'name-hd-sd') && labels.some(function (label) { return !!relaxedNames[relaxedName(label)]; });
    }
    resolve.isIdRelevant = function (xmlId) { return !!ids[exact(xmlId)]; };
    return resolve;
  }
  function isLithuanian(channel) { return /\[\s*lt\s*\]/i.test(String(channel.name || '')) || /\b(lithuania|lietuv|lt)\b/i.test(String(channel.groupLabel || channel.group || '')); }
  function safeUrl(value) {
    try {
      var url = new URL(value); url.username = ''; url.password = '';
      var sensitive = /^(token|access[_-]?token|auth|authorization|key|api[_-]?key|username|user|password|pass|signature|sig|jwt|hash|secret|credential)$/i;
      Array.from(url.searchParams.keys()).forEach(function (name) { if (sensitive.test(name)) url.searchParams.set(name, '[redacted]'); });
      url.pathname = url.pathname.replace(/(\/live\/)[^/]+\/[^/]+/i, '$1[redacted]/[redacted]');
      return url.toString();
    } catch (_) { return '[unavailable]'; }
  }
  function logLithuanian(channel, result, programme, days) {
    if (!isLithuanian(channel)) return;
    var archiveUrl = '', archiveAvailable = false, hasProgrammeData = !!(programme && programme.length);
    try {
      if (result && programme) {
        var past = programme.filter(function (item) { return item.start < Date.now(); }).slice(-1)[0];
        if (past && root.TeledenizioCatchupURL) archiveUrl = root.TeledenizioCatchupURL.build(channel, past) || '';
        archiveAvailable = !!archiveUrl;
      }
    } catch (_) {}
    var message = hasProgrammeData ? 'Lithuanian channel EPG diagnostic' : (result ? 'Lithuanian channel matched; no programme data retained' : 'Lithuanian channel not matched');
    diagnostic(hasProgrammeData ? 'info' : 'warning', 'EPG channel · LT · ' + (channel.name || 'unknown'), message, JSON.stringify({ originalName:channel.name || '', tvgId:channel.tvgId || '', tvgName:channel.tvgName || '', xmltvId:result ? result.id : '', xmltvName:result ? result.matchedName || '' : '', programmeCount:programme ? programme.length : 0, matchMethod:result ? result.method : 'unmatched', programmeDataAvailable:hasProgrammeData, catchupType:channel.catchupType || '', archiveDepthDays:Number(channel.catchupDays) || Number(days) || 0, archiveAvailable:archiveAvailable, catchupUrl:archiveUrl ? safeUrl(archiveUrl) : '' }));
  }
  function programmeText(program, offsetMinutes) {
    var now = Date.now() + (Number(offsetMinutes) || 0) * 60000;
    var current = program.find(function (item) { return item.start <= now && item.stop > now; });
    var next = current ? program.find(function (item) { return item.start >= current.stop; }) : program.find(function (item) { return item.start > now; });
    if (!current) return next ? tr('nextProgram') + next.title : tr('epgNoMatch');
    var result = tr('nowProgram') + current.title;
    if (next) result += ' · ' + tr('nextProgram') + next.title;
    return result;
  }
  function programmeInfo(program, offsetMinutes) {
    var offsetMs = (Number(offsetMinutes) || 0) * 60000;
    var now = Date.now() + offsetMs;
    var current = program.find(function (item) { return item.start <= now && item.stop > now; }) || null;
    var next = current ? program.find(function (item) { return item.start >= current.stop; }) : program.find(function (item) { return item.start > now; }) || null;
    function display(item) {
      if (!item) return null;
      return { title:item.title || '', description:item.description || '', start:item.start - offsetMs, stop:item.stop - offsetMs };
    }
    return { current:display(current), next:display(next) };
  }
  function sameProgramme(a, b) { return a === b || (!!a && !!b && a.start === b.start && a.stop === b.stop && a.title === b.title && a.description === b.description); }
  function sameShiftedList(previous, source, shiftMs) { if (!Array.isArray(previous) || previous.length !== source.length) return false; for (var i = 0; i < source.length; i++) { var a = previous[i], b = source[i]; if (a.start !== b.start - shiftMs || a.stop !== b.stop - shiftMs || a.title !== b.title || a.description !== b.description) return false; } return true; }
  function sameProgrammeInfo(a, b) { return !!a && !!b && sameProgramme(a.current, b.current) && sameProgramme(a.next, b.next); }
  function intervalMs(source) {
    var values = { '6h':6, '12h':12, '18h':18, daily:24, '2d':48, '3d':72, '4d':96, '5d':120, '6d':144, '7d':168 };
    return (values[source.updateFrequency] || 24) * 3600000;
  }
  function relaySourceUrl(url) {
    var config = root.TELEDENIZIO_CONFIG, base = config && String(config.epgRelayUrl || '').replace(/\/+$/, '');
    if (!base) return '';
    try {
      var parsed = new URL(url), host = parsed.hostname.toLowerCase(), path = parsed.pathname.replace(/\/+$/, '').toLowerCase();
      if (parsed.search || parsed.username || parsed.password) return '';
      if (host === 'iptv-content.rv77.pw' && path === '/guide.xml') return base + '/?source=sharavoz';
      if (host === 'epg.uspeh.my' && path === '/epg.xml.gz') return base + '/?source=uspeh';
    } catch (_) {}
    return '';
  }
  function calculateTimeOffset(source) {
    if (!source || source.timeOffsetEnabled === false) return 0;
    return (Number(source.timeOffset) || 0) + (Number(source.dstOffset) || 0);
  }
  function refresh(channels, options) {
    options = options || {};
    if (!channels || !channels.length) return Promise.resolve({ matched:0, available:0, feeds:0, message:tr('epgNoVisibleChannels') });
    var idCounts = Object.create(null), sharedTvgIds = Object.create(null);
    channels.forEach(function (channel) { var id = exact(channel.tvgId); if (id) idCounts[id] = (idCounts[id] || 0) + 1; });
    Object.keys(idCounts).forEach(function (id) { if (idCounts[id] > 1) sharedTvgIds[id] = true; });
    var all = readSources(), enabled = all.filter(function (source) { return source.enabled !== false && source.url; });
    if (options.loadFromPlaylist !== false && options.playlistEpgUrl) {
      var playlistSource = enabled.find(function (source) { return source.url === options.playlistEpgUrl; });
      if (!playlistSource) { playlistSource = { id:'playlist-' + Date.now(), name:'EPG из плейлиста', url:options.playlistEpgUrl, enabled:true, updateFrequency:'daily', lastUpdated:0, playlist:true }; all.push(playlistSource); writeSources(all); enabled.push(playlistSource); }
    }
    var selectedIds = options.selectedIds || [], assigned = options.assignment === 'selected' ? enabled.filter(function (source) { return selectedIds.indexOf(source.id) >= 0; }) : enabled;
    var now = Date.now(), selected = assigned.filter(function (source) { var interval = intervalMs(source); return options.force || !interval || !source.lastUpdated || now - source.lastUpdated >= interval; });
    if (!assigned.length) return Promise.resolve({ matched:0, available:0, message:tr('noEpgSource') });
    if (!selected.length) return Promise.resolve({ matched:0, available:channels.length, message:tr('epgNotDue') });
    publishProgress({ active:true, percent:0, loaded:0, total:0, sourceIndex:0, sourceCount:selected.length, sourceName:selected[0].name || '', phase:'download' });
    return selected.reduce(function (promise, source, index) {
      return promise.then(function (feeds) {
      var matchMode = localStorage.getItem('teledenizio.epgMatchMode') || 'auto', channelMatcher = createChannelMatcher(channels, matchMode);
      return root.TeledenizioXMLTV.load(source.url, source, index, selected.length, function (update) { publishProgress(Object.assign({ active:true }, update)); }, { channelMatcher:channelMatcher, fallbackUrl:relaySourceUrl(source.url), preferFallback:localStorage.getItem('teledenizio.epgRelayAlways') === 'true' }).then(function (feed) {
            var manualOffset = calculateTimeOffset(source);
            feed.sourceId = source.id; feed.sourceName = source.name; feed.timeOffset = manualOffset; feed.dstOffset = 0; source.lastUpdated = Date.now(); source.lastSizeBytes = Number(feed.xmlSizeBytes) || 0; source.xmltvChannelCount = Number(feed.xmltvChannelCount) || 0; source.xmltvProgrammeRecords = Number(feed.xmltvProgrammeRecords) || 0; source.storedProgrammeCount = Number(feed.storedProgrammeCount) || 0; source.programmeLimitDropped = Number(feed.programmeLimitDropped) || 0; source.irrelevantProgrammeCount = Number(feed.irrelevantProgrammeCount) || 0; source.outsideWindowProgrammeCount = Number(feed.outsideWindowProgrammeCount) || 0; source.invalidProgrammeCount = Number(feed.invalidProgrammeCount) || 0; source.lastError = ''; feeds.push(feed);
            var guideChannels = Object.keys(feed.programsById).length, programmeTotal = Object.keys(feed.programsById).reduce(function (sum, id) { return sum + feed.programsById[id].length; }, 0);
            writeSources(all);
            diagnostic('info', 'EPG · ' + (source.name || 'XMLTV'), tr('epgSourceLoaded'), guideChannels + ' ' + tr('epgChannelsWithData') + ' · ' + tr('epgFileSize') + ': ' + source.lastSizeBytes + ' B · ' + tr('epgProgrammeRecords') + ': ' + source.xmltvProgrammeRecords + ' · ' + tr('epgIrrelevantProgrammes') + ': ' + source.irrelevantProgrammeCount + ' · ' + tr('epgOutsideWindow') + ': ' + source.outsideWindowProgrammeCount + ' · ' + tr('epgInvalidProgrammes') + ': ' + source.invalidProgrammeCount + ' · ' + tr('epgDiscardedByLimit') + ': ' + source.programmeLimitDropped);
            publishProgress({ percent:Math.floor(((index + 1) / selected.length) * 90), sourceIndex:index + 1, sourceName:source.name || '', phase:index + 1 < selected.length ? 'download' : 'match' }); return feeds;
        }).catch(function (error) { source.lastError = error.message || 'Не удалось загрузить XMLTV'; writeSources(all); diagnostic('error', 'EPG · ' + (source.name || 'XMLTV'), source.lastError, error.stack || ''); publishProgress({ percent:Math.floor(((index + 1) / selected.length) * 90), sourceIndex:index + 1, sourceName:source.name || '', phase:index + 1 < selected.length ? 'download' : 'match' }); return feeds; });
      });
    }, Promise.resolve([])).then(function (feeds) {
      writeSources(all);
      if (!feeds.length) { var loadError = selected.map(function (source) { return source.lastError; }).filter(Boolean)[0] || ''; publishProgress({ active:false, percent:100, phase:'error' }); return { matched:0, available:channels.length, feeds:0, message:tr('epgLoadFailed') + (loadError ? ' ' + loadError : '') }; }
      var matched = 0, changedCount = 0, changedChannels = [], unmatchedNames = [], offset = Number(options.offset) || 0, channelIndex = 0, matchMethods = Object.create(null), matchMode = localStorage.getItem('teledenizio.epgMatchMode') || 'auto', activePlaylist = root.TeledenizioPlaylistSettings && root.TeledenizioPlaylistSettings.getActive(), archiveDepth = Number(activePlaylist && activePlaylist.archiveDays) || 0;
      return new Promise(function (resolve) {
        function matchBatch() {
          var end = Math.min(channels.length, channelIndex + 40);
          for (; channelIndex < end; channelIndex++) {
            var channel = channels[channelIndex], result = chooseFeed(channel, feeds, matchMode, false, sharedTvgIds), programme = result && result.feed.programsById[result.id];
            if (result) { matchMethods[result.method] = (matchMethods[result.method] || 0) + 1; channel.epgMatchMethod = result.method; }
            var diagnosticResult = result || chooseFeed(channel, feeds, matchMode, true, sharedTvgIds);
            logLithuanian(channel, diagnosticResult, programme, archiveDepth);
            if (!programme && unmatchedNames.length < 30) unmatchedNames.push(String(channel.name || '').slice(0, 100));
            if (programme) {
              var shift = offset + (Number(channel.tvgShift) || 0) + (result.feed.timeOffset * 60), shiftMs = shift * 60000;
              var nextText = programmeText(programme, shift), nextInfo = programmeInfo(programme, shift);
              var metadataChanged = channel.program !== nextText || !sameProgrammeInfo(channel.epgCurrent, nextInfo) || channel.epgSource !== result.feed.sourceName || channel.epgChannelId !== result.id || channel.epgMatchMethod !== result.method;
              var guideChanged = !sameShiftedList(channel.epgProgrammes, programme, shiftMs);
              if (metadataChanged || guideChanged) {
                channel.program = nextText; channel.epgCurrent = nextInfo;
                if (guideChanged) { var nextList = shiftMs ? programme.map(function (item) { return { start:item.start - shiftMs, stop:item.stop - shiftMs, title:item.title, description:item.description }; }) : programme; try { Object.defineProperty(channel, 'epgProgrammes', { value:nextList, writable:true, configurable:true, enumerable:false }); } catch (_) { channel.epgProgrammes = nextList; } }
                channel.epgSource = result.feed.sourceName; channel.epgChannelId = result.id; channel.epgMatchMethod = result.method;
                if (metadataChanged) changedCount++;
                changedChannels.push(channel);
              }
              matched++;
            }
            else if (diagnosticResult && !diagnosticResult.hasProgrammes) {
              channel.epgCurrent = null; try { delete channel.epgProgrammes; } catch (_) { channel.epgProgrammes = []; }
              channel.program = tr('epgNoMatch');
              changedCount++; changedChannels.push(channel);
            } else if (!channel.program || channel.program.indexOf('EPG') === 0) channel.program = tr('epgNoMatch');
          }
          var percent = channels.length ? 90 + Math.floor((channelIndex / channels.length) * 9) : 99;
          publishProgress({ active:true, percent:percent, loaded:0, total:0, phase:'match' });
          if (channelIndex < channels.length) { setTimeout(matchBatch, 0); return; }
          var message = tr('matchCount') + matched + tr('of') + channels.length;
          var methodsText = Object.keys(matchMethods).map(function (method) { return method + ': ' + matchMethods[method]; }).join(' · ');
          var stats = { updatedAt:Date.now(), playlistId:activePlaylist && activePlaylist.id || 'default', matched:matched, available:channels.length, methods:matchMethods, matchMode:matchMode, unmatchedSample:unmatchedNames };
          try { localStorage.setItem('teledenizio.epgMatchStats', JSON.stringify(stats)); } catch (_) {}
          diagnostic(matched ? 'info' : 'warning', 'EPG', matched ? tr('epgMatchComplete') : tr('epgNoChannelsMatched'), message + (methodsText ? ' · ' + methodsText : '') + ' · ' + tr('epgUnmatchedSample') + ': ' + unmatchedNames.join(' | '));
          publishProgress({ active:false, percent:100, loaded:0, total:0, phase:'done' });
          resolve({ matched:matched, changed:changedCount, changedChannels:changedChannels, available:channels.length, feeds:feeds.length, methods:matchMethods, matchMode:matchMode, unmatchedSample:unmatchedNames, message:message });
        }
        matchBatch();
      });
    });
  }
  root.TeledenizioEPG = { readSources:readSources, writeSources:writeSources, refresh:refresh, normalize:normalize, chooseFeed:chooseFeed, calculateTimeOffset:calculateTimeOffset, createChannelMatcher:createChannelMatcher, relaySourceUrl:relaySourceUrl, getProgress:function () { return Object.assign({}, progressState); } };
})(window);
