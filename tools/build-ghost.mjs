// Builds Ghost Company. The game is the ghost/ folder: index.html and style.css, assets/ (models, textures, fonts), and
// game/, which this script writes: game.js from src/ and story.json from story/*.ink. --serve also opens it on a local address.
import { build } from 'esbuild';
import { Compiler } from 'inkjs/full';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'ghost'), at = (...p) => path.join(root, ...p);
const TYPE = { html: 'text/html; charset=utf-8', css: 'text/css', js: 'text/javascript', json: 'application/json', webp: 'image/webp', jpg: 'image/jpeg', woff2: 'font/woff2', bin: 'application/octet-stream' };

/** story/*.ink -> compiled JSON. Any mistake in the script stops the build and names the line. */
export function compileStory() {
  const errors = [], files = fs.readdirSync(at('story')).filter((f) => f.endsWith('.ink')).sort(); let story;
  try { story = new Compiler(files.map((f) => fs.readFileSync(at('story', f), 'utf8')).join('\n'), { errorHandler: (m) => errors.push(m) }).Compile(); } catch (e) { errors.push(e.message); }
  if (errors.length) throw new Error(`story (${files.join(' + ')}):\n${errors.join('\n')}`);
  return story.ToJson();
}
/** Serves the ghost folder, and nothing outside it. */
export const serve = (port, host = '127.0.0.1') => new Promise((done) => {
  const s = http.createServer((q, r) => {
    const f = path.normalize(at(decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/\/$/, '/index.html')));
    if (!f.startsWith(root + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); r.end(); return; }
    r.writeHead(200, { 'content-type': TYPE[path.extname(f).slice(1)] ?? 'application/octet-stream', 'content-length': fs.statSync(f).size, 'cache-control': 'no-cache' }); fs.createReadStream(f).pipe(r);
  }).listen(port, host, () => done(s));
});

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  fs.mkdirSync(at('game'), { recursive: true }); fs.writeFileSync(at('game/story.json'), compileStory());
  await build({ entryPoints: [at('src/main.js')], outfile: at('game/game.js'), bundle: true, minify: true, format: 'esm', target: 'es2022', legalComments: 'none', logLevel: 'warning' });
  let sum = 0; const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) if (e.isDirectory()) walk(path.join(d, e.name)); else sum += fs.statSync(path.join(d, e.name)).size; };
  for (const d of ['assets', 'game']) walk(at(d)); console.log(`ghost/ is ready: ${(sum / 1e6).toFixed(1)} MB to download`);
  if (process.argv.includes('--serve')) { await serve(8081); console.log('Play at http://localhost:8081'); }
}
