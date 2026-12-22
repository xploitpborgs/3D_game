"""Speaks every line of Ghost Company with Kokoro, an open speech model whose voices belong to no real person in the game.

  python tools/assets/voices.py LINES.json KOKORO.onnx VOICES_FOLDER ghost/assets/voices [--try | --add | WHO,WHO]

LINES.json comes from tools/assets/phonemes.mjs. Kokoro-82M is Apache 2.0 (npm: kokoro-q8-shards for the model, kokoro-js for
the voices). Needs onnxruntime, numpy, faster-whisper and ffmpeg. Each character is a mix of voices set in cast.json.
Every line is listened to by a speech recogniser (WHISPER=folder of a model); a line it cannot make out is spoken again
in another way, and the best try is kept. Each character becomes one mp3, and voices.json says where each line is in it.
"""
import difflib, json, os, re, subprocess, sys
import numpy as np, onnxruntime as ort
from kokoro_onnx.tokenizer import Tokenizer
SRC, MODEL, VO, OUT = sys.argv[1:5]; PICK = sys.argv[5] if len(sys.argv) > 5 else ''; R = 24000
lines = [l for l in json.load(open(SRC)) if l['text'] != 'Aah!']; book = json.load(open(f'{OUT}/cast.json')); cast = book['cast']; tok = Tokenizer(); o = ort.SessionOptions(); o.intra_op_num_threads = int(os.environ.get('THREADS', '2')); net = ort.InferenceSession(MODEL, o); names = [i.name for i in net.get_inputs()]
voice = lambda n: np.fromfile(f'{VO}/{n}.bin', 'f4').reshape(510, 256)
FEEL = {'angry': 1.05, 'rage': 1.1, 'afraid': 1.1, 'worried': 1.04, 'shocked': 1.05, 'sad': 0.92, 'tired': 0.9, 'hurt': 0.94, 'pain': 0.95, 'grim': 0.96, 'cold': 0.96, 'warm': 0.97, 'sly': 0.97, 'smirk': 0.98}
LOUD = {'angry': 1.15, 'rage': 1.3, 'afraid': 1.1, 'sad': 0.88, 'tired': 0.88, 'warm': 0.93, 'cold': 0.95}
def speak(l, slow=1.0, tweak=None):
    c = cast[l['voice']]; mix = tweak or c['mix']; ids = tok.tokenize(l['ph'])[:508]; v = sum(voice(n)[max(0, len(ids) - 1)] * w for n, w in mix.items()) / sum(mix.values())
    up = 2 ** (c['pitch'] / 12); sp = c['speed'] * FEEL.get(l.get('mood'), 1) * slow / up  # deeper means played slower, so speak faster first
    a = net.run(None, {names[0]: np.array([[0, *ids, 0]], dtype=np.int64), 'style': v[None].astype('f4'), 'speed': np.array([sp], 'f4')})[0].ravel().astype(float)
    a = np.interp(np.arange(0, len(a) - 1, up), np.arange(len(a)), a); e = np.sqrt(np.convolve(a * a, np.ones(480) / 480, 'same')); on = np.flatnonzero(e > e.max() * 0.018); a = a[max(0, on[0] - 1200):on[-1] + 3600]
    n = 200; a[:n] *= np.linspace(0, 1, n); a[-1800:] *= np.linspace(1, 0, 1800); body = np.sqrt(np.mean(a[np.abs(a) > np.abs(a).max() * 0.05] ** 2)); a = a / body * 0.13 * LOUD.get(l.get('mood'), 1); m = np.abs(a).max(); return np.tanh(a / 0.95) * 0.95 if m > 0.9 else a
from faster_whisper import WhisperModel
ear = WhisperModel(os.environ['WHISPER'], device='cpu', compute_type='int8', cpu_threads=int(os.environ.get('THREADS', '2')))
NUM = {'2': 'two', '3': 'three', '4': 'four', '5': 'five', '9': 'nine', '14': 'fourteen', '15': 'fifteen', '20': 'twenty', '25': 'twenty five', '40': 'forty', '200': 'two hundred', '300': 'three hundred', '719': 'seven one nine', '40000': 'forty thousand', '200000': 'two hundred thousand'}
def bare(t): t = re.sub(r'(\d),(\d)', r'\1\2', t.lower()).replace("’", "'").replace('$', ''); t = re.sub(r'\d+', lambda m: NUM.get(m[0], m[0]), t); return re.sub(r"[^a-z ]", '', t.replace('-', ' ').replace('...', ' ')).split()
HINT = 'Captain Eli Rusk, Colonel Whitaker, Nadia Karim, Rahim, Farzana, Haji Qasem, Zalmay, Mirwais, Idris, Yusuf, Ortega, Dale Voss, Kamrani, Cole, Halvorsen Logistics, R.W.'
def heard(l, a):
    b = np.interp(np.arange(0, len(a) - 1, 1.5), np.arange(len(a)), a).astype('f4'); t = ' '.join(s.text for s in ear.transcribe(np.pad(b, (4000, 8000)), language='en', beam_size=3, initial_prompt=HINT, condition_on_previous_text=False)[0]).strip(); return difflib.SequenceMatcher(None, ' '.join(bare(l['words'])), ' '.join(bare(t))).ratio(), t
name = lambda l: l.get('file') or l['voice'].lower().replace(' ', '-')
if PICK == '--try':
    seen, keep = set(), []
    for l in lines:
        if l['voice'] not in seen and 40 < len(l['text']) < 130: seen.add(l['voice']); keep.append(l)
    lines = keep
elif PICK == '--add':  # only what has no voice yet; FILES=a,b limits it to some characters
    have = json.load(open(f'{OUT}/voices.json'))['lines']; only = os.environ.get('FILES'); lines = [l for l in lines if l['key'] not in have and (not only or name(l) in only.split(','))]
elif PICK: lines = [l for l in lines if l['voice'] in PICK.split(',')]
index, who = {}, {}; report = []
for l in lines:
    best = None; mix = cast[l['voice']]['mix']; top = max(mix, key=mix.get)
    for slow, tw in [(1, None), (0.92, None), (1.08, None), (0.86, None), (0.95, {top: 1})]:
        a = speak(l, slow, tw); s, t = heard(l, a)
        if best is None or s > best[0] + 0.01: best = (s, t, a, slow, bool(tw))
        if s >= 0.93: break
    s, t, a, slow, tw = best; report.append([round(s, 2), l['who'], l['voice'], l['text'], t, round(len(a) / R, 2), slow, tw])
    mp3 = subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(R), '-ac', '1', '-i', '-', '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', '64k', '-write_id3v2', '0', '-id3v2_version', '0', '-f', 'mp3', '-'], input=a.astype('f4').tobytes(), capture_output=True, check=True).stdout
    f = name(l); b = who.setdefault(f, bytearray(open(f'{OUT}/{f}.mp3', 'rb').read() if PICK == '--add' and os.path.exists(f'{OUT}/{f}.mp3') else b'')); index[l['key']] = [f, len(b), len(mp3)]; b += mp3
    print(f"{s:.2f} {l['voice']}: {t}", flush=True)
for f, b in who.items(): open(f'{OUT}/{f}.mp3', 'wb').write(b)
p = f'{OUT}/voices.json'; old = json.load(open(p))['lines'] if os.path.exists(p) and PICK else {}; old = {k: v for k, v in old.items() if PICK == '--add' or isinstance(v, str) or v[0] not in who}; json.dump({'lines': {**old, **index}}, open(p, 'w'), separators=(',', ':')); json.dump(report, open(os.environ.get('REPORT', f'{OUT}/report.json'), 'w'), indent=0, ensure_ascii=False)
