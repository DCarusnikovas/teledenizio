const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');

function loadParentalControl() {
  const values = Object.create(null), nodes = Object.create(null);
  ['parental-pin-modal','parental-pin-title','parental-pin-input','parental-pin-error'].forEach(id => {
    nodes[id] = { value:'', textContent:'', readOnly:true, dataset:{}, classList:{ add(){}, remove(){} }, focus(){} };
  });
  let now = 1000000;
  const localStorage = {
    getItem(key) { return Object.prototype.hasOwnProperty.call(values, key) ? values[key] : null; },
    setItem(key, value) { values[key] = String(value); },
    removeItem(key) { delete values[key]; }
  };
  const window = { localStorage, TeledenizioTranslate(key) { return key; }, TeledenizioRemoteControls:{ beginEdit(input) { input.readOnly = false; input.dataset.remoteEditing = 'true'; input.focus(); } } };
  const sandbox = { window, document:{ getElementById(id) { return nodes[id]; } }, Date:{ now(){ return now; } }, Object, String, Number, Math, JSON, RegExp };
  vm.runInNewContext(fs.readFileSync(path.join(root, 'tizen-app/js/settings/parental-control.js'), 'utf8'), sandbox);
  return { api:window.TeledenizioParentalControl, values, nodes, advance(ms){ now += ms; }, localStorage };
}

test('adult labels are detected by whole XXX/Adult tokens with Adult Swim excluded', () => {
  const { api } = loadParentalControl();
  assert.equal(api.hasAdultLabel('XXX Adult'), true);
  assert.equal(api.hasAdultLabel('Cinema XXX'), true);
  assert.equal(api.hasAdultLabel('Adult Swim'), false);
  assert.equal(api.hasAdultLabel('The Adult Channel'), true);
  assert.equal(api.hasAdultLabel('ActionXXXL'), false);
});

test('automatic adult group/channel rules can be manually overridden and persist by playlist', () => {
  const { api } = loadParentalControl();
  const adult = { name:'Night Movie', group:'xxx_adult', groupLabel:'XXX Adult', tvgId:'a1' };
  const ordinary = { name:'News', group:'news', groupLabel:'News', tvgId:'n1' };
  api.begin('playlist-A');
  assert.equal(api.isGroupLocked('xxx_adult', 'XXX Adult'), true);
  assert.equal(api.isProtected(adult), true);
  assert.equal(api.isProtected(ordinary), false);
  api.setChannel(adult, false);
  api.setGroup('xxx_adult', false);
  assert.equal(api.isProtected(adult), false);
  api.setChannel(ordinary, true);
  assert.equal(api.isProtected(ordinary), true);
  api.save();
  api.begin('playlist-A');
  assert.equal(api.isProtected(adult), false);
  assert.equal(api.isProtected(ordinary), true);
  api.cancel();
  api.begin('playlist-B');
  assert.equal(api.isProtected(adult), true);
  api.cancel();
});

test('parental PIN defaults to 0000, accepts the always available admin PIN, and supports a visible new PIN', () => {
  const { api, nodes, values } = loadParentalControl();
  assert.equal(api.verifyPin, undefined, 'verification remains behind the PIN dialog API');
  let granted = false;
  api.requestPin('Enter', ok => { granted = ok; });
  assert.equal(nodes['parental-pin-input'].readOnly, false, 'the shared input component enters typing mode when the PIN popup opens');
  assert.equal(nodes['parental-pin-input'].dataset.remoteEditing, 'true');
  nodes['parental-pin-input'].value = '0000';
  assert.equal(api.submitPin(), true);
  assert.equal(granted, true);
  assert.equal(api.isAuthorized(), true);
  assert.equal(api.changePin('1234', '9999').reason, 'mismatch');
  assert.equal(api.changePin('12', '12').reason, 'length');
  assert.equal(api.changePin('1234', '1234').ok, true);
  api.requestPin('Enter again', ok => { granted = ok; });
  nodes['parental-pin-input'].value = '1234';
  assert.equal(api.submitPin(), true);
  api.requestPin('Admin', ok => { granted = ok; });
  nodes['parental-pin-input'].value = '1982';
  assert.equal(api.submitPin(), true);
  assert.equal(values['teledenizio.parental.pin'], '1234');
});

test('PIN authorization defaults to eight hours, supports 24 hours, and is memory-only', () => {
  const { api, nodes, localStorage, values, advance } = loadParentalControl();
  api.requestPin('Enter', () => {});
  nodes['parental-pin-input'].value = '0000'; api.submitPin();
  advance(8 * 60 * 60 * 1000 - 1);
  assert.equal(api.isAuthorized(), true);
  advance(2);
  assert.equal(api.isAuthorized(), false);
  localStorage.setItem('teledenizio.parental.expiry', '24h');
  api.requestPin('Enter', () => {});
  nodes['parental-pin-input'].value = '0000'; api.submitPin();
  advance(23 * 60 * 60 * 1000);
  assert.equal(api.isAuthorized(), true);
  advance(60 * 60 * 1000 + 1);
  assert.equal(api.isAuthorized(), false);
  assert.equal(Object.keys(values).some(key => /authorized|accessUntil/i.test(key)), false);
});

test('opening parental settings always verifies the PIN, then authorizes the settings session', () => {
  const { api, nodes, localStorage } = loadParentalControl();
  assert.equal(api.authorizeSettingsEntry('1234'), false);
  assert.equal(api.isAuthorized(), false);
  assert.equal(api.authorizeSettingsEntry('0000'), true);
  assert.equal(api.isAuthorized(), true);
  api.changePin('2468', '2468');
  assert.equal(api.authorizeSettingsEntry('0000'), false);
  assert.equal(api.authorizeSettingsEntry('1982'), true);
});

test('parental channel lists start collapsed and search reveals only matching channels with matching counts', () => {
  const source = fs.readFileSync(path.join(root, 'tizen-app/js/settings/parental-control.js'), 'utf8');
  assert.match(source, /expandedGroups = Object\.create\(null\)/, 'each fresh settings entry starts with no expanded group');
  assert.match(source, /var expanded = !!expandedGroups\[key\] \|\| !!query/, 'active search expands matching groups so the matching channels can be acted on');
  assert.match(source, /query \? matches\.length : group\.channels\.length/, 'search displays a match count instead of the full group size');
  assert.match(source, /if \(query && !matches\.length && group\.label\.toLocaleLowerCase\(\)\.indexOf\(query\) < 0\) return/, 'groups without matching channels or group names are omitted');
  assert.match(source, /expandedGroups\[key\] = !expandedGroups\[key\]/, 'the channel disclosure remains user-expandable');
});

test('all parent-control UI labels and expiry choices are translated in all five languages', () => {
  const keys = ['parentalControl','parentalChangePin','parentalNewPin','parentalConfirmPin','parentalSavePin','parentalExpiry','parentalDetectionHelp','parentalSearch','parentalLocked','parentalAllowed','parentalChannels','parentalNoChannels','parentalPinTitle','parentalPinLabel','parentalPinIncorrect','parentalUnlockPrompt','parentalSettingsPinHelp','parentalPinChanged','parentalPinMismatch','parentalPinFourDigits','expiry10m','expiry30m','expiry1h','expiry4h','expiry8h','expiry24h'];
  const html = fs.readFileSync(path.join(root, 'tizen-app/index.html'), 'utf8');
  for (const language of ['ru','en','lt','lv','ro']) {
    const window = {};
    vm.runInNewContext(fs.readFileSync(path.join(root, 'tizen-app/js/i18n/' + language + '.js'), 'utf8'), { window, Object });
    const pack = window.TELEDENIZIO_LANG_PACKS[language];
    for (const key of keys) assert.ok(pack[key] && pack[key] !== key, `${language}: missing ${key}`);
  }
  for (const key of keys) assert.ok(html.includes('data-i18n="' + key + '"') || html.includes('data-i18n-placeholder="' + key + '"') || ['parentalLocked','parentalAllowed','parentalChannels','parentalNoChannels','parentalPinIncorrect','parentalPinChanged','parentalPinMismatch','parentalPinFourDigits','parentalUnlockPrompt'].includes(key), `UI label ${key} is not wired to translations`);
  assert.match(html, /data-settings="parental"/);
  assert.match(html, /id="parental-access-gate"/);
  assert.match(html, /id="parental-settings-content" class="hidden"/);
  assert.match(html, /id="parental-pin-modal"/);
  assert.match(html, /id="parental-pin-input" class="search" type="text" inputmode="numeric"/);
  assert.ok(fs.readFileSync(path.join(root, 'tizen-app/js/core/app-controller.js'), 'utf8').includes("document.getElementById('parental-pin-input').addEventListener('input', function () { this.value = this.value.replace(/\\D/g, '').slice(0, 4); });"));
  const css = fs.readFileSync(path.join(root, 'tizen-app/css/app.css'), 'utf8');
  assert.match(css, /#parental-pin-modal\s*\{\s*z-index:\s*30\s*;/, 'PIN modal must render above the settings screen');
  const controller = fs.readFileSync(path.join(root, 'tizen-app/js/core/app-controller.js'), 'utf8');
  assert.match(controller, /if \(target === 'parental'\) setParentalSettingsUnlocked\(false\)/, 'each settings entry should show its PIN gate');
  assert.match(controller, /authorizeSettingsEntry\(document\.getElementById\('parental-settings-pin'\)\.value\)/, 'correct PIN should unlock the right-side settings content');
  assert.match(controller, /var leavingParental = !document\.getElementById\('settings-pane-parental'\)\.classList\.contains\('hidden'\) && target !== 'parental'[\s\S]{0,100}if \(leavingParental\) setParentalSettingsUnlocked\(false\)/, 'leaving the parental page must lock it again');
  assert.match(controller, /function closeSettings\(\) \{ setParentalSettingsUnlocked\(false\)/, 'closing settings must discard parental-page access');
});

test('adult content PIN gates cover group entry, channel selection, guide playback and startup restore', () => {
  const controller = fs.readFileSync(path.join(root, 'tizen-app/js/core/app-controller.js'), 'utf8');
  const player = fs.readFileSync(path.join(root, 'tizen-app/js/player/player.js'), 'utf8');
  const groupGate = controller.slice(controller.indexOf('function activateGroup'), controller.indexOf('function loadSavedChannels'));
  const programmeGate = controller.slice(controller.indexOf('function chooseProgramme'), controller.indexOf('function moveProgrammeSelection'));
  const channelGate = controller.slice(controller.indexOf('function selectChannel'), controller.indexOf('function renderAudioTrackButton'));
  assert.match(groupGate, /isGroupLocked\(group, label\).*isAuthorized\(\)/);
  assert.match(groupGate, /requestPin\(tr\('parentalUnlockPrompt'\)/);
  assert.match(programmeGate, /isProtected\(channel\).*isAuthorized\(\)/);
  assert.match(channelGate, /isProtected\(channel\).*isAuthorized\(\)/);
  assert.match(channelGate, /requestPin\(tr\('parentalUnlockPrompt'\)/);
  assert.match(controller, /selectChannel\(state\.filtered\[index\], function \(\) \{ if \(resumeArchive/);
  assert.match(player, /players = \{ HTML5: new Html5Player/);
  assert.match(player, /AVPlay: new AvplayPlayer/);
  assert.match(player, /HLS: new HlsPlayer/);
});

test('delete all data opens the global PIN popup before the second destructive confirmation', () => {
  const controller = fs.readFileSync(path.join(root, 'tizen-app/js/core/app-controller.js'), 'utf8');
  const html = fs.readFileSync(path.join(root, 'tizen-app/index.html'), 'utf8');
  const handler = controller.slice(controller.indexOf("document.getElementById('reset-all-data').addEventListener"), controller.indexOf("document.getElementById('cancel-reset-data').addEventListener"));
  assert.match(handler, /TeledenizioParentalControl\.requestPin\(tr\('resetDataPinPrompt'\)/);
  assert.match(handler, /function \(accepted\) \{\s*if \(!accepted\) return;/);
  assert.doesNotMatch(handler, /isAuthorized/, 'reset must ask for the PIN every time, regardless of earlier authorization');
  assert.ok(handler.indexOf('requestPin') < handler.indexOf("getElementById('reset-data-modal').classList.remove('hidden')"));
  assert.match(html, /id="reset-all-data"/);
  const reset = controller.slice(controller.indexOf('function resetAllAppData()'), controller.indexOf('function guideCacheKey()'));
  assert.match(reset, /try \{ manager\.stop\(\); \} catch/, 'a player shutdown error must not prevent clearing app data');
  assert.match(reset, /reset-progress-modal'\)\.classList\.remove\('hidden'\)/, 'show progress before clearing data');
  assert.match(reset, /sessionStorage\.setItem\('teledenizio\.resetCompleted', 'true'\)/, 'carry a one-time completion notice across reload');
  assert.match(reset, /localStorage\.removeItem\(key\)/);
  assert.match(reset, /location\.reload\(\)/);
  assert.match(controller, /if \(resetCompleted\) \{ document\.getElementById\('reset-success-modal'\)\.classList\.remove\('hidden'\)/, 'show completion confirmation on the freshly reset home screen');
  assert.match(controller, /if \(!resetSuccess\.classList\.contains\('hidden'\)\) \{ if \(key === 'Enter' \|\| code === 13\) document\.getElementById\('reset-success-ok'\)\.click\(\)/, 'remote OK must dismiss the completion message');
  assert.match(html, /id="reset-progress-modal"/);
  assert.match(html, /id="reset-success-modal"/);
  assert.match(html, /id="reset-success-ok"/);
  const css = fs.readFileSync(path.join(root, 'tizen-app/css/app.css'), 'utf8');
  assert.match(css, /#reset-data-modal,#reset-progress-modal,#reset-success-modal\s*\{\s*z-index:\s*1000\s*;/, 'reset dialogs must be above all other screens');
  for (const language of ['en','ru','lt','lv','ro']) {
    const locale = fs.readFileSync(path.join(root, 'tizen-app/js/i18n/' + language + '.js'), 'utf8');
    assert.match(locale, /resetDataPinPrompt:/, `${language} must translate the reset PIN popup`);
    for (const key of ['resetDataProgressTitle','resetDataProgressMessage','resetDataSuccessTitle','resetDataSuccessMessage','resetDataSuccessOk']) assert.match(locale, new RegExp(key + ':'), `${language} must translate ${key}`);
  }
});

test('fresh reset opens Favorites while later app launches default to Recent', () => {
  const controller = fs.readFileSync(path.join(root, 'tizen-app/js/core/app-controller.js'), 'utf8');
  assert.match(controller, /var state = \{ group:firstLaunch \? 'favorites' : 'recent'/);
});

test('reset confirmation allows remote arrows to focus Delete and Enter to activate it', () => {
  const controller = fs.readFileSync(path.join(root, 'tizen-app/js/core/app-controller.js'), 'utf8');
  const start = controller.indexOf("var resetDialog = document.getElementById('reset-data-modal');", controller.indexOf("document.addEventListener('keydown'"));
  const end = controller.indexOf('var focusedInput = document.activeElement', start);
  const modalKeys = controller.slice(start, end);
  assert.match(modalKeys, /key === 'ArrowRight' \|\| key === 'ArrowDown'[\s\S]{0,130}resetButtons\[Math\.min\(resetButtons\.length - 1, resetIndex \+ 1\)\]\.focus\(\)/);
  assert.match(modalKeys, /key === 'Enter' \|\| code === 13[\s\S]{0,120}resetButtons\[resetIndex\]\.click\(\)/);
  assert.ok(start < controller.indexOf('if (exitKey) {', start), 'the reset modal must be handled before the general Back-key branch');
});

test('PIN modal keeps normal character input unblocked while handling navigation keys', () => {
  const controller = fs.readFileSync(path.join(root, 'tizen-app/js/core/app-controller.js'), 'utf8');
  const start = controller.indexOf("var parentalPinModal = document.getElementById('parental-pin-modal');");
  const end = controller.indexOf("var playlistTemplateModal =", start);
  const handler = controller.slice(start, end);
  assert.match(handler, /if \(exitKey\)[\s\S]*?cancelPin\(\); event\.preventDefault\(\);/);
  assert.match(handler, /key === 'ArrowRight'\) \{ remoteControls\.moveFocus\(parentalPinModal, key\); event\.preventDefault\(\); \}/);
  assert.match(handler, /event\.preventDefault\(\); \}\s*return;\s*\}/);
  assert.doesNotMatch(handler, /event\.preventDefault\(\); return;\s*\}/, 'ordinary digit/character keydowns must retain browser default input behavior');
});
