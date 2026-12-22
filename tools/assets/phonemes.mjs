// How every spoken line is pronounced, for voices.py:  node tools/assets/phonemes.mjs MISAKI-JS-FOLDER > lines.json
// (npm package misaki-js, Apache 2.0). Names the dictionary does not know are spelled out in NAMES.
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), pack = path.resolve(process.argv[2]);
const { fromDir } = await import(pathToFileURL(path.join(pack, 'src/node.js'))), g2p = fromDir(), say = { us: await g2p('us'), gb: await g2p('gb') };
const NAMES = { "Voss's": 'vˈɔsɪz', 'R W': 'ˌɑɹ dˈʌbᵊljˌu', Qasem: 'kˈɑsɛm', Rahim: 'ɹəhˈim', Kamrani: 'kɑmɹˈɑni', Zalmay: 'zˈɑlmI', Mirwais: 'mɪɹwˈIs', Idris: 'ˈɪdɹis', Farzana: 'fɑɹzˈɑnə', Yusuf: 'jˈusʊf', Haji: 'hˈɑʤi', Daryab: 'dɑɹjˈɑb', Kabul: 'kˈɑbʊl', Nadia: 'nˈɑdiə', Karim: 'kəɹˈim', Voss: 'vˈɔs', Halvorsen: 'hˈælvɔɹsən', Ortega: 'ɔɹtˈAɡə', Hamid: 'hɑmˈid', Rusk: 'ɹˈʌsk', Medevac: 'mˈɛdəvˌæk', Whitaker: 'wˈɪtəkəɹ' };
const words = (t) => t.replace(/R\.W\.'s/g, "R W's").replace(/R\.W\.(?="?\s*$|"?\s+[A-Z])/g, 'R W.').replace(/R\.W\./g, 'R W').replace(/7-1-9|719/g, 'seven, one, nine').replace(/"I\.,/g, '"I,').replace(/"I\."/g, '"I."').replace(/^…\s*/, '').replace(/…/g, '... ').replace(/\bAah\b/g, 'Ah').replace(/["“”]/g, '');
const lines = JSON.parse(execFileSync(process.execPath, [path.join(here, '../voices.mjs'), '--json'], { maxBuffer: 1e8 }));
for (const l of lines) {
  const f = say[['NADIA', 'KAMRANI', 'FARZANA', 'RAHIM', 'QASEM', 'DIGGER', 'MIRWAIS'].includes(l.voice) ? 'gb' : 'us']; const t = words(l.text); l.words = t;
  let p = ''; for (const part of t.split(new RegExp(`\\b(${Object.keys(NAMES).join('|')})\\b`))) p += NAMES[part] ?? (/^\s/.test(part) ? ' ' : '') + (part.trim() && f(part.trim())) + (/\s$/.test(part) ? ' ' : '');
  l.ph = p.replace(/\s+/g, ' ').trim();
}
console.log(JSON.stringify(lines));
