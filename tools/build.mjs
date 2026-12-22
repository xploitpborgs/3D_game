// Bundles the game into ONE self-contained index.html, so it runs by double-click (file://) with no server.
import { build } from 'esbuild';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// ez-tree ships its own full-size textures inline; we supply ours, so stub them out.
const stubTreeTextures = {
  name: 'stub-ez-tree-textures',
  setup(b) {
    b.onLoad({ filter: /ez-tree[\\/]src[\\/]lib[\\/]textures\.js$/ }, () => ({
      contents: 'export const getBarkTexture = () => null; export const getLeafTexture = () => null;',
    }));
  },
};

const out = await build({
  entryPoints: [path.join(root, 'src/main.js')],
  bundle: true, minify: true, write: false, format: 'iife', target: 'es2022',
  loader: { '.webp': 'dataurl', '.mp3': 'dataurl', '.bin': 'binary', '.glb': 'binary' },
  plugins: [stubTreeTextures], legalComments: 'none', logLevel: 'warning',
});

const js = out.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const css = fs.readFileSync(path.join(root, 'src/style.css'), 'utf8');
const html = fs.readFileSync(path.join(root, 'src/index.html'), 'utf8')
  .replace('/*STYLE*/', () => css)
  .replace('/*SCRIPT*/', () => js);
fs.writeFileSync(path.join(root, 'index.html'), html);
console.log(`index.html  ${(html.length / 1e6).toFixed(2)} MB`);

if (process.argv.includes('--serve')) {
  http.createServer((_, res) => {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    fs.createReadStream(path.join(root, 'index.html')).pipe(res);
  }).listen(8080, '127.0.0.1', () => console.log('http://localhost:8080'));
}
