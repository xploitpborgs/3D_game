"""Makes every sound file in ghost/assets/sounds from free recordings and real-instrument samples.

  python -I tools/assets/sounds.py SFXKIT FLUID_GM.sf2 FLUID_GS.sf2 ghost/assets/sounds [name ...]

SFXKIT is the "sounds" folder of SFX Kit by Wyzowl (CC0; npm package @fastmotion/sfx). The two soundfonts are Fluid R3
by Frank Wen (MIT; Ubuntu packages fluid-soundfont-gm and -gs). Needs numpy, ffmpeg and fluidsynth.
Shots, boots on sand and wind are built here in layers, because no free recording of them was good enough.
"""
import struct, subprocess, sys, tempfile, os
import numpy as np
KIT, GM, GS, OUT = sys.argv[1:5]; ONLY = set(sys.argv[5:]); R = 44100; rng = np.random.default_rng(7)

# --- reading, writing, small tools
def kit(name, pitch=1.0):
    for d in os.listdir(KIT):
        p = os.path.join(KIT, d, name + '.flac')
        if os.path.exists(p):
            a = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-ac', '1', '-ar', str(R), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, 'f4').astype(float); return rate(a / (abs(a).max() or 1), pitch)
    raise SystemExit('no sound ' + name)
def bank(path):
    b = open(path, 'rb').read(); at = {}
    def walk(o, e):
        while o + 8 <= e:
            i, n = b[o:o + 4], struct.unpack('<I', b[o + 4:o + 8])[0]
            if i in (b'RIFF', b'LIST'): walk(o + 12, o + 8 + n)
            else: at[i] = (o + 8, n)
            o += 8 + n + (n & 1)
    walk(0, len(b)); s, h, out = at[b'smpl'][0], at[b'shdr'], {}
    for k in range(h[1] // 46 - 1):
        n, a, z, _, _, sr = struct.unpack('<20sIIIII', b[h[0] + k * 46:h[0] + k * 46 + 40]); out[n.split(b'\0')[0].decode('latin1')] = (np.frombuffer(b[s + 2 * a:s + 2 * z], '<i2') / 32768.0, sr)
    return out
def gs(name, pitch=1.0): a, sr = GSB[name]; return rate(a / abs(a).max(), pitch * sr / R)
def rate(a, k): return a if k == 1 else np.interp(np.arange(0, len(a) - 1, k), np.arange(len(a)), a)
def band(a, lo=0, hi=0, o=2):  # smooth filter, done on the spectrum
    n = len(a) + R // 4; F = np.fft.rfft(a, n); f = np.fft.rfftfreq(n, 1 / R); g = np.ones(len(f))
    if lo: g *= 1 / np.sqrt(1 + (lo / np.maximum(f, 1e-3)) ** (2 * o))
    if hi: g *= 1 / np.sqrt(1 + (f / hi) ** (2 * o))
    return np.fft.irfft(F * g, n)[:len(a)]
def mix(*parts):  # (sound, volume, seconds in)
    n = max(len(a) + int(t * R) for a, _, t in parts); o = np.zeros(n)
    for a, g, t in parts: i = int(t * R); o[i:i + len(a)] += a * g
    return o
def T(s): return np.arange(int(s * R)) / R
def noise(s): return rng.standard_normal(int(s * R)) * 0.33
def dec(a, tau, hold=0): t = np.arange(len(a)) / R; return a * np.exp(-np.maximum(0, t - hold) / tau)
def j(a, b): return rng.uniform(a, b)
def cut(a, s, fade=0.03): a = a[:int(s * R)].copy(); n = min(len(a), int(fade * R)); a[-n:] *= np.linspace(1, 0, n); return a
def sat(a, k): return np.tanh(a / (abs(a).max() or 1) * k) / np.tanh(k)
def put(name, a, peak=0.9, kb=96):
    a = np.atleast_2d(a); a = a - a.mean(axis=1, keepdims=True); a = a / abs(a).max() * peak
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(R), '-ac', str(len(a)), '-i', '-', '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', f'{kb}k', os.path.join(OUT, name + '.mp3')], input=a.T.astype('f4').tobytes(), check=True)
def many(name, n, f, **k):
    if ONLY and name not in ONLY: return
    for i in range(n): put(f'{name}-{i + 1}', f(i), **k)
def one(name, f, **k):
    if not ONLY or name in ONLY: put(name, f(), **k)

# --- guns: pressure wave, gas, weight, action, then the echo off open ground and far walls
def blast(ms, b=3.2): t = T(ms * 6 / 1000) * 1000 / ms; return (1 - t) * np.exp(-b * t)
def echo(a, far, size):
    o = mix((a, 0 if far else 1, 0)); body = band(a, 60, 900 if far else 1500); parts = [(o, 1, 0)]
    for k in range(7): d = j(0.05, 0.16) * (k + 1) * size; parts.append((band(body, 60, 1300 / (1 + k * 0.35)), (0.5 if far else 0.17) * 0.72 ** k, d))
    n = noise(2.1 * size); t = np.arange(len(n)) / R; tail = band(n, 90, 520) * np.exp(-t / (0.42 * size)) + band(n, 300, 1700) * np.exp(-t / (0.17 * size)) * 0.6; tail *= np.minimum(1, t / 0.03); tail *= 1 + 0.35 * np.sin(t * j(17, 26) + j(0, 6))
    return mix(*parts, (tail, 1.5 if far else 0.55, 0.012))
def gun(ak, far):
    w = 1.45 if ak else 1.0; p = j(0.96, 1.04)
    crack = band(blast(0.32 * w), 900); gas = dec(band(noise(0.16), 500 / w, 8500 / w), 0.03 * w, 0.006); low = dec(band(noise(0.35), 70, 420 / w), 0.055 * w); push = blast(5.2 * w / p, 2.4)
    deep = cut(kit('impact-deep-hard', 1.35 / w * p), 0.3, 0.2); hit = cut(kit('impact-heavy-hard', 1.7 / w * p), 0.12)
    a = sat(mix((crack, 1.0, 0), (gas, 2.1, 0.0004), (low, 2.4, 0.001), (push, 1.5, 0.0003), (deep, 0.55, 0), (hit, 0.5, 0)), 2.6)
    if not far: a = mix((a, 1, 0), (cut(kit('mechanical-latch-heavy', j(1.5, 1.7) / (w ** 0.5)), 0.09), 0.13, 0.045), (cut(kit('mechanical-switch-heavy', 1.4 / (w ** 0.5)), 0.05), 0.1, 0.085))
    a = echo(band(a, 0, 1500) if far else a, far, 1.15 if ak else 1.0); return cut(a, 2.0, 0.6)
def reload_():
    c = lambda n, p=1.0: kit(n, p); r = c('foley-fabric-touch', 0.9)
    return mix((r, 0.3, 0), (c('mechanical-switch-heavy', 1.1), 0.5, 0.05), (c('mechanical-slider-light', 1.5), 0.45, 0.09), (c('foley-plastic-touch', 0.7), 0.35, 0.33), (r, 0.35, 0.55), (c('foley-plastic-slide', 1.2), 0.25, 0.95), (c('mechanical-lock-heavy', 1.35), 0.75, 1.08), (c('impact-light-firm', 0.8), 0.45, 1.2), (c('mechanical-slider-light', 2.1), 0.5, 1.46), (c('mechanical-latch-heavy', 1.25), 0.95, 1.6), (c('mechanical-shutter-heavy', 0.9), 0.4, 1.63))
# --- the ground: a boot is a heel, a roll of grit and a toe
def grit(s, n, lo, hi, shape):
    o = np.zeros(int(s * R) + 900); g = kit('foley-paper-touch', 0.8)
    for _ in range(n):
        at = int(s * R * rng.choice(len(shape), p=shape / shape.sum()) / len(shape) + j(0, s * R / len(shape))); m = int(j(40, 420)); k = int(j(0, len(g) - 900)); q = (g[k:k + m] if rng.random() < 0.5 else rng.standard_normal(m) * 0.4) * np.exp(-np.arange(m) / (m * 0.22)) * rng.pareto(2.4) * 0.5; q = np.clip(q, -1, 1); at = min(at, len(o) - m); o[at:at + m] += q
    return band(o, lo, hi)
def sand(i): x = np.linspace(0, 1, 40); s = np.exp(-((x - 0.1) / 0.09) ** 2) + 0.55 * np.exp(-((x - 0.55) / 0.2) ** 2) + 0.12; s[x > 0.92] = 0; return mix((grit(j(0.25, 0.31), 420, 350, 5200, s), 1, 0), (dec(band(noise(0.12), 60, 260), 0.03), 1.5, 0.015), (cut(kit('impact-medium-soft', j(0.7, 0.9)), 0.15), 0.35, 0.008), (cut(kit('foley-fabric-touch', j(0.9, 1.2)), 0.2), 0.12, 0.06))
def floor(i): x = np.linspace(0, 1, 40); s = np.exp(-((x - 0.08) / 0.05) ** 2) + 0.4 * np.exp(-((x - 0.6) / 0.1) ** 2) + 0.05; return mix((cut(kit('impact-light-firm', j(0.62, 0.75)), 0.12), 0.55, 0), (cut(kit('impact-heavy-soft', j(1.0, 1.2)), 0.18), 0.8, 0), (grit(0.24, 110, 900, 7000, s), 0.55, 0.004), (cut(kit('impact-light-soft', j(0.8, 1)), 0.1), 0.4, j(0.11, 0.14)))
def dirt(i): return mix((dec(grit(0.4, 500, 300, 4200, np.exp(-np.linspace(0, 5, 40))), 0.12), 1.2, 0.004), (kit('impact-medium-soft', j(0.8, 1.1)), 0.9, 0), (dec(band(noise(0.1), 200, 1500), 0.012), 1.2, 0))
def metal(i):
    f = j(1700, 2600); t = T(0.7); ping = sum(np.sin(2 * np.pi * f * m * t * (1 - 0.05 * t)) * np.exp(-t * d) * g for m, d, g in [(1, 9, 0.5), (1.51, 13, 0.35), (2.37, 17, 0.3), (3.3, 26, 0.2)])
    return mix((cut(kit('cinematic-metal-big', j(2.4, 3.1)), 0.5, 0.35), 0.7, 0), (ping, 0.35, 0.001), (dec(band(noise(0.05), 2500), 0.006), 1.2, 0))
def flesh(i): return mix((kit('impact-heavy-soft', j(0.95, 1.2)), 1, 0), (cut(band(kit('impact-medium-hard', 0.8), 0, 1500), 0.1), 0.45, 0), (kit('foley-fabric-touch', 1.1), 0.35, 0.02))
def crack(i): t = T(0.2); return mix((band(blast(0.12), 1500), 1, 0), (dec(band(noise(0.03), 2500), 0.004), 0.8, 0), (band(noise(0.2), 1100, 4200) * np.exp(-((t - 0.03) / 0.05) ** 2), 0.4, 0.004))
def punch(i): return mix((kit('impact-heavy-hard', j(0.95, 1.15)), 0.9, 0), (cut(kit('impact-medium-hard', j(0.8, 1.0)), 0.12), 0.6, 0.002), (dec(band(noise(0.08), 900, 5000), 0.012), 0.6, 0.001), (kit('foley-fabric-touch', 1.2), 0.3, 0.02))
def fall(i): return mix((kit('impact-deep-soft', 1.5), 0.8, 0), (kit('impact-heavy-soft', 0.9), 0.7, 0.06), (kit('foley-fabric-slide', 0.9), 0.35, 0.03), (kit('impact-medium-soft', 0.8), 0.5, 0.2), (dec(grit(0.4, 200, 300, 3500, np.exp(-np.linspace(0, 4, 40))), 0.2), 0.4, 0.05))
def boom():
    n = noise(4.5); t = np.arange(len(n)) / R; roar = band(n, 25, 260) * np.exp(-t / 1.0) + band(n, 200, 1800) * np.exp(-t / 0.28) * 0.6; deb = band(grit(2.6, 260, 700, 5000, np.r_[np.zeros(6), np.exp(-np.linspace(0, 3, 34))]), 700)
    return cut(mix((sat(mix((blast(14), 1.6, 0), (dec(band(noise(0.4), 100, 6000), 0.06), 2, 0), (kit('boom-hit-strong'), 1, 0)), 2.4), 1, 0), (roar, 2.2, 0.01), (kit('cinematic-thunder-big', 0.8), 0.5, 0.08), (kit('bass-rumble-long'), 0.5, 0.1), (deb, 0.25, 0.7)), 4.6, 1.5)
def squelch(): t = T(0.32); n = band(noise(0.32), 700, 2900) * (0.25 + (t < 0.06) + 0.9 * (t > 0.25)); return mix((n, 1, 0), (kit('mechanical-switch-light'), 0.6, 0), (np.sin(2 * np.pi * 1330 * T(0.06)) * 0.25, 1, 0.09))
def heart(): a = cut(band(gs('HeartBeat', 0.8), 25, 180), 0.45, 0.1); return mix((a, 1, 0))
def alarm():
    t = T(1.8); d = sum(np.sin(2 * np.pi * f * t + 2 * np.sin(2 * np.pi * f * 0.5 * t)) for f in (73.4, 77.8, 110.6)) * np.minimum(1, t / 0.02) * np.exp(-t / 0.55); return mix((kit('bass-sub-drop-short', 0.9), 1, 0), (band(d, 60, 900), 0.22, 0), (cut(kit('cinematic-drum-big', 1.1), 1.4, 0.8), 0.7, 0))
# --- loops. Each file holds the loop plus 0.2 s either side, so the join cannot click whatever the mp3 encoder adds.
PAD = 0.2
def wrap(f, s):  # makes a sound that joins its own beginning: crossfades the extra end into the start
    x = 3.0; a = f(s + x); n, m = int(s * R), int(x * R); k = np.linspace(0, np.pi / 2, m); o = a[..., :n].copy(); o[..., :m] = o[..., :m] * np.sin(k) + a[..., n:n + m] * np.cos(k); return around(o)
def around(o): p = int(PAD * R); return np.concatenate([o[..., -p:], o, o[..., :p]], axis=-1)
def slow(s, lo, hi, step): k = int(s / step) + 4; v = rng.uniform(lo, hi, k); x = T(s) / step; i = x.astype(int); u = x - i; u = u * u * (3 - 2 * u); return v[i] * (1 - u) + v[i + 1] * u
def wind(s):
    o = []; g = slow(s, 0.25, 1, 2.7) * slow(s, 0.7, 1, 0.6)
    for _ in range(2): o.append(band(noise(s), 70, 190) * 1.5 * g + band(noise(s), 180, 520) * 1.5 * g ** 1.6 * slow(s, 0.6, 1, 1.1) + band(noise(s), 900, 3800) * 0.28 * g ** 2.4)
    return np.array(o)
def storm(s):
    g = slow(s, 0.45, 1, 1.5) * slow(s, 0.75, 1, 0.35); whine = np.zeros(int(s * R)); ph = 2 * np.pi * np.cumsum(slow(s, 380, 620, 1.9)) / R; whine = band(noise(s), 0, 14) * np.sin(ph) * 9 * g ** 3
    return np.array([band(noise(s), 50, 300) * 2.2 * g + band(noise(s), 600, 2400) * 1.1 * g ** 1.5 + band(noise(s), 3000, 9000) * 0.7 * g ** 2 + whine * k for k in (0.5, 0.4)])
def fire(s):
    a = band(noise(s), 40, 280) * 1.5 * slow(s, 0.5, 1, 0.18) + band(noise(s), 500, 2600) * 0.13 * slow(s, 0.3, 1, 0.3); p = np.zeros(len(a) + 4000); c = kit('impact-light-hard', 1.3)
    for _ in range(int(s * 16)): m = int(j(60, 1100)); q = (rng.standard_normal(m) if rng.random() < 0.7 else np.resize(c, m)) * np.exp(-np.arange(m) / (m * 0.16)) * min(1.6, rng.pareto(1.7) * 0.25); k = int(j(0, len(a))); p[k:k + m] += q
    return a + band(p, 700, 7500)[:len(a)] * 0.9
def far(a, s=1.6, hi=1500, dry=0.5, wet=0.6): n = noise(s); t = np.arange(len(n)) / R; ir = band(n, 150, 2200) * np.exp(-t / 0.4); L = len(a) + len(ir); w = np.fft.irfft(np.fft.rfft(a, L) * np.fft.rfft(ir, L), L); return cut(band(mix((a, dry, 0), (w / abs(w).max(), wet, 0.03)), 180, hi), L / R, 0.4)
def dog(i): return far(mix(*[(gs('Dog Bark', j(0.82, 0.95)), j(0.7, 1), t) for t in np.cumsum([0, *rng.uniform(0.32, 0.75, 2 + i)])]), 1.6, 2200, 0.9, 0.16)
def bird(i): return far(mix(*[(gs('Bird2(L)', j(0.8, 1.1)), j(0.5, 1), t) for t in np.cumsum([0, *rng.uniform(0.5, 1.1, 2 + i)])]), 1.0, 6000, 0.9, 0.12)
def heli(): t = T(14); a = np.resize(gs('Heli', 0.9), len(t)); e = np.exp(-((t - 7) / 3.2) ** 2); return cut(band(a, 40, 900) * e, 14, 1)
def volley(i): return far(mix(*[(gun(True, True), j(0.5, 1), t) for t in np.cumsum([0, *rng.uniform(0.11, 0.5, 3 + 2 * i)])]), 2.2, 800)

# --- music: three parts written on one clock, played by sampled instruments, faded against each other by the game
BPM, BARS = 72, 16; BAR = 4 * 60 / BPM; LEN = BARS * BAR
def midi(tracks):  # tracks: (channel, bank, program, volume, pan, [(beat, length, note, velocity)])
    def vl(n):
        o = [n & 127]
        while n > 127: n >>= 7; o.append(n & 127 | 128)
        return bytes(reversed(o))
    out = b'MThd' + struct.pack('>IHHH', 6, 1, len(tracks) + 1, 480); tr = lambda b: b'MTrk' + struct.pack('>I', len(b)) + b; out += tr(b'\0\xff\x51\x03' + struct.pack('>I', round(6e7 / BPM))[1:] + b'\0\xff\x2f\0')
    for c, bk, pr, vol, pan, notes in tracks:
        ev = [(0, bytes([0xB0 | c, 0, bk])), (0, bytes([0xC0 | c, pr])), (0, bytes([0xB0 | c, 7, vol])), (0, bytes([0xB0 | c, 10, pan])), (0, bytes([0xB0 | c, 91, 90]))]
        for rep in range(3):
            for b, l, n, v in notes: s = (b + rep * BARS * 4) * 480 + 10; ev += [(int(s), bytes([0x90 | c, n, v])), (int(s + l * 480), bytes([0x80 | c, n, 0]))]
        ev.sort(key=lambda e: (e[0], e[1][0] & 0xF0 == 0x90)); d, last = b'', 0
        for at, m in ev: d += vl(at - last) + m; last = at
        out += tr(d + b'\0\xff\x2f\0')
    return out
def band_(tracks, gain):
    with tempfile.TemporaryDirectory() as d:
        open(d + '/a.mid', 'wb').write(midi(tracks)); subprocess.run(['fluidsynth', '-ni', '-q', '-r', str(R), '-g', str(gain), '-o', 'synth.reverb.room-size=0.8', '-o', 'synth.reverb.level=0.7', '-o', 'synth.reverb.damp=0.35', '-T', 'raw', '-O', 'float', '-F', d + '/a.raw', GM, d + '/a.mid'], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        a = np.fromfile(d + '/a.raw', 'f4').reshape(-1, 2).T.astype(float); n = int(LEN * R); return around(a[:, n:2 * n])
def calm():  # oud-like guitar, hammered dulcimer, a breathy flute, over a bowed bass. D, E flat, F sharp, G, A, B flat, C
    h = lambda b: b + j(-0.03, 0.05); gt = []
    for at, ns in [(0, '50 57 62 63'), (6, '66 63 62'), (16, '62 63 66 67 66'), (22, '63 62 57'), (32, '69 67 66 63'), (37, '62 60 62'), (48, '58 57 55 57'), (54, '51 50')]:
        for k, n in enumerate(map(int, ns.split())): gt.append((h(at + k * [0.5, 0.75][at % 4 == 0]), 2.5, n, int(j(52, 78))))
    dl = [(h(b), 2, n, int(j(30, 48))) for b, n in [(11, 74), (11.5, 75), (12, 74), (27, 69), (27.25, 70), (27.5, 69), (28.5, 66), (43, 74), (43.33, 72), (43.66, 70), (44, 69), (59, 63), (59.5, 62)]]
    fl = [(18, 3.5, 69, 50), (21.5, 0.5, 70, 44), (22, 5, 69, 48), (40, 2.5, 74, 50), (42.5, 0.5, 72, 42), (43, 1, 70, 44), (44, 5, 69, 48)]
    dr = [(b, 16.2, n, v) for b in range(0, 64, 16) for n, v in ((26, 62), (38, 50))] + [(32, 16, 45, 40), (48, 8, 43, 40), (56, 8, 45, 40)]
    return band_([(0, 0, 24, 100, 50, gt), (1, 0, 15, 80, 88, dl), (2, 0, 77, 78, 74, fl), (3, 0, 43, 100, 64, dr), (4, 0, 49, 62, 64, [(b, 16.5, n, 38) for b in (0, 32) for n in (50, 57)] + [(16, 16.5, 51, 34), (48, 16.5, 50, 36)])], 0.7)
def danger():  # taiko, timpani and low strings, twice as fast on the same clock
    tk, tm, vc, st = [], [], [], []
    for bar in range(BARS):
        for k, v in [(0, 118), (0.75, 74), (1.5, 96), (2, 60), (2.5, 104), (3.25, 70), (3.5, 86)]: tk.append((bar * 4 + k + j(0, 0.012), 0.5, 45 if v > 100 else 50, int(v + j(-6, 4))))
        if bar % 4 == 3: tk += [(bar * 4 + 3 + k / 6, 0.3, 52, 70 + 8 * k) for k in range(6)]
        root = [38, 38, 39, 38, 38, 38, 36, 37][bar % 8]; vc += [(bar * 4 + k / 2, 0.36, root + (12 if k in (3, 6) else 0), 96 if k % 4 == 0 else 70) for k in range(8)]
        tm.append((bar * 4, 2, root, 92)); 
        if bar % 2: tm.append((bar * 4 + 3.5, 0.5, root, 70))
        if bar % 4 == 0: st += [(bar * 4, 15.8, n, 58) for n in [(50, 51), (50, 56), (51, 57), (49, 50)][bar // 4]]
    return band_([(0, 0, 116, 120, 64, tk), (1, 0, 47, 100, 58, tm), (2, 0, 42, 100, 46, vc), (3, 0, 43, 105, 72, vc), (4, 0, 44, 74, 80, st)], 0.55)
def warm():  # piano, cello and strings for the quiet scenes
    ch = [(50, 57, 62, 65), (46, 53, 62, 65), (43, 55, 58, 62), (45, 52, 61, 64)] * 4; pn, sr = [], []
    for b, c in enumerate(ch): sr += [(b * 4, 4.3, n, 44) for n in c]; pn += [(b * 4 + k * 0.5 + j(0, 0.02), 3.5 - k * 0.3, n + 12, int(j(36, 52))) for k, n in enumerate([c[0], c[1], c[2], c[3], c[2], c[1]]) if (b + k) % 5 != 4]
    ce = [(8, 3, 62, 62), (11, 1, 64, 56), (12, 4, 65, 62), (16, 3, 65, 60), (19, 1, 62, 54), (20, 4, 58, 60), (24, 2, 57, 58), (26, 2, 58, 56), (28, 4, 57, 62), (40, 3, 69, 62), (43, 1, 67, 56), (44, 4, 65, 62), (48, 2, 62, 58), (50, 2, 65, 58), (52, 4, 62, 62), (56, 4, 64, 58), (60, 3.6, 61, 56)]
    return band_([(0, 0, 0, 92, 60, pn), (1, 0, 49, 76, 64, sr), (2, 0, 42, 92, 80, ce)], 0.7)

os.makedirs(OUT, exist_ok=True); GSB = bank(GS)
many('shot', 3, lambda i: gun(False, False), kb=128); many('shot-far', 2, lambda i: gun(False, True)); many('ak', 3, lambda i: gun(True, False), kb=128); many('ak-far', 2, lambda i: gun(True, True))
many('crack', 3, crack); many('dirt', 3, dirt); many('metal', 3, metal); many('body', 2, flesh); one('dry', lambda: mix((kit('mechanical-switch-light', 0.8), 1, 0), (kit('mechanical-latch-light', 1.3), 0.4, 0.01))); one('reload', reload_)
many('sand', 6, sand); many('floor', 5, floor); many('swing', 3, lambda i: kit(['whoosh-fast-medium', 'whoosh-fast-hard', 'whoosh-fast-soft'][i], 0.9)); many('punch', 3, punch); many('block', 2, lambda i: mix((kit('impact-medium-soft', j(0.9, 1.1)), 1, 0), (kit('foley-fabric-touch', 1.1), 0.5, 0)))
many('thud', 2, fall); one('beat', heart); one('tick', lambda: kit('click-tap-soft')); one('ui', lambda: kit('click-hover-soft')); one('choose', lambda: mix((cut(kit('boom-hit-soft', 1.1), 0.9, 0.5), 1, 0), (kit('click-tap-firm', 0.8), 0.3, 0))); one('clue', lambda: mix((kit('foley-paper-touch'), 0.8, 0), (kit('foley-paper-slide'), 0.5, 0.2), (kit('tone-ding-low'), 0.3, 0.28)))
one('alert', alarm); one('radio', squelch); one('door', lambda: mix((kit('mechanical-latch-heavy', 0.8), 0.7, 0), (cut(gs('doorcreak'), 1.1, 0.3), 0.4, 0.15), (cut(kit('impact-deep-firm', 1.3), 0.6, 0.3), 0.6, 1.15))); one('crash', lambda: cut(mix((kit('cinematic-slam-big', 1.2), 1, 0), (kit('impact-heavy-hard'), 0.7, 0), (kit('foley-wood-slide', 0.8), 0.5, 0.08), (kit('foley-glass-touch', 1.2), 0.4, 0.12), (kit('foley-glass-touch', 0.9), 0.3, 0.3), (kit('impact-light-firm', 0.8), 0.4, 0.42)), 1.9, 0.6))
one('boom', boom, kb=128); one('title', lambda: cut(mix((kit('cinematic-drum-massive', 0.9), 1, 0), (kit('boom-drop-medium', 0.9), 0.6, 0)), 3.6, 1.2))
many('dog', 2, dog); many('bird', 2, bird); one('heli', heli, kb=64); many('volley', 2, volley, kb=64)
one('wind', lambda: wrap(wind, 24), kb=80); one('storm', lambda: wrap(storm, 16), kb=96); one('fire', lambda: wrap(fire, 12), kb=80)
one('music-calm', calm, kb=112); one('music-danger', danger, kb=112); one('music-warm', warm, kb=112)
