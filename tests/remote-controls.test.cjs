const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { loadBrowserScript } = require('./helpers/load-browser-script.cjs');

test('shared text inputs stay inert until activated, then refocus editable input for TV/browser keyboards', () => {
  const listeners = {};
  const input = {
    dataset:{}, readOnly:false,
    matches(selector) { return selector.includes('input'); },
    addEventListener(type, callback) { listeners[type] = callback; },
    focus() { this.focused = true; }, blur() { this.focused = false; },
    click() { this.syntheticClick = true; }
  };
  const document = {
    querySelectorAll() { return [input]; },
    addEventListener(type, callback) { listeners['document:' + type] = callback; },
    activeElement:input
  };
  const app = loadBrowserScript(path.resolve(__dirname, '../tizen-app/js/core/remote-controls.js'), { document });
  app.TeledenizioRemoteControls.initializeInputs(document);
  assert.equal(input.readOnly, true, 'focus/navigation should not open typing mode');
  listeners.click();
  assert.equal(input.readOnly, false);
  assert.equal(input.dataset.remoteEditing, 'true');
  assert.equal(input.focused, true, 'editable focus is refreshed for the platform input method');
  assert.equal(input.syntheticClick, undefined, 'avoid untrusted synthetic click for TV keyboards');
  app.TeledenizioRemoteControls.endEdit(input);
  assert.equal(input.readOnly, true, 'ending edit returns the control to navigation mode');
});

test('active shared input returns before modal handlers can prevent native typing', () => {
  const controller = require('node:fs').readFileSync(path.resolve(__dirname, '../tizen-app/js/core/app-controller.js'), 'utf8');
  const inputStart = controller.indexOf('if (remoteControls.isTextInput(focusedInput)) {', controller.indexOf("document.addEventListener('keydown'"));
  const inputEnd = controller.indexOf('var activeVideoShell =', inputStart);
  const inputHandler = controller.slice(inputStart, inputEnd);
  assert.match(inputHandler, /if \(remoteControls\.isEditing\(focusedInput\)\) return;/);
  assert.ok(inputHandler.indexOf('if (remoteControls.isEditing(focusedInput)) return;') > inputHandler.indexOf("remoteControls.endEdit(focusedInput)"));
  const templateModal = controller.indexOf("var playlistTemplateModal =", inputEnd);
  assert.ok(inputEnd < templateModal, 'input editing handler must run before template modal key handling');
});
