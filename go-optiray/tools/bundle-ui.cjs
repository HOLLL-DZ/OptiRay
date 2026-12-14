const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
for (const [ext, target] of [['js', 'app.js'], ['css', 'style.css']]) {
  const dir = path.join(root, 'web', ext);
  const files = fs.readdirSync(dir).filter(f => f.endsWith('.' + ext)).sort();
  if (!files.length) throw Error('Missing sources in ' + dir);
  const content = files.map(f => fs.readFileSync(path.join(dir, f), 'utf8').replace(/\r\n/g, '\n')).join('\n');
  if (ext === 'js') new (require('node:vm').Script)(content);
  const out = path.join(root, 'assets', target);
  if (fs.existsSync(out) && fs.readFileSync(out, 'utf8').replace(/\r\n/g, '\n') === content) continue;
  if (process.argv.includes('--check')) throw Error('Stale ' + target + '. Run node tools/bundle-ui.cjs');
  fs.writeFileSync(out, content);
  console.log('Built ' + target + ' from ' + files.length + ' modules');
}
