const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');

function minifyCSS(src) {
  let out = '';
  let i = 0;
  const n = src.length;
  let lastSpace = false;
  while (i < n) {
    const ch = src[i];
    if (ch === '/' && src[i + 1] === '*') {
      const end = src.indexOf('*/', i + 2);
      if (end < 0) break;
      i = end + 2;
      continue;
    }
    if (ch === 'u' && src.slice(i, i + 4).toLowerCase() === 'url(') {
      let depth = 0;
      let chunk = '';
      while (i < n) {
        const c = src[i++];
        chunk += c;
        if (c === '"' || c === "'") {
          const quote = c;
          while (i < n) {
            const sc = src[i++];
            chunk += sc;
            if (sc === '\\' && i < n) chunk += src[i++];
            else if (sc === quote) break;
          }
          continue;
        }
        if (c === '(') depth++;
        else if (c === ')') {
          depth--;
          if (depth === 0) break;
        }
      }
      out += chunk;
      lastSpace = false;
      continue;
    }
    if (ch === '"' || ch === "'") {
      const quote = ch;
      let str = quote;
      i++;
      while (i < n) {
        const c = src[i++];
        str += c;
        if (c === '\\' && i < n) str += src[i++];
        else if (c === quote) break;
      }
      out += str;
      lastSpace = false;
      continue;
    }
    if (/\s/.test(ch)) {
      if (!lastSpace && out.length > 0 && !'{};,'.includes(out[out.length - 1])) {
        out += ' ';
        lastSpace = true;
      }
      i++;
      continue;
    }
    if ('{};,'.includes(ch)) {
      if (lastSpace) out = out.slice(0, -1);
      if (ch === '}' && out[out.length - 1] === ';') out = out.slice(0, -1);
      out += ch;
      if (ch === '}') out += '\n';
      lastSpace = false;
      i++;
      continue;
    }
    out += ch;
    lastSpace = false;
    i++;
  }
  return out.trim() + '\n';
}

for (const [ext, target] of [['js', 'app.js'], ['css', 'style.css']]) {
  const dir = path.join(root, 'web', ext);
  const files = fs.readdirSync(dir).filter(f => f.endsWith('.' + ext)).sort();
  if (!files.length) throw Error('Missing sources in ' + dir);
  let content = files.map(f => fs.readFileSync(path.join(dir, f), 'utf8').replace(/\r\n/g, '\n')).join('\n');
  if (ext === 'js') new (require('node:vm').Script)(content);
  if (ext === 'css') content = minifyCSS(content);
  const out = path.join(root, 'assets', target);
  if (fs.existsSync(out) && fs.readFileSync(out, 'utf8').replace(/\r\n/g, '\n') === content) continue;
  if (process.argv.includes('--check')) throw Error('Stale ' + target + '. Run node tools/bundle-ui.cjs');
  fs.writeFileSync(out, content);
  console.log('Built ' + target + ' from ' + files.length + ' modules (' + (Buffer.byteLength(content) / 1024).toFixed(1) + ' KB)');
}
