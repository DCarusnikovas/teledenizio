const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'tizen-app/index.html'), 'utf8');

test('all local scripts referenced by the Tizen page exist', () => {
  const scripts = Array.from(html.matchAll(/<script\s+src="([^"]+)"/g), match => match[1]);
  assert.ok(scripts.length > 0);
  for (const script of scripts) assert.ok(fs.existsSync(path.join(root, 'tizen-app', script.split('?')[0])), script + ' is missing');
});

test('all application JavaScript files pass Node syntax checks', () => {
  const jsRoot = path.join(root, 'tizen-app/js');
  const files = [];
  function collect(directory) {
    for (const entry of fs.readdirSync(directory, { withFileTypes:true })) {
      const full = path.join(directory, entry.name);
      if (entry.isDirectory()) collect(full);
      else if (entry.isFile() && entry.name.endsWith('.js')) files.push(full);
    }
  }
  collect(jsRoot);
  assert.ok(files.length > 0);
  for (const file of files) {
    const result = spawnSync(process.execPath, ['--check', file], { encoding:'utf8' });
    assert.equal(result.status, 0, (result.stderr || result.stdout || '') + '\n' + file);
  }
});

test('the unimplemented backup section is absent from the settings UI', () => {
  assert.doesNotMatch(html, /data-settings="backup"|settings-pane-backup|Резервное копирование/);
});

test('the guide module is loaded before the application controller', () => {
  assert.ok(html.indexOf('js/guide/catchup-url.js') < html.indexOf('js/core/app-controller.js'));
  assert.ok(html.indexOf('js/navigation/view-state.js') < html.indexOf('js/core/app-controller.js'));
});
