// What a face is doing: a mood, the words being said, blinks, and where the eyes point.
import { damp } from '../../../src/util.js';

/** Order of the shapes in every head. The first thirteen come from tools/people/build.py, the last two are one-sided copies. */
export const SHAPES = ['talk', 'blink', 'down', 'inner', 'up', 'wide', 'slit', 'smile', 'frown', 'press', 'snarl', 'ooh', 'ee', 'smirk', 'cock'];
const I = Object.fromEntries(SHAPES.map((k, i) => [k, i]));

/** The moods a line of story.ink can ask for with "# mood: name". */
export const MOODS = {
  calm: {}, grim: { down: 0.45, slit: 0.2, press: 0.35, frown: 0.2 }, cold: { down: 0.65, slit: 0.45, press: 0.45 },
  angry: { down: 1, slit: 0.25, snarl: 0.35, frown: 0.45 }, rage: { down: 1.15, wide: 0.35, snarl: 0.9, ee: 0.45, talk: 0.45 },
  sad: { inner: 1, frown: 0.55, slit: 0.3, look: -0.12 }, hurt: { inner: 0.8, down: 0.35, frown: 0.5, press: 0.3, look: -0.06 },
  worried: { inner: 0.95, up: 0.2, wide: 0.25, frown: 0.35 }, afraid: { inner: 1, up: 0.55, wide: 0.9, ee: 0.35, talk: 0.12 }, shocked: { up: 0.9, inner: 0.7, wide: 1, talk: 0.35 },
  smile: { smile: 0.8, slit: 0.25, up: 0.15 }, warm: { smile: 0.4, inner: 0.35, slit: 0.15 }, smirk: { smirk: 0.95, cock: 0.75, slit: 0.18 },
  sly: { smirk: 0.6, down: 0.25, cock: 0.3, slit: 0.22 }, tired: { slit: 0.45, inner: 0.35, frown: 0.25, look: -0.05 }, doubt: { cock: 1, down: 0.25, slit: 0.2, press: 0.3 },
  disgust: { snarl: 0.8, down: 0.55, slit: 0.35, frown: 0.4 }, pain: { down: 0.9, inner: 0.45, slit: 0.8, snarl: 0.7, ee: 0.55, talk: 0.2 },
};

// how the mouth stands for each sound
const V = { a: ['talk', 0.8], e: ['ee', 0.55, 'talk', 0.35], i: ['ee', 0.65, 'talk', 0.22], y: ['ee', 0.5, 'talk', 0.2], o: ['ooh', 0.7, 'talk', 0.5], u: ['ooh', 0.85, 'talk', 0.25], w: ['ooh', 0.9, 'talk', 0.12], r: ['ooh', 0.35, 'talk', 0.2], m: ['press', 0.5], b: ['press', 0.55], p: ['press', 0.55], f: ['press', 0.3, 'snarl', 0.12], v: ['press', 0.3, 'snarl', 0.12], l: ['talk', 0.35], t: ['ee', 0.25, 'talk', 0.15], s: ['ee', 0.4, 'talk', 0.08], ' ': ['talk', 0.08] };
const PAUSE = /[.,!?…:;]/;

export class Face {
  constructor(rest = 'calm', seed = Math.random() * 9) { this.rest = rest; this.v = new Float32Array(SHAPES.length); this.t = new Float32Array(SHAPES.length); this.blinkT = 1 + Math.random() * 3; this.gx = this.gy = this.sx = this.sy = 0; this.dart = 0; this.time = seed; this.mood = null; this.words = null; this.look = 0; }
  /** Move the lips to these words, spread over `dur` seconds. */
  say(text, dur) { let n = 0; const at = [...text.toLowerCase()].map((c) => { const q = n; n += PAUSE.test(c) ? 4 : c === ' ' ? 0.7 : 1; return [q, c]; }); this.words = { at, n, dur, t: 0, i: 0 }; }
  hush() { this.words = null; }
  update(dt, { dead = -1, pain = 0, aiming = false, gx = 0, gy = 0 } = {}) {
    const T = this.t; T.fill(0); this.time += dt; const add = (m, k = 1) => { for (const n in m) if (n !== 'look') T[I[n]] += m[n] * k; };
    const mood = dead >= 0 ? {} : MOODS[this.mood ?? (aiming ? 'cold' : this.rest)] ?? MOODS.calm, live = 0.92 + Math.sin(this.time * 0.9) * 0.08; add(mood, live * (1 - pain)); if (pain) add(MOODS.pain, pain); if (dead >= 0) { T[I.talk] = 0.3; T[I.slit] = 0.4; }
    const w = this.words; let speaking = false; if (w && dead < 0) {
      w.t += dt; const p = w.t / w.dur * w.n; while (w.i < w.at.length - 1 && w.at[w.i + 1][0] <= p) w.i++; if (w.t >= w.dur) this.words = null; else {
        speaking = true; const c = w.at[w.i][1], s = V[c] ?? (/[a-z]/.test(c) ? V.t : null); for (const n of ['press', 'talk', 'ee', 'ooh', 'frown']) T[I[n]] *= 0.45; // the words win over the mood
        if (s) for (let i = 0; i < s.length; i += 2) T[I[s[i]]] += s[i + 1]; if (Math.sin(this.time * 2.7) > 0.8) T[I.up] += 0.22; // brows stress a word now and then
      } }
    this.blinkT -= dt; if (this.blinkT < -0.15) this.blinkT = Math.random() < 0.15 ? 0.12 : 1.6 + Math.random() * 3.4; const shut = dead >= 0.5 ? 0.7 : this.blinkT < 0 ? Math.sin(-this.blinkT / 0.15 * Math.PI) : 0;
    for (let i = 0; i < T.length; i++) this.v[i] += (Math.min(1.2, T[i]) - this.v[i]) * damp(speaking && [0, 9, 11, 12].includes(i) ? 24 : 8, dt); this.v[I.blink] = Math.max(shut, 0);
    if (shut > 0.05) { this.v[I.wide] *= 1 - shut; } // a lid can't close and widen at once
    this.dart -= dt; if (this.dart < 0) { this.dart = 0.5 + Math.random() * 1.9; const away = !speaking && Math.random() < 0.12; this.sx = (Math.random() - 0.5) * (away ? 0.6 : 0.09); this.sy = (Math.random() - 0.5) * (away ? 0.25 : 0.05); if (away) this.dart = 0.45; }
    const k = damp(30, dt), lim = (v, m) => Math.max(-m, Math.min(m, v)); this.gx += (lim(gx + this.sx, 0.5) - this.gx) * k; this.gy += (lim(gy + this.sy + (mood.look ?? 0), 0.3) - this.gy) * k; if (dead >= 0) this.gx = this.gy = 0;
  }
  get(n) { return this.v[I[n]]; }
}
