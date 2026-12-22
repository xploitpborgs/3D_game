import ambienceUrl from './assets/ambience.mp3';

export function makeAudio() {
  let ctx, master, dance, noise, muted = false, next = 0, step = 0, playing = false;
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
