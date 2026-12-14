const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadBrowserScript } = require('./helpers/load-browser-script.cjs');

const root = path.resolve(__dirname, '..');

function makeElement(id, document) {
  const classes = new Set(['media-library-button','media-library-up','media-library-categories','media-library-list','media-library-details','media-library-section-head','media-library-remove-modal','media-library-favorite-toggle','vod-audio-track-button','tv-return-button','choice-modal','parental-pin-modal'].indexOf(id) >= 0 ? ['hidden'] : []);
  const handlers = {};
  const el = {
    id, value:'', textContent:'', className:'', dataset:{}, children:[], handlers,
    classList:{
      contains(name){ return classes.has(name); }, add(name){ classes.add(name); }, remove(name){ classes.delete(name); },
      toggle(name, force){ if (force === undefined) force = !classes.has(name); force ? classes.add(name) : classes.delete(name); }
    },
    addEventListener(type, fn){ handlers[type] = fn; },
    focus(){ document.activeElement = this; if (handlers.focus) handlers.focus(); },
    appendChild(child){ this.children.push(child); child.parentElement = this; },
    insertBefore(child, reference){ const i = reference ? this.children.indexOf(reference) : -1; if (i < 0) this.children.push(child); else this.children.splice(i, 0, child); child.parentElement = this; },
    querySelector(selector){ return selector === 'button' ? this.children[0] || null : null; },
    querySelectorAll(selector){ return selector === 'button' ? this.children : []; },
    setAttribute(){}, removeAttribute(){}, click(){ document.activeElement = this; if (handlers.click) handlers.click(); }
  };
  Object.defineProperty(el, 'innerHTML', { get(){ return ''; }, set(value){ if (value === '') el.children = []; } });
  return el;
}

function parseXmlFixture(xml) {
  function decode(value) { return value.replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&amp;/g,'&'); }
  function makeNode(name) {
    return { nodeName:name, localName:name, childNodes:[], parentNode:null,
      get textContent(){ return this.childNodes.map(child => child.nodeName === '#text' ? child.value : child.textContent).join(''); },
      getElementsByTagName(target){ const found=[]; const walk=node=>(node.childNodes||[]).forEach(child=>{ if(child.nodeName === target) found.push(child); if(child.childNodes) walk(child); }); walk(this); return found; } };
  }
  const document = { documentElement:null, getElementsByTagName(name){ return this.documentElement ? this.documentElement.getElementsByTagName(name) : []; } };
  const stack=[]; const tokens=String(xml).match(/<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<![^>]*>|<[^>]+>|[^<]+/g)||[];
  tokens.forEach(token=>{
    if(token.startsWith('<?')||token.startsWith('<!--')||token.startsWith('<!')) return;
    if(token.startsWith('</')) { stack.pop(); return; }
    if(token.startsWith('<')) {
      const name=(/^<\s*([^\s/>]+)/.exec(token)||[])[1]; if(!name) return;
      const node=makeNode(name); if(stack.length){node.parentNode=stack[stack.length-1];node.parentNode.childNodes.push(node);}else document.documentElement=node;
      if(!/\/\s*>$/.test(token)) stack.push(node);
      return;
    }
    if(stack.length){stack[stack.length-1].childNodes.push({nodeName:'#text',value:decode(token),get textContent(){return this.value;}});}
  });
  return document;
}
class FixtureDOMParser { parseFromString(xml) { return parseXmlFixture(xml); } }

function setup(respond) {
  const elements = {};
  const listeners = {};
  const requests = [];
  const diagnostics = [];
  const document = {
    activeElement:null,
    getElementById(id){ return elements[id] || (elements[id] = makeElement(id, document)); },
    querySelector(selector){ if (selector === '.workspace') return this.getElementById('workspace'); return null; },
    createElement(){ return makeElement('row-' + Object.keys(elements).length, document); },
    addEventListener(type, fn){ listeners[type] = fn; }
  };
  class FakeXHR {
    open(method, url, async){ this.method = method; this.url = url; this.async = async; }
    setRequestHeader(name, value){ this.header = [name, value]; }
    send(body){
      this.body = body ? JSON.parse(body) : null; requests.push(this);
      const result = respond(this.body, this) || {};
      if (result.networkError) { this.status = 0; this.onerror(); return; }
      if (result.timeout) { this.status = 0; this.ontimeout(); return; }
      this.status = result.status || 200; this.responseText = result.raw !== undefined ? result.raw : JSON.stringify(result.body);
      this.onload();
    }
    abort(){ this.aborted = true; }
  }
  const diagnosticTranslations = { mediaLibraryDiag:'Медиатека', vportalResponseDiagnostic:'Не удалось получить ответ VPortal', vportalTimeoutDiagnostic:'Истекло время ожидания VPortal' };
  const app = loadBrowserScript(path.join(root, 'tizen-app/js/media-library/media-library.js'), { document, XMLHttpRequest:FakeXHR, DOMParser:FixtureDOMParser, teledenizioTranslate(key){ return diagnosticTranslations[key] || key; }, TeledenizioDiagnostics:{ error(component, message, details){ diagnostics.push({component,message,details}); } } });
  return { app, document, elements, listeners, requests, diagnostics };
}

const link = 'portal::[key:fake-test-key]https://portal.example/vportal';

test('saving VPortal link verifies the provider contract and exposes only connection status', () => {
  const { app, elements, requests } = setup(() => ({ body:{ type:'videoportal', items:[{type:'category',title:'Movies',request:{cmd:'movies'}}] } }));
  app.TeledenizioMediaLibrary.beginSettings();
  elements['media-library-link'].value = link;
  assert.equal(app.TeledenizioMediaLibrary.saveSettings(), true);
  assert.equal(requests.length, 1);
  assert.equal(requests[0].method, 'POST');
  assert.equal(requests[0].url, 'https://portal.example/vportal');
  assert.deepEqual(requests[0].body, { limit:300, app:'ott-play', key:'fake-test-key' });
  assert.equal(app.TeledenizioMediaLibrary.isReady(), true);
  assert.equal(elements['media-library-source-status'].textContent, 'mediaLibraryConnected');
  assert.equal(elements['media-library-button'].classList.contains('hidden'), false);
  assert.equal(elements['media-library-link'].value, link, 'the link remains only in the local settings field');
});

test('a provider rejection never marks the catalog ready or exposes an echoed credential', () => {
  const { app, elements, requests } = setup(() => ({ status:403, body:{ error:'denied fake-test-key portal::[key:fake-test-key]' } }));
  app.TeledenizioMediaLibrary.beginSettings(); elements['media-library-link'].value = link;
  app.TeledenizioMediaLibrary.saveSettings();
  assert.equal(requests.length, 1);
  assert.equal(app.TeledenizioMediaLibrary.isReady(), false);
  assert.equal(elements['media-library-button'].classList.contains('hidden'), true);
  assert.equal(elements['media-library-source-status'].textContent.includes('fake-test-key'), false);
  assert.equal(elements['media-library-source-status'].textContent.includes('denied'), false);
});

test('an HTTP 200 numeric VPortal response is diagnosed safely instead of disappearing from the error log', () => {
  const { app, elements, diagnostics } = setup(() => ({ body:422 }));
  app.TeledenizioMediaLibrary.beginSettings(); elements['media-library-link'].value = link;
  app.TeledenizioMediaLibrary.saveSettings();
  assert.equal(app.TeledenizioMediaLibrary.isReady(), false);
  assert.equal(elements['media-library-source-status'].textContent, 'mediaLibraryInvalidResponse (200)');
  assert.equal(diagnostics.length, 1);
  assert.equal(diagnostics[0].component, 'Медиатека');
  assert.match(diagnostics[0].details, /HTTP 200; JSON number response code 422/);
  assert.equal(JSON.stringify(diagnostics).includes('fake-test-key'), false);
  assert.equal(JSON.stringify(diagnostics).includes('portal.example'), false);
});

test('network-level portal failures are recorded without a URL or access key', () => {
  const { app, elements, diagnostics } = setup(() => ({ networkError:true }));
  app.TeledenizioMediaLibrary.beginSettings(); elements['media-library-link'].value = link;
  app.TeledenizioMediaLibrary.saveSettings();
  assert.equal(app.TeledenizioMediaLibrary.isReady(), false);
  assert.equal(diagnostics.length, 1);
  assert.equal(diagnostics[0].message, 'Не удалось получить ответ VPortal');
  assert.match(diagnostics[0].details, /HTTP 0/);
  assert.equal(JSON.stringify(diagnostics).includes('fake-test-key'), false);
  assert.equal(JSON.stringify(diagnostics).includes('portal.example'), false);
});

test('portal timeouts produce a distinct local diagnostic', () => {
  const { app, elements, diagnostics } = setup(() => ({ timeout:true }));
  app.TeledenizioMediaLibrary.beginSettings(); elements['media-library-link'].value = link;
  app.TeledenizioMediaLibrary.saveSettings();
  assert.equal(diagnostics.length, 1);
  assert.equal(diagnostics[0].message, 'Истекло время ожидания VPortal');
  assert.match(diagnostics[0].details, /timeout 30000 ms/);
});

test('a complete Media24 XML URL is detected, checked with GET and browsed as linked categories', () => {
  const rootUrl = 'https://media.example/xml/private-id/c.xml';
  const categoryUrl = 'https://media.example/xml/private-id/category.xml';
  const rootXml = '<items><playlist_name>Library</playlist_name><channel><title>Movies</title><description>Category</description><logo_30x30>https://img.example/logo.png</logo_30x30><playlist_url>' + categoryUrl + '</playlist_url><adult>0</adult></channel></items>';
  const categoryXml = '<items><playlist_name>Movies</playlist_name><channel><title>Film One</title><description>&lt;table&gt;&lt;img src="https://img.example/poster.png"&gt;&lt;b&gt;Год:&lt;/b&gt;2025&lt;br&gt;&lt;b&gt;Продолжительность:&lt;/b&gt;110 min&lt;br&gt;&lt;b&gt;Жанр:&lt;/b&gt;Drama&lt;br&gt;&lt;p&gt;Plot details&lt;/p&gt;&lt;/table&gt;</description><stream_url>https://cdn.example/film.mp4</stream_url></channel></items>';
  const { app, elements, requests, diagnostics } = setup((_, xhr) => ({ raw:xhr.url === rootUrl ? rootXml : categoryXml }));
  app.TeledenizioMediaLibrary.beginSettings(); elements['media-library-link'].value = rootUrl;
  assert.equal(app.TeledenizioMediaLibrary.saveSettings(), true);
  assert.equal(requests[0].method, 'GET'); assert.equal(requests[0].url, rootUrl); assert.equal(requests[0].body, null);
  assert.equal(app.TeledenizioMediaLibrary.isReady(), true, JSON.stringify({error:app.__mediaParseError,diagnostics,status:elements['media-library-source-status'].textContent}));
  const playback = { stop(){}, setContentKind(kind){ this.kind=kind; }, play(url){ this.url=url; } };
  app.TeledenizioMediaLibrary.setPlayerManager(playback); elements['media-library-button'].click();
  const moviesRow = elements['media-library-categories'].children.find(row => row.textContent === 'Movies');
  assert.ok(moviesRow); moviesRow.click();
  assert.equal(requests[2].method, 'GET'); assert.equal(requests[2].url, categoryUrl);
  assert.equal(elements['media-library-list'].children[0].textContent, 'Film One');
  assert.match(elements['media-library-item-description'].textContent, /Plot details/);
  assert.equal(elements['media-library-poster'].src, 'https://img.example/poster.png');
  assert.equal(elements['media-library-item-meta'].textContent, '2025 · Drama · 110 min');
  assert.match(elements['media-library-item-description'].textContent, /Plot details/);
  assert.doesNotMatch(elements['media-library-item-description'].textContent, /<table>|<img/);
  elements['media-library-list'].children[0].click();
  assert.equal(playback.url, 'https://cdn.example/film.mp4');
  assert.equal(playback.kind, 'vod');
  assert.equal(app.TeledenizioMediaLibrary.isOpen(), true);
  assert.equal(JSON.parse(app.localStorage.getItem('teledenizio.mediaLibrary.recent')).length, 1);
  assert.equal(JSON.stringify(diagnostics).includes('private-id'), false);
});

test('a complete M3U media URL is auto-detected and group-title becomes a browseable folder', () => {
  const url = 'https://provider.example/movie/token=private-token';
  const m3u = '#EXTM3U\n#EXTINF:-1 group-title="Action",Film One\nhttps://cdn.example/film.mp4\n#EXTINF:-1 group-title="No group",Film Two\n#EXTGRP:Drama\nhttps://cdn.example/drama.mp4';
  const { app, elements, requests } = setup((_, xhr) => ({ raw:m3u }));
  app.TeledenizioMediaLibrary.beginSettings(); elements['media-library-link'].value = url;
  app.TeledenizioMediaLibrary.saveSettings();
  assert.equal(requests[0].method, 'GET'); assert.equal(requests[0].url, url);
  assert.equal(app.TeledenizioMediaLibrary.isReady(), true);
  elements['media-library-button'].click();
  assert.deepEqual(elements['media-library-categories'].children.slice(2).map(row => row.textContent), ['Action','Drama']);
  elements['media-library-categories'].children.find(row => row.textContent === 'Action').click();
  assert.deepEqual(elements['media-library-categories'].children.map(row => row.textContent), ['mediaLibraryFavorites','mediaLibraryRecent','Action','Drama'], 'top-level categories stay alongside Favorites and Recent in nested folders');
  assert.equal(elements['media-library-list'].children[0].textContent, 'Film One');
});

test('adult-marked XML categories request parental authorization before opening', () => {
  const rootUrl = 'https://media.example/xml/private-id/c.xml';
  const childUrl = 'https://media.example/xml/private-id/adult.xml';
  const xml = '<items><channel><title>Adult Collection</title><playlist_url>' + childUrl + '</playlist_url><adult>true</adult></channel></items>';
  let approvePin = null;
  const { app, elements, requests } = setup((_, xhr) => ({ raw:xhr.url === rootUrl ? xml : '<items><channel><title>Item</title><stream_url>https://cdn.example/item.mp4</stream_url></channel></items>' }));
  app.TeledenizioParentalControl = { isProtected(){ return false; }, isAuthorized(){ return false; }, requestPin(_, callback){ approvePin=callback; } };
  app.TeledenizioMediaLibrary.beginSettings(); elements['media-library-link'].value = rootUrl; app.TeledenizioMediaLibrary.saveSettings();
  elements['media-library-button'].click(); elements['media-library-categories'].children.find(row => row.textContent === 'Adult Collection').click();
  assert.equal(typeof approvePin, 'function'); assert.equal(requests.length, 2);
  approvePin(true);
  assert.equal(requests.length, 3); assert.equal(requests[2].url, childUrl);
});

test('unsupported direct URL response stays disconnected and diagnostics never include the URL', () => {
  const url = 'https://provider.example/private/token-secret';
  const { app, elements, diagnostics } = setup(() => ({ raw:'<!doctype html><html><body>login</body></html>' }));
  app.TeledenizioMediaLibrary.beginSettings(); elements['media-library-link'].value = url;
  app.TeledenizioMediaLibrary.saveSettings();
  assert.equal(app.TeledenizioMediaLibrary.isReady(), false);
  assert.equal(JSON.stringify(diagnostics).includes('token-secret'), false);
  assert.equal(JSON.stringify(diagnostics).includes('provider.example'), false);
});

test('media library browses provider categories and resolves a video only when selected', () => {
  const { app, elements, requests, listeners } = setup(params => {
    if (params.cmd === 'movies') return { body:{type:'category',items:[{type:'stream',title:'Film A',request:{cmd:'resolve',id:'f1'}}]} };
    if (params.cmd === 'resolve') return { body:{url:'https://cdn.example/film.mp4'} };
    return { body:{type:'videoportal',items:[{type:'category',title:'Movies',request:{cmd:'movies'}},{type:'stream',title:'Featured',url:'https://cdn.example/featured.mp4'}]} };
  });
  app.TeledenizioMediaLibrary.beginSettings(); elements['media-library-link'].value = link;
  app.TeledenizioMediaLibrary.saveSettings();
  const playback = { stop(){ this.stopped = true; }, setContentKind(kind){ this.kind = kind; }, play(url){ this.url = url; } };
  app.TeledenizioMediaLibrary.setPlayerManager(playback);
  elements['media-library-button'].click();
  assert.equal(elements['media-library-categories'].children.length, 3);
  assert.equal(elements['media-library-list'].children.length, 1);
  elements['media-library-categories'].children.find(row => row.textContent === 'Movies').click();
  assert.equal(requests.length, 3);
  assert.equal(elements['media-library-title'].textContent, 'Movies');
  assert.equal(elements['media-library-list'].children[0].textContent, 'Film A');
  elements['media-library-list'].children[0].click();
  assert.equal(requests[3].body.cmd, 'resolve');
  assert.equal(playback.url, 'https://cdn.example/film.mp4');
  assert.equal(playback.kind, 'vod');
  assert.equal(app.TeledenizioMediaLibrary.isOpen(), true);
  assert.equal(elements['media-library-details'].classList.contains('hidden'), false);
  assert.equal(JSON.parse(app.localStorage.getItem('teledenizio.mediaLibrary.recent')).length, 1);
  elements['media-library-favorite-toggle'].click();
  assert.equal(JSON.parse(app.localStorage.getItem('teledenizio.mediaLibrary.favorites')).length, 1);
  const categoriesBeforeSavedView = elements['media-library-categories'].children.length;
  elements['media-library-categories'].children.find(row => row.dataset.mediaKind === 'library-shortcut' && row.textContent === 'mediaLibraryRecent').click();
  assert.equal(elements['media-library-categories'].children.length, categoriesBeforeSavedView, 'saved views keep the navigation pane populated');
  assert.equal(elements['media-library-up'].classList.contains('hidden'), false);
  listeners.keydown({ key:'Escape', keyCode:27, preventDefault(){}, stopImmediatePropagation(){} });
  assert.equal(elements['media-library-title'].textContent, 'Movies');
  assert.equal(elements['media-library-list'].children[0].textContent, 'Film A');
});

test('media library UI has a category list and settings do not render a catalog preview', () => {
  const html = fs.readFileSync(path.join(root, 'tizen-app/index.html'), 'utf8');
  assert.match(html, /id="media-library-list"/);
  assert.match(html, /id="media-library-categories"/);
  assert.match(html, /id="media-library-details"/);
  assert.match(html, /id="media-library-favorite-toggle"/);
  assert.match(html, /id="media-library-recent-limit"/);
  assert.match(html, /id="tv-return-button"/);
  assert.match(html, /id="tv-return-button" class="icon-button"/);
  assert.match(html, /id="vod-audio-track-button"/);
  assert.doesNotMatch(html, /id="video-stop"/);
  assert.match(html, /id="media-library-up"/);
  const settings = html.slice(html.indexOf('id="settings-pane-media"'), html.indexOf('id="settings-pane-language"'));
  assert.match(settings, /id="media-library-link"/);
  assert.match(settings, /id="media-library-source-status"/);
  assert.doesNotMatch(settings, /media-library-list/);
});

test('media library history limit is clamped to 1–100 and keeps 10 by default', () => {
  const { elements } = setup(() => ({}));
  const limit = elements['media-library-recent-limit'];
  assert.equal(limit.value, '10');
  limit.value = '250'; limit.handlers.change();
  assert.equal(limit.value, '100');
});

test('media library toggles closed from its icon and provides a dedicated TV return button', () => {
  const { app, elements } = setup((_, xhr) => ({ raw:xhr.url.indexOf('catalog.example') >= 0 ? '<items><channel><title>Film</title><stream_url>https://cdn.example/film.mp4</stream_url></channel></items>' : '' }));
  app.localStorage.setItem('teledenizio.mediaLibrary.vportalLink', 'https://catalog.example/catalog.xml');
  app.localStorage.setItem('teledenizio.mediaLibrary.catalogReady', 'true');
  elements['media-library-button'].click();
  assert.equal(app.TeledenizioMediaLibrary.isOpen(), true);
  assert.equal(elements['tv-return-button'].classList.contains('hidden'), false);
  elements['media-library-button'].click();
  assert.equal(app.TeledenizioMediaLibrary.isOpen(), false);
  elements['media-library-button'].click();
  elements['tv-return-button'].click();
  assert.equal(app.TeledenizioMediaLibrary.isOpen(), false);
  assert.equal(elements['tv-return-button'].classList.contains('hidden'), false);
});

test('media library does not swallow player transport keys', () => {
  const { app, elements, listeners, document } = setup(() => ({}));
  app.localStorage.setItem('teledenizio.mediaLibrary.vportalLink', 'https://catalog.example/catalog.xml');
  app.localStorage.setItem('teledenizio.mediaLibrary.catalogReady', 'true');
  elements['media-library-button'].click();
  const shell = document.getElementById('video-shell'); elements['workspace'].classList.add('media-library-mode');
  for (const key of ['MediaStop','MediaPlayPause','ArrowLeft']) {
    elements['video-shell'].focus();
    let swallowed = false;
    listeners.keydown({ key, keyCode:0, preventDefault(){}, stopImmediatePropagation(){ swallowed = true; } });
    assert.equal(swallowed, false, `${key} should reach the shared player handler`);
  }
  shell.classList.add('fullscreen'); elements['video-shell'].focus();
  let swallowedEscape = false;
  listeners.keydown({ key:'Escape', keyCode:27, preventDefault(){}, stopImmediatePropagation(){ swallowedEscape = true; } });
  assert.equal(swallowedEscape, false, 'fullscreen Escape should reach the shared fullscreen handler');
});

test('new media-library labels exist in all supported language packs', () => {
  const { loadBrowserScript } = require('./helpers/load-browser-script.cjs');
  for (const language of ['ru','en','lt','lv','ro']) {
    const app = loadBrowserScript(path.join(root, 'tizen-app/js/i18n', language + '.js'));
    const pack = app.TELEDENIZIO_LANG_PACKS[language];
    for (const key of ['mediaLibraryChecking','mediaLibraryConnectError','mediaLibraryInvalidResponse','mediaLibraryLoading','mediaLibraryEmpty','mediaLibraryNext','mediaLibraryUntitled','mediaLibraryResolving','mediaLibraryItemUnavailable','mediaLibraryPlayerUnavailable','mediaLibraryUp','mediaLibraryConnectHelp','mediaLibraryLinkLabel','mediaLibraryInvalidLink','mediaLibraryUngrouped','mediaLibraryRecent','mediaLibraryFavorites','mediaLibraryAddFavorite','mediaLibraryRemoveFavorite','mediaLibraryRecentLimit','mediaLibraryFavoritesLimit','mediaLibraryLocalOnly','mediaLibraryMissingTitle','mediaLibraryMissingPrompt','mediaLibraryRemoveYes','mediaLibraryRemoveNo','returnToLiveTv','stopVideo']) assert.ok(pack[key], `${language}: missing ${key}`);
  }
});
