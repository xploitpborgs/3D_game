"""Models the vehicles of Ghost Company in Blender and writes ghost/src/assets/props.bin.
   python vehicles.py <output file> [only these names]     (needs: pip install bpy numpy)
Game axes throughout: x across, y up, z forward. Metres."""
import bpy, bmesh, gzip, json, math, struct, sys, os, random
import numpy as np
from mathutils import Vector, Matrix, Euler
from mathutils.bvhtree import BVHTree
OUT = sys.argv[1]; ONLY = sys.argv[2:]; random.seed(4)
PI = math.pi; sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(max(0, min(1, (x - a) / (b - a)))); HEX = lambda h: tuple(((h >> s) & 255) / 255 for s in (16, 8, 0))
WHITE = 0xffffff

def new(bm, name='o'):
    m = bpy.data.meshes.new(name); bm.to_mesh(m); bm.free(); o = bpy.data.objects.new(name, m); bpy.context.scene.collection.objects.link(o); return o
def mod(o, kind, **kw):
    m = o.modifiers.new('m', kind)
    for k, v in kw.items(): setattr(m, k, v)
    dg = bpy.context.evaluated_depsgraph_get(); n = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); old = o.data; o.data = n; bpy.data.meshes.remove(old); return o
def bevel(o, w=.02, seg=2, ang=30): return mod(o, 'BEVEL', width=w, segments=seg, limit_method='ANGLE', angle_limit=math.radians(ang), use_clamp_overlap=True)
def volume(me):
    bm = bmesh.new(); bm.from_mesh(me); v = bm.calc_volume(signed=False); bm.free(); return v
def tidy(o):
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-4); bmesh.ops.dissolve_degenerate(bm, dist=1e-4, edges=bm.edges); bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if len(e.link_faces) == 1], sides=0); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free()
def cut(o, *cs):
    """Subtract each cutter in turn. Blender's boolean sometimes returns nonsense, so every cut is checked and retried slightly shifted."""
    for c in cs:
        tidy(o); old = o.data; v0 = volume(old); lo = [min(v.co[k] for v in old.vertices) for k in range(3)]; hi = [max(v.co[k] for v in old.vertices) for k in range(3)]; vc = volume(c.data); done = False
        for t in range(12):
            m = o.modifiers.new('b', 'BOOLEAN'); m.operation = 'DIFFERENCE'; m.object = c; m.solver = 'EXACT' if t % 4 != 3 else 'FLOAT'; n = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); o.modifiers.clear()
            if len(n.vertices) > 7 and v0 - vc * 1.02 - 1e-4 <= volume(n) <= v0 + 1e-4 and all(min(v.co[k] for v in n.vertices) >= lo[k] - 1e-3 and max(v.co[k] for v in n.vertices) <= hi[k] + 1e-3 for k in range(3)): o.data = n; done = True; break
            c.location = [random.uniform(-.0008, .0008) * (1 + t) for _ in range(3)]; bpy.context.view_layer.update()
        if not done: print('  a cut was skipped', [round(x, 2) for x in c.data.vertices[0].co])
        bpy.data.objects.remove(c)
    return o
def slices(bm, ys=(), zs=(), xs=()):
    for ax, l in ((1, ys), (2, zs), (0, xs)):
        for v in l:
            n = [0, 0, 0]; n[ax] = 1; c = [0, 0, 0]; c[ax] = v; bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=c, plane_no=n)
def side(poly, hw, x0=None, grid=None, fn=None):
    """Extrude a (z, y) outline across x; `fn` then shapes every point."""
    bm = bmesh.new(); a = -hw if x0 is None else x0; b = hw; f = bm.faces.new([bm.verts.new((a, y, z)) for z, y in poly]); r = bmesh.ops.extrude_face_region(bm, geom=[f]); bmesh.ops.translate(bm, vec=(b - a, 0, 0), verts=[v for v in r['geom'] if isinstance(v, bmesh.types.BMVert)]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if grid: slices(bm, *grid)
    if fn:
        for v in bm.verts: v.co = Vector(fn(*v.co))
    return new(bm)
def front(poly, z0, z1):
    bm = bmesh.new(); f = bm.faces.new([bm.verts.new((x, y, z0)) for x, y in poly]); r = bmesh.ops.extrude_face_region(bm, geom=[f]); bmesh.ops.translate(bm, vec=(0, 0, z1 - z0), verts=[v for v in r['geom'] if isinstance(v, bmesh.types.BMVert)]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); return new(bm)
def box(c, s, r=(0, 0, 0), bev=.008, seg=2):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1, matrix=Matrix.Translation(c) @ Euler(r, 'XYZ').to_matrix().to_4x4() @ Matrix.Diagonal((*s, 1))); o = new(bm); return bevel(o, min(bev, min(s) * .45), seg) if bev else o
def cyl(c, r, l, ax='x', n=20, r2=None, rot=None, bev=0):
    R = rot or {'x': Euler((0, PI / 2, 0)), 'y': Euler((PI / 2, 0, 0)), 'z': Euler((0, 0, 0))}[ax]; bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=n, radius1=r, radius2=r if r2 is None else r2, depth=l, matrix=Matrix.Translation(c) @ R.to_matrix().to_4x4()); o = new(bm); return bevel(o, bev, 2) if bev else o
def tube(pts, r, n=8):
    bm = bmesh.new(); rings = []; P = [Vector(p) for p in pts]
    for i, p in enumerate(P):
        t = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized(); u = t.cross(Vector((0, 1, 0)) if abs(t.y) < .9 else Vector((1, 0, 0))).normalized(); w = t.cross(u); rings.append([bm.verts.new(p + u * math.cos(a) * r + w * math.sin(a) * r) for a in [2 * PI * k / n for k in range(n)]])
    for a, b in zip(rings, rings[1:]):
        for k in range(n): bm.faces.new((a[k], a[(k + 1) % n], b[(k + 1) % n], b[k]))
    bm.faces.new(rings[0]); bm.faces.new(rings[-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); return new(bm)
def lathe(prof, c, ax='x', n=40, flip=1, rad=None):
    """prof: (radius, offset along the axis)."""
    bm = bmesh.new(); rings = []
    for k in range(n):
        a = 2 * PI * k / n; rings.append([bm.verts.new((c[0] + o * flip, c[1] + math.cos(a) * (rad(r, o, k) if rad else r), c[2] + math.sin(a) * (rad(r, o, k) if rad else r)) if ax == 'x' else (c[0] + math.cos(a) * r, c[1] + math.sin(a) * r, c[2] + o * flip)) for r, o in prof])
    for k in range(n):
        for j in range(len(prof) - 1): bm.faces.new((rings[k][j], rings[(k + 1) % n][j], rings[(k + 1) % n][j + 1], rings[k][j + 1]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); return new(bm)

class Car:
    def __init__(s): s.parts = []; s.sm = {}
    def add(s, slot, o, col=WHITE, smooth=35):
        o['slot'] = slot; o['col'] = col; o['sm'] = smooth; s.parts.append(o); return o
    def both(s, slot, make, col=WHITE, smooth=35):
        for k in (-1, 1): s.add(slot, make(k), col, smooth)
    def wheel(s, x, z, r, w, k, lugs=26, rim=0xb9b4a8, nuts=6, hub=.0, steel=True):
        n = lugs * 2; h = w / 2; rr = r * .58; c = (x, r - .012, z)
        tread = lambda q, o, i: q + (.0 if abs(o) > h * .97 or q < r * .97 else (.017 * (r / .4) if ((i + (1 if o > 0 else 0)) % 2) else -.006))
        s.add('rubber', lathe([(rr, -h * .8), (rr + .012, -h * .92), (r * .8, -h), (r * .93, -h * .98), (r * .985, -h * .84), (r, -h * .8), (r, -h * .1), (r * .965, -h * .08), (r * .965, h * .08), (r, h * .1), (r, h * .8), (r * .985, h * .84), (r * .93, h * .98), (r * .8, h), (rr + .012, h * .92), (rr, h * .8)], c, n=n, rad=tread), 0x23211f, 40)
        d = -h * .35 if hub else h * .25; s.add('steel', lathe([(rr, -h * .85), (rr * .97, h * .82), (rr * .985, h * .9), (rr * .9, h * .8), (rr * .86, d), (rr * .6, d + .012), (rr * .5, d + .05), (rr * .33, d + .055), (rr * .3, d + .1 + hub), (0.002, d + .105 + hub)], c, flip=k), rim, 40)
        for i in range(nuts):
            a = 2 * PI * i / nuts; s.add('steel', cyl((x + k * (d + .06), c[1] + math.cos(a) * rr * .42, z + math.sin(a) * rr * .42), .014 * r / .4, .03, 'x', 6), 0x6a6660); a += PI / nuts; s.add('trim', cyl((x + k * (d + .013), c[1] + math.cos(a) * rr * .72, z + math.sin(a) * rr * .72), rr * .115, .012, 'x', 12), 0x0d0c0b)
        s.add('rubber', lathe([(r * .82, h * 1.0), (r * .84, h * 1.012), (r * .86, h * 1.0)], c, flip=k), 0x2c2a27)

# ---------------------------------------------------------------- shared car building
def arches(o, zs, r, y, x0): return cut(o, *[cyl((k * (x0 + .3), y, z), r, .9, 'x', 32) for z in zs for k in (-1, 1)])
def grooves(o, lines, x, w=.009, d=.05):
    cs = []
    for (z0, y0), (z1, y1) in lines:
        L = math.hypot(z1 - z0, y1 - y0); a = math.atan2(y1 - y0, z1 - z0)
        for k in (-1, 1): cs.append(box((k * (x + d / 2), (y0 + y1) / 2, (z0 + z1) / 2), (d, w, L + w), (-a, 0, 0), 0))
    return cut(o, *cs)
def handle(c, x, y, z, k, col=0x24221f): c.add('trim', box((k * (x + .004), y, z), (.012, .034, .15), bev=.005), 0x171513); c.add('trim', box((k * (x + .022), y + .004, z), (.014, .018, .14), bev=.006), col)
def mirror(c, x, y, z, s=1, col=0x1d1b19):
    for k in (-1, 1): c.add('trim', tube([(k * x, y, z), (k * (x + .09 * s), y + .03, z + .02)], .012 * s), col); c.add('trim', box((k * (x + .15 * s), y + .06 * s, z + .03), (.15 * s, .13 * s, .07 * s), bev=.02, seg=3), col); c.add('chrome', box((k * (x + .15 * s), y + .06 * s, z - .008), (.12 * s, .1 * s, .004), bev=0), 0xcfd4d8)

def pickup():
    c = Car(); W = .89; Wy = lambda y: 1 - .045 * sm(.75, .42, y) - .03 * sm(.92, 1.14, y) + .012 * math.exp(-((y - .93) / .03) ** 2)
    nose = lambda z: 1 - .11 * sm(1.75, 2.62, z) ** 1.6 - .02 * sm(-2.2, -2.62, z); shape = lambda x, y, z: (x * Wy(y) * nose(z), y + (.03 * (1 - (x / W) ** 2) if y > .98 and z > .9 else 0), z - .1 * (x / W) ** 2 * sm(2.2, 2.6, z))
    P = [(-2.6, .55), (-2.62, 1.12), (.96, 1.13), (1.9, 1.065), (2.4, .99), (2.56, .9), (2.57, .62), (2.5, .5), (2.0, .42), (-2.3, .46)]
    G = ([.6, .72, .84, .9, .93, .96, 1.03], [-2.3 + .3 * i for i in range(17)], [-.6, -.3, 0, .3, .6]); b = side(P, W, grid=G, fn=shape); b = bevel(b, .028, 3, 32)
    b = arches(b, (-1.52, 1.55), .47, .39, W); b = cut(b, box((0, 1.02, -1.79), (1.5, .8, 1.5), bev=.02)); b = grooves(b, [((1.02, .5), (1.02, 1.2)), ((.02, .52), (.02, 1.2)), ((-.93, .52), (-.93, 1.2)), ((-.93, .52), (1.02, .52)), ((-.98, .46), (-.98, 1.2)), ((1.02, 1.05), (2.3, .945))], .83)
    b = cut(b, box((0, .8, 2.6), (1.12, .2, .16), bev=0), *[box((k * .7, .83, 2.55), (.27, .19, .22), bev=.02) for k in (-1, 1)], *[box((k * .3, 1.13, 1.55), (.012, .06, .9), (.06, 0, 0), 0) for k in (-1, 1)]); c.add('paint', b)
    CY = lambda y: 1 - .2 * sm(1.08, 1.8, y) ** 1.1; cs = lambda x, y, z: (x * CY(y), y + .025 * (1 - (x / .83) ** 2) * sm(1.6, 1.76, y), z - .07 * (x / .83) ** 2 * (1 if z > .2 else -.3)); Q = [(-.96, 1.06), (1.0, 1.08), (.38, 1.74), (-.74, 1.765)]; GG = ([1.2, 1.35, 1.5, 1.65], [-.6, -.2, .2, .6], [-.5, 0, .5])
    cab = bevel(side(Q, .84, grid=GG, fn=cs), .04, 4, 35); q = [(-.94, 1.05), (.965, 1.05), (.36, 1.715), (-.715, 1.735)]; glass = side(q, .815, grid=GG, fn=cs)
    cab = cut(cab, bevel(side([(.09, 1.17), (.72, 1.17), (.3, 1.645), (.09, 1.65)], 1.2), .03, 3), bevel(side([(-.79, 1.17), (.0, 1.17), (.0, 1.65), (-.65, 1.66)], 1.2), .03, 3)); cab = cut(cab, bevel(front([(-.72, 1.155), (.72, 1.155), (.6, 1.67), (-.6, 1.67)], .15, 1.4), .05, 3)); cab = cut(cab, bevel(front([(-.6, 1.24), (.6, 1.24), (.53, 1.62), (-.53, 1.62)], -1.4, -.5), .05, 3)); cab = grooves(cab, [((.045, 1.0), (.045, 1.72))], .66, d=.2); c.add('paint', cab); c.add('glass', glass, 0x15191b)
    c.add('trim', box((0, .72, -1.79), (1.5, .02, 1.5), bev=0), 0x2a2825)
    for i in range(9): c.add('trim', box((-.66 + i * .165, .735, -1.79), (.05, .018, 1.46), bev=.006), 0x33302c)
    c.add('trim', side([(2.5, .36), (2.66, .4), (2.69, .56), (2.6, .66), (2.42, .62)], .87, grid=((), (), [-.7, -.4, 0, .4, .7]), fn=lambda x, y, z: (x * (1 if z > 2.5 else .98), y, z - .22 * abs(x / .87) ** 3)), 0x55524c); c.add('steel', box((0, .52, -2.68), (1.66, .15, .12), bev=.02), 0x8d8a82); c.add('trim', box((0, .53, 2.68), (.52, .11, .02), bev=.004), 0xd8d4c6)
    for i in range(4): c.add('trim', box((0, .735 + i * .043, 2.53), (1.1, .016, .05), bev=.004), 0x3a3733)
    c.add('trim', box((0, .8, 2.47), (1.12, .22, .02), bev=0), 0x0c0b0a); c.add('chrome', box((0, .8, 2.565), (.2, .07, .02), bev=.02, seg=3), 0xbdb9b0)
    for k in (-1, 1):
        c.add('chrome', box((k * .7, .83, 2.455), (.25, .17, .03), (0, k * -.1, 0), .02), 0x9aa0a4); c.add('lamp', cyl((k * .71, .83, 2.485), .066, .03, 'z', 20)); c.add('amber', box((k * .815, .83, 2.44), (.05, .14, .05), (0, k * .5, 0), .01), 0xd9822b); c.add('red', box((k * .8, .9, -2.6), (.12, .32, .05), bev=.012), 0x8c1b14); c.add('trim', box((k * .74, .33, -2.02), (.26, .3, .012), bev=.003), 0x141312)
        handle(c, .872, .98, -.72, k); handle(c, .872, .98, .2, k); c.add('steel', tube([(k * .84, .36, -.95), (k * .86, .34, -.8), (k * .86, .34, .85), (k * .84, .36, 1.0)], .03), 0x2c2a27); c.add('trim', box((k * .2, 1.17, .93), (.42, .012, .016), (0, 0, 0), .003), 0x111010); c.add('steel', tube([(k * .7, 1.1, -1.12), (k * .68, 1.72, -1.1), (k * .6, 1.82, -1.1), (0, 1.84, -1.1)], .03, 10), 0x2c2a27); c.add('steel', tube([(k * .7, 1.1, -1.95), (k * .68, 1.72, -1.12)], .024, 8), 0x2c2a27)
    mirror(c, .8, 1.16, .74); c.add('trim', box((0, .42, 0), (1.3, .16, 4.4), bev=0), 0x100f0e); c.add('steel', tube([(.5, .34, -1.6), (.55, .32, -2.4), (.62, .3, -2.68)], .03), 0x4a443c); c.add('steel', tube([(-.62, 1.12, 1.25), (-.62, 1.75, 1.05)], .004, 5), 0x1b1a18)
    for z in (-1.52, 1.55):
        for k in (-1, 1): c.wheel(k * .765, z, .39, .25, k)
    return c

def suv():
    c = Car(); W = .97; Wy = lambda y: 1 - .05 * sm(.75, .42, y) - .035 * sm(.98, 1.24, y) + .014 * math.exp(-((y - 1.0) / .035) ** 2); shape = lambda x, y, z: (x * Wy(y) * (1 - .1 * sm(1.7, 2.5, z) ** 1.5 - .05 * sm(-2.0, -2.5, z)), y + (.035 * (1 - (x / W) ** 2) if y > 1.0 and z > 1.0 else 0), z - .11 * (x / W) ** 2 * sm(2.0, 2.45, z) + .08 * (x / W) ** 2 * sm(-2.1, -2.45, z))
    P = [(-2.42, .6), (-2.46, 1.2), (1.12, 1.21), (1.95, 1.15), (2.34, 1.06), (2.44, .95), (2.45, .62), (2.38, .52), (1.9, .44), (-2.1, .48)]; G = ([.62, .75, .88, .95, 1.0, 1.05, 1.12], [-2.2 + .3 * i for i in range(16)], [-.65, -.32, 0, .32, .65])
    b = arches(bevel(side(P, W, grid=G, fn=shape), .035, 3, 32), (-1.42, 1.46), .5, .41, W); b = grooves(b, [((1.12, .54), (1.12, 1.3)), ((.08, .54), (.08, 1.3)), ((-.86, .8), (-.86, 1.3)), ((-.72, .54), (-.9, .84)), ((-.72, .54), (1.12, .54)), ((1.12, 1.12), (2.2, 1.02))], .9)
    b = cut(b, box((0, .86, 2.47), (1.1, .22, .18), bev=0), *[box((k * .73, .88, 2.42), (.3, .2, .24), bev=.02) for k in (-1, 1)]); c.add('paint', b)
    CY = lambda y: 1 - .17 * sm(1.18, 1.92, y) ** 1.1; cs = lambda x, y, z: (x * CY(y), y + .035 * (1 - (x / .9) ** 2) * sm(1.7, 1.88, y), z - .08 * (x / .9) ** 2 * (1 if z > .4 else (-.5 if z < -1.6 else 0))); GG = ([1.35, 1.5, 1.65, 1.8], [-2, -1.5, -1, -.5, 0, .5], [-.55, 0, .55])
    cab = bevel(side([(-2.42, 1.16), (1.16, 1.17), (.5, 1.87), (-2.2, 1.9)], .91, grid=GG, fn=cs), .05, 4, 35); glass = side([(-2.39, 1.15), (1.12, 1.15), (.48, 1.84), (-2.17, 1.87)], .885, grid=GG, fn=cs)
    wins = [[(.16, 1.26), (.88, 1.26), (.42, 1.77), (.16, 1.78)], [(-.8, 1.26), (.05, 1.26), (.05, 1.78), (-.8, 1.79)], [(-2.16, 1.27), (-.92, 1.26), (-.92, 1.79), (-2.04, 1.79)]]; cab = cut(cab, *[bevel(side(w, 1.3), .035, 3) for w in wins]); cab = cut(cab, bevel(front([(-.8, 1.25), (.8, 1.25), (.68, 1.8), (-.68, 1.8)], .2, 1.6), .06, 3)); cab = cut(cab, bevel(front([(-.72, 1.3), (.72, 1.3), (.62, 1.76), (-.62, 1.76)], -2.8, -1.9), .06, 3)); c.add('paint', cab); c.add('glass', glass, 0x0f1213)
    c.add('trim', side([(2.36, .4), (2.52, .44), (2.56, .62), (2.48, .7), (2.3, .66)], .93, grid=((), (), [-.75, -.45, 0, .45, .75]), fn=lambda x, y, z: (x, y, z - .24 * abs(x / .93) ** 3)), 0x4a4843); c.add('trim', box((0, .58, -2.52), (1.72, .2, .14), bev=.03, seg=3), 0x4a4843)
    for i in range(5): c.add('chrome', box((0, .78 + i * .042, 2.41), (1.06, .014, .04), bev=.004), 0x8d8a84)
    c.add('trim', box((0, .86, 2.36), (1.1, .22, .02), bev=0), 0x0c0b0a)
    for k in (-1, 1):
        c.add('chrome', box((k * .73, .88, 2.32), (.28, .18, .03), (0, k * -.12, 0), .02), 0xa8adb0); c.add('lamp', cyl((k * .68, .88, 2.355), .062, .03, 'z', 20)); c.add('lamp', cyl((k * .81, .88, 2.33), .05, .03, 'z', 18)); c.add('red', box((k * .86, 1.02, -2.42), (.12, .3, .06), bev=.015), 0x8c1b14); [handle(c, .952, 1.08, z, k, 0xb8b4ac) for z in (.28, -.62)]; c.add('trim', box((k * .975, .74, .15), (.05, .07, 1.7), bev=.012), 0x2a2826)
        c.add('steel', tube([(k * .74, 1.98, -1.9), (k * .74, 1.98, .3)], .017), 0x24221f); c.add('steel', box((k * .9, .36, .1), (.2, .035, 1.9), bev=.012), 0x33302c)
        for z in (-1.8, -.8, .2): c.add('steel', cyl((k * .74, 1.93, z), .012, .1, 'y', 8), 0x24221f)
    for z in [-1.85 + .27 * i for i in range(9)]: c.add('steel', tube([(-.74, 1.985, z), (.74, 1.985, z)], .012, 6), 0x24221f)
    c.add('trim', box((0, 2.08, -1.3), (.8, .18, .7), bev=.03, seg=3), 0x2c2a26); mirror(c, .87, 1.26, .86, 1.15, 0xc9c6bd); c.add('trim', box((0, .46, 0), (1.4, .16, 4.2), bev=0), 0x100f0e)
    sp = Car(); sp.wheel(0, 0, .4, .25, 1)
    for o in sp.parts: o.data.transform(Matrix.Translation((.12, 1.0, -2.58)) @ Euler((0, PI / 2, 0)).to_matrix().to_4x4() @ Matrix.Translation((0, -.39, 0))); c.parts.append(o)
    for z in (-1.42, 1.46):
        for k in (-1, 1): c.wheel(k * .83, z, .42, .27, k, rim=0xc9c6be)
    return c

def mrap():
    c = Car(); T = 0xffffff; W = 1.18
    hull = lambda x, y, z: (x * (1 - .55 * sm(1.12, .72, y) - .09 * sm(1.75, 2.82, y)), y, z)
    P = [(-3.0, 1.1), (-3.02, 2.0), (-2.86, 2.78), (.95, 2.76), (1.62, 1.98), (1.62, .95), (1.3, .72), (-2.6, .72)]; b = bevel(side(P, W, grid=([1.12, 1.4, 1.75, 2.0, 2.3, 2.6], [-2.5 + .4 * i for i in range(10)], [-.7, 0, .7]), fn=hull), .022, 2, 20)
    b = arches(b, (-1.95,), .72, .56, W); W1 = [(1.0, 2.08), (1.22, 2.08), (.86, 2.52), (.3, 2.52), (.3, 2.08)]; side_w = [[(.36, 2.1), (1.12, 2.1), (.84, 2.5), (.36, 2.5)]] + [[(z, 2.12), (z + .62, 2.12), (z + .62, 2.48), (z, 2.48)] for z in (-.62, -1.5, -2.38)]
    for w in side_w: b = cut(b, *[bevel(side(w, k * 1.5 if k > 0 else k * 1.02, x0=k * 1.02 if k > 0 else k * 1.5), .02, 2) for k in (1, -1)])
    b = cut(b, *[bevel(front([(k * .07, 2.02), (k * .92, 2.02), (k * .84, 2.62), (k * .07, 2.62)], 1.0, 1.9), .02, 2) for k in (1, -1)]) if False else b
    b = grooves(b, [((.24, 1.1), (.24, 2.62)), ((1.34, 1.1), (1.34, 2.2)), ((.24, 1.1), (1.34, 1.1))], 1.09, w=.014, d=.14); c.add('paint', b)
    hood = lambda x, y, z: (x * (1 - .13 * sm(1.7, 3.2, z) - .04 * sm(1.4, 1.95, y)), y, z); h = bevel(side([(1.5, .95), (1.5, 1.96), (2.9, 1.74), (3.16, 1.6), (3.2, 1.0), (3.0, .85)], 1.02, grid=([1.2, 1.5], [1.8, 2.2, 2.6], [-.5, 0, .5]), fn=hood), .03, 3, 25); h = arches(h, (2.12,), .7, .56, .98); h = cut(h, box((0, 1.33, 3.2), (1.0, .46, .16), bev=0), *[box((k * .5, 1.86, 2.25 + i * .09), (.5, .06, .025), (.16, 0, 0), 0) for i in range(5) for k in (-1, 1)]); c.add('paint', h)
    for i in range(7): c.add('paint', box((-.42 + i * .14, 1.33, 3.17), (.035, .46, .05), bev=.008))
    c.add('trim', box((0, 1.33, 3.09), (1.0, .46, .02), bev=0), 0x0b0a09); c.add('paint', bevel(front([(-1.2, .78), (1.2, .78), (1.2, 1.02), (1.05, 1.1), (-1.05, 1.1), (-1.2, 1.02)], 3.2, 3.36), .015, 2), 0xc9c0b0)
    for k in (-1, 1): # each side
        for w, n in ((((.36, 2.1), (1.12, 2.1), (.84, 2.5), (.36, 2.5)), 0), (((-.62, 2.12), (0, 2.12), (0, 2.48), (-.62, 2.48)), 1), (((-1.5, 2.12), (-.88, 2.12), (-.88, 2.48), (-1.5, 2.48)), 1), (((-2.38, 2.12), (-1.76, 2.12), (-1.76, 2.48), (-2.38, 2.48)), 1)):
            c.add('glass', side(w, 1.055 if k > 0 else -1.0, x0=1.0 if k > 0 else -1.055), 0x1a2422); zc = sum(q[0] for q in w) / 4; zl = max(q[0] for q in w) - min(q[0] for q in w)
            for y in (2.06, 2.55): c.add('paint', box((k * (1.135 if y < 2.2 else 1.095), y, zc), (.05, .06, zl + .1), bev=.01), 0xe8e0d0)
            for i in range(5): c.add('steel', cyl((k * 1.165, 2.06, zc - zl / 2 + i * zl / 4), .013, .02, 'x', 6), 0x8d8168)
        c.add('glass', front([(k * .06, 2.03), (k * .9, 2.03), (k * .82, 2.62), (k * .06, 2.62)], 0, .05), 0x1a2422); g = c.parts[-1]
        for v in g.data.vertices: v.co.z += 1.655 - (v.co.y - 1.98) * .859
        for y, w0, w1 in ((1.99, .04, .95), (2.66, .04, .85)): c.add('paint', box((k * (w0 + w1) / 2, y + .02, 1.665 - (y - 1.98) * .859 + .02), (w1 - w0, .07, .06), (-.71, 0, 0), .01), 0xe8e0d0)
        c.add('paint', box((k * .925, 2.34, 1.36), (.07, .82, .06), (-.71, 0, k * .1), .01), 0xe8e0d0)
        fender = [(1.36, .98), (1.36, 1.2), (1.52, 1.42), (2.72, 1.42), (2.88, 1.2), (2.94, .98), (2.82, .98), (2.76, 1.16), (2.66, 1.31), (1.58, 1.31), (1.48, 1.16), (1.46, .98)]; c.add('paint', bevel(side(fender, 1.24 if k > 0 else -.86, x0=.86 if k > 0 else -1.24), .012, 2), 0xf2ead8)
        c.add('chrome', box((k * .74, 1.36, 3.17), (.3, .26, .08), bev=.02), 0x50493b); c.add('lamp', cyl((k * .74, 1.37, 3.22), .085, .03, 'z', 22)); c.add('amber', cyl((k * .92, 1.37, 3.17), .04, .05, 'z', 14), 0xd9822b)
        for i in (-.09, 0, .09): c.add('steel', tube([(k * .74 + i, 1.22, 3.24), (k * .74 + i, 1.52, 3.24)], .008, 6), 0x2c2a26)
        c.add('steel', tube([(k * .6, .92, 3.36), (k * .6, .92, 3.47), (k * .6, .84, 3.47), (k * .6, .84, 3.36)], .022, 8), 0x3a362e); c.add('paint', box((k * 1.0, .86, .75), (.34, .05, 1.1), bev=.012), 0xb8ae98); c.add('steel', tube([(k * .95, .86, 1.2), (k * .95, .58, 1.2), (k * .95, .58, .35), (k * .95, .86, .35)], .02), 0x3a362e); c.add('trim', box((k * .95, .58, .78), (.22, .03, .8), bev=.006), 0x2a2722)
        c.add('paint', box((k * 1.14, 1.42, -.72), (.24, .52, 1.0), bev=.02), 0xf6eedd); [c.add('steel', box((k * 1.27, 1.5, z), (.02, .1, .05), bev=.005), 0x2c2a26) for z in (-1.0, -.45)]
        c.add('steel', tube([(k * 1.17, 1.72, .36), (k * 1.23, 1.72, .36), (k * 1.23, 1.45, .36), (k * 1.17, 1.45, .36)], .012, 6), 0x2c2a26); c.add('red', box((k * .98, 1.25, -3.03), (.14, .1, .05), bev=.01), 0x7c1812); c.add('steel', cyl((k * .98, 2.8, -2.7), .035, .12, 'y', 10), 0x24211c); c.add('steel', tube([(k * .98, 2.85, -2.7), (k * 1.0, 3.9, -2.85), (k * 1.03, 4.9, -3.2)], .007, 5), 0x24211c); c.add('trim', box((k * 1.32, 2.2, 1.45), (.16, .34, .05), bev=.015), 0x2a2722); c.add('steel', tube([(k * 1.1, 2.0, 1.35), (k * 1.3, 2.05, 1.45)], .014, 6), 0x2a2722); c.add('trim', box((k * 1.0, .62, -2.72), (.42, .5, .014), bev=.003), 0x141312)
        [c.add('paint', box((k * .55, 2.8, z), (.7, .06, .5), bev=.015), 0xece4d2) for z in (-2.2,)]
    # rear door, ladder, spare, turret
    c.add('paint', box((0, 1.86, -3.03), (1.1, 1.5, .08), bev=.02), 0xf0e8d8); c.add('glass', box((0, 2.3, -3.075), (.42, .26, .03), bev=.02), 0x1a2422); c.add('steel', tube([(.4, 1.6, -3.1), (.4, 1.6, -3.15), (.4, 1.95, -3.15), (.4, 1.95, -3.1)], .014, 6), 0x2c2a26)
    for y in (1.5, 2.3): c.add('steel', cyl((-.58, y, -3.06), .03, .2, 'y', 10), 0x3a362e)
    for y in (.62, .88): c.add('steel', box((0, y, -3.16), (.9, .04, .16), bev=.008), 0x2f2b24)
    for x in (-.43, .43): c.add('steel', box((x, .84, -3.14), (.04, .5, .05), bev=.006), 0x2f2b24)
    for x, y in ((-.88, 1.75), (.88, 1.75)): c.add('trim', box((x, y, -3.12), (.36, .52, .2), bev=.05, seg=3), 0x6b6248)
    c.add('steel', cyl((0, 2.8, -.6), .6, .1, 'y', 28), 0x3a362e)
    for a in range(8):
        if a in (4,): continue
        t = a * PI / 4; c.add('paint', box((math.sin(t) * .62, 3.08, -.6 + math.cos(t) * .62), (.5, .5, .03), (0, t, 0), .008), 0xe8e0d0)
    c.add('steel', box((0, 3.1, .15), (.09, .13, .8), bev=.01), 0x1f1d1a); c.add('steel', cyl((0, 3.12, .9), .02, .9, 'z', 10), 0x1f1d1a); c.add('steel', cyl((0, 3.12, 1.36), .03, .1, 'z', 10), 0x1f1d1a); c.add('trim', box((.16, 3.08, .1), (.18, .2, .3), bev=.01), 0x4b5038); c.add('trim', box((0, .62, -.2), (1.0, .2, 5.4), bev=0), 0x14120f)
    for z in (-1.95, 0, 2.12):
        if z: c.add('steel', tube([(-.9, .56, z), (.9, .56, z)], .07, 10), 0x26231e); c.add('steel', cyl((0, .56, z), .19, .3, 'x', 16, bev=.04), 0x26231e)
    for z in (-1.95, 2.12):
        for k in (-1, 1): c.wheel(k * 1.0, z, .58, .4, k, lugs=20, rim=0x9a8c6c, nuts=10, hub=.05)
    return c

def lorry(kind):
    c = Car(); W = 1.12; cabf = lambda x, y, z: (x * (1 - .1 * sm(1.9, 2.95, y)), y + .05 * (1 - (x / W) ** 2) * sm(2.7, 2.95, y), z - .1 * (x / W) ** 2 * (1 if z > 2.4 else 0))
    b = bevel(side([(1.3, .95), (1.3, 2.9), (2.45, 2.92), (2.78, 1.95), (2.8, .95)], W, grid=([1.3, 1.6, 1.95, 2.2, 2.5, 2.75], [1.6, 2.0, 2.4], [-.6, 0, .6]), fn=cabf), .06, 4, 30); glass = side([(1.33, 1.9), (1.33, 2.86), (2.42, 2.88), (2.74, 1.93)], W - .03, grid=([2.2, 2.5, 2.75], [1.6, 2.0, 2.4], [-.6, 0, .6]), fn=cabf)
    b = cut(b, bevel(side([(1.52, 2.02), (2.56, 2.02), (2.36, 2.66), (1.52, 2.66)], 1.5), .05, 3)); b = cut(b, *[bevel(front([(k * .04, 2.02), (k * .93, 2.02), (k * .84, 2.68), (k * .04, 2.68)], 2.2, 3.1), .05, 3) for k in (-1, 1)]); b = cut(b, bevel(front([(-.6, 2.15), (.6, 2.15), (.6, 2.6), (-.6, 2.6)], 1.0, 1.36), .05, 3)); b = grooves(b, [((1.46, 1.05), (1.46, 2.8)), ((2.62, 1.05), (2.62, 1.95)), ((1.46, 1.05), (2.62, 1.05))], 1.03, w=.012, d=.14); c.add('paint', b); c.add('glass', glass, 0x15191b)
    hf = lambda x, y, z: (x * (1 - .16 * sm(2.9, 4.1, z)) * (1 - .1 * sm(1.6, 1.98, y)), y - .1 * (x / .78) ** 2 * sm(1.5, 1.9, y), z - .08 * (x / .78) ** 2 * sm(3.6, 4.1, z)); h = bevel(side([(2.7, .95), (2.7, 1.97), (3.8, 1.86), (4.06, 1.72), (4.12, .95)], .78, grid=([1.2, 1.45, 1.65, 1.8], [3.0, 3.3, 3.6, 3.9], [-.6, -.4, -.2, 0, .2, .4, .6]), fn=hf), .05, 4, 32); h = cut(h, bevel(front([(-.5, 1.02), (.5, 1.02), (.46, 1.62), (-.46, 1.62)], 3.96, 4.4), .06, 3)); h = grooves(h, [((2.95, 1.46), (3.95, 1.4)), ((2.95, 1.0), (2.95, 1.9))], .6, d=.3); c.add('paint', h)
    for i in range(9): c.add('chrome', box((-.4 + i * .1, 1.32, 4.0), (.02, .56, .03), bev=.005), 0xaaa69c)
    c.add('trim', box((0, 1.32, 3.93), (1, .6, .02), bev=0), 0x0c0b0a); c.add('chrome', cyl((0, 1.72, 4.03), .09, .03, 'z', 24, bev=.008), 0xc4c0b6); c.add('chrome', bevel(front([(-1.14, .62), (1.14, .62), (1.14, .84), (-1.14, .84)], 4.14, 4.24), .03, 3), 0xa9a59b)
    arc = lambda r, a0, a1, n=12: [(2.0 * 0 + 3.38 + math.cos(a) * r, .55 + math.sin(a) * r) for a in [a0 + (a1 - a0) * i / n for i in range(n + 1)]]
    for k in (-1, 1):
        f = arc(.78, -.1, PI + .25) + arc(.7, PI + .25, -.1); c.add('paint', bevel(side(f, 1.18 if k > 0 else -.6, x0=.6 if k > 0 else -1.18), .025, 3)); c.add('chrome', cyl((k * .88, 1.44, 3.98), .135, .16, 'z', 28, r2=.12, bev=.02), 0xb8b4aa); c.add('lamp', cyl((k * .88, 1.44, 4.07), .108, .03, 'z', 26)); c.add('amber', box((k * 1.0, 1.24, 3.98), (.1, .07, .07), bev=.02), 0xd9822b)
        c.add('steel', box((k * 1.0, .66, 1.95), (.34, .05, .62), bev=.01), 0x3a3631); c.add('steel', box((k * 1.0, .98, 1.95), (.26, .04, .55), bev=.01), 0x3a3631); handle(c, W, 1.72, 1.7, k); c.add('trim', box((k * 1.42, 2.3, 2.72), (.22, .42, .06), bev=.03, seg=3), 0x24221f); [c.add('steel', tube([(k * 1.08, y, 2.6), (k * 1.36, y + .02, 2.72)], .012, 6), 0x3a3631) for y in (2.12, 2.48)]; c.add('chrome', box((k * 1.42, 2.3, 2.685), (.18, .37, .005), bev=0), 0xcfd4d8)
        c.add('steel', side([(-4.1, .74), (4.05, .74), (4.05, .95), (-4.1, .95)], .5 if k > 0 else -.42, x0=.42 if k > 0 else -.5), 0x26231f); c.add('red', box((k * .9, .78, -4.2), (.2, .11, .05), bev=.012), 0x8c1b14); c.add('trim', box((k * .94, .5, -3.86), (.5, .62, .014), bev=.003), 0x161412); c.add('steel', cyl((k * .92, .66, .55), .27, .95, 'z', 26, bev=.03), 0x77736a); [c.add('steel', lathe([(.275, -.02), (.285, 0), (.275, .02)], (k * .92, .66, z), ax='z'), 0x35322d) for z in (.25, .85)]
        for i in range(15): x = .98 - i * .14; c.add('steel', tube([(x if k > 0 else x, .6, 4.2), (x, .36 + .04 * (i % 2), 4.2)], .008, 5), 0x8d877a) if k > 0 else None
        c.add('steel', tube([(k * .92, .52, 3.35), (0, .52, 3.35)], .06, 10), 0x26231e)
        c.wheel(k * .98, 3.38, .52, .3, k, lugs=22, rim=0xa8472f if kind else 0x99958a, nuts=8, hub=.03)
        for z in (-1.95, -3.05): c.wheel(k * 1.0, z, .52, .28, k, lugs=22, rim=0xa8472f, nuts=8); c.wheel(k * .68, z, .52, .28, k, lugs=22, rim=0x4a443c, nuts=0)
    for z in (-1.95, -3.05): c.add('steel', tube([(-.7, .52, z), (.7, .52, z)], .07, 10), 0x26231e); c.add('steel', cyl((0, .52, z), .2, .36, 'x', 16, bev=.05), 0x26231e)
    c.add('steel', tube([(-.98, 1.0, 1.18), (-.98, 2.9, 1.18), (-.98, 3.2, 1.1)], .05, 12), 0x4a443c)
    if kind == 'tank':
        prof = [(0.002, -4.12), (.5, -4.1), (.85, -4.0), (1.0, -3.85), (1.04, -3.7), (1.04, .75), (1.0, .9), (.85, 1.05), (.5, 1.15), (.002, 1.17)]; t = lathe(prof, (0, 0, 0), ax='z', n=48)
        for v in t.data.vertices: v.co.x *= 1.1; v.co.y = v.co.y * .93 + 2.05
        c.add('tankpaint', t, 0xffffff)
        for z in (-3.6, -2.5, -1.4, -.3, .7):
            r = lathe([(1.04, -.035), (1.07, -.03), (1.07, .03), (1.04, .035)], (0, 0, z), ax='z', n=48)
            for v in r.data.vertices: v.co.x *= 1.1; v.co.y = v.co.y * .93 + 2.05
            c.add('paint', r)
        for z in (-3.2, -1.5, .2): c.add('steel', bevel(front([(-.95, .95), (.95, .95), (1.0, 1.75), (.7, 1.35), (0, 1.12), (-.7, 1.35), (-1.0, 1.75)], z - .05, z + .05), .01), 0x2c2925)
        c.add('steel', box((0, 3.06, -1.5), (.5, .03, 4.6), bev=.006), 0x4a4640)
        for z in (-2.6, -1.2, .1): c.add('steel', cyl((0, 3.1, z), .27, .14, 'y', 24, bev=.02), 0x5d584e); c.add('steel', cyl((0, 3.19, z), .3, .04, 'y', 24, bev=.01), 0x77726a); c.add('steel', box((.2, 3.23, z), (.16, .04, .05), bev=.01), 0x2c2925)
        for k in (-1, 1): c.add('steel', tube([(k * .27, 3.08, -3.8), (k * .27, 3.42, -3.75), (k * .27, 3.42, .7), (k * .27, 3.08, .75)], .016, 6), 0x3a3631) if k > 0 else None; c.add('steel', tube([(k * .24, .8, -4.2), (k * .24, 3.0, -4.16)], .02, 6), 0x3a3631); c.add('paint', box((k * 1.02, 1.0, -.9), (.22, .34, 1.2), bev=.02)); c.add('steel', tube([(k * 1.17, 1.9, -3.7), (k * 1.17, 1.9, .8)], .022, 6), 0x3a3631)
        for i in range(8): c.add('steel', tube([(-.24, .95 + i * .27, -4.19), (.24, .95 + i * .27, -4.19)], .013, 6), 0x3a3631)
        for x in (-.4, 0, .4): c.add('steel', cyl((x + .55 * 0, .98, -4.12), .06, .22, 'z', 14), 0x8a3a28); c.add('steel', cyl((x, .98, -4.24), .085, .04, 'z', 14, bev=.008), 0x77726a)
    else: # painted timber body
        deco = [0xd8a53a, 0xb5402c, 0x2f8a7a, 0xe6dcc4, 0x2c4f8a, 0xc9692e]; c.add('wood', box((0, 1.02, -1.45), (2.36, .12, 5.4), bev=.01), 0x6b5236)
        for k in (-1, 1):
            c.add('wood', box((k * 1.15, 1.9, -1.45), (.05, 1.7, 5.4), bev=.006))
            for i in range(10): c.add('wood', box((k * 1.19, 1.9, -4.1 + i * .59), (.05, 1.72, .07), bev=.008), 0xe8dcc0)
            for y in (1.06, 1.62, 2.18, 2.74): c.add('wood', box((k * 1.195, y, -1.45), (.06, .07, 5.42), bev=.008), 0xf4e4b8)
            for i in range(9):
                for j in range(3):
                    z, y = -3.8 + i * .59, 1.34 + j * .56; q = deco[(i * 2 + j * 3) % 6]; p = deco[(i + j * 2 + 3) % 6]; c.add('deco', box((k * 1.182, y, z), (.02, .44, .48), bev=0), q)
                    if (i + j) % 2: c.add('deco', cyl((k * 1.195, y, z), .16, .012, 'x', 8), p); c.add('deco', cyl((k * 1.202, y, z), .09, .012, 'x', 12), deco[(i + 4 * j + 1) % 6])
                    else: c.add('deco', box((k * 1.195, y, z), (.012, .24, .24), (PI / 4, 0, 0), 0), p); c.add('deco', box((k * 1.202, y, z), (.012, .13, .13), (PI / 4, 0, 0), 0), deco[(i + 2 * j + 5) % 6])
        for z in (-4.14, 1.24):
            c.add('wood', box((0, 1.95, z), (2.3, 1.8, .05), bev=.006))
            for x in (-1.1, -.55, 0, .55, 1.1): c.add('wood', box((x, 1.95, z + (-.04 if z < 0 else .04)), (.07, 1.8, .05), bev=.008), 0xe8dcc0)
            for x in range(4):
                for j in range(2): c.add('deco', cyl((-.82 + x * .55, 1.5 + j * .85, z - .035), .19, .02, 'z', 8), deco[(x + j * 3) % 6]); c.add('deco', cyl((-.82 + x * .55, 1.5 + j * .85, z - .045), .1, .02, 'z', 12), deco[(x + j * 3 + 2) % 6])
        crown = [(1.35, 2.9), (1.4, 3.35), (2.9, 3.75), (3.05, 3.6), (2.5, 2.98)]; c.add('wood', bevel(side(crown, 1.12), .03, 3)); 
        for x in range(7): c.add('deco', cyl((-.9 + x * .3, 3.3, 2.88), .11, .03, rot=Euler((.72, 0, 0)), n=10), deco[x % 6]); c.add('deco', box((-.9 + x * .3, 3.62, 3.03), (.2, .1, .03), (.3, 0, 0), .01), deco[(x + 2) % 6])
        for i in range(12):
            x = random.uniform(-.7, .7); z = -3.6 + i * .4; o = box((x, 2.55 + random.uniform(-.1, .5), z), (random.uniform(.7, 1.1), .42, .62), (random.uniform(-.15, .15), random.uniform(-.4, .4), random.uniform(-.2, .2)), .14, 4); c.add('cloth', o, random.choice([0xb8a274, 0xa89468, 0xc4b48c]))
    return c

# ---------------------------------------------------------------- finishing: tessellate, shade, export
def finish(c, grid=.3, rays=36):
    tris, faces = [], []; dg = bpy.context.evaluated_depsgraph_get(); V, F = [], []
    for o in c.parts:
        me = o.data; me.calc_loop_triangles(); n = len(V); V += [tuple(v.co) for v in me.vertices]; F += [tuple(n + i for i in t.vertices) for t in me.loop_triangles]
    n = len(V); V += [(-9, 0, -9), (9, 0, -9), (9, 0, 9), (-9, 0, 9)]; F += [(n, n + 1, n + 2), (n, n + 2, n + 3)]; bvh = BVHTree.FromPolygons(V, F); rng = np.random.RandomState(1); dirs = []
    for i in range(rays): z = 1 - (i + .5) / rays; a = i * 2.39996; r = math.sqrt(1 - z * z); dirs.append((r * math.cos(a), r * math.sin(a), z))
    slots = {}
    for o in c.parts:
        bm = bmesh.new(); bm.from_mesh(o.data); big = [f for f in bm.faces if f.calc_area() > .06]
        if big and o['slot'] in ('paint', 'tankpaint', 'wood'):
            b = [min(v.co[k] for v in bm.verts) for k in range(3)]; t = [max(v.co[k] for v in bm.verts) for k in range(3)]; slices(bm, *[[b[k] + (t[k] - b[k]) * i / m for i in range(1, m)] if (m := int((t[k] - b[k]) / grid)) > 1 else [] for k in (1, 2, 0)])
        bmesh.ops.triangulate(bm, faces=bm.faces); bmesh.ops.dissolve_degenerate(bm, dist=1e-5, edges=bm.edges); bmesh.ops.triangulate(bm, faces=bm.faces); bm.normal_update(); lim = math.radians(o['sm']); base = HEX(o['col']); memo = {}
        s = slots.setdefault(o['slot'], dict(p=[], n=[], c=[]))
        for f in bm.faces:
            if f.calc_area() < 1e-8: continue
            for v in f.verts:
                nn = Vector((0, 0, 0))
                for g in v.link_faces:
                    if g.normal.angle(f.normal, 0) < lim: nn += g.normal * g.calc_area()
                nn = nn.normalized() if nn.length > 1e-9 else f.normal; key = (v.index, round(nn.x, 1), round(nn.y, 1), round(nn.z, 1))
                if key not in memo:
                    up = Vector((0, 1, 0)) if abs(nn.y) < .9 else Vector((1, 0, 0)); a = nn.cross(up).normalized(); b2 = nn.cross(a); at = v.co + nn * .006; hit = 0
                    for x, y, z in dirs:
                        h = bvh.ray_cast(at, a * x + b2 * y + nn * z, .9)
                        if h[0] is not None: hit += 1 - h[3] / .9 * .6
                    memo[key] = max(.12, 1 - hit / rays * 1.15) ** .9
                k = memo[key]; s['p'].append(tuple(v.co)); s['n'].append(tuple(nn)); s['c'].append((*base, k))
        bm.free()
    return slots
def main():
    index, blob = {}, bytearray()
    def put(a):
        while len(blob) % 4: blob.append(0)
        o = len(blob); blob.extend(a.tobytes()); return o
    for name, make in dict(pickup=pickup, suv=suv, mrap=mrap, tanker=lambda: lorry('tank'), lorry=lambda: lorry('cargo')).items():
        if ONLY and name not in ONLY: continue
        for o in list(bpy.data.objects): bpy.data.objects.remove(o)
        slots = finish(make()); index[name] = {}; tot = 0; lo, hi = np.array(slots['paint']['p']).min(0), np.array(slots['paint']['p']).max(0); print(name, 'body', lo.round(2), hi.round(2))
        for k, s in slots.items():
            p = np.round(np.array(s['p']) / 8 * 32767).astype('<i2'); nn = np.round(np.array(s['n']) * 127).astype('i1'); cc = np.round(np.array(s['c']) * 255).clip(0, 255).astype('u1'); key = np.concatenate([p.view('u1').reshape(len(p), -1), nn.view('u1'), cc], 1); u, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.reshape(-1); tot += len(inv) // 3
            index[name][k] = dict(n=len(first), i=len(inv), p=put(p[first]), nr=put(np.c_[nn[first], np.zeros(len(first), 'i1')]), c=put(cc[first]), ix=put(inv.astype('<u4')))
        print(name, tot, 'triangles', list(slots), flush=True)
    j = json.dumps(index, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); z = gzip.compress(struct.pack('<I', len(j)) + j + bytes(blob), 9); open(OUT, 'wb').write(z); print(f'{len(z) / 1e6:.2f} MB')
main()
