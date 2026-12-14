const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const source = path.join(root, 'tizen-app');
const output = path.join(root, 'build', 'msx');
const packageInfo = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const baseUrl = String(process.env.MSX_BASE_URL || 'https://teledenizio-msx.pages.dev').replace(/\/+$/, '');

if (!/^https:\/\/[a-z0-9.-]+(?::\d+)?$/i.test(baseUrl)) throw new Error('MSX_BASE_URL must be an HTTPS origin without a path.');

fs.rmSync(output, { recursive:true, force:true });
fs.mkdirSync(output, { recursive:true });
for (const name of ['index.html', 'icon.png', 'assets', 'css', 'js']) {
  const from = path.join(source, name);
  if (fs.existsSync(from)) fs.cpSync(from, path.join(output, name), { recursive:true });
}

const msxDir = path.join(output, 'msx');
fs.mkdirSync(msxDir, { recursive:true });
const start = {
  name: 'Teledenizio',
  version: packageInfo.version,
  parameter: `content:${baseUrl}/msx/launch.json`
};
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
