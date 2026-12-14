const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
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

test('every text-like input in the shipped UI uses the shared edit-mode lifecycle', () => {
  const html = fs.readFileSync(path.resolve(__dirname, '../tizen-app/index.html'), 'utf8');
  const fields = Array.from(html.matchAll(/<(input|textarea)\b[^>]*>/gi), match => {
    const tag = match[1].toLowerCase(), markup = match[0];
    const id = /\bid="([^"]+)"/i.exec(markup);
    const type = /\btype="([^"]+)"/i.exec(markup);
    return { tag, id:id && id[1], type:(type && type[1] || 'text').toLowerCase() };
  }).filter(field => field.type !== 'checkbox' && field.type !== 'radio' && field.type !== 'button' && field.type !== 'hidden');
  const doc = { activeElement:null, listeners:{}, addEventListener(type, callback) { this.listeners[type] = callback; } };
  const inputs = fields.map(field => {
    const listeners = {};
    const element = Object.assign({
      tagName:field.tag.toUpperCase(), id:field.id, type:field.type, dataset:{}, readOnly:false,
      matches(selector) { return selector.includes(this.tagName.toLowerCase()) && !(selector.includes(':not([type="checkbox"])') && this.type === 'checkbox') && !(selector.includes(':not([type="radio"])') && this.type === 'radio') && !(selector.includes(':not([type="button"])') && this.type === 'button'); },
      addEventListener(type, callback) { listeners[type] = callback; },
      focus() { doc.activeElement = this; this.focused = true; },
      blur() { if (doc.activeElement === this) doc.activeElement = null; this.focused = false; },
      click() { if (listeners.click) listeners.click(); },
      listeners
    }, field);
    return element;
  });
  doc.querySelectorAll = () => inputs.filter(input => input.matches('input:not([type="checkbox"]):not([type="radio"]):not([type="button"]),textarea'));
  const app = loadBrowserScript(path.resolve(__dirname, '../tizen-app/js/core/remote-controls.js'), { document:doc });
  app.TeledenizioRemoteControls.initializeInputs(doc);
  assert.ok(fields.length >= 15, 'coverage should include the current settings, search and modal inputs');
  for (const input of inputs) {
    assert.equal(input.readOnly, true, `${input.id} starts in navigation mode`);
    input.click();
    assert.equal(input.readOnly, false, `${input.id} becomes editable when activated`);
    assert.equal(input.dataset.remoteEditing, 'true', `${input.id} is marked as the active editor`);
    assert.equal(doc.activeElement, input, `${input.id} is refocused for the device keyboard`);
    app.TeledenizioRemoteControls.endEdit(input);
    assert.equal(input.readOnly, true, `${input.id} returns to navigation mode`);
  }
  for (const id of ['playlist-template-key','global-search-input','parental-pin-input','playlist-url','epg-editor-url']) assert.ok(inputs.some(input => input.id === id), `${id} must be included in shared input coverage`);
});

test('vertical remote navigation follows form order and includes checkbox controls', () => {
  const document = { activeElement:null };
  const controls = ['playlist-name','include-guide-checkbox','epg-frequency','save-source'].map((id, index) => ({
    id, tabIndex:0, disabled:false, hidden:false, type:index === 1 ? 'checkbox' : 'text',
    closest() { return null; }, getClientRects() { return [{}]; },
    focus() { document.activeElement = this; }
  }));
  const container = { contains(control) { return controls.includes(control); }, querySelectorAll() { return controls; } };
  const app = loadBrowserScript(path.resolve(__dirname, '../tizen-app/js/core/remote-controls.js'), { document });
  document.activeElement = controls[0];
  assert.equal(app.TeledenizioRemoteControls.moveFocusInOrder(container, 'ArrowDown'), true);
  assert.equal(document.activeElement, controls[1], 'Down must land on the checkbox in DOM order');
  assert.equal(app.TeledenizioRemoteControls.moveFocusInOrder(container, 'ArrowDown'), true);
  assert.equal(document.activeElement, controls[2]);
  assert.equal(app.TeledenizioRemoteControls.moveFocusInOrder(container, 'ArrowUp'), true);
  assert.equal(document.activeElement, controls[1], 'Up must return to the checkbox');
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
