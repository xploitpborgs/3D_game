// Optional: the game already has voices, made by tools/assets/voices.py. This records every spoken line again with Voice
// Studio, on the computer Voice Studio is running on, and the game then uses those instead.
//   node tools/voices.mjs            all lines Voice Studio has not recorded yet; stop it any time and run it again to go on
//   node tools/voices.mjs --try      one line for each character first, to hear if the voices fit
//   node tools/voices.mjs --only NADIA,RAHIM     --redo COLE (records again)     --list (prints the lines, records nothing)
// It needs nothing but Node 18 or newer, and talks only to this computer (http://127.0.0.1:3900, or VOICE_STUDIO=address).
// Results: ghost/assets/voices/*.mp3, and voices.json, which tells the game which lines have a voice.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { voiceKey } from '../ghost/src/voicekey.js';
import { FIGHTS } from '../ghost/src/fights.js';
import { OPENING, LATER, ENDS1, ENDS2 } from '../ghost/src/cards.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'ghost'), dir = path.join(root, 'assets/voices'), at = (f) => path.join(dir, f);
const URL_ = (process.env.VOICE_STUDIO ?? 'http://127.0.0.1:3900').replace(/\/+(mcp\/*)?$/, ''), KEY = process.env.VOICE_STUDIO_KEY;

/** Every way a piece of script can come out: { a: x | y } gives x and y. */
function ways(s) {
  const i = s.indexOf('{'); if (i < 0) return [s]; let d = 0, j = i; const bars = []; let colon = -1;
  for (; j < s.length; j++) { const c = s[j]; if (c === '{') d++; else if (c === '}') { if (--d === 0) break; } else if (d === 1 && c === '|' && s[j + 1] !== '|' && s[j - 1] !== '|') bars.push(j); else if (d === 1 && c === ':' && colon < 0 && !bars.length) colon = j; }
  if (d) return [s.slice(0, i)]; const cuts = [Math.max(i, colon), ...bars, j], arms = cuts.slice(0, -1).map((c, k) => s.slice(c + 1, cuts[k + 1])); if (colon >= 0 && arms.length === 1) arms.push('');
  return arms.flatMap((a) => ways(s.slice(0, i) + a + s.slice(j + 1)));
}
/** All spoken lines, in the order of the script: { who, text, key, mood, file }. What nobody says is read by the NARRATOR. */
export function spokenLines() {
  const out = new Map(), add = (who, text, mood, file) => { const t = text.replace(/\s+/g, ' ').trim(), key = voiceKey(who, t); if (/[a-z]/i.test(t) && !out.has(key)) out.set(key, { who, text: t, key, mood, file }); };
  for (const t of [OPENING, 'You were killed.', 'The roof came down.', 'You shot a civilian.', 'It ended at the convoy.', 'Zalmay was stronger.', ...Object.values(ENDS1).flat()]) add('NARRATOR', t);
  for (const f of fs.readdirSync(path.join(root, 'story')).filter((q) => q.endsWith('.ink')).sort()) for (const raw of fs.readFileSync(path.join(root, 'story', f), 'utf8').split('\n')) {
    const pick = raw.match(/^\s*[*+] .*\["([^"\]]+)"\]/); if (pick) add('RUSK', pick[1]); // an answer in quotes is said as you choose it
    const line = raw.replace(/\/\/.*$/, '').replace(/^\s*(?:[-*+]\s*)*(?:"\w+"|else)?\s*:?\s*/, '').replace(/^\((\w+)\)\s*/, ''); if (/^(\/\/|~|=|VAR |LIST |INCLUDE|EXTERNAL|->|#|\}|[*+])/.test(line.trim())) continue;
    for (const w of ways(line)) { const m = w.split('#')[0].trim().match(/^([A-Z][A-Z ]+): (.+)$/); if (m) add(m[1], m[2], w.match(/# mood: (\w+)/)?.[1]); else { const t = w.split('#')[0].split('->')[0].trim(); if (/^["“A-Z0-9].*[.!?…:”"]$/.test(t) && !/[{}=]|\w\(\)/.test(t)) add('NARRATOR', t, undefined, f.includes('-2') ? 'narrator-2' : undefined); } }
  }
  for (const t of [...Object.values(LATER), ...Object.values(ENDS2).flat(), 'Cole tidied you up.', 'Cole took the boy. Nobody will ever count to fifteen.']) add('NARRATOR', t, undefined, 'narrator-2');
  for (const beats of Object.values(FIGHTS)) for (const b of beats) if (b.say) add(b.say[0], b.say[1], 'rage');
  const say = fs.readFileSync(path.join(root, 'src/ai.js'), 'utf8').match(/const SAY = \{(.*?)\};/s)?.[1] ?? ''; for (const m of say.matchAll(/'((?:[^'\\]|\\.)*)'|"([^"]*)"/g)) add('GUNMAN', m[1] ?? m[2]);
  return [...out.values()];
}
/** Whose voice a line is in: "same" borrows another's, and "if" hands lines with a certain word to someone else. */
export const voiceOf = (cast, l) => { let n = l.who; for (const [word, who] of Object.entries(cast[n].if ?? {})) if (l.text.includes(word)) n = who; return cast[n].same ?? n; };
async function ask(where, opt = {}) {
  let r; try { r = await fetch(URL_ + where, { ...opt, headers: { ...opt.headers, ...(KEY ? { authorization: `Bearer ${KEY}` } : {}) }, signal: AbortSignal.timeout(300000) }); } catch (e) { throw new Error(`Voice Studio did not answer at ${URL_}. Open the app, wait until it is ready, and run this again. (${e.cause?.code ?? e.message})`); }
  if (!r.ok) { const e = new Error(`Voice Studio refused ${where}: ${r.status} ${(await r.text()).slice(0, 300)}`); e.status = r.status; throw e; } return r;
}
const isAudio = (b) => b.length > 400 && (b.toString('latin1', 0, 4) === 'RIFF' || b.toString('latin1', 0, 3) === 'ID3' || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0));
async function speak(text, voice, sounds, format) {
  const body = { model: process.env.VOICE_STUDIO_MODEL ?? 'tts-1', voice: voice ?? 'default', input: text, response_format: format }; if (!voice && sounds) body.instructions = sounds;
  const b = Buffer.from(await (await ask('/v1/audio/speech', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })).arrayBuffer()); if (!isAudio(b)) throw new Error('Voice Studio sent something that is not sound'); return b;
}
/** Makes a voice from its description once and saves it in Voice Studio, so the character sounds the same in every line. */
async function saveVoice(who, sounds) {
  const text = 'I have been on this road before. It was quiet then, too. Tell me what you saw, and take your time, because I will only ask you once.', wav = await speak(text, null, sounds, 'wav');
  const form = () => { const f = new FormData(); f.set('name', `Ghost Company ${who}`); f.set('kind', 'clone'); f.set('ref_audio', new Blob([wav], { type: 'audio/wav' }), 'voice.wav'); f.set('ref_text', text); f.set('language', 'Auto'); return f; };
  let r; try { r = await ask('/profiles', { method: 'POST', body: form() }); } catch (e) { if (e.status !== 404) throw e; r = await ask('/api/profiles', { method: 'POST', body: form() }); }
  const v = await r.json(), p = v.profile ?? v, id = p.id ?? p.profile_id ?? p.voice_id; if (!id) throw new Error(`Voice Studio saved no voice for ${who}`); return String(id);
}

async function main() {
  const arg = process.argv.slice(2), names = (k) => { const i = arg.indexOf(k); return i < 0 ? null : (arg[i + 1] ?? '').toUpperCase().split(',').map((s) => s.trim()).filter(Boolean); }, only = names('--only'), redo = names('--redo'), all = spokenLines();
  if (arg.includes('--list')) { for (const l of all) console.log(`${l.who}: ${l.text}`); console.log(`\n${all.length} lines`); return; }
  if (arg.includes('--json')) { const { cast } = JSON.parse(fs.readFileSync(at('cast.json'), 'utf8')); console.log(JSON.stringify(all.map((l) => ({ ...l, voice: voiceOf(cast, l) })))); return; }
  const file = JSON.parse(fs.readFileSync(at('cast.json'), 'utf8')), cast = file.cast, index = JSON.parse(fs.readFileSync(at('voices.json'), 'utf8')), save = (f, v) => { fs.writeFileSync(at(`${f}.new`), `${JSON.stringify(v, null, 1)}\n`); fs.renameSync(at(`${f}.new`), at(f)); };
  for (const n of [...(only ?? []), ...(redo ?? [])]) if (!cast[n]) throw new Error(`There is no ${n}. The characters are: ${Object.keys(cast).join(', ')}`);
  await ask('/health'); const want = only ?? redo, seen = new Set(), todo = all.filter((l) => { if (want && !want.includes(l.who)) return false; if (arg.includes('--try')) { if (seen.has(l.who) || l.text.length < 25) return false; seen.add(l.who); } const e = index.lines[l.key]; return redo || typeof e !== 'string' || !fs.existsSync(at(`${l.key}.${e}`)); });
  console.log(todo.length ? `${todo.length} lines to record.` : 'Voice Studio has already recorded every line.'); let n = 0, bad = 0, row = 0;
  for (const l of todo) {
    const name = voiceOf(cast, l), c = cast[name]; n++;
    try {
      if (!c.voice) { console.log(`Making a voice for ${name} (${c.sounds})`); c.voice = await saveVoice(name, c.sounds); save('cast.json', file); }
      let ext = 'mp3', b; try { b = await speak(l.text, c.voice, null, 'mp3'); } catch (e) { if (![400, 415, 422].includes(e.status)) throw e; ext = 'wav'; b = await speak(l.text, c.voice, null, 'wav'); }
      if (b.toString('latin1', 0, 4) === 'RIFF') ext = 'wav'; fs.writeFileSync(at(`${l.key}.${ext}`), b); index.lines[l.key] = ext; save('voices.json', index); row = 0; console.log(`${n}/${todo.length}  ${l.who}: ${l.text.slice(0, 70)}`);
    } catch (e) { bad++; console.error(`${n}/${todo.length}  ${l.who}: NOT recorded. ${e.message}`); if (++row >= 3) throw new Error('Three lines in a row failed, so this stopped. What is recorded is kept.'); }
  }
  if (todo.length) console.log(`Done: ${todo.length - bad} recorded${bad ? `, ${bad} not. Run it again to try those.` : '.'} Listen in ${dir}, or play: npm run ghost`);
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch((e) => { console.error(e.message); process.exit(1); });
