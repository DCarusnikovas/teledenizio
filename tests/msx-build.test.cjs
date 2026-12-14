const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const output = path.join(root, 'build', 'msx');

test('MSX build emits a valid Start Object and a Content Root that launches the site', () => {
  const built = spawnSync(process.execPath, [path.join(root, 'scripts', 'build-msx.cjs')], {
    cwd:root,
    encoding:'utf8',
    env:Object.assign({}, process.env, { MSX_BASE_URL:'https://demo.invalid' })
  });
  assert.equal(built.status, 0, built.stderr);
  const start = JSON.parse(fs.readFileSync(path.join(output, 'msx', 'start.json'), 'utf8'));
  const launch = JSON.parse(fs.readFileSync(path.join(output, 'msx', 'launch.json'), 'utf8'));
  assert.deepEqual(Object.keys(start).sort(), ['name', 'parameter', 'version']);
  assert.equal(start.parameter, 'content:https://demo.invalid/msx/launch.json');
  assert.equal(launch.type, 'list');
  assert.equal(launch.action, 'link:https://demo.invalid/?msx=1');
  const packageInfo = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  assert.match(fs.readFileSync(path.join(output, 'index.html'), 'utf8'), new RegExp(`<span id="diagnostics-app-version">· v${packageInfo.version}</span>`));
  const headers = fs.readFileSync(path.join(output, '_headers'), 'utf8');
  assert.match(headers, /Access-Control-Allow-Origin: \*/);
  assert.match(headers, /Cache-Control: no-store/);
  assert.match(headers, /CDN-Cache-Control: no-store/);
  assert.match(headers, /X-Robots-Tag: noindex/);
  assert.match(fs.readFileSync(path.join(output, 'robots.txt'), 'utf8'), /Allow: \/\s*$/);
  assert.equal(fs.existsSync(path.join(output, 'sw.js')), false);
  assert.equal(fs.existsSync(path.join(output, 'index.html')), true);
});

test('MSX build refuses a non-origin or non-HTTPS base URL', () => {
  for (const base of ['http://demo.invalid', 'https://demo.invalid/app']) {
    const built = spawnSync(process.execPath, [path.join(root, 'scripts', 'build-msx.cjs')], {
      cwd:root,
      encoding:'utf8',
      env:Object.assign({}, process.env, { MSX_BASE_URL:base })
    });
    assert.notEqual(built.status, 0, `Unexpectedly accepted ${base}`);
  }
});

test('MSX build requires a deployment origin from the environment', () => {
  const environment = Object.assign({}, process.env);
  delete environment.MSX_BASE_URL;
  const built = spawnSync(process.execPath, [path.join(root, 'scripts', 'build-msx.cjs')], { cwd:root, encoding:'utf8', env:environment });
  assert.notEqual(built.status, 0);
  assert.match(built.stderr, /Set MSX_BASE_URL/);
});

test('MSX build injects an optional EPG relay without changing the source Tizen page', () => {
  const built = spawnSync(process.execPath, [path.join(root, 'scripts', 'build-msx.cjs')], {
    cwd:root, encoding:'utf8', env:Object.assign({}, process.env, { MSX_BASE_URL:'https://demo.invalid', EPG_RELAY_URL:'https://epg-relay.invalid' })
  });
  assert.equal(built.status, 0, built.stderr);
  assert.match(fs.readFileSync(path.join(output, 'index.html'), 'utf8'), /TELEDENIZIO_CONFIG=\{"epgRelayUrl":"https:\/\/epg-relay\.invalid","playlistRelayUrl":""\}/);
  assert.doesNotMatch(fs.readFileSync(path.join(root, 'tizen-app', 'index.html'), 'utf8'), /TELEDENIZIO_CONFIG/);
});

test('MSX build can configure a playlist relay while leaving Tizen defaults unconfigured', () => {
  const built = spawnSync(process.execPath, [path.join(root, 'scripts', 'build-msx.cjs')], {
    cwd:root, encoding:'utf8', env:Object.assign({}, process.env, { MSX_BASE_URL:'https://demo.invalid', PLAYLIST_RELAY_URL:'https://relay.example' })
  });
  assert.equal(built.status, 0, built.stderr);
  assert.match(fs.readFileSync(path.join(output, 'index.html'), 'utf8'), /TELEDENIZIO_CONFIG=\{"epgRelayUrl":"","playlistRelayUrl":"https:\/\/relay\.example"\}/);
  assert.doesNotMatch(fs.readFileSync(path.join(root, 'tizen-app', 'index.html'), 'utf8'), /playlistRelayUrl/);
});
