"""Photo-scanned items for the game world. Poly Haven models (CC0) -> ghost/assets/models/items.bin + textures/items/*.webp
usage: python items.py <folder with one glTF model per folder> <out folder>      (needs the bpy and Pillow packages)
Each model is joined, thinned to a game-friendly number of triangles, given two cheaper versions for the distance, and packed."""
import re, bpy, sys, os, json, gzip, random
import numpy as np
from mathutils import Matrix
SRC, OUT = sys.argv[1:3]
# name: (source model, [name starts of its parts], triangles, colour texture size)
I = {
 'barrel_blue': ('Barrel_01', None, 1500, 1024), 'barrel_red': ('Barrel_02', None, 1500, 1024), 'barrel_rust': ('barrel_03', None, 1473, 1024), 'crate_a': ('wooden_crate_01', None, 2600, 1024), 'crate_b': ('wooden_crate_02', None, 2400, 1024),
 'crate_mil': ('wooden_military_crate', None, 3600, 1024), 'crate_old': ('old_military_crate', ['old_military_crate_lid_a', 'old_military_crate_loop_a', 'old_military_crate_latch_a', 'old_military_crate_a'], 3600, 1024),
 'box': ('cardboard_box_01', None, 1200, 1024), 'cement': ('cement_bag', None, 844, 1024), 'barrier_a': ('concrete_road_barrier', None, 1800, 1024), 'barrier_b': ('concrete_road_barrier_02', None, 1800, 1024),
 'jerrycan': ('metal_jerrycan', None, 1800, 512), 'tyre': ('old_tyre', None, 1900, 512), 'trash': ('metal_trash_can', ['metal_trash_can_rust'], 3000, 512), 'basket_a': ('wicker_basket_01', None, 3000, 512), 'basket_b': ('wicker_basket_02', None, 3000, 512),
 'pot_brass': ('brass_pot_01', None, 1800, 512), 'vase_brass': ('brass_vase_01', None, 1800, 512), 'jug': ('jug_01', None, 1500, 512), 'vase_clay': ('ceramic_vase_02', None, 1200, 512), 'pot_enamel': ('pot_enamel_01', None, 2000, 512), 'bucket': ('wooden_bucket_01', None, 2000, 512),
 'chair': ('plastic_monobloc_chair_01', None, 2400, 512), 'bench': ('painted_wooden_bench', None, 630, 1024), 'table_low': ('WoodenTable_01', None, 952, 1024), 'table_small': ('small_wooden_table_01', None, 1800, 512), 'table': ('wooden_table_02', None, 196, 1024), 'table_round': ('round_wooden_table_01', None, 2600, 1024), 'stool': ('wooden_stool_01', None, 1500, 512), 'stool_fold': ('folding_wooden_stool', None, 1800, 512),
 'gas': ('propane_tank', None, 1800, 512), 'fusebox': ('utility_box_02', None, 2200, 512), 'oil_lamp': ('vintage_oil_lamp', ['vintage_oil_lamp'], 3000, 512), 'ammo': ('ammo_box', None, 1800, 512), 'spade': ('rusted_spade_01', None, 1200, 512), 'tv': ('Television_01', None, 1918, 512), 'tea': ('tea_set_01', None, 7000, 512),
 'car_covered': ('covered_car', None, 7000, 1024), 'handtruck': ('hand_truck', None, 2400, 512), 'ladder': ('wooden_ladder', None, 2400, 512), 'shutter_door': ('rollershutter_door', ['rollershutter_door$'], 552, 1024), 'shutter_a': ('rollershutter_window_01', ['rollershutter_window_01$'], 552, 1024), 'shutter_b': ('rollershutter_window_03', ['rollershutter_window_03$'], 560, 1024),
 'aircon': ('exterior_aircon_unit', ['exterior_aircon_unit_rusted'], 3000, 512), 'pcrate_a': ('plastic_crate_01', None, 2600, 512), 'pcrate_b': ('plastic_crate_02', None, 2600, 512), 'shelves': ('painted_wooden_shelves', None, 524, 512), 'laptop': ('classic_laptop', None, 5000, 512), 'desk': ('metal_office_desk', None, 4000, 1024), 'light_cage': ('caged_hanging_light', None, 2400, 512),
 'rock_a': ('boulder_01', None, 2600, 1024), 'rock_b': ('namaqualand_boulder_02', None, 2600, 1024), 'rock_c': ('namaqualand_boulder_03', None, 3200, 1024), 'rock_d': ('namaqualand_boulder_05', None, 1800, 1024), 'rock_e': ('namaqualand_boulder_06', None, 1800, 1024), 'cliff': ('namaqualand_cliff_02', None, 9000, 2048), 'pebble_a': ('rock_09', None, 300, 512), 'pebble_b': ('stone_01', None, 300, 512),
 'trunk': ('dead_quiver_trunk', None, 2000, 1024), 'twig_a': ('dry_branches_medium_01', ['dry_branches_medium_01_a'], 900, 512), 'twig_b': ('dry_branches_medium_01', ['dry_branches_medium_01_b'], 700, 512),
 'bush_a': ('shrub_02', ['shrub_02_a'], 0, 1024), 'bush_b': ('shrub_02', ['shrub_02_b'], 0, 1024), 'bush_c': ('shrub_02', ['shrub_02_d'], 0, 1024), 'scrub_a': ('wild_rooibos_bush', ['wild_rooibos_bush_b'], 0, 1024), 'scrub_b': ('wild_rooibos_bush', ['wild_rooibos_bush_c'], 0, 1024), 'scrub_c': ('wild_rooibos_bush', ['wild_rooibos_bush_e'], 0, 1024),
 'tuft_a': ('grass_medium_01', ['grass_medium_01_tall_a'], 0, 512), 'tuft_b': ('grass_medium_01', ['grass_medium_01_mid_b'], 0, 512), 'tuft_c': ('shrub_03', ['shrub_03_a'], 0, 512),
}
buf = bytearray(); index = {}; tex = {}; random.seed(4)
def add(a): 
    while len(buf) % 4: buf.append(0)
    o = len(buf); buf.extend(a.tobytes()); return o
def mesh_of(objs, ratio=None):
    bpy.ops.object.select_all(action='DESELECT'); c = []
    for o in objs: d = o.copy(); d.data = o.data.copy(); bpy.context.collection.objects.link(d); d.matrix_world = o.matrix_world; d.select_set(True); c.append(d)
    bpy.context.view_layer.objects.active = c[0]; bpy.ops.object.join() if len(c) > 1 else None; o = bpy.context.view_layer.objects.active; bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    if ratio is not None and ratio < .999:
        # scans come split at their texture seams: weld them so the surface thins as one piece (texture seams are kept by the tool)
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=1e-5); bpy.ops.object.mode_set(mode='OBJECT')
        m = o.modifiers.new('d', 'DECIMATE'); m.ratio = ratio; m.use_collapse_triangulate = True; bpy.ops.object.modifier_apply(modifier='d')
    return o
def arrays(o, k, shuffle):
    m = o.data; m.calc_loop_triangles(); T = [t for t in m.loop_triangles if t.material_index == k]
    if not T: return None
    if shuffle: # whole leaves in random order, so that drawing only the first part of the list still gives an even plant
        par = list(range(len(m.vertices)))
        def f(a):
            while par[a] != a: par[a] = par[par[a]]; a = par[a]
            return a
        for t in T: a, b, c = map(f, t.vertices); par[b] = a; par[f(c)] = a
        key = {}; T.sort(key=lambda t: key.setdefault(f(t.vertices[0]), random.random()))
    L = np.array([l for t in T for l in t.loops]); V = np.array([v for t in T for v in t.vertices]); co = np.array([v.co for v in m.vertices]); uv = m.uv_layers.active.data; N = m.corner_normals
    P = co[V]; P = np.c_[P[:, 0], P[:, 2], -P[:, 1]]; n = np.array([N[int(l)].vector for l in L]); n = np.c_[n[:, 0], n[:, 2], -n[:, 1]]; U = np.array([uv[int(l)].uv for l in L])
    return P, n, U
def pack(P, n, U, c, s, uo, us):
    q = np.round((P - c) / s * 32767).astype(np.int16); nn = np.clip(np.round(n * 127), -127, 127).astype(np.int8); u = np.round((U - uo) / us * 65535).astype(np.uint16)
    key = np.c_[q, nn, u].astype(np.int64); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); order = np.argsort(first); rank = np.empty_like(order); rank[order] = np.arange(len(order)); first = first[order]
    assert len(first) < 65536; return {'n': len(first), 'i': len(inv), 'p': add(np.c_[q[first], np.zeros(len(first), np.int16)]), 'nr': add(np.c_[nn[first], np.zeros(len(first), np.int8)]), 'u': add(u[first]), 'ix': add(rank[inv].astype(np.uint16))}
for name, (src, parts, tris, size) in I.items():
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=f'{SRC}/{src}/{src}.gltf'); O = [o for o in bpy.data.objects if o.type == 'MESH']
    if parts: O = [o for o in O if any(o.name == p[:-1] if p.endswith('$') else o.name.startswith(p) for p in parts)]
    if parts and '_LOD' in O[0].name: O = [o for o in O if o.name.endswith('LOD0')]
    bpy.context.view_layer.update(); total = sum(len(p.vertices) - 2 for o in O for p in o.data.polygons); plant = tris == 0; full = mesh_of(O, None if plant else tris / total); levels = [full] if plant else [full, mesh_of(O, tris * .3 / total)] + ([mesh_of(O, tris * .1 / total)] if tris > 900 else [])
    mats = [s.material for s in full.material_slots]; A = [[arrays(o, k, plant) for k in range(len(mats))] for o in levels]; allP = np.concatenate([a[0] for a in A[0] if a]); lo, hi = allP.min(0), allP.max(0); base = np.array([(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2]); s = float(max(np.abs(a[0] - base).max() for L in A for a in L if a)) * 1.0001
    e = {'s': s, 'box': [round(float(x), 3) for x in (hi - lo)], 'plant': plant, 'lod': []}
    for L in A:
        q = []
        for k, a in enumerate(L):
            if not a: continue
            if not next(x for x in json.load(open(f'{SRC}/{src}/{src}.gltf'))['materials'] if x['name'] == re.sub(r'\.\d{3}$', '', mats[k].name))['pbrMetallicRoughness'].get('baseColorTexture'): continue  # clear covers
            key = mats[k].name; d = json.load(open(f'{SRC}/{src}/{src}.gltf')); key = key if any(x['name'] == key for x in d['materials']) else key.rsplit('.', 1)[0]; uo, us = a[2].min(0), np.maximum(np.ptp(a[2], 0), 1e-6); m = pack(*a, base, s, uo, us); m.update(m=key, uo=[float(x) for x in uo], us=[float(x) for x in us]); q.append(m)
            mm = next(x for x in d['materials'] if x['name'] == key); img = lambda t: None if t is None else os.path.basename(d['images'][d['textures'][t['index']]['source']]['uri']); pb = mm['pbrMetallicRoughness']
            tex.setdefault(key, {'src': src, 'diff': img(pb.get('baseColorTexture')), 'arm': img(pb.get('metallicRoughnessTexture')), 'nor': img(mm.get('normalTexture')), 'alpha': mm.get('alphaMode', 'OPAQUE') != 'OPAQUE', 'size': 0}); tex[key]['size'] = max(tex[key]['size'], size)
        e['lod'].append(q)
    index[name] = e; print(name, total, [sum(m['i'] // 3 for m in L) for L in e['lod']], e['box'], flush=True)
j = json.dumps({'items': index, 'tex': {k: {x: (bool(v[x]) if x != 'size' else v[x]) for x in ('diff', 'arm', 'nor', 'alpha')} for k, v in tex.items()}}, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4)
os.makedirs(f'{OUT}/models', exist_ok=True); os.makedirs(f'{OUT}/textures/items', exist_ok=True); open(f'{OUT}/models/items.bin', 'wb').write(gzip.compress(np.uint32(len(j)).tobytes() + j + bytes(buf), 9))
from PIL import Image
for k, v in tex.items():
    d = f"{SRC}/{v['src']}/textures/"
    if v['diff']:
        im = Image.open(d + v['diff']).convert('RGB')
        if v['alpha']:
            al = d + v['diff'].replace('_diff_', '_alpha_').rsplit('.', 1)[0] + '.png'
            if os.path.exists(al): im.putalpha(Image.open(al).convert('L'))
            elif Image.open(d + v['diff']).mode == 'RGBA': im = Image.open(d + v['diff'])
            else: print('no alpha', k, v['diff'])
        im.resize((v['size'],) * 2, Image.LANCZOS).save(f'{OUT}/textures/items/{k}.webp', quality=82, method=6)
    for t, q in (('nor', 84), ('arm', 74)):
        if v[t]: Image.open(d + v[t]).convert('RGB').resize((max(512, v['size'] // 2),) * 2, Image.LANCZOS).save(f'{OUT}/textures/items/{k}_{t}.webp', quality=q, method=6)
print('items.bin', os.path.getsize(f'{OUT}/models/items.bin') / 1e6, 'MB; textures', sum(os.path.getsize(f'{OUT}/textures/items/{f}') for f in os.listdir(f'{OUT}/textures/items')) / 1e6, 'MB')
