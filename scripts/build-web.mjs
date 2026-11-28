// باندل وب: esbuild (IIFE، minify، target=chrome61 → خروجی ES2018) + کپی index/css/fonts/boot.js
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'build', 'www');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

await build({
  entryPoints: [path.join(root, 'web/src/main.js')],
  bundle: true, minify: true, format: 'iife', target: ['chrome61'],
  outfile: path.join(out, 'app.js'), legalComments: 'none',
  define: { __APP_VERSION__: JSON.stringify(pkg.version) }
});

const cp = (a, b) => { fs.mkdirSync(path.dirname(b), { recursive: true }); fs.copyFileSync(a, b); };
cp(path.join(root, 'web/index.html'), path.join(out, 'index.html'));
cp(path.join(root, 'web/boot.js'), path.join(out, 'boot.js'));
cp(path.join(root, 'web/css/app.css'), path.join(out, 'css/app.css'));
for (const f of fs.readdirSync(path.join(root, 'web/img'))) cp(path.join(root, 'web/img', f), path.join(out, 'img', f));
for (const f of fs.readdirSync(path.join(root, 'web/fonts'))) cp(path.join(root, 'web/fonts', f), path.join(out, 'fonts', f));
console.log('web build OK →', path.relative(root, out), 'v' + pkg.version, (fs.statSync(path.join(out, 'app.js')).size / 1024).toFixed(1) + ' KB');
