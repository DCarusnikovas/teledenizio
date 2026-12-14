const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const source = path.join(root, 'tizen-app');
const output = path.join(root, 'build', 'msx');
const packageInfo = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const baseUrl = String(process.env.MSX_BASE_URL || '').replace(/\/+$/, '');
const epgRelayUrl = String(process.env.EPG_RELAY_URL || '').replace(/\/+$/, '');
const playlistRelayUrl = String(process.env.PLAYLIST_RELAY_URL || '').replace(/\/+$/, '');

if (!/^https:\/\/[a-z0-9.-]+(?::\d+)?$/i.test(baseUrl)) throw new Error('Set MSX_BASE_URL to the HTTPS origin used for this build.');
if (epgRelayUrl && !/^https:\/\/[a-z0-9.-]+(?::\d+)?$/i.test(epgRelayUrl)) throw new Error('EPG_RELAY_URL must be an HTTPS origin without a path.');
if (playlistRelayUrl && !/^https:\/\/[a-z0-9.-]+(?::\d+)?$/i.test(playlistRelayUrl)) throw new Error('PLAYLIST_RELAY_URL must be an HTTPS origin without a path.');

fs.rmSync(output, { recursive:true, force:true });
fs.mkdirSync(output, { recursive:true });
for (const name of ['index.html', 'icon.png', 'assets', 'css', 'js']) {
  const from = path.join(source, name);
  if (fs.existsSync(from)) fs.cpSync(from, path.join(output, name), { recursive:true });
}

const indexPath = path.join(output, 'index.html');
const sourceIndex = fs.readFileSync(indexPath, 'utf8');
if (!sourceIndex.includes('<span id="diagnostics-app-version">')) throw new Error('Could not find the diagnostics app version marker.');
const versionedIndex = sourceIndex.replace(/(<span id="diagnostics-app-version">)[^<]*/, (_, prefix) => `${prefix}· v${packageInfo.version}`);
fs.writeFileSync(indexPath, versionedIndex, 'utf8');

const msxDir = path.join(output, 'msx');
fs.mkdirSync(msxDir, { recursive:true });
const start = {
  name: 'Teledenizio',
  version: packageInfo.version,
  parameter: `content:${baseUrl}/msx/launch.json`
};
if (epgRelayUrl || playlistRelayUrl) {
  const indexHtml = fs.readFileSync(indexPath, 'utf8');
  const marker = '</head>';
  if (!indexHtml.includes(marker)) throw new Error('Could not inject the MSX runtime configuration.');
  fs.writeFileSync(indexPath, indexHtml.replace(marker, `<script>window.TELEDENIZIO_CONFIG=${JSON.stringify({ epgRelayUrl, playlistRelayUrl })};</script>${marker}`), 'utf8');
}
const launch = {
  name: 'Teledenizio launcher',
  version: packageInfo.version,
  type: 'list',
  action: `link:${baseUrl}/?msx=1`
};
fs.writeFileSync(path.join(msxDir, 'start.json'), JSON.stringify(start, null, 2) + '\n', 'utf8');
fs.writeFileSync(path.join(msxDir, 'launch.json'), JSON.stringify(launch, null, 2) + '\n', 'utf8');
fs.writeFileSync(path.join(output, '_headers'), '/*\n  Cache-Control: no-store, no-cache, max-age=0, must-revalidate\n  CDN-Cache-Control: no-store\n  X-Robots-Tag: noindex, nofollow, noarchive\n  Referrer-Policy: no-referrer\n/msx/*\n  Access-Control-Allow-Origin: *\n  Content-Type: application/json; charset=utf-8\n', 'utf8');
fs.writeFileSync(path.join(output, 'robots.txt'), 'User-agent: *\nAllow: /\n', 'utf8');
console.log(`Built MSX web app at ${path.relative(root, output)}`);
console.log(`MSX Start Parameter host: ${new URL(baseUrl).host}`);
