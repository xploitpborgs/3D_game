// Bundles Ghost Company into ONE self-contained ghost-company.html (runs by double-click, no server).
import { build } from 'esbuild';
import { Compiler } from 'inkjs/full';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), src = path.join(root, 'ghost/src');

/** story.ink -> compiled JSON. Any mistake in the script stops the build and names the line. */
export function compileStory() {
  const errors = [];
  let story;
  try { story = new Compiler(fs.readFileSync(path.join(src, 'story.ink'), 'utf8'), { errorHandler: (m) => errors.push(m) }).Compile(); } catch (e) { errors.push(e.message); }
  if (errors.length) throw new Error(`story.ink:\n${errors.join('\n')}`);
  return story.ToJson();
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const out = await build({
    entryPoints: [path.join(src, 'main.js')],
    bundle: true, minify: true, write: false, format: 'iife', target: 'es2022', loader: { '.webp': 'dataurl', '.bin': 'binary' }, legalComments: 'none', logLevel: 'warning',
    plugins: [{ name: 'ink', setup(b) { b.onLoad({ filter: /story\.ink$/ }, () => ({ contents: `export default ${JSON.stringify(compileStory())}`, loader: 'js' })); } }],
  });
  const js = out.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
  const font = (f, name, w) => `@font-face{font-family:"${name}";font-weight:${w};font-display:block;src:url(data:font/woff2;base64,${fs.readFileSync(path.join(root, 'node_modules/@fontsource', f)).toString('base64')}) format("woff2")}`;
  const fonts = [font('anton/files/anton-latin-400-normal.woff2', 'Anton', 400), font('barlow-condensed/files/barlow-condensed-latin-500-normal.woff2', 'Barlow Condensed', 500), font('barlow-condensed/files/barlow-condensed-latin-700-normal.woff2', 'Barlow Condensed', 700)].join('');
  const html = fs.readFileSync(path.join(src, 'index.html'), 'utf8')
    .replace('/*STYLE*/', () => fonts + fs.readFileSync(path.join(src, 'style.css'), 'utf8'))
    .replace('/*SCRIPT*/', () => js);
  const file = path.join(root, 'ghost-company.html');
  fs.writeFileSync(file, html);
  console.log(`ghost-company.html  ${(html.length / 1e6).toFixed(2)} MB`);
  if (process.argv.includes('--serve')) {
    http.createServer((_, res) => { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); fs.createReadStream(file).pipe(res); })
      .listen(8081, '127.0.0.1', () => console.log('http://localhost:8081'));
  }
}
