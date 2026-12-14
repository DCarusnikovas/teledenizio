const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const source = path.join(root, 'tizen-app');
const output = path.join(root, 'build', 'msx');
const packageInfo = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const baseUrl = String(process.env.MSX_BASE_URL || 'https://dcarusnikovas.github.io/teledenizio').replace(/\/+$/, '');

if (!/^https:\/\//i.test(baseUrl)) throw new Error('MSX_BASE_URL must use HTTPS.');

fs.rmSync(output, { recursive:true, force:true });
fs.mkdirSync(output, { recursive:true });
for (const name of ['index.html', 'icon.png', 'assets', 'css', 'js']) {
  const from = path.join(source, name);
  if (fs.existsSync(from)) fs.cpSync(from, path.join(output, name), { recursive:true });
}

const start = {
  name: 'Teledenizio',
  version: packageInfo.version,
  parameter: `content:${baseUrl}/msx/start.json`,
  action: `link:${baseUrl}/`
};
const msxDir = path.join(output, 'msx');
fs.mkdirSync(msxDir, { recursive:true });
fs.writeFileSync(path.join(msxDir, 'start.json'), JSON.stringify(start, null, 2) + '\n', 'utf8');
console.log(`Built MSX web app at ${path.relative(root, output)}`);
console.log(`MSX Start Parameter URL: ${baseUrl}/msx/start.json`);
