"""Photo-scanned surfaces and photographed skies from Poly Haven (CC0) -> ghost/assets/textures/{world,sky}
usage: python surfaces.py <folder with t/ (2k jpg) and h/ (4k hdr)> <out folder>
Surface normal files hold the slope in red and green and the roughness in blue. Sky files hold light c as (c/(c+2))^(1/2.2)."""
import sys, os
import numpy as np
from PIL import Image
S, O = sys.argv[1:3]
SURF = {'sand': ('gravelly_sand', 2048), 'dirt': ('dirt_floor', 1024), 'gravel': ('rocky_trail', 2048), 'cracked': ('sandstone_cracks', 1024), 'mud': ('sandstone_cracks', 0), 'plaster': ('grey_plaster_02', 2048), 'worn': ('worn_plaster_wall', 1024), 'peel': ('peeling_painted_wall', 1024), 'ruin': ('damaged_plaster', 1024),
        'conc': ('concrete_wall_008', 1024), 'wood': ('rough_wood', 1024), 'planks': ('weathered_planks', 1024), 'flake': ('wood_peeling_paint_weathered', 1024), 'rust': ('rusty_metal_02', 1024), 'metal': ('green_metal_rust', 1024), 'corr': ('corrugated_iron_03', 1024), 'linen': ('rough_linen', 1024), 'hessian': ('hessian_230', 1024), 'leather': ('fabric_leather_02', 512), 'brick': ('red_brick', 1024), 'palm': ('palm_tree_bark', 512)}
os.makedirs(f'{O}/world', exist_ok=True); os.makedirs(f'{O}/sky', exist_ok=True); tot = 0
for k, (n, r) in SURF.items():
    if not r: continue
    d = Image.open(f'{S}/t/{n}_diff.jpg').convert('RGB').resize((r, r), Image.LANCZOS); d.save(f'{O}/world/{k}.webp', quality=78, method=6); lin = (np.asarray(d) / 255.) ** 2.2; m = (lin.mean((0, 1)) ** (1 / 2.2) * 255).astype(int)
    q = min(r, 1024); a = np.asarray(Image.open(f'{S}/t/{n}_nor_gl.jpg').convert('RGB').resize((q, q), Image.LANCZOS)).copy(); a[..., 2] = np.asarray(Image.open(f'{S}/t/{n}_rough.jpg').convert('L').resize((q, q), Image.LANCZOS)); Image.fromarray(a).save(f'{O}/world/{k}_n.webp', quality=84, method=6)
    tot += os.path.getsize(f'{O}/world/{k}.webp') + os.path.getsize(f'{O}/world/{k}_n.webp'); print(k, '0x%02x%02x%02x' % tuple(m), 'rough %.2f' % (a[..., 2].mean() / 255))
def hdr(f):
    b = open(f, 'rb').read(); i = b.index(b'\n\n') + 2; j = b.index(b'\n', i); h, w = int(b[i:j].split()[1]), int(b[i:j].split()[3]); p = j + 1; out = np.zeros((h, w, 4), np.uint8); a = np.frombuffer(b, np.uint8)
    for y in range(h):
        p += 4
        for c in range(4):
            x = 0
            while x < w:
                n = b[p]; p += 1
                if n > 128: out[y, x:x + n - 128, c] = b[p]; p += 1; x += n - 128
                else: out[y, x:x + n, c] = a[p:p + n]; p += n; x += n
    return (out[..., :3] * np.ldexp(1.0, out[..., 3].astype(int) - 136)[..., None]).astype(np.float32)
for k, n in {'day': 'qwantani_late_afternoon_puresky', 'gold': 'qwantani_sunset_puresky', 'dusk': 'qwantani_dusk_2_puresky'}.items():
    q = hdr(f'{S}/h/{n}.hdr')[:1088]; c = np.minimum(q, 60); v = (c / (c + 2)) ** (1 / 2.2); rng = np.random.default_rng(1); v = np.clip(v * 255 + rng.random(v.shape) - .5, 0, 255).astype(np.uint8); Image.fromarray(v).save(f'{O}/sky/{k}.webp', quality=88, method=6); tot += os.path.getsize(f'{O}/sky/{k}.webp')
    print(k, q[:1000].mean((0, 1)), 'horizon', q[980:1010].mean((0, 1)), os.path.getsize(f'{O}/sky/{k}.webp') // 1000, 'KB')
print(tot / 1e6, 'MB')
