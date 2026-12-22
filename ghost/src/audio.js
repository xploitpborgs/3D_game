// All sound is synthesised: guns, wind, footsteps, fists, fire, heartbeat and a small score.
let ac = null, out, sfx, mus, noise, rev, windG, fireG, lvl = { sfx: 1, music: 0.8 };
const L = { x: 0, z: 0, yaw: 0 };
export const audio = {
  start() {
    if (ac) { ac.resume(); return; } const C = globalThis.AudioContext ?? globalThis.webkitAudioContext; if (!C) return; ac = new C(); out = ac.createDynamicsCompressor(); out.connect(ac.destination);
    sfx = ac.createGain(); mus = ac.createGain(); sfx.connect(out); mus.connect(out); audio.volumes(lvl.sfx, lvl.music);
    noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const ir = ac.createBuffer(2, ac.sampleRate * 1.8, ac.sampleRate); for (let c = 0; c < 2; c++) { const q = ir.getChannelData(c); for (let i = 0; i < q.length; i++) { const t = i / ac.sampleRate; q[i] = (Math.random() * 2 - 1) * Math.exp(-t * 3.4) * (Math.sin(t * 38) > 0.86 ? 1.6 : 0.5); } } rev = ac.createConvolver(); rev.buffer = ir; const rg = ac.createGain(); rg.gain.value = 0.5; rev.connect(rg).connect(sfx);
    const loop = (f, q, type) => { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b).connect(g).connect(sfx); s.start(); return { g, b }; };
    windG = loop(320, 0.7, 'bandpass'); fireG = loop(900, 0.4, 'lowpass'); score();
  },
  volumes(s, m) { lvl = { sfx: s, music: m }; if (ac) { sfx.gain.value = s; mus.gain.value = m * 0.5; } },
  pause(on) { if (ac) on ? ac.suspend() : ac.resume(); },
  listen(x, z, yaw, wind, fire, dt = 0.1) { L.x = x; L.z = z; L.yaw = yaw; if (!ac) return; const t = ac.currentTime; windG.g.gain.setTargetAtTime(wind * (0.07 + 0.05 * Math.sin(t * 0.31) + 0.03 * Math.sin(t * 0.83)), t, 0.4); windG.b.frequency.setTargetAtTime(330 + 130 * Math.sin(t * 0.23), t, 0.5); fireG.g.gain.setTargetAtTime(fire * 0.4, t, 0.2); },
  tension: 0, mood: 0,
};
const place = (x, z, reach = 60) => { const p = ac.createStereoPanner(), g = ac.createGain(); if (x === undefined) { g.gain.value = 1; } else { const dx = x - L.x, dz = z - L.z, d = Math.hypot(dx, dz); g.gain.value = 1 / (1 + (d / reach * 4) ** 1.5); p.pan.value = d < 0.8 ? 0 : Math.max(-0.8, Math.min(0.8, -Math.sin(Math.atan2(dx, dz) - L.yaw))) ; } g.connect(p).connect(sfx); g.wet = rev; return g; };
function burst(dst, f, q, a, dur, type = 'lowpass', at = 0, sweep = 0) { const t = ac.currentTime + at, s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; b.type = type; b.frequency.setValueAtTime(f, t); if (sweep) b.frequency.exponentialRampToValueAtTime(sweep, t + dur); b.Q.value = q; g.gain.setValueAtTime(a, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); s.connect(b).connect(g).connect(dst); s.start(t, Math.random()); s.stop(t + dur + 0.05); return g; }
function tone(dst, f0, f1, a, dur, type = 'sine', at = 0) { const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur); g.gain.setValueAtTime(a, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); o.connect(g).connect(dst); o.start(t); o.stop(t + dur + 0.05); return g; }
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
export const play = (n, ...a) => { if (ac && ac.state === 'running') try { S[n](...a); } catch { /* sound must never stop the game */ } };
// Score: a low drone, a plucked line in a Phrygian mode, and a pulse that grows with danger.
function score() {
  const drone = [73.4, 110, 146.8].map((f, i) => { const o = ac.createOscillator(), g = ac.createGain(), b = ac.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.value = f * (1 + (i - 1) * 0.002); b.type = 'lowpass'; b.frequency.value = 260; g.gain.value = 0; o.connect(b).connect(g).connect(mus); o.start(); return { g, b }; });
  const scale = [146.8, 155.6, 185, 196, 220, 233.1, 261.6, 293.7]; let next = ac.currentTime + 1, n = 0, i = 4;
  const pluck = (f, t, a) => { for (const [m, k] of [[1, 1], [2.003, 0.35], [3.01, 0.14]]) { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle'; o.frequency.value = f * m; g.gain.setValueAtTime(a * k, t); g.gain.exponentialRampToValueAtTime(0.0006, t + 1.5 / m); o.connect(g); g.connect(mus); g.connect(rev); o.start(t); o.stop(t + 1.6); } };
  setInterval(() => {
    if (ac.state !== 'running') return; const T = audio.tension, t0 = ac.currentTime; drone.forEach((d, k) => { d.g.gain.setTargetAtTime([0.13, 0.05, 0.03][k] * (0.7 + T * 0.8 + audio.mood * 0.2), t0, 1.2); d.b.frequency.setTargetAtTime(230 + T * 520 + 60 * Math.sin(t0 * 0.2), t0, 1); });
    while (next < t0 + 0.25) {
      if (T > 0.45) { const st = 60 / 116 / 2, a = 0.14 + 0.2 * T; if (n % 2 === 0) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(n % 8 === 0 ? 105 : 82, next); o.frequency.exponentialRampToValueAtTime(40, next + 0.1); g.gain.setValueAtTime(a * (n % 8 === 0 ? 2 : 1.2), next); g.gain.exponentialRampToValueAtTime(0.001, next + 0.16); o.connect(g).connect(mus); o.start(next); o.stop(next + 0.2); } if (n % 8 === 3 || n % 8 === 6) pluck(scale[n % 16 > 8 ? 1 : 0] / 2, next, a * 0.8); next += st; }
      else { if (Math.random() < 0.62) { i = Math.max(0, Math.min(7, i + [-2, -1, -1, 1, 1, 2][Math.floor(Math.random() * 6)])); pluck(scale[i], next, 0.1 + 0.05 * Math.random()); if (Math.random() < 0.3) pluck(scale[Math.max(0, i - 1)], next + 0.13, 0.06); } next += [0.7, 1.05, 1.4, 2.1][Math.floor(Math.random() * 4)] * (audio.mood ? 0.85 : 1.25); }
      n++;
    }
  }, 90);
}
