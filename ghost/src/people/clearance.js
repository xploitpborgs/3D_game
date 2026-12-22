// Keeps a weapon outside the person holding it. Each body gets a relief map of its own front (skin, clothes and gear),
// measured once from the model; every frame the gun is pushed forward until no part of it is behind that surface.
// The upper arm and the thighs move, so they are followed separately, as rounded cylinders.
import * as THREE from 'three';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), CELL = 0.03, W = 24, H = 34, X0 = -0.36, Y0 = -0.62, cache = new Map();
const SOLID = /^(pelvis|spine|clavicle|neck)/;
/** How far the front of this body stands out from the chest joint, on a grid across and up the chest. */
function relief(person, names) {
  const key = person.look.body + '|' + person.meshes.map((m) => m.userData.tag ?? '').join(); if (cache.has(key)) return cache.get(key);
  const map = new Float32Array(W * H).fill(-1), c = person.J.spine_03;
  for (const m of person.meshes) {
    if (m.userData.small || ['hat', 'helmet', 'shades', 'hair'].includes(m.userData.tag)) continue; const g = m.userData.full, p = g.attributes.position, s = g.attributes.skinIndex, w = g.attributes.skinWeight;
    for (let i = 0; i < p.count; i++) {
      let k = 0; for (let j = 1; j < 4; j++) if (w.getComponent(i, j) > w.getComponent(i, k)) k = j; if (!SOLID.test(names[s.getComponent(i, k)])) continue;
      const x = Math.floor((p.getX(i) - c.x - X0) / CELL), y = Math.floor((p.getY(i) - c.y - Y0) / CELL), z = p.getZ(i) - c.z; if (x < 0 || y < 0 || x >= W || y >= H) continue; if (z > map[y * W + x]) map[y * W + x] = z;
    }
  }
  // fill the gaps between vertices from their neighbours
  for (let n = 0; n < 2; n++) { const o = map.slice(); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (o[i] > -1) continue; const q = [o[i - 1], o[i + 1], o[i - W], o[i + W]].filter((v) => v > -1); if (q.length > 1) map[i] = Math.max(...q); } }
  // folds, straps and scarves are thinner than a cell: let each cell count for its neighbours too
  const wide = map.slice(); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) for (const d of [-1, 1, -W, W]) wide[y * W + x] = Math.max(wide[y * W + x], map[y * W + x + d]);
  cache.set(key, wide); return wide;
}
/** How thick a limb is, sleeve or trouser leg included. */
function girth(person, names, bone, next) {
  const key = person.look.body + '|' + bone; if (cache.has(key)) return cache.get(key); const a = person.J[bone], ax = person.J[next].clone().sub(a), l2 = ax.lengthSq(), q = V(), r = [];
  for (const m of person.meshes) { if (m.userData.small) continue; const g = m.userData.full, p = g.attributes.position, s = g.attributes.skinIndex, w = g.attributes.skinWeight; for (let i = 0; i < p.count; i++) { let k = 0; for (let j = 1; j < 4; j++) if (w.getComponent(i, j) > w.getComponent(i, k)) k = j; if (names[s.getComponent(i, k)] !== bone) continue; q.fromBufferAttribute(p, i).sub(a); const t = q.dot(ax) / l2; if (t > 0.25 && t < 1) r.push(q.addScaledVector(ax, -t).length()); } }
  r.sort((x, y) => x - y); const v = r.length ? r[Math.floor(r.length * 0.9)] : 0.06; cache.set(key, v); return v;
}
const at = (map, x, y) => { // smooth reading, so the gun glides instead of jumping from cell to cell
  const u = (x - X0) / CELL - 0.5, v = (y - Y0) / CELL - 0.5, i = Math.floor(u), j = Math.floor(v); if (i < 0 || j < 0 || i >= W - 1 || j >= H - 1) return -1; const a = u - i, b = v - j, g = (p, q) => Math.max(map[q * W + p], -0.1);
  return (g(i, j) * (1 - a) + g(i + 1, j) * a) * (1 - b) + (g(i, j + 1) * (1 - a) + g(i + 1, j + 1) * a) * b;
};
export class Clearance {
  constructor(person, names, gun) { this.map = relief(person, names); this.push = this.keep = 0;
    // the outline, with extra points between so nothing thin slips through
    const h = gun.userData.hull; this.pts = h; this.fine = []; for (let i = 0; i < h.length; i++) { this.fine.push(h[i]); if (i + 2 < h.length) this.fine.push(h[i].clone().lerp(h[i + 2], 0.5)); }
    this.limbs = [['arm', 'R', 'upperarm_r', 'lowerarm_r', 0.2], ['leg', 'L', 'thigh_l', 'calf_l', 0.1], ['leg', 'R', 'thigh_r', 'calf_r', 0.1]].map(([k, s, a, b, t0]) => ({ limb: person[k][s], arm: k === 'arm', r: girth(person, names, a, b), t0 })); }
  /** Is any part of the gun (moved by d * k) inside a limb? */
  inside(P, d, k, armW) {
    const a = V(), ax = V(); for (const L of this.limbs) { const { root, mid } = L.limb; if (!mid || (L.arm && armW < 0.5)) continue; ax.copy(mid).sub(root); const l2 = ax.lengthSq(), r2 = (L.r + 0.012) ** 2; for (const h of P) { a.copy(h).addScaledVector(d, k).sub(root); const t = Math.min(1.08, Math.max(L.t0, a.dot(ax) / l2)); if (a.addScaledVector(ax, -t).lengthSq() < r2) return true; } } return false;
  }
  /** Moves p forward along the chest until the whole gun (at p, turned by q) is in front of the body. */
  solve(p, q, chest, chestQ, gap = 0.005, armW = 1, dt = 1 / 60) {
    const inv = chestQ.clone().invert(), o = p.clone().sub(chest).applyQuaternion(inv), r = inv.multiply(q), a = V(), out = V(0, 0, 1).applyQuaternion(chestQ), d = V(out.x, out.y * 0.25, out.z).normalize(), eff = Math.max(0.5, d.dot(out)); let need = 0; // bent over: out in front of him, not down into his legs
    for (const h of this.pts) { a.copy(h).applyQuaternion(r).add(o); const f = at(this.map, a.x, a.y); if (f > -0.09 && a.z > -0.2) need = Math.max(need, f + gap - a.z); }
    let push = Math.min(need / eff, 0.32), extra = 0; const P = this.fine.map((h) => h.clone().applyQuaternion(q).add(p));
    if (this.inside(P, d, push, armW)) { let hi = push; while (hi < 0.34 && this.inside(P, d, hi, armW)) hi += 0.02; if (hi < 0.34) { let lo = hi - 0.02; for (let i = 0; i < 4; i++) { const m = (lo + hi) / 2; if (this.inside(P, d, m, armW)) lo = m; else hi = m; } extra = hi - push; } }
    // knees come and go with every step: make room quickly, give it back slowly, so the gun never jerks
    this.keep = dt > 0 ? extra + (this.keep - extra) * Math.exp(-dt * (extra > this.keep ? 22 : 0.7)) : this.keep; push = Math.min(push + this.keep, 0.34);
    this.push = push; if (this.push > 0) p.addScaledVector(d, this.push); return this.push;
  }
}
