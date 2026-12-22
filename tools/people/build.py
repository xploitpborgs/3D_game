"""Builds the cast of Ghost Company from MakeHuman's CC0 body, plus clothing and kit modelled here with Blender.

  python build.py <mpfb2 checkout> <makehuman-data npm package> <output dir>

Needs `pip install bpy numpy pillow`. Only used to regenerate ghost/src/assets/people.bin and its textures.
"""
import bpy, bmesh, gzip, json, math, os, struct, sys
import numpy as np
from mathutils import Vector, noise
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree
from PIL import Image, ImageDraw, ImageFilter

MPFB, MHD, OUT = sys.argv[1:4]
ONLY = sys.argv[4].split(',') if len(sys.argv) > 4 else None
D = os.path.join(MPFB, 'src/mpfb/data'); A = os.path.join(MHD, 'public/data')

# ------------------------------------------------------------------ source data
V0, UV, F, FT = [], [], [], []
for l in open(os.path.join(D, '3dobjs/base.obj')):
    p = l.split()
    if not p: continue
    if p[0] == 'v': V0.append([float(x) for x in p[1:4]])
    elif p[0] == 'vt': UV.append([float(x) for x in p[1:3]])
    elif p[0] == 'f':
        q = [x.split('/') for x in p[1:]]; F.append([int(x[0]) - 1 for x in q]); FT.append([int(x[1]) - 1 for x in q])
V0 = np.array(V0); UV = np.array(UV)
GROUP = {k: v for k, v in json.load(open(os.path.join(D, 'mesh_metadata/basemesh_vertex_groups.json'))).items()}
def verts(name): return np.concatenate([np.arange(a, b + 1) for a, b in GROUP[name]])
RIG = json.load(open(os.path.join(D, 'rigs/standard/rig.game_engine.json'))); RIG = RIG.get('bones', RIG)
BONES = []
def order(n):
    if n in BONES: return
    if RIG[n]['parent']: order(RIG[n]['parent'])
    BONES.append(n)
for n in RIG: order(n)
W = np.zeros((len(V0), len(BONES)))
for b, l in json.load(open(os.path.join(D, 'rigs/standard/weights.game_engine.json')))['weights'].items():
    for i, w in l: W[i, BONES.index(b)] = w
W /= np.maximum(W.sum(1, keepdims=True), 1e-9)

ARMW = W[:, [i for i, b in enumerate(BONES) if any(q in b for q in ('lowerarm', 'hand', 'index', 'middle', 'ring', 'pinky', 'thumb'))]].sum(1)
_t = {}
def target(name):
    if name not in _t:
        d = np.zeros_like(V0)
        for l in gzip.open(os.path.join(D, 'targets', name + '.target.gz'), 'rt'):
            p = l.split()
            if len(p) == 4 and p[0] != '#': d[int(p[0])] = [float(x) for x in p[1:]]
        _t[name] = d
    return _t[name]

def lips():
    d = sum(np.linalg.norm(target(f'mouth/mouth-{q}-volume-incr'), axis=1) for q in ('lowerlip', 'upperlip')); b = verts('body'); return b[d[b] > d[b].max() * .3]

def morph(c, extra=()):
    s = c.get('sex', 'male'); v = V0.copy(); age = c.get('age', 0.0)  # 0 young .. 1 old
    asian = c.get('asian', 0.25); ages = [('young', 1 - age), ('old', age)]
    ms = c.get('muscle', 0.5); ws = c.get('weight', 0.5)
    mm = [('averagemuscle', 1 - abs(ms - .5) * 2), ('maxmuscle' if ms > .5 else 'minmuscle', abs(ms - .5) * 2)]
    ww = [('averageweight', 1 - abs(ws - .5) * 2), ('maxweight' if ws > .5 else 'minweight', abs(ws - .5) * 2)]
    for a, ka in ages:
        if ka <= 0: continue
        v += target(f'macrodetails/caucasian-{s}-{a}') * ka * (1 - asian) + target(f'macrodetails/asian-{s}-{a}') * ka * asian
        for m, km in mm:
            for w, kw in ww:
                k = ka * km * kw
                if k <= 0: continue
                v += target(f'macrodetails/universal-{s}-{a}-{m}-{w}') * k
                h = c.get('height', 0.0)
                if h: v += target(f"macrodetails/height/{s}-{a}-{m}-{w}-{'max' if h > 0 else 'min'}height") * k * abs(h)
                v += target(f'macrodetails/proportions/{s}-{a}-{m}-{w}-idealproportions') * k * c.get('ideal', 0.15)
    big = .75 if s == 'female' else .5  # a little more eye than life, so that a look reads across a room
    for n, k in [('*eyes/?-eye-scale-incr', big), ('*eyes/?-eye-height2-incr', big * .6)] + list(c.get('face', {}).items()) + list(extra):
        if n.startswith('*'): v += (target(n[1:].replace('?', 'l')) + target(n[1:].replace('?', 'r'))) * k
        else: v += target(n) * k
    return v * 0.1

def expression(n): return [(f'expression/units/caucasian/{x}', k) for x, k in n]
LIPS = lips()
BOTH = lambda n, k: [(n.replace('?', 'left'), k), (n.replace('?', 'right'), k)]
# Everything a face can do. The game mixes these (ghost/src/people/face.js).
SHAPES = {k: expression(v) for k, v in {
    'talk': [('mouth-open', .75), ('mouth-parling', .35)], 'blink': BOTH('eye-?-closure', 1), 'down': BOTH('eyebrows-?-down', 1.15) + [('nose-compression', .3)], 'inner': BOTH('eyebrows-?-inner-up', 1.2), 'up': BOTH('eyebrows-?-up', 1.1),
    'wide': BOTH('eye-?-opened-up', 1), 'slit': BOTH('eye-?-slit', 1), 'smile': [('mouth-corner-puller', 1)], 'frown': [('mouth-depression', 1)], 'press': [('mouth-compression', 1)],
    'snarl': [('mouth-upward-retraction', .6)] + BOTH('nose-?-elevation', .8), 'ooh': [('mouth-protusion', .6), ('mouth-pursing', .5)], 'ee': [('mouth-retraction', .7), ('mouth-part-later', .4)] }.items()}

# ------------------------------------------------------------------ Blender helpers
def mesh_obj(v, f, name='m'):
    m = bpy.data.meshes.new(name); m.from_pydata([tuple(x) for x in v], [], [tuple(x) for x in f]); m.update()
    o = bpy.data.objects.new(name, m); bpy.context.scene.collection.objects.link(o); return o
def apply(o, kind, **kw):
    m = o.modifiers.new('m', kind)
    for k, x in kw.items(): setattr(m, k, x)
    dg = bpy.context.evaluated_depsgraph_get(); n = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data = n; return o
def arrays(o):
    m = o.data; v = np.array([x.co for x in m.vertices]).reshape(-1, 3); f = [list(p.vertices) for p in m.polygons]; bpy.data.objects.remove(o); return v, f
def normals(v, f):
    n = np.zeros_like(v)
    for p in f:
        a = v[p]; c = np.zeros(3)
        for i in range(1, len(p) - 1): c += np.cross(a[i] - a[0], a[i + 1] - a[0])
        n[p] += c
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
def region(ids, extra_faces=None):
    """Faces whose vertices are all in `ids`, re-indexed. Returns (source ids, faces, source face numbers)."""
    s = np.zeros(len(V0), bool); s[ids] = True; keep = [i for i, p in enumerate(F) if s[p].all()]
    used = sorted({x for i in keep for x in F[i]}); m = {x: i for i, x in enumerate(used)}
    return np.array(used, int), [[m[x] for x in F[i]] for i in keep], keep
def smooth(v, f, it=4, k=.5):
    nb = [set() for _ in v]
    for p in f:
        for i in range(len(p)): nb[p[i]].add(p[i - 1]); nb[p[i - 1]].add(p[i])
    nb = [list(x) for x in nb]; v = v.copy()
    for _ in range(it): v = v + k * (np.array([v[n].mean(0) if n else v[i] for i, n in enumerate(nb)]) - v)
    return v
def remesh(parts, voxel=.014, smooth_it=8, tris=5200):
    """Fuse closed-or-open shells into one skin of cloth."""
    allv, allf, o0 = [], [], 0
    for v, f in parts: allv.append(v); allf += [[x + o0 for x in p] for p in f]; o0 += len(v)
    o = mesh_obj(np.concatenate(allv), allf)
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary], sides=0); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free()
    apply(o, 'REMESH', mode='VOXEL', voxel_size=voxel, use_smooth_shade=True); apply(o, 'SMOOTH', factor=.5, iterations=smooth_it)
    n = sum(len(p.vertices) - 2 for p in o.data.polygons)
    if n > tris: apply(o, 'DECIMATE', ratio=tris / n)
    return arrays(o)
def skin_to(v, src_v, src_w, k=6):
    t = KDTree(len(src_v)); [t.insert(x, i) for i, x in enumerate(src_v)]; t.balance(); out = np.zeros((len(v), src_w.shape[1]))
    for i, p in enumerate(v):
        for _, j, d in t.find_n(p, k): out[i] += src_w[j] / (d + .004) ** 2
    return out / out.sum(1, keepdims=True)
def bevel_box(c, size, rot=(0, 0, 0), bev=.008, seg=2):
    bpy.ops.mesh.primitive_cube_add(size=1); o = bpy.context.object; o.data.transform(__import__('mathutils').Matrix.Diagonal((*size, 1))); apply(o, 'BEVEL', width=bev, segments=seg)
    from mathutils import Euler, Matrix; o.data.transform(Matrix.Translation(c) @ Euler(rot, 'XYZ').to_matrix().to_4x4()); return arrays(o)
def tube(path, r, n=8, flat=1.0, up=(0, 1, 0)):
    path = np.array(path); v, f = [], []; m = len(path)
    for i in range(m):
        t = path[(i + 1) % m] - path[i - 1]; t /= np.linalg.norm(t) + 1e-9; s = np.cross(t, up); s /= np.linalg.norm(s) + 1e-9; u = np.cross(s, t)
        for k in range(n): a = 2 * math.pi * k / n; v.append(path[i] + s * math.cos(a) * r * flat + u * math.sin(a) * r)
    for i in range(m):
        for k in range(n): f.append([i * n + k, i * n + (k + 1) % n, ((i + 1) % m) * n + (k + 1) % n, ((i + 1) % m) * n + k])
    return np.array(v), f
def merge(*ps):
    v, f, c, o = [], [], [], 0
    for p, col in ps: v.append(p[0]); f += [[x + o for x in q] for q in p[1]]; c += [col] * len(p[0]); o += len(p[0])
    return np.concatenate(v), f, np.array(c, float)
def fold(v, amp, sx, sy, seed): return np.array([noise.noise(Vector((p[0] * sx + seed, p[1] * sy, p[2] * sx))) for p in v])[:, None] * amp
HEX = lambda h: [((h >> s) & 255) / 255 for s in (16, 8, 0)]

# ------------------------------------------------------------------ one person
class Person:
    def __init__(s, c):
        s.c = c; s.v = morph(c); s.y0 = s.v[verts('body')][:, 1].min(); s.v[:, 1] -= s.y0; s.v[:, 1] += c.get('sole', .012)
        s.face = {k: s.v + sum(target(n) * q for n, q in x) * .1 for k, x in SHAPES.items()}
        s.j = {b: s.v[verts(RIG[b]['head']['cube_name'])].mean(0) for b in BONES}
        s.H = s.v[verts('body')][:, 1].max(); s.parts = []; s.cover = np.zeros(len(V0), bool)
    def y(s, bone): return s.j[bone][1]
    def add(s, name, mat, v, f, w, uv=None, col=None, face=None, tag=''):
        s.parts.append(dict(name=name, mat=mat, v=np.asarray(v, float), f=f, w=w, uv=uv, col=col, face=face, tag=tag))
    def proxy(s, rel, name, mat, tag='', grow=0.0, filt=None, face=False):
        d = json.load(open(os.path.join(A, rel))); ref = np.array(d['ref_vIdxs']); w = np.array(d['weights']); off = np.array(d['offsets']) * .1
        at = lambda vv: (vv[ref] * w[:, :, None]).sum(1) + off
        v = at(s.v); ww = np.clip((W[ref] * w[:, :, None]).sum(1), 0, None); ww /= np.maximum(ww.sum(1, keepdims=True), 1e-9)
        fs, ft, i, a = [], [], 0, d['faces']; uvs = np.array(d['uvs'][0]).reshape(-1, 2)
        while i < len(a):  # three.js JSON v3 packed faces
            t = a[i]; i += 1; n = 4 if t & 1 else 3; p = a[i:i + n]; i += n
            if t & 2: i += 1
            if t & 4: i += 1
            q = a[i:i + n] if t & 8 else None; i += n if t & 8 else 0
            if t & 16: i += 1
            if t & 32: i += n
            if t & 64: i += 1
            if t & 128: i += n
            fs.append(p); ft.append(q)
        if filt: k = [i for i, p in enumerate(fs) if filt(v[p].mean(0))]; fs = [fs[i] for i in k]; ft = [ft[i] for i in k]
        if grow: v = v + normals(v, fs) * grow
        key, nv, nf = {}, [], []  # split where the texture seams
        for p, q in zip(fs, ft):
            r = []
            for x, y in zip(p, q):
                if (x, y) not in key: key[(x, y)] = len(nv); nv.append((x, y))
                r.append(key[(x, y)])
            nf.append(r)
        ix = np.array([x for x, _ in nv]); iu = np.array([y for _, y in nv]); u = uvs[iu]
        nn = normals(v, fs)[ix]
        s.add(name, mat, v[ix], nf, ww[ix], uv=u, tag=tag, face={k: at(x)[ix] for k, x in s.face.items()} if face else None); s.parts[-1]['n'] = nn; return v, fs, ww

    # ---- body: only what the clothes leave showing is kept
    def skin(s, low_sleeve, neck, tee=None):
        body = verts('body'); y = s.v[:, 1]; keep = np.zeros(len(V0), bool); jl, jr = s.j['hand_l'], s.j['hand_r']; el, er = s.j['lowerarm_l'], s.j['lowerarm_r']
        for i in body:
            p = s.v[i]
            if (y[i] > neck and abs(p[0]) < .13) or (tee and y[i] > neck - .1 and abs(p[0]) < .075 and p[2] > s.j['neck_01'][2]): keep[i] = True
            for h, e in ((jl, el), (jr, er)):
                ax = (h - e) / np.linalg.norm(h - e)
                if np.dot(p - h, ax) > -low_sleeve and ARMW[i] > .5 and np.sign(p[0]) == np.sign(h[0]): keep[i] = True
        ids, f, src = region(np.where(keep)[0]); m = {x: i for i, x in enumerate(ids)}
        key, nv, nf = {}, [], []
        for n in src:
            r = []
            for a, b in zip(F[n], FT[n]):
                if (a, b) not in key: key[(a, b)] = len(nv); nv.append((a, b))
                r.append(key[(a, b)])
            nf.append(r)
        ix = np.array([a for a, _ in nv]); n0 = normals(s.v, [F[k] for k in src])[ix]
        s.add('skin', 'skin', s.v[ix], nf, W[ix], uv=UV[[b for _, b in nv]], face={k: x[ix] for k, x in s.face.items()}); s.parts[-1]['n'] = n0
        if s.c.get('gloves') or tee:
            col = np.ones((len(ix), 4)); u = (s.v[ix][:, 1] < s.y('neck_01') - .012) & (np.abs(s.v[ix][:, 0]) < .2) if tee else np.zeros(len(ix), bool); col[u, 3] = 0; col[u, :3] = HEX(tee or 0); s.parts[-1]['col'] = col
        if s.c.get('gloves'):
            g = np.array([W[i][[BONES.index(b) for b in BONES if any(q in b for q in ('hand', 'index', 'middle', 'ring', 'pinky', 'thumb'))]].sum() > .5 for i in ix]); col[:, 3] = np.where(g, 0, 1); col[g, :3] = HEX(0x4d4333); s.parts[-1]['col'] = col
    def eyes(s): s.proxy('proxies/eyes/Low-Poly/Low-Poly.json', 'eyes', 'eye'); s.teeth(); s.proxy('proxies/eyelashes/eyelashes02/eyelashes02.json', 'lashes', 'hair:lash', face=True); s.proxy(f"proxies/eyebrows/{s.c.get('brow', 'eyebrow002')}/{s.c.get('brow', 'eyebrow002')}.json", 'brows', 'hair:' + s.c.get('brow', 'eyebrow002'), face=True, grow=.0012)
    def teeth(s):
        ids, f, _ = region(np.concatenate([verts('helper-upper-teeth'), verts('helper-lower-teeth')])); w = np.zeros((len(ids), len(BONES))); w[:, BONES.index('head')] = 1; s.add('teeth', 'teeth', s.v[ids], f, w, face={k: x[ids] for k, x in s.face.items()})
    def hair(s, n, tag='hair'): s.proxy(f'proxies/hair/{n}/{n}.json', 'hair', f'hair:{n}', tag=tag)

    def beard(s, length=.018, colour=0x15110e, low=0.0):
        """A shell over jaw and chin, long at the chin and thin at the cheeks. The shader breaks its edge into hair."""
        lips = s.j['head']; LV = s.v[LIPS]; mouth = LV.mean(0); mouth[2] = LV[:, 2].max(); LIPW = np.abs(LV[:, 0]).max() + .004; LIPH = (LV[:, 1].max() - LV[:, 1].min()) / 2 + .003; ids = []; ear = s.v[verts('body')]; jz = s.j['head'][2]
        for i in verts('body'):
            p = s.v[i] - mouth
            if W[i][BONES.index('head')] < .35: continue
            if p[2] < -.105 or p[1] > .034 or p[1] < -.085: continue
            up = -.012 + .046 * min(1, max(0, (-p[2] - .012) / .06)); inside = (p[0] / LIPW) ** 2 + (p[1] / LIPH) ** 2 < 1
            mous = .4 * LIPH < p[1] < LIPH + .012 and abs(p[0]) < LIPW + .006 and p[2] > -.03
            if (p[1] < up and not inside) or (mous and not inside): ids.append(i)
        ids, f, _ = region(np.array(ids)); v = s.v[ids]; n = normals(v, f); n[:, 1] -= .35; n /= np.linalg.norm(n, axis=1, keepdims=True)
        p = v - mouth; k = np.clip((-p[:, 1] + .012) / .05, .12, 1) * np.clip((p[:, 2] + .1) / .06, .15, 1); edge = np.zeros(len(v)); cnt = {}
        for q in f:
            for a in range(4): e = tuple(sorted((q[a], q[a - 1]))); cnt[e] = cnt.get(e, 0) + 1
        for (a, b), c in cnt.items():
            if c == 1: edge[a] = edge[b] = 1
        for _ in range(1):
            e2 = edge.copy()
            for q in f: m = edge[q].max() * .35; e2[q] = np.maximum(e2[q], m)
            edge = e2
        gv = lambda b: b[ids] + n * (.0014 + length * k * (1 - edge * .9))[:, None]
        col = np.ones((len(v), 4)); col[:, :3] = HEX(colour); col[:, 3] = (1 - edge * .6) * min(1.3, .45 + length * 60) / 1.3
        o = smooth(gv(s.v), f, 1, .4); s.add('beard', 'beard', o, f, W[ids], col=col, face={k: o + x[ids] - s.v[ids] for k, x in s.face.items()}, tag='beard'); s.parts[-1]['n'] = normals(o, f)

    # ---- cloth
    def cloth(s, name, parts, colour, voxel=.014, it=8, tris=5200, tag='', post=None, src=None):
        v, f = remesh(parts, voxel, it, tris)
        if post: v = post(v, f)
        ids = src if src is not None else np.concatenate([verts('helper-tights'), verts('body')]); w = skin_to(v, s.v[ids], W[ids]); col = np.ones((len(v), 4)); col[:, :3] = HEX(colour)
        s.add(name, 'cloth', v, f, w, col=col, tag=tag); return s.parts[-1]
    def shell(s, ids, grow, it=6):
        ids, f, _ = region(ids); v = smooth(s.v[ids], f, it, .5); g = grow(s.v[ids]) if callable(grow) else np.full(len(ids), grow); return v + normals(v, f) * g[:, None], f
    def kameez(s, colour, loose=.03, hem=None, sleeve=.02, tag=''):
        tg = verts('helper-tights'); hip = s.y('thigh_l'); knee = s.y('calf_l'); hem = hem if hem is not None else knee + .02; top = s.y('neck_01') + .012
        wrist = min(s.y('hand_l'), s.y('hand_r'))
        ids = [i for i in tg if (s.v[i][1] > hip - .02 and s.v[i][1] < top) or abs(s.v[i][0]) > .26]; ids = [i for i in ids if np.dot(s.v[i] - s.j['hand_l' if s.v[i][0] > 0 else 'hand_r'], s.j['hand_l' if s.v[i][0] > 0 else 'hand_r'] - s.j['lowerarm_l' if s.v[i][0] > 0 else 'lowerarm_r']) < -.0 or abs(s.v[i][0]) < .26]
        sx = abs(s.j['upperarm_l'][0]); wx = abs(s.j['hand_l'][0]); grow = lambda v: np.where(np.abs(v[:, 0]) > sx, .011 + loose * .62 * np.clip((np.abs(v[:, 0]) - sx) / (wx - sx), 0, 1) ** .7, np.minimum(loose, .009 + loose * .9 * np.clip((s.y('spine_03') + .06 - v[:, 1]) / .16, 0, 1))); a = s.shell(np.array(ids), grow)
        # skirt: ellipse rings from the waist, flaring to the hem
        b = s.v[verts('body')]; waist = s.y('spine_01') + .02; v, f = [], []; n = 36; ys = np.linspace(waist, hem, 16)
        for k, yy in enumerate(ys):
            q = b[(np.abs(b[:, 1] - max(yy, hip - .06)) < .03) & (np.abs(b[:, 0]) < .27)]; rx = np.abs(q[:, 0]).max() + loose + .055 * (k / 15); z0, z1 = q[:, 2].min(), q[:, 2].max(); rz = (z1 - z0) / 2 + loose + .05 * (k / 15); cz = (z0 + z1) / 2
            for i in range(n): t = 2 * math.pi * i / n; v.append([rx * math.copysign(abs(math.cos(t)) ** .85, math.cos(t)), yy, cz + rz * math.copysign(abs(math.sin(t)) ** .85, math.sin(t))])
        for k in range(15):
            for i in range(n): f.append([k * n + i, k * n + (i + 1) % n, (k + 1) * n + (i + 1) % n, (k + 1) * n + i])
        sk = (np.array(v), f)
        def post(v, f):
            nn = normals(v, f); d = np.clip((waist + .12 - v[:, 1]) / .3, 0, 1); d[np.abs(v[:, 0]) > .3] = 0
            ang = np.arctan2(v[:, 2], v[:, 0]); r = np.sin(ang * 11 + np.sin(v[:, 1] * 7) * .8 + s.c.get('seed', 0)) * .5 + np.sin(ang * 5 + 1.3 + s.c.get('seed', 0)) * .5
            v = v + nn * (r * .012 * d)[:, None]; arm = (np.abs(v[:, 0]) > .22)[:, None]; return v + nn * (fold(v, .011, 16, 30, s.c.get('seed', 0)) * arm + fold(v, .008, 9, 9, 3 + s.c.get('seed', 0)) * (1 - arm))
        p = s.cloth('kameez', [a, sk], colour, .0125, 5, 7200, tag, post); s.kv, s.kf = p['v'].copy(), p['f']
        nk = s.j['neck_01']; bb = s.v[verts('body')]; q = bb[np.abs(bb[:, 1] - nk[1] - .02) < .012]; q = q[np.abs(q[:, 0]) < .1]; rx = np.abs(q[:, 0]).max() + .009; z0, z1 = q[:, 2].min(), q[:, 2].max(); C = np.array(HEX(colour)); ps = []
        for h, g in ((-.016, .011), (-.006, .006)): ps.append((tube([[math.cos(t) * (rx + g), nk[1] + .012 + h - .016 * math.sin(t), (z0 + z1) / 2 + math.sin(t) * ((z1 - z0) / 2 + .009 + g)] for t in np.linspace(0, 2 * math.pi, 28, False)], .0085, 7, .62), list(C * .93)))
        s.gear('collar', ps); c = s.parts[-1]; c['mat'] = 'cloth'; w = np.zeros((len(c['v']), len(BONES))); w[:, BONES.index('spine_03')] = .6; w[:, BONES.index('neck_01')] = .4; c['w'] = w
        # below the waist the skirt swings between hips and thighs
        for i, q in enumerate(p['v']):
            if q[1] < hip + .02 and abs(q[0]) < .33:
                t = min(1, (hip + .02 - q[1]) / .2) * .78; side = .5 + max(-.5, min(.5, q[0] / .16)); w = np.zeros(len(BONES)); w[BONES.index('pelvis')] = 1 - t; w[BONES.index('thigh_l')] = t * side; w[BONES.index('thigh_r')] = t * (1 - side); p['w'][i] = w
        return p
    def trousers(s, colour, loose=.03, cuff=.065, tag=''):
        tg = verts('helper-tights'); ids = np.array([i for i in tg if cuff < s.v[i][1] < s.y('pelvis') + .06 and abs(s.v[i][0]) < .33]); knee = s.y('calf_l')
        grow = lambda v: loose * np.where(v[:, 1] < cuff + .06, .6, 1.0) * np.where(np.abs(v[:, 0]) < .05, .5, 1) * np.clip((knee + .2 - v[:, 1]) / .2, .28, 1)
        def post(v, f): nn = normals(v, f); k = np.clip((knee + .16 - v[:, 1]) / .16, .1, 1)[:, None]; return v + nn * (fold(v, .016, 9, 20, 5 + s.c.get('seed', 0)) + fold(v, .01, 20, 34, 2)) * k
        return s.cloth('trousers', [s.shell(ids, grow)], colour, .0135, 4, 3600, tag, post)
    def boots(s, colour, height=.2, sole=0x1b1713, tag='', grow=.011):
        b = verts('body'); out = []
        for sd in 'lr':
            ids = np.array([i for i in b if s.v[i][1] < max(height, .17) and (s.v[i][0] > 0) == (s.j['foot_' + sd][0] > 0)]); ids_, f, _ = region(ids); v = smooth(s.v[ids_], f, 3); out.append((v + normals(v, f) * np.where(v[:, 1] < .1, grow, grow * 1.25)[:, None], f))
        def post(v, f): v = v.copy(); lo = v[:, 1] < .02; v[lo, 1] = .002; return v
        p = s.cloth('boots', out, colour, .0095, 3, 2600, tag, post, src=b); p['mat'] = 'boot'; return p
    def torso(s, y0, y1, wide, grow, it=8):
        b = verts('helper-tights'); return s.shell(np.array([i for i in b if y0 < s.v[i][1] < y1 and abs(s.v[i][0]) < wide]), grow, it)
    def surface(s, v, f):
        t = BVHTree.FromPolygons([tuple(x) for x in v], f); 
        def hit(x, y, back=False):
            d = Vector((0, 0, 1 if back else -1)); r = t.ray_cast(Vector((x, y, -1 if back else 1)), d); return (np.array(r[0]), np.array(r[1])) if r[0] else (np.array([x, y, 0]), np.array([0, 0, -1 if back else 1]))
        return hit
    def rigid(s, bone, n): w = np.zeros((n, len(BONES))); w[:, BONES.index(bone)] = 1; return w
    def gear(s, name, pieces, bone=None, tag=''):
        v, f, c = merge(*pieces); w = s.rigid(bone, len(v)) if bone else skin_to(v, s.v[verts('helper-tights')], W[verts('helper-tights')], 10); s.add(name, 'gear', v, f, w, col=np.c_[c, np.ones(len(c))], tag=tag)

    def plate_carrier(s, colour=0x8f7d5a, tag='vest'):
        lo, hi = s.y('spine_01') + .055, s.y('clavicle_l') - .005; v, f = s.torso(lo, hi, .2, .026, 12); v, f = remesh([(v, f)], .014, 6, 2400); hit = s.surface(v, f); C = HEX(colour); D2 = [x * .86 for x in C]; K = HEX(0x24211d); ps = [((v, f), C)]
        def on(x, y, size, col, back=False, bev=.008, out=.0):
            p, n = hit(x, y, back); ry = math.atan2(n[0], n[2]) if not back else math.atan2(n[0], n[2]); ps.append((bevel_box(p + np.array([math.sin(ry), 0, math.cos(ry)]) * (size[2] / 2 - .008 + out), size, (0, ry * .8, 0), bev), col))
        ym = lo + .075
        for i in (-1, 0, 1): on(i * .078, ym, (.07, .135, .036), D2); on(i * .078, ym + .072, (.072, .028, .044), C); on(i * .078, ym + .02, (.03, .03, .05), K, bev=.004)
        on(0, hi - .11, (.2, .1, .02), C); on(.055, hi - .1, (.075, .045, .03), HEX(0x6d5f46)); on(-.05, hi - .1, (.07, .04, .026), HEX(0x3c4660), bev=.003)  # name tape and flag
        on(.115, hi - .15, (.05, .13, .045), HEX(0x2c2a26)); on(-.125, lo + .09, (.075, .1, .055), D2); on(.13, lo + .07, (.06, .09, .05), D2)
        on(0, hi - .2, (.24, .3, .05), C, True, .02); on(0, lo + .11, (.2, .12, .075), D2, True, .015); on(.0, lo + .12, (.05, .125, .085), C, True)
        ant = np.array([[.12, hi - .1 + t * .3, .13 - t * .22 + t * t * .1] for t in np.linspace(0, 1, 6)]); 
        s.gear('vest', ps, tag=tag)
    def chest_rig(s, colour=0x5f5636, tag='rig'):
        lo, hi = s.y('spine_02') - .01, s.y('spine_03') + .06; v, f = s.torso(lo, hi, .22, .042, 10); v, f = remesh([(v, f)], .014, 5, 1500); hit = s.surface(v, f); C = HEX(colour); D2 = [x * .8 for x in C]; ps = [((v, f), C)]
        for i in range(-2, 3):
            p, n = hit(i * .062, (lo + hi) / 2 - .02); ry = i * .24; q = p + np.array([math.sin(ry), 0, math.cos(ry)]) * .014; ps.append((bevel_box(q, (.056, .17, .04), (0, ry, .0), .009), D2)); ps.append((bevel_box(q + [0, .065, 0], (.058, .05, .047), (0, ry, 0), .006), C)); ps.append((bevel_box(q + [0, .045, .024], (.012, .02, .006), (0, ry, 0), .002), HEX(0x8a7a50)))
        sh = s.v[verts('helper-tights')]
        for sx in (-1, 1):
            path = []; yt = s.y('clavicle_l') + .03
            for t in np.linspace(0, 1, 14):
                x = sx * (.1 - .02 * math.sin(t * math.pi)); a = t * math.pi; yy = hi - .02 + (yt - hi + .05) * math.sin(a) ** .6; z = .13 * math.cos(a); c = sh[(np.abs(sh[:, 0] - x) < .03)]; dd = c - np.array([x, yy, z]); m = c[np.argmin((dd ** 2).sum(1))]; path.append([x, max(yy, m[1] + (.03 if .25 < t < .75 else 0)), m[2] + math.copysign(.042, math.cos(a)) * (abs(math.cos(a)) ** .5)])
            v2, f2 = tube(path, .006, 6, 3.2, (0, 0, 1)); f2 = [q for q in f2 if max(q) - min(q) < 20]; ps.append(((v2, f2), D2))
        s.gear('rig', ps, tag=tag)
    def head_box(s): b = s.v[verts('body')]; b = b[(b[:, 1] > s.y('head') + .06)]; c = (b.max(0) + b.min(0)) / 2; e = s.v[verts('joint-l-eye')].mean(0); return b.min(0), b.max(0), c, e
    def helmet(s, colour=0x93815c, tag='hat'):
        lo, hi, c, eye = s.head_box(); rx, rz = (hi[0] - lo[0]) / 2 * .93 + .022, (hi[2] - lo[2]) / 2 + .02; cy = eye[1] + .012; ry = hi[1] - cy + .024; cz = c[2] - .004; v, f = [], []; n, m = 40, 14; C = HEX(colour); K = HEX(0x23211d)
        for j in range(m + 1):
            for i in range(n):
                a = 2 * math.pi * i / n; fr = max(0, math.sin(a)); sd = abs(math.cos(a)); bk = max(0, -math.sin(a)); low = -.018 + fr ** 2 * .062 - bk ** 1.5 * .05 + (sd ** 6) * .022; e = j / m; ph = e * math.pi / 2
                y = low + (ry - low) * math.sin(ph); r = math.cos(ph) ** .82 if e < 1 else 0; flare = 1 + .05 * (1 - e) ** 6; v.append([math.cos(a) * rx * r * flare, cy + y, cz + math.sin(a) * rz * r * flare])
        for j in range(m):
            for i in range(n): f.append([j * n + i, (j + 1) * n + i, (j + 1) * n + (i + 1) % n, j * n + (i + 1) % n])
        o = mesh_obj(v, f); apply(o, 'SOLIDIFY', thickness=.011, offset=-1); sh = arrays(o); front = cz + rz; ps = [(sh, C)]
        ps += [(bevel_box((0, cy + .088, front - .004), (.052, .05, .022), (-.35, 0, 0), .005), K), (bevel_box((0, cy + .062, front + .008), (.034, .024, .02), (0, 0, 0), .004), K)]
        for sx in (-1, 1): ps.append((bevel_box((sx * (rx + .002), cy + .058, cz - .005), (.014, .026, .13), (0, 0, sx * .16), .004), K)); ps.append((bevel_box((sx * rx * .99, cy + .004, cz + .012), (.03, .075, .062), (0, 0, 0), .014, 3), HEX(0x4b4a3a)))
        ps.append((bevel_box((0, cy + .045, cz - rz + .002), (.07, .055, .026), (.12, 0, 0), .006), [x * .8 for x in C]))
        jaw = s.v[verts('joint-mouth')].mean(0); pth = []
        for t in np.linspace(0, math.pi, 13): pth.append([math.cos(t) * (rx - .014 - .02 * math.sin(t)), cy + .0 - math.sin(t) ** .7 * (cy - jaw[1] + .062), cz + .03 + math.sin(t) * .035])
        tv, tf = tube(pth, .0035, 6, 2.4, (0, 0, 1)); ps.append(((tv, [q for q in tf if max(q) - min(q) < 20]), K)); s.gear('helmet', ps, 'head', tag)
    def goggles(s, lens=0x0d0d0f, tag='shades'):
        _, _, c, e = s.head_box(); ps = []; K = HEX(0x151412); b = s.v[verts('body')]; z = b[np.abs(b[:, 1] - e[1]) < .02][:, 2].max()
        for sx in (-1, 1): ps += [(bevel_box((sx * .034, e[1] - .001, z - .006), (.056, .036, .012), (0, sx * .28, 0), .006, 3), HEX(lens)), (bevel_box((sx * .074, e[1] + .006, z - .06), (.004, .01, .1), (0, sx * .1, 0), .0015), K)]
        ps.append((bevel_box((0, e[1] + .012, z + .001), (.022, .007, .008), (0, 0, 0), .002), K)); s.gear('shades', ps, 'head', tag)
    def crown(s, k=.012, y=.028):
        lo, hi, c, eye = s.head_box(); b = s.v[verts('body')]; r = b[(b[:, 1] > eye[1] + y)]; return lo, hi, np.array([0, eye[1] + y, (r[:, 2].max() + r[:, 2].min()) / 2]), (np.abs(r[:, 0]).max() + k, hi[1] - eye[1] - y + k, (r[:, 2].max() - r[:, 2].min()) / 2 + k)
    def dome(s, c, r, n=28, m=8, flat=1.0, bulge=0): 
        v, f = [], []
        for j in range(m + 1):
            for i in range(n): a = 2 * math.pi * i / n; ph = j / m * math.pi / 2; q = math.cos(ph) ** flat * (1 + bulge * math.sin(ph * 2)) if j < m else 0; v.append([c[0] + math.cos(a) * r[0] * q, c[1] + math.sin(ph) * r[1], c[2] + math.sin(a) * r[2] * q])
        for j in range(m):
            for i in range(n): f.append([j * n + i, (j + 1) * n + i, (j + 1) * n + (i + 1) % n, j * n + (i + 1) % n])
        return np.array(v), f
    def cap(s, colour, brim=True, tag='hat', badge=None, tall=1.0):
        _, _, c, r = s.crown(.01, .046); C = HEX(colour); r = (r[0], r[1] * tall, r[2]); ps = [(s.dome(c, r, flat=.55), C), (tube([[math.cos(a) * r[0] * 1.012, c[1] + .012, c[2] + math.sin(a) * r[2] * 1.012] for a in np.linspace(0, 2 * math.pi, 28, False)], .014, 6, .28, (0, 1, 0)), [x * .8 for x in C])]
        if brim:
            v, f = [], []; 
            for j in range(5):
                for i in range(13): a = math.radians(25 + 130 * i / 12); e = j / 4; k = 1 + .46 * e * math.sin((a - math.radians(25)) / math.radians(130) * math.pi) ** .6; v.append([math.cos(a) * r[0] * (1 + .04 * e), c[1] + .004 - .008 * e * e - .02 * (math.cos(a) ** 2) * e, c[2] + math.sin(a) * r[2] * k])
            for j in range(4):
                for i in range(12): f.append([j * 13 + i, j * 13 + i + 1, (j + 1) * 13 + i + 1, (j + 1) * 13 + i])
            o = mesh_obj(v, f); apply(o, 'SOLIDIFY', thickness=.004, offset=0); ps.append((arrays(o), [x * .85 for x in C]))
        if badge: ps.append((bevel_box((0, c[1] + .045, c[2] + r[2] * .97), (.028, .03, .008), (-.25, 0, 0), .003), HEX(badge)))
        s.gear('cap', ps, 'head', tag)
    def turban(s, colour, tag='hat', tail=True):
        _, _, c, r = s.crown(.012, .02); C = np.array(HEX(colour)); ps = [(s.dome(c, r), list(C * .8))]; seed = s.c.get('seed', 0)
        for k in range(9):
            t = .52 * math.sin(k * 2.1 + seed); u = .3 * math.cos(k * 1.7 + seed); h = .008 + .0085 * k; rad = .0215 - .0006 * k; q = 1.03 + .05 * math.sin(k * .9) - .03 * max(0, k - 4); path = []
            for a in np.linspace(0, 2 * math.pi, 40, False): path.append([math.cos(a) * r[0] * q * (1 - .012 * k), c[1] + h + .034 * (t * math.cos(a) + u * math.sin(a)) + .003 * math.sin(a * 5 + k), c[2] + math.sin(a) * r[2] * q * (1 - .012 * k)])
            ps.append((tube(path, rad, 9, .72), list(C * (.9 + .16 * math.sin(k * 2.7)))))
        if tail:
            pth = [[-.03 + .02 * math.sin(t * 3), c[1] + .03 - t * .34, c[2] - r[2] * (1.12 - .25 * t * t) ] for t in np.linspace(0, 1, 12)]; v, f = tube(pth, .008, 8, 4.2, (0, 0, 1)); ps.append(((v, [q for q in f if max(q) - min(q) < 30]), list(C * .92)))
        s.gear('turban', ps, 'head', tag); s.parts[-1]['mat'] = 'cloth'
    def pakol(s, colour, tag='hat'):
        _, _, c, r = s.crown(.012, .036); C = np.array(HEX(colour)); ps = [(s.dome(c + np.array([0, .034, 0]), (r[0] * 1.1, r[1] * .5, r[2] * 1.1), flat=.28), list(C))]
        for k, (q, h, rad) in enumerate([(1.05, .012, .02), (1.1, .034, .018)]): ps.append((tube([[math.cos(a) * r[0] * q, c[1] + h + .003 * math.sin(a * 3 + k), c[2] + math.sin(a) * r[2] * q] for a in np.linspace(0, 2 * math.pi, 36, False)], rad, 9, .8), list(C * (.86 + k * .06))))
        s.gear('pakol', ps, 'head', tag); s.parts[-1]['mat'] = 'cloth'
    def scarf(s, colour, tag='scarf', full=False):
        """Loose shawl round the neck."""
        n = s.j['neck_01']; C = np.array(HEX(colour)); ps = []; b = s.v[verts('helper-tights')]
        for k in range(4):
            path = []
            for a in np.linspace(0, 2 * math.pi, 34, False): q = .098 + .012 * k + .012 * math.sin(a * 2 + k); path.append([math.cos(a) * q * 1.12, n[1] + .028 - .012 * k - .034 * math.sin(a) + .006 * math.sin(3 * a + k * 2), n[2] + .012 + math.sin(a) * q * (.98 if math.sin(a) > 0 else .84)])
            ps.append((tube(path, .023, 9, .8), list(C * (.88 + .08 * k))))
        s.gear('scarf', ps, None, tag); s.parts[-1]['mat'] = 'cloth'; p = s.parts[-1]; w = np.zeros((len(p['v']), len(BONES))); w[:, BONES.index('spine_03')] = .75; w[:, BONES.index('neck_01')] = .25; p['w'] = w
    def headscarf(s, colour):
        lo, hi, c, eye = s.head_box(); n = s.j['neck_01']; C = HEX(colour); v, f = [], []; rows, cols = 30, 44; b = s.v[verts('helper-tights')]
        # hood: rings leaning back from the face, falling to the shoulders
        head = (np.array([0, eye[1] + .012, c[2] - .008]), ((hi[0] - lo[0]) / 2 + .012, (hi[1] - eye[1]) + .012, (hi[2] - lo[2]) / 2 + .016)); parts = [s.dome(head[0], head[1], 30, 10)]
        ring = lambda y, rx, rz, cz: [[math.cos(a) * rx, y, cz + math.sin(a) * rz] for a in np.linspace(0, 2 * math.pi, cols, False)]
        ys = [(eye[1] + .012, head[1][0], head[1][2], head[0][2]), (eye[1] - .06, head[1][0] * .98, head[1][2] * .97, head[0][2]), (n[1] + .06, .088, .098, n[2] + .012), (n[1] + .0, .115, .112, n[2] + .01), (s.y('clavicle_l') - .02, .2, .135, n[2] - .005), (s.y('clavicle_l') - .14, .235, .165, n[2] + .012), (s.y('clavicle_l') - .25, .24, .178, n[2] + .02)]
        for y, rx, rz, cz in ys: v += ring(y, rx, rz, cz)
        for k in range(len(ys) - 1):
            for i in range(cols): f.append([k * cols + i, k * cols + (i + 1) % cols, (k + 1) * cols + (i + 1) % cols, (k + 1) * cols + i])
        o = mesh_obj(v, f); apply(o, 'SUBSURF', levels=2, render_levels=2); v, f = arrays(o); dv, df = parts[0]; allv = np.concatenate([v, dv]); allf = f + [[x + len(v) for x in p] for p in df]
        face_y0, face_y1 = eye[1] - .112, eye[1] + .055; fc = np.array([0, (face_y0 + face_y1) / 2]); 
        keep = [p for p in allf if not (allv[p][:, 2].mean() > c[2] + .012 and (allv[p][:, 0].mean() / .066) ** 2 + ((allv[p][:, 1].mean() - fc[1]) / ((face_y1 - face_y0) / 2)) ** 2 < 1)]
        o = mesh_obj(allv, keep); apply(o, 'WELD', merge_threshold=.004); apply(o, 'SMOOTH', factor=.5, iterations=6); v, f = arrays(o); nn = normals(v, f); d = np.clip((eye[1] - .05 - v[:, 1]) / .12, .25, 1)[:, None]; ang = np.arctan2(v[:, 2] - n[2], v[:, 0])
        v = v + nn * (np.sin(ang * 9 + v[:, 1] * 24)[:, None] * .006 + fold(v, .012, 16, 16, 1)) * d; w = skin_to(v, np.concatenate([s.v[verts('body')], s.v[verts('helper-tights')]]), np.concatenate([W[verts('body')], W[verts('helper-tights')]]), 12)
        bv = BVHTree.FromPolygons([tuple(x) for x in s.kv], s.kf)
        for i, p in enumerate(v):
            if p[1] < n[1] + .02:
                a0 = np.array([0, p[1], n[2]]); d = p - a0; L = np.linalg.norm(d); d /= L; h = bv.ray_cast(Vector(a0 + d * (L + .075)), Vector(-d))
                if h[0] is not None: v[i] = a0 + d * max(L, min(L + .06, np.linalg.norm(np.array(h[0]) - a0) + .016))
        sb = BVHTree.FromPolygons([tuple(x) for x in v], f)
        for part in s.parts:  # nothing hides under the scarf, so nothing can poke through it
            if part['name'] not in ('kameez', 'collar'): continue
            keep = []
            for q in part['f']:
                c0 = part['v'][q].mean(0); a0 = np.array([0, c0[1], n[2]]); d = c0 - a0; d /= np.linalg.norm(d) + 1e-9; h = sb.ray_cast(Vector(c0 - d * .02), Vector(d), .12)
                if h[0] is None or c0[1] < s.y('clavicle_l') - .19: keep.append(q)
            part['f'] = keep
        up = v[:, 1] > n[1] + .1; w[up] = 0; w[up, BONES.index('head')] = 1; col = np.ones((len(v), 4)); col[:, :3] = C; s.add('headscarf', 'cloth', v, f, w, col=col)
    def waistcoat(s, colour, tag='waistcoat'):
        lo, hi = s.y('pelvis') + .02, s.y('clavicle_l') + .035; v, f = s.torso(lo, hi, .185, .046, 10); keep = [p for p in f if not (v[p][:, 2].mean() > .02 and abs(v[p][:, 0].mean()) < .028 + .05 * max(0, (v[p][:, 1].mean() - hi + .16) / .16))]
        o = mesh_obj(v, keep); apply(o, 'SUBSURF', levels=1, render_levels=1); apply(o, 'SOLIDIFY', thickness=.012, offset=1); v, f = arrays(o); w = skin_to(v, s.v[verts('helper-tights')], W[verts('helper-tights')]); col = np.ones((len(v), 4)); col[:, :3] = HEX(colour); s.add('waistcoat', 'cloth', v, f, w, col=col, tag=tag)
    def suit(s, n, tag='', grow=.004): s.proxy(f'proxies/clothes/{n}/{n}.json', 'suit', f'suit:{n}', tag=tag, grow=grow)

# ------------------------------------------------------------------ the cast
def F_(**k): return k
def soldier(s):
    s.skin(.05, s.y('neck_01') - .03, 0x9a8a68); s.eyes(); s.suit('male_casualsuit01', grow=.007); s.boots(0x9b8258, .2)
def local(kz, tr, loose=.03, neck=0):
    def go(s): s.skin(.04, s.y('neck_01') - .035); s.eyes(); s.kameez(kz, loose); s.trousers(tr); s.boots(0x3a2a1c, .085, grow=.008)
    return go
CAST = {
 'rusk': (F_(muscle=.72, height=.12, asian=.05, gloves=1, brow='eyebrow012', face={'chin/chin-width-incr': .35, 'chin/chin-prominent-incr': .3, 'nose/nose-hump-incr': .25, 'head/head-rectangular': .3, '*cheek/?-cheek-bones-incr': .4}), lambda s: (soldier(s), s.plate_carrier(), s.helmet(), s.hair('short01', 'hair'))),
 'ortega': (F_(muscle=.62, height=-.12, asian=.4, seed=2, brow='eyebrow009', face={'nose/nose-width2-incr': .4, 'head/head-round': .4, 'mouth/mouth-lowerlip-volume-incr': .5}), lambda s: (soldier(s), s.plate_carrier(), s.hair('short01'))),
 'rahim': (F_(muscle=.62, height=.05, asian=.3, age=.32, seed=3, brow='eyebrow012', face={'nose/nose-hump-incr': .7, 'nose/nose-scale-vert-incr': .35, 'head/head-oval': .4}), lambda s: (s.skin(.05, s.y('neck_01') - .03, 0x4a4f38), s.eyes(), s.suit('male_casualsuit01', grow=.007), s.boots(0x1f1a15, .2), s.beard(.007), s.hair('short04'), s.cap(0x4b5638, badge=0xb99a48), s.chest_rig(0x4a5236))),
 'kamrani': (F_(muscle=.55, height=.18, asian=.12, age=.18, seed=4, brow='eyebrow009', face={'nose/nose-hump-incr': .45, 'nose/nose-scale-depth-incr': .3, 'head/head-triangular': .3, 'chin/chin-cleft-incr': .4}), lambda s: (s.skin(.05, s.y('neck_01') - .03, 0x4a4f38), s.eyes(), s.suit('male_casualsuit01', grow=.007), s.boots(0x15120f, .2), s.beard(.003), s.hair('short04'), s.cap(0x5c5f45, badge=0xc9a54a, tall=1.12))),
 'voss': (F_(muscle=.45, weight=.72, height=.1, asian=.0, age=.42, seed=5, brow='eyebrow008', face={'head/head-square': .5, 'nose/nose-volume-incr': .5, 'head/head-fat-incr': .5, 'chin/chin-width-incr': .5}), lambda s: (s.skin(.27, s.y('neck_01') - .05), s.eyes(), s.suit('male_casualsuit06', grow=.005), s.boots(0x6b4a30, .1), s.beard(.004, 0x4a3b2c), s.hair('short04'), s.cap(0x2f3b4a), s.goggles())),
 'qasem': (F_(muscle=.4, weight=.86, height=-.05, asian=.25, age=.75, seed=6, brow='eyebrow009', face={'nose/nose-hump-incr': .6, 'nose/nose-volume-incr': .6, 'head/head-fat-incr': .7, '*eyes/?-eye-bag-incr': .6}), lambda s: (local(0xd9d0bd, 0xd2c8b4)(s), s.beard(.03, 0x5c5650), s.waistcoat(0x2b2520), s.hair('short04'), s.turban(0x23262b))),
 'zalmay': (F_(muscle=.98, weight=.62, height=.26, asian=.3, age=.12, seed=7, brow='eyebrow012', face={'nose/nose-hump-incr': .3, 'nose/nose-width1-incr': .7, 'chin/chin-width-incr': .7, 'head/head-square': .5}), lambda s: (local(0x71828f, 0x56626e, .026)(s), s.beard(.02), s.hair('short01'), s.chest_rig(0x4f4a36))),
 'yusuf': (F_(muscle=.4, weight=.36, height=.0, asian=.35, seed=8, brow='eyebrow009', face={'head/head-oval': .5, '*eyes/?-eye-scale-incr': .3}), lambda s: (local(0x8d8a76, 0x86836f)(s), s.beard(.004), s.hair('short01'), s.scarf(0x8a4a34))),
 'mirwais': (F_(muscle=.35, weight=.34, height=.05, asian=.3, seed=9, brow='eyebrow001', face={'head/head-triangular': .5, 'nose/nose-scale-vert-incr': .4}), lambda s: (local(0xc8d0d4, 0xc2cace)(s), s.beard(.002), s.hair('short02'), s.waistcoat(0x4a4f58))),
 'guard1': (F_(muscle=.6, height=.1, asian=.3, seed=10, brow='eyebrow012', face={'nose/nose-hump-incr': .5, 'head/head-rectangular': .5}), lambda s: (local(0x9c8a68, 0x94825f)(s), s.beard(.02), s.hair('short04'), s.turban(0x3a3f45), s.chest_rig(), s.waistcoat(0x5b4a36))),
 'guard2': (F_(muscle=.55, height=-.1, asian=.45, age=.1, seed=11, brow='eyebrow009', face={'nose/nose-width2-incr': .4, 'head/head-round': .4}), lambda s: (local(0x8a8f84, 0x82877c)(s), s.beard(.012), s.hair('short04'), s.pakol(0x6b563c), s.scarf(0x5a5d4c), s.chest_rig(0x4d4a33))),
 'elder': (F_(muscle=.35, weight=.45, height=-.12, asian=.3, age=.95, seed=12, brow='eyebrow012', face={'nose/nose-hump-incr': .6}), lambda s: (local(0xcfc6b2, 0xc8bfab)(s), s.beard(.036, 0xb9b2a6), s.turban(0xd8d0c0), s.waistcoat(0x4d4238))),
 'farzana': (F_(sex='female', muscle=.42, weight=.55, height=.0, asian=.25, age=.55, seed=13, brow='eyebrow008', face={'nose/nose-hump-incr': .3}), lambda s: (s.skin(.03, s.y('neck_01') - .03), s.eyes(), s.kameez(0x39465c, .032, hem=s.y('foot_l') + .1), s.trousers(0x2f3a4d), s.boots(0x1d1815, .08, grow=.007), s.headscarf(0x8a7f9a))),
 'nadia': (F_(sex='female', muscle=.52, weight=.42, height=.12, asian=.15, age=.12, ideal=.8, seed=14, brow='eyebrow002', face={'nose/nose-hump-incr': .15, '*cheek/?-cheek-bones-incr': .4, 'mouth/mouth-lowerlip-volume-incr': .3}), lambda s: (s.skin(.05, s.y('neck_01') - .035), s.eyes(), s.kameez(0x53634f, .02, hem=s.y('calf_l') + .16), s.trousers(0x2d3645, .014), s.boots(0x5a3c28, .14), s.hair('long01'), s.scarf(0xb4622f))),
 'whitaker': (F_(muscle=.6, weight=.6, height=.2, asian=.0, age=.72, seed=15, brow='eyebrow008', face={'head/head-rectangular': .6, 'nose/nose-hump-incr': .35, 'nose/nose-scale-vert-incr': .3, 'chin/chin-prominent-incr': .4, '*cheek/?-cheek-bones-incr': .5}), lambda s: (soldier(s), s.hair('short04'), s.cap(0x8f8262, badge=0x2a2620, tall=1.05))),
 'cole': (F_(muscle=.92, weight=.55, height=.24, asian=.0, age=.2, seed=16, brow='eyebrow012', face={'head/head-square': .7, 'chin/chin-width-incr': .8, 'nose/nose-width1-incr': .4, 'nose/nose-hump-incr': .15}), lambda s: (s.skin(.27, s.y('neck_01') - .05), s.eyes(), s.suit('male_casualsuit06', grow=.005), s.boots(0x3a3128, .1), s.beard(.006, 0x6a4526), s.hair('short04'), s.plate_carrier(0x3a3d3a), s.cap(0x33372f), s.goggles())),
 'idris': (F_(muscle=.42, weight=.32, height=.06, asian=.3, seed=17, brow='eyebrow009', face={'head/head-oval': .6, 'nose/nose-hump-incr': .35, '*eyes/?-eye-scale-incr': .4, 'nose/nose-scale-vert-incr': .2}), lambda s: (local(0x7a6a58, 0x6f604f)(s), s.beard(.003), s.hair('short01'), s.scarf(0x4f6f78))),
}

# ------------------------------------------------------------------ write
def pack():
    blob = bytearray(); index = {'bones': BONES, 'parents': [BONES.index(RIG[b]['parent']) if RIG[b]['parent'] else -1 for b in BONES], 'people': {}}
    def put(a):
        while len(blob) % 4: blob.append(0)
        o = len(blob); blob.extend(a.tobytes()); return o
    for name, (c, dress) in CAST.items():
        if ONLY and name not in ONLY: continue
        for o in list(bpy.data.objects): bpy.data.objects.remove(o)
        s = Person(c); dress(s); parts = []
        for p in s.parts:
            v = p['v']; tri = np.array([[q[0], q[i], q[i + 1]] for q in p['f'] for i in range(1, len(q) - 1)]); n = p.get('n'); n = n if n is not None else normals(v, p['f'])
            w = p['w']; k = np.argsort(-w, 1)[:, :4]; kw = np.take_along_axis(w, k, 1); kw /= np.maximum(kw.sum(1, keepdims=True), 1e-9); b = np.round(kw * 255).astype(int); b[:, 0] += 255 - b.sum(1); b = np.clip(b, 0, 255)
            e = dict(name=p['name'], mat=p['mat'], tag=p['tag'], n=len(v), i=int(tri.size), p=put(np.round(np.clip(v, -2.2, 2.2) / 2.2 * 32767).astype('<i2')), nr=put(np.round(n * 127).astype('i1')), s=put(k.astype('u1')), w=put(b.astype('u1')))
            e['ix'] = put(tri.astype('<u2').ravel()); assert len(v) < 65536
            if p['uv'] is not None: e['uv'] = put(np.round(np.clip(p['uv'], 0, 1) * 65535).astype('<u2'))
            if p['col'] is not None: e['c'] = put(np.round(np.clip(p['col'], 0, 1) * 255).astype('u1'))
            if p['face']:
                e['face'] = {}
                for k, x in p['face'].items():
                    d = x - v; top = float(np.abs(d).max())
                    if top > 2e-4: d[np.abs(d) < top * .006] = 0; e['face'][k] = [put(np.round(d / top * 127).astype('i1')), round(top, 5)]
            parts.append(e)
        index['people'][name] = dict(height=round(float(s.H), 3), joints=[[round(float(x), 4) for x in s.j[b]] for b in BONES], parts=parts); print(name, round(float(s.H), 2), sum(p['n'] for p in parts), sum(p['i'] for p in parts) // 3, [q['name'] for q in parts], flush=True)
    j = json.dumps(index, separators=(',', ':')).encode()
    while len(j) % 4: j += b' '
    raw = struct.pack('<I', len(j)) + j + bytes(blob); z = gzip.compress(raw, 9); open(os.path.join(OUT, 'people.bin'), 'wb').write(z); print(f'people.bin {len(raw) / 1e6:.2f} MB, {len(z) / 1e6:.2f} MB packed')

def textures():
    """Colour maps at full size: MAKEHUMAN_DATA is the data folder of the MakeHuman 1.1 package (Ubuntu's makehuman-data)."""
    os.makedirs(OUT, exist_ok=True); H = os.environ['MAKEHUMAN_DATA']; op = lambda p: Image.open(os.path.join(H, p)); sk = lambda n: np.asarray(op(f'skins/textures/{n}_diffuse.png' if n[-1] not in '23' else f'skins/textures/{n[:-1]}_diffuse{n[-1]}.png').convert('RGB'), float)
    # name: skin, a second skin mixed in for its lines or colour, and how much of it
    S = {'skin_m': ('young_lightskinned_male3', 'middleage_lightskinned_male2', .5), 'skin_m2': ('young_lightskinned_male2', 'middleage_lightskinned_male', .45), 'skin_mm': ('middleage_lightskinned_male', 'old_lightskinned_male2', .3), 'skin_mo': ('old_lightskinned_male2', 'old_lightskinned_male', .5), 'skin_f': ('young_lightskinned_female3', 'middleage_lightskinned_female', .2), 'skin_fm': ('middleage_lightskinned_female', 'old_lightskinned_female2', .35)}
    for k, (a, b, t) in S.items():
        c = np.clip(sk(a) * (1 - t) + sk(b) * t, 0, 255); im = Image.fromarray(c.astype('u1')).filter(ImageFilter.UnsharpMask(1.2, 70, 1)); im.save(os.path.join(OUT, k + '.webp'), quality=90, method=6)
    for n in ('male_casualsuit01', 'male_casualsuit06'):
        t = f'clothes/{n}/{n}'; R = (1024, 1024); im = op(t + '_diffuse.png').convert('L').resize(R, Image.LANCZOS); ao = op(t + '_ao.png').convert('L').resize(R, Image.LANCZOS); a = np.array(im, float)
        if n.endswith('06'): a[:int(R[1] * .385)] = 207; im = Image.fromarray(a.astype('u1'))  # the stock T-shirt has a printed logo
        blur = np.asarray(im.filter(ImageFilter.GaussianBlur(40)), float); d = np.clip(.5 + (a - blur) / 120, 0, 1) * (np.asarray(ao, float) / 255)
        Image.fromarray((d * 255).astype('u1')).convert('RGB').save(os.path.join(OUT, n + '.webp'), quality=88, method=6); op(t + '_normal.png').convert('RGB').resize(R, Image.LANCZOS).save(os.path.join(OUT, n + '_n.webp'), quality=88, method=6)
    def cut(src, dst, size):  # colour is spread under the see-through parts, or strands get a pale edge
        im = op(src).convert('RGBA').resize((size, size), Image.LANCZOS); a = np.asarray(im, float); w = a[..., 3:] / 255; c = a[..., :3]
        for r in (2, 6, 20, 60): bw = np.asarray(Image.fromarray((w[..., 0] * 255).astype('u1')).filter(ImageFilter.GaussianBlur(r)), float)[..., None] / 255; bc = np.stack([np.asarray(Image.fromarray((c[..., k] * w[..., 0]).astype('u1')).filter(ImageFilter.GaussianBlur(r)), float) for k in range(3)], -1) / np.maximum(bw, .01); m = w < .5; c = np.where(m & (bw > .02), bc, c)
        Image.fromarray(np.concatenate([np.clip(c, 0, 255), a[..., 3:]], -1).astype('u1')).save(os.path.join(OUT, dst + '.webp'), quality=86, method=6, exact=True)
    for n in ('short01', 'short02', 'short04', 'long01'): cut(f'hair/{n}/{n}_diffuse.png', f'hair_{n}', 1024)
    cut('eyelashes/eyelashes02/eyelashes02.png', 'hair_lash', 512)
    for n in sorted({c.get('brow', 'eyebrow002') for c, _ in CAST.values()}): cut(f'eyebrows/{n}/{n}.png', f'hair_{n}', 512)

def ink():
    """The drawn lines of a face. Nine masks over the head's part of the skin texture: three tiles side by side, three channels each."""
    U0, U1, T0, T1, R = .74, 1.0, .33, .71, 2560; w, h = round((U1 - U0) * R), round((T1 - T0) * R); P = np.full((h, w, 3), -9.0); body = np.zeros(len(V0), bool); body[verts('body')] = True
    for f, t in zip(F, FT):  # which point of the head each texel shows
        if not body[f].all() or V0[f][:, 1].min() < 5.6: continue
        for k in range(1, len(f) - 1):
            a = V0[[f[0], f[k], f[k + 1]]]; u = UV[[t[0], t[k], t[k + 1]]]; q = np.c_[(u[:, 0] - U0) * R, (1 - u[:, 1] - T0) * R]; lo = np.maximum(np.floor(q.min(0)).astype(int) - 1, 0); hi = np.minimum(np.ceil(q.max(0)).astype(int) + 2, [w, h])
            if (hi <= lo).any(): continue
            gx, gy = np.meshgrid(np.arange(lo[0], hi[0]), np.arange(lo[1], hi[1])); e1, e2 = q[1] - q[0], q[2] - q[0]; d = e1[0] * e2[1] - e2[0] * e1[1]
            if abs(d) < 1e-9: continue
            dx, dy = gx + .5 - q[0, 0], gy + .5 - q[0, 1]; b1 = (dx * e2[1] - e2[0] * dy) / d; b2 = (e1[0] * dy - dx * e1[1]) / d; m = (b1 > -.06) & (b2 > -.06) & (b1 + b2 < 1.06); P[gy[m], gx[m]] = a[0] + b1[m][:, None] * (a[1] - a[0]) + b2[m][:, None] * (a[2] - a[0])
    X, Y, Z = np.abs(P[..., 0]), P[..., 1], P[..., 2]; wob = lambda v: v
    def field(pts, ws):  # 1 in the middle of the stroke, 0 at twice its width
        best = np.zeros(X.shape)
        for (a, b), (r0, r1) in zip(zip(pts, pts[1:]), zip(ws, ws[1:])):
            a, b = np.array(a), np.array(b); ab = b - a; t = np.clip(((X - a[0]) * ab[0] + (Y - a[1]) * ab[1]) / (ab @ ab), 0, 1); d = np.hypot(X - a[0] - t * ab[0], Y - a[1] - t * ab[1]); best = np.maximum(best, 1 - d / (2 * (r0 + (r1 - r0) * t)))
        return np.where(Z > .55, np.clip(best, 0, 1), 0)
    st = lambda pts, *ws: np.clip((field(pts, np.interp(np.linspace(0, 1, len(pts)), np.linspace(0, 1, len(ws)), ws)) - .38) / .24, 0, 1); mx = lambda *a: np.maximum.reduce(a)
    brow = field([(.10, 7.425), (.18, 7.465), (.30, 7.50), (.42, 7.505), (.52, 7.46), (.585, 7.405)], [.036, .046, .043, .034, .022, .008])
    lids = mx(st([(.175, 7.262), (.205, 7.305), (.25, 7.332), (.32, 7.345), (.39, 7.337), (.445, 7.308), (.505, 7.272)], .006, .015, .017, .019, .006), st([(.23, 7.375), (.31, 7.395), (.41, 7.385), (.49, 7.335)], .003, .006, .003) * .75, st([(.25, 7.243), (.33, 7.236), (.42, 7.252), (.465, 7.282)], .003, .006, .007) * .8)
    nose = mx(st([(.06, 6.872), (.10, 6.876), (.135, 6.856)], .008, .017, .008), st([(.158, 6.985), (.176, 6.925), (.160, 6.872)], .003, .008, .005) * .85)
    mouth = mx(st([(0, 6.611), (.06, 6.614), (.14, 6.612), (.22, 6.610), (.272, 6.604)], .009, .010, .008, .013), st([(0, 6.478), (.08, 6.484), (.12, 6.495)], .008, .006, .002) * .6)
    lips = np.clip(field([(0, 6.61), (.12, 6.61), (.235, 6.607)], [.092, .078, .016]) * 2.2 - .9, 0, 1)
    pinch = mx(st([(.040, 7.375), (.047, 7.43), (.040, 7.50), (.050, 7.545)], .003, .011, .009, .002), st([(.092, 7.395), (.078, 7.44), (.082, 7.475)], .002, .007, .002) * .8, st([(0, 7.335), (.05, 7.343), (.085, 7.33)], .006, .002) * .8, st([(.075, 7.26), (.10, 7.21)], .004, .002) * .6)
    worry = mx(st([(0, 7.665), (.12, 7.678), (.26, 7.668), (.37, 7.64)], .008, .009, .002), st([(0, 7.765), (.14, 7.772), (.30, 7.752), (.40, 7.72)], .006, .009, .002), st([(.02, 7.868), (.16, 7.868), (.29, 7.845)], .003, .007, .002))
    fold = mx(st([(.195, 6.965), (.245, 6.89), (.295, 6.79), (.325, 6.68), (.322, 6.61)], .003, .010, .011, .003), st([(.53, 7.31), (.615, 7.345)], .008, .001) * .8, st([(.535, 7.275), (.63, 7.272)], .008, .001) * .8, st([(.525, 7.245), (.60, 7.205)], .007, .001) * .8, st([(.24, 7.205), (.33, 7.18), (.43, 7.20)], .002, .007, .002) * .7)
    droop = mx(st([(.268, 6.602), (.305, 6.555), (.318, 6.49)], .009, .008, .002), st([(0, 6.405), (.07, 6.412), (.11, 6.395)], .009, .006, .002) * .8)
    tired = mx(st([(.195, 7.225), (.25, 7.175), (.34, 7.150), (.44, 7.175)], .003, .008, .002), st([(.53, 6.99), (.49, 6.86), (.43, 6.74)], .002, .008, .001) * .7, st([(.215, 6.955), (.27, 6.86), (.305, 6.78)], .002, .006, .002) * .8)
    S = lambda a, b, v: np.clip((v - a) / (b - a), 0, 1); line = np.interp(X, [0, .20, .30, .45, .60, .70, .80], [6.44, 6.47, 6.60, 6.76, 6.93, 7.10, 7.25]); jaw = S(-.06, .10, line - Y) * S(5.75, 6.0, Y) * S(.92, .80, X); tash = np.clip(field([(0, 6.752), (.12, 6.748), (.22, 6.70), (.30, 6.60), (.305, 6.47)], [.036, .040, .036, .034, .036]) * 1.7, 0, 1); beard = mx(jaw, tash) * (1 - S(.35, .8, lips)) * (Z > -.6)
    for n, C in enumerate(((brow, mx(lids, nose, mouth), lips), (pinch, worry, fold), (droop, tired, beard))):
        for k, c in enumerate(C): sheet = np.zeros((h, w * 3, 3)) if n == k == 0 else sheet; sheet[:, n * w:(n + 1) * w, k] = np.round(c * 31) / 31
    im = Image.fromarray((sheet * 255).astype('u1')); im.save(os.path.join(OUT, 'ink.webp'), lossless=True, quality=100, method=6); print('ink', im.size, os.path.getsize(os.path.join(OUT, 'ink.webp')))

if ONLY == ['ink']: ink(); sys.exit()
if not ONLY: ink()
if not ONLY: textures()
pack()
