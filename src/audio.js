import ambienceUrl from './assets/ambience.mp3';

export function makeAudio() {
  let ctx, master, dance, noise, muted = false, next = 0, step = 0, playing = false, drumNext = 0;
  const env = (g, t, a, d, v) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); };
  const burst = (t, f, q, d, v, out = master, type = 'bandpass') => {
    const s = ctx.createBufferSource(); s.buffer = noise; const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const g = ctx.createGain(); env(g, t, 0.004, d, v);
    s.connect(b).connect(g).connect(out); s.start(t, Math.random() * 0.5, d + 0.1);
  };
  const tone = (t, f0, f1, d, v, type = 'sine', out = master) => {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d); env(g, t, 0.005, d, v); o.connect(g).connect(out); o.start(t); o.stop(t + d + 0.1);
  };
  const midi = (n) => 440 * 2 ** ((n - 69) / 12);
  return {
    async start() {
      if (ctx) return;
      ctx = new AudioContext(); master = ctx.createGain(); master.gain.value = muted ? 0 : 0.9; master.connect(ctx.destination);
      dance = ctx.createGain(); dance.gain.value = 0; dance.connect(master);
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const bytes = Uint8Array.from(atob(ambienceUrl.slice(ambienceUrl.indexOf(',') + 1)), (c) => c.charCodeAt(0));
      const buf = await ctx.decodeAudioData(bytes.buffer), s = ctx.createBufferSource(), g = ctx.createGain(); g.gain.value = 0.5; s.buffer = buf; s.loop = true; s.connect(g).connect(master); s.start();
    },
    toggle() { muted = !muted; if (ctx) master.gain.setTargetAtTime(muted ? 0 : 0.9, ctx.currentTime, 0.05); return !muted; },
    foot(kind, v) { if (!ctx) return; const t = ctx.currentTime; if (kind === 'water') { burst(t, 900, 0.8, 0.16, 0.3 * v); burst(t + 0.03, 2200, 1, 0.12, 0.12 * v); } else { burst(t, kind === 'path' ? 420 : 1500, 0.7, 0.07, (kind === 'path' ? 0.34 : 0.13) * v); tone(t, 95, 50, 0.07, 0.16 * v); } },
    jump() { if (ctx) { burst(ctx.currentTime, 700, 0.6, 0.16, 0.16); tone(ctx.currentTime, 190, 340, 0.13, 0.05, 'triangle'); } },
    land() { if (ctx) { burst(ctx.currentTime, 320, 0.6, 0.12, 0.4); tone(ctx.currentTime, 110, 45, 0.12, 0.3); } },
    swing(big) { if (ctx) burst(ctx.currentTime, big ? 900 : 1300, 0.9, big ? 0.2 : 0.11, 0.22); },
    dash() { if (ctx) { const t = ctx.currentTime; tone(t, 260, 900, 0.24, 0.1, 'sawtooth'); burst(t, 2200, 0.6, 0.25, 0.16); } },
    hit(n) { if (ctx) { const t = ctx.currentTime; burst(t, 700, 0.5, 0.1, 0.55); tone(t, 170 + n * 30, 55, 0.14, 0.5, 'triangle'); } },
    defeat() { if (ctx) { const t = ctx.currentTime; tone(t, 420, 70, 0.4, 0.2, 'sawtooth'); burst(t + 0.05, 500, 0.4, 0.35, 0.3); } },
    hurt() { if (ctx) { const t = ctx.currentTime; tone(t, 520, 180, 0.24, 0.26, 'square'); burst(t, 420, 0.5, 0.16, 0.45); } },
    gem(n) { if (ctx) { const t = ctx.currentTime, b = 76 + [0, 2, 4, 7, 9, 12][n % 6]; tone(t, midi(b), midi(b), 0.13, 0.16); tone(t + 0.07, midi(b + 7), midi(b + 7), 0.32, 0.15); } },
    gate() { if (ctx) [57, 64, 69, 73, 76].forEach((n, i) => tone(ctx.currentTime + i * 0.11, midi(n), midi(n), 1.1, 0.13, 'triangle')); },
    fanfare() { if (ctx) [[0, 69], [0.14, 73], [0.28, 76], [0.46, 81], [0.46, 76], [0.46, 73]].forEach(([d, n]) => tone(ctx.currentTime + d, midi(n), midi(n), d > 0.4 ? 0.9 : 0.16, 0.18, 'triangle')); },
    clash(big) { if (ctx) { const t = ctx.currentTime; burst(t, 2100, 1.6, 0.09, 0.5); tone(t, big ? 620 : 380, big ? 590 : 300, big ? 0.5 : 0.12, big ? 0.2 : 0.16, 'triangle'); if (big) tone(t, 1240, 1200, 0.6, 0.1); } },
    roll() { if (ctx) burst(ctx.currentTime, 520, 0.5, 0.26, 0.28); },
    spell(i) { if (!ctx) return; const t = ctx.currentTime; if (i === 0) { tone(t, 160, 520, 0.22, 0.14, 'sawtooth'); burst(t, 900, 0.5, 0.45, 0.35); } else if (i === 1) { [88, 91, 95, 100].forEach((n, k) => tone(t + k * 0.03, midi(n), midi(n - 5), 0.5, 0.07)); burst(t, 5200, 0.8, 0.5, 0.2); } else { burst(t, 3000, 0.4, 0.12, 0.8); burst(t + 0.05, 160, 0.4, 1.2, 0.9); tone(t, 90, 30, 0.9, 0.5); } },
    boom(v = 1) { if (ctx) { const t = ctx.currentTime; burst(t, 240, 0.4, 0.5, 0.6 * v); tone(t, 110, 34, 0.45, 0.5 * v); } },
    horn() { if (ctx) for (const [d, n] of [[0, 45], [0, 52], [0.5, 50], [0.5, 57]]) tone(ctx.currentTime + d, midi(n), midi(n) * 1.004, d ? 1.3 : 0.5, 0.17, 'sawtooth'); },
    /** War drums: a heavy pattern that thickens as the fighting closes in. */
    drums(level, clock) {
      if (!ctx) return; if (level <= 0) { drumNext = 0; return; } const s = 0.19; if (!drumNext || drumNext * s < clock - 1) drumNext = Math.ceil(clock / s);
      while (drumNext * s < clock + 0.1) { const t = ctx.currentTime + Math.max(0, drumNext * s - clock), k = drumNext % 16; if ([0, 3, 6, 8, 11].includes(k)) { tone(t, k ? 92 : 78, 38, 0.3, k ? 0.3 : 0.5); burst(t, 150, 0.5, 0.12, 0.22); } if (level > 1 && k % 2 === 0) burst(t, 480, 1.4, 0.05, 0.13); if (level > 1 && k > 12) tone(t, 150, 90, 0.1, 0.18); if (k === 0 && drumNext % 64 < 16) tone(t, 55, 55.5, 2.6, 0.13, 'sawtooth'); if (k === 8 && drumNext % 64 >= 32) tone(t, 58.3, 58, 2.2, 0.12, 'sawtooth'); drumNext++; }
    },
    monster(kind, v) {
      if (ctx && v > 0.02 && ['swing', 'hex', 'blink'].includes(kind)) { const t = ctx.currentTime; if (kind === 'swing') burst(t, 700, 0.8, 0.14, 0.24 * v); else if (kind === 'hex') { tone(t, 330, 740, 0.25, 0.13 * v, 'square'); tone(t, 349, 700, 0.3, 0.1 * v, 'sawtooth'); } else { tone(t, 900, 160, 0.3, 0.15 * v); burst(t, 1500, 0.6, 0.25, 0.2 * v); } return; }
      if (!ctx || v <= 0.02) return; const t = ctx.currentTime;
      if (kind === 'mossling') tone(t, 300, 620, 0.16, 0.16 * v, 'sawtooth'); else if (kind === 'notice') tone(t, 180, 330, 0.12, 0.12 * v, 'square'); else if (kind === 'gloomcap') { tone(t, 520, 140, 0.16, 0.2 * v); burst(t, 1100, 1, 0.12, 0.2 * v); }
      else if (kind === 'thornback') { tone(t, 110, 65, 0.5, 0.3 * v, 'sawtooth'); burst(t, 260, 0.7, 0.45, 0.3 * v); } else if (kind === 'thud') { tone(t, 90, 35, 0.25, 0.5 * v); burst(t, 300, 0.5, 0.2, 0.4 * v); }
      else { tone(t, 75, 32, 0.6, 0.8 * v); tone(t, 95, 48, 0.7, 0.25 * v, 'sawtooth'); burst(t, 180, 0.4, 0.5, 0.7 * v); }
    },
    /** A small groove at 120 BPM, locked to the dance clock. */
    groove(on, moveT) {
      if (!ctx) return;
      if (on && !playing) { next = Math.ceil(moveT * 4); }
      if (on !== playing) { dance.gain.setTargetAtTime(on ? 0.55 : 0, ctx.currentTime, on ? 0.02 : 0.12); playing = on; }
      if (!on) return;
      while (next / 8 < moveT + 0.12) { // eighth-beat grid at 2 beats/s = 0.125 s per sixteenth
        if (next / 8 > moveT - 0.05) {
          const t = ctx.currentTime + Math.max(0, next / 8 - moveT); step = next % 16; const root = [45, 45, 41, 43][Math.floor(next / 16) % 4];
          if (step % 4 === 0) tone(t, 130, 42, 0.18, 0.8, 'sine', dance);
          if (step % 8 === 4) burst(t, 1900, 0.7, 0.13, 0.5, dance);
          if (step % 2 === 0) burst(t, 8000, 1.2, step % 4 === 2 ? 0.07 : 0.03, 0.16, dance);
          if ([0, 3, 6, 10, 12, 14].includes(step)) tone(t, midi(root - 12), midi(root - 12) * 0.995, 0.16, 0.38, 'triangle', dance);
          const m = { 0: 72, 3: 76, 6: 79, 8: 76, 11: 74, 14: 72 }[step]; if (m) tone(t, midi(m + (root === 41 ? -3 : 0)), midi(m + (root === 41 ? -3 : 0)), 0.2, 0.14, 'triangle', dance);
        }
        next++;
      }
    },
  };
}
