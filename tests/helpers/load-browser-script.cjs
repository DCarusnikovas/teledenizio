const fs = require('node:fs');
const vm = require('node:vm');

function loadBrowserScript(filename, extra = {}) {
  const store = Object.create(null);
  const sandbox = Object.assign({
    URL,
    Date,
    Promise,
    Array,
    Object,
    Math,
    Number,
    String,
    RegExp,
    Error,
    isFinite,
    setTimeout,
    clearTimeout,
    TextDecoder,
    Uint8Array,
    CustomEvent: function CustomEvent() {},
    dispatchEvent() {},
    localStorage: {
      getItem(key) { return Object.prototype.hasOwnProperty.call(store, key) ? store[key] : null; },
      setItem(key, value) { store[key] = String(value); },
      removeItem(key) { delete store[key]; }
    }
  }, extra);
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(filename, 'utf8'), sandbox, { filename });
  return sandbox;
}

module.exports = { loadBrowserScript };
