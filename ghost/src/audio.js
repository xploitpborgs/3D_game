// All the sound: files from assets/sounds (made by tools/assets/sounds.py), placed around the listener, three pieces of music
// that fade into each other, and a voice for every line that has one in assets/voices. Until a file has arrived, or if it
// cannot be loaded, a simple generated sound stands in for it.
import { voiceKey } from './voicekey.js';
let ac = null, out, sfx, mus, vox, noise, rev, lvl = { sfx: 1, music: 0.8 }, voices = null, said = null;
/** name: [how many versions, volume, how far it carries in metres] */
const FILES = { shot: [3, 1.5, 110], 'shot-far': [2, 0.8, 240], ak: [3, 1.6, 120], 'ak-far': [2, 0.85, 260], crack: [3, 0.6, 30], dirt: [3, 0.5, 34], metal: [3, 0.4, 44], body: [2, 0.6, 40], dry: [1, 0.35], reload: [1, 0.7], sand: [6, 0.28, 18], floor: [5, 0.24, 20], swing: [3, 0.4], punch: [3, 1.2], block: [2, 0.6], thud: [2, 0.5, 34], beat: [1, 0.5], tick: [1, 0.25], ui: [1, 0.2], choose: [1, 0.22], clue: [1, 0.4], alert: [1, 0.4], radio: [1, 0.22], door: [1, 0.6, 44], crash: [1, 0.9, 60], boom: [1, 1.8, 200], title: [1, 0.7], dog: [2, 0.13], bird: [2, 0.05], heli: [1, 0.1], volley: [2, 0.13] };
const LOOPS = { wind: [24, 0], storm: [16, 0], fire: [12, 0], 'music-calm': [160 / 3, 1], 'music-danger': [160 / 3, 1], 'music-warm': [160 / 3, 1] }, PAD = 0.2; // seconds of the loop itself; the file has PAD more at both ends
const buf = {}, last = {}, loops = {}, reels = {};
const bytes = async (f) => { const r = await fetch(`assets/voices/${f}`); if (!r.ok) throw new Error(f); return r.arrayBuffer(); };
/** All of one character's lines, in one file; voices.json says from which byte, and how many. */
const reel = (who) => (reels[who] ??= bytes(`${who}.mp3`).catch((e) => { delete reels[who]; throw e; }));
const load = async (name) => { try { const r = await fetch(`assets/${name}.mp3`); return r.ok ? await ac.decodeAudioData(await r.arrayBuffer()) : null; } catch { return null; } };
async function loadAll() {
  await Promise.all(Object.entries(FILES).flatMap(([n, [k]]) => Array.from({ length: k }, async (_, i) => { const b = await load(`sounds/${k > 1 ? `${n}-${i + 1}` : n}`); if (b) (buf[n] ??= []).push(b); })));
  const got = await Promise.all(Object.keys(LOOPS).map(async (n) => [n, await load(`sounds/${n}`)])), at = ac.currentTime + 0.1; // music starts together, so the parts stay in time
  for (const [n, b] of got) if (b) { const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; s.loop = true; s.loopStart = PAD; s.loopEnd = PAD + LOOPS[n][0]; g.gain.value = 0; s.connect(g).connect(LOOPS[n][1] ? mus : sfx); s.start(at, PAD); loops[n] = g; }
}
const L = { x: 0, z: 0, yaw: 0 };
/** Which lines have a voice, and where. Asked for straight away, so that the very first line is not silent. */
const list = fetch('assets/voices/voices.json').then((r) => (r.ok ? r.json() : null)).then((v) => { voices = v?.lines ?? null; }).catch(() => {});
export const audio = {
  start() {
    if (ac) { ac.resume(); return; } const C = globalThis.AudioContext ?? globalThis.webkitAudioContext; if (!C) return; ac = new C(); out = ac.createDynamicsCompressor(); out.threshold.value = -9; out.knee.value = 8; out.ratio.value = 7; out.attack.value = 0.002; out.release.value = 0.16; out.connect(ac.destination);
    sfx = ac.createGain(); mus = ac.createGain(); sfx.connect(out); mus.connect(out); audio.volumes(lvl.sfx, lvl.music);
    noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const ir = ac.createBuffer(2, ac.sampleRate * 1.8, ac.sampleRate); for (let c = 0; c < 2; c++) { const q = ir.getChannelData(c); for (let i = 0; i < q.length; i++) { const t = i / ac.sampleRate; q[i] = (Math.random() * 2 - 1) * Math.exp(-t * 3.4) * (Math.sin(t * 38) > 0.86 ? 1.6 : 0.5); } } rev = ac.createConvolver(); rev.buffer = ir; const rg = ac.createGain(); rg.gain.value = 0.5; rev.connect(rg).connect(sfx);
    vox = ac.createGain(); vox.connect(out); audio.volumes(lvl.sfx, lvl.music); loadAll(); setInterval(life, 1000); list.then(async () => { for (const w of new Set(Object.values(voices ?? {}).filter(Array.isArray).map((e) => e[0]))) await reel(w).catch(() => {}); });
  },
  volumes(s, m) { lvl = { sfx: s, music: m }; if (ac) { sfx.gain.value = s; mus.gain.value = m * 0.5; if (vox) vox.gain.value = s; } },
  pause(on) { if (ac) on ? ac.suspend() : ac.resume(); },
  /** Called every frame: where the listener is, how hard it blows, how near a fire is, and whether there is a roof. */
  listen(x, z, yaw, wind, fire, inside) {
    L.x = x; L.z = z; L.yaw = yaw; audio.inside = inside; audio.wind = wind; if (!ac) return; const t = ac.currentTime, k = audio.tension, m = audio.mood, q = said ? 0.45 : 1, set = (n, v, s) => loops[n]?.gain.setTargetAtTime(v, t, s);
    const blow = Math.max(0, wind - 1) / 2.4, roof = inside ? 0.35 : 1; set('wind', Math.min(1, wind) * roof * 0.17, 0.5); set('storm', blow * roof * 0.42, 0.7); set('fire', Math.max(0, fire) * 0.7, 0.25);
    const hot = Math.max(0, Math.min(1, (k - 0.35) / 0.4)); set('music-calm', 0.5 * (1 - hot) * (1 - m) * q, 1.4); set('music-warm', 0.55 * (1 - hot) * m * q, 1.4); set('music-danger', 0.5 * hot * q, hot > 0.5 ? 0.5 : 1.8);
  },
  /** Says a line aloud if there is a recording of it. `ready(seconds)` is called when it starts, or with 0 if there is none. */
  async say(who, text, ready, at) {
    audio.hush(); const me = said = {}; if (!voices) await list; if (said !== me) return; const key = voiceKey(who, text), ext = voices?.[key]; if (!ac || !ext) { said = null; ready?.(0); return; }
    let b = null; try { b = await ac.decodeAudioData(typeof ext === 'string' ? await bytes(`${key}.${ext}`) : (await reel(ext[0])).slice(ext[1], ext[1] + ext[2])); } catch { /* no voice, only the words */ }
    if (said !== me) return; if (!b) { said = null; ready?.(0); return; } const s = ac.createBufferSource(); s.buffer = b; me.s = s; s.onended = () => { if (said === me) said = null; };
    if (['WHITAKER', 'RADIO', 'RUTH'].includes(who)) { const hi = ac.createBiquadFilter(), lo = ac.createBiquadFilter(), g = ac.createGain(); hi.type = 'highpass'; hi.frequency.value = 420; lo.type = 'lowpass'; lo.frequency.value = 2900; g.gain.value = 1.3; s.connect(hi).connect(lo).connect(g).connect(vox); } else s.connect(at ? place(at.x, at.z, 60, vox) : vox);
    s.start(); ready?.(b.duration);
  },
  hush() { const s = said; said = null; try { s?.s?.stop(); } catch { /* it had not started */ } },
  inside: false, wind: 1,
  /** For checks: what has loaded and how loud things are. */
  peek: () => ({ state: ac?.state, files: Object.values(buf).reduce((n, b) => n + b.length, 0), loops: Object.fromEntries(Object.entries(loops).map(([n, g]) => [n, +g.gain.value.toFixed(3)])), voices: voices && Object.keys(voices).length, speaking: !!said, ac, out }),
  tension: 0, mood: 0,
};
const place = (x, z, reach = 60, to = sfx) => { const p = ac.createStereoPanner(), g = ac.createGain(); if (x === undefined) { g.gain.value = 1; } else { const dx = x - L.x, dz = z - L.z, d = Math.hypot(dx, dz); g.gain.value = 1 / (1 + (d / reach * 4) ** 1.5); p.pan.value = d < 0.8 ? 0 : Math.max(-0.8, Math.min(0.8, -Math.sin(Math.atan2(dx, dz) - L.yaw))) ; } g.connect(p).connect(to); g.wet = rev; return g; };
function burst(dst, f, q, a, dur, type = 'lowpass', at = 0, sweep = 0) { const t = ac.currentTime + at, s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; b.type = type; b.frequency.setValueAtTime(f, t); if (sweep) b.frequency.exponentialRampToValueAtTime(sweep, t + dur); b.Q.value = q; g.gain.setValueAtTime(a, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); s.connect(b).connect(g).connect(dst); s.start(t, Math.random()); s.stop(t + dur + 0.05); return g; }
function tone(dst, f0, f1, a, dur, type = 'sine', at = 0) { const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur); g.gain.setValueAtTime(a, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); o.connect(g).connect(dst); o.start(t); o.stop(t + dur + 0.05); return g; }
/** Plays one version of a recording, never the same one twice running, slightly different in pitch each time. */
function clip(n, x, z, vol = 1, bend = 0.05) {
  const b = buf[n]; if (!b) return false; let i = Math.floor(Math.random() * b.length); if (b.length > 1 && i === last[n]) i = (i + 1) % b.length; last[n] = i; const [, v, reach = 60] = FILES[n], s = ac.createBufferSource(), g = ac.createGain(), d = x === undefined ? 0 : Math.hypot(x - L.x, z - L.z);
  s.buffer = b[i]; s.playbackRate.value = 1 + (Math.random() - 0.5) * 2 * bend; g.gain.value = v * vol; s.connect(g).connect(place(x, z, reach)); if (audio.inside && x !== undefined && reach > 40) { const w = ac.createGain(); w.gain.value = 0.35; g.connect(w).connect(rev); } s.start(ac.currentTime + Math.min(0.6, d / 343)); return true;
}
/** Shots change with distance: a sharp crack close by, a rolling thump far off. */
const gun = (n, x, z) => { const d = Math.hypot(x - L.x, z - L.z), f = Math.max(0, Math.min(1, (d - 14) / 40)); let ok = false; if (f < 1) ok = clip(n, x, z, 1 - f * 0.9, 0.03); if (f > 0) ok = clip(`${n}-far`, x, z, f, 0.03) || ok; return ok; };
const REC = { shot: (x, z) => gun('shot', x, z), ak: (x, z) => gun('ak', x, z), step: (x, z, v = 1) => clip(audio.inside ? 'floor' : 'sand', x, z, v, 0.08), hurt: () => clip('body', undefined, undefined, 1.3) && clip('beat'), beat: (k = 1) => clip('beat', undefined, undefined, k, 0), radio: () => clip('radio', undefined, undefined, 1, 0), shout: () => false, title: () => clip('title', undefined, undefined, 1, 0) };
/** Now and then something far away: dogs, a bird, a helicopter, someone else's firefight. */
let quiet = 14;
function life() { if (ac.state !== 'running' || --quiet > 0) return; quiet = 9 + Math.random() * 20; if (audio.inside || audio.tension > 0.3 || said || audio.wind > 1.6 || audio.wind < 0.5) return; const r = Math.random(), n = r < 0.42 ? 'dog' : r < 0.7 ? 'bird' : r < 0.9 ? 'volley' : 'heli', a = Math.random() * 6.28; clip(n, L.x + Math.sin(a) * 4, L.z + Math.cos(a) * 4, 0.6 + Math.random() * 0.8); }
const S = {
  shot(x, z) { const d = place(x, z, 110); burst(d, 7000, 0.3, 0.9, 0.05, 'lowpass'); burst(d, 1900, 0.6, 0.8, 0.16, 'lowpass', 0, 240); tone(d, 170, 42, 0.8, 0.13); burst(d, 900, 0.5, 0.35, 0.05).connect(rev); },
  ak(x, z) { const d = place(x, z, 120); burst(d, 5200, 0.3, 0.8, 0.06); burst(d, 1300, 0.6, 0.9, 0.2, 'lowpass', 0, 160); tone(d, 130, 34, 0.9, 0.17); burst(d, 700, 0.5, 0.4, 0.06).connect(rev); },
  crack(x, z) { const d = place(x, z, 30); burst(d, 5000, 2.5, 0.35, 0.05, 'bandpass', 0, 2200); },
  dirt(x, z) { const d = place(x, z, 30); burst(d, 900, 0.7, 0.4, 0.12); }, metal(x, z) { const d = place(x, z, 40); tone(d, 2300 + Math.random() * 900, 1500, 0.16, 0.25, 'triangle'); burst(d, 4200, 2, 0.3, 0.05, 'bandpass'); },
  body(x, z) { const d = place(x, z, 40); burst(d, 420, 0.7, 0.7, 0.1); }, dry() { const d = place(); burst(d, 3400, 3, 0.25, 0.03, 'bandpass'); },
  reload() { const d = place(); for (const [a, f] of [[0, 2300], [0.28, 1500], [1.15, 1900], [1.5, 2800], [1.58, 1700]]) burst(d, f, 3, 0.3, 0.05, 'bandpass', a); },
  step(x, z, v = 1) { const d = place(x, z, 16); burst(d, 640 + Math.random() * 260, 0.6, 0.13 * v, 0.09, 'bandpass'); burst(d, 2600, 0.8, 0.04 * v, 0.06, 'bandpass', 0.02); },
  swing() { burst(place(), 700, 1.2, 0.25, 0.16, 'bandpass', 0, 1800); }, punch() { const d = place(); burst(d, 700, 0.6, 0.9, 0.09); tone(d, 150, 45, 0.9, 0.13); }, block() { const d = place(); burst(d, 380, 0.7, 0.6, 0.08); tone(d, 110, 60, 0.4, 0.08); },
  thud(x, z) { const d = place(x, z, 30); tone(d, 90, 34, 0.8, 0.2); burst(d, 300, 0.6, 0.5, 0.2); }, hurt() { const d = place(); tone(d, 90, 40, 0.8, 0.22); burst(d, 500, 0.6, 0.5, 0.14); },
  beat(k = 1) { const d = place(); tone(d, 62, 38, 0.6 * k, 0.12); tone(d, 55, 34, 0.45 * k, 0.13, 'sine', 0.2); }, tick() { burst(place(), 2600, 6, 0.16, 0.025, 'bandpass'); },
  title() { const d = place(); for (const [f, a] of [[73.4, 0.5], [110, 0.35], [146.8, 0.28], [174.6, 0.2]]) { tone(d, f, f, a, 4.2, 'sawtooth').connect(rev); } tone(d, 60, 30, 0.9, 1.2); }, ui() { tone(place(), 520, 470, 0.05, 0.08, 'triangle'); }, choose() { const d = place(); tone(d, 196, 194, 0.14, 0.7, 'triangle'); tone(d, 293, 292, 0.09, 0.8, 'triangle', 0.05); }, clue() { const d = place(); for (const [i, f] of [294, 349, 440].entries()) tone(d, f, f, 0.08, 0.9, 'triangle', i * 0.1); },
  alert() { const d = place(); tone(d, 150, 146, 0.24, 0.6, 'sawtooth'); tone(d, 159, 155, 0.2, 0.6, 'sawtooth'); }, radio() { const d = place(); burst(d, 2100, 4, 0.12, 0.16, 'bandpass'); tone(d, 1250, 1250, 0.03, 0.07, 'square', 0.02); },
  door(x, z) { const d = place(x, z, 40); burst(d, 260, 1, 0.5, 0.5); tone(d, 240, 180, 0.06, 0.7, 'sawtooth'); }, crash(x, z) { const d = place(x, z, 60); burst(d, 1500, 0.4, 0.9, 0.7, 'lowpass', 0, 90); tone(d, 70, 28, 0.9, 0.6); }, boom(x, z) { const d = place(x, z, 160); burst(d, 900, 0.3, 1, 1.9, 'lowpass', 0, 60).connect(rev); tone(d, 64, 22, 1, 1.4); },
  shout(x, z) { const d = place(x, z, 60), f = 150 + Math.random() * 50; for (const [m, at] of [[1, 0], [0.86, 0.16]]) { const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(), b = ac.createBiquadFilter(), b2 = ac.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f * m * 1.25, t); o.frequency.linearRampToValueAtTime(f * m, t + 0.18); b.type = b2.type = 'bandpass'; b.frequency.value = 780; b2.frequency.value = 1250; b.Q.value = b2.Q.value = 5; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.55, t + 0.03); g.gain.exponentialRampToValueAtTime(0.001, t + 0.24); o.connect(b).connect(g); o.connect(b2).connect(g); g.connect(d); o.start(t); o.stop(t + 0.3); } },
};
export const play = (n, ...a) => { if (ac && ac.state === 'running') try { if (!(REC[n] ? REC[n](...a) : clip(n, a[0], a[1]))) S[n](...a); } catch { /* sound must never stop the game */ } };
