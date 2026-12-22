// Solid things: boxes turned about Y. Used by movement, bullets, sight lines, the camera and path-finding.
import { heightAt } from './world/terrain.js';

export const solids = [];
const CELL = 8, grid = new Map(), key = (i, j) => i * 4096 + j;

/** cx,cz centre; hx,hz half size; y base; h height; yaw. see:true lets sight and bullets through (rails, awning posts). */
export function solid(cx, cz, hx, hz, y, h, yaw = 0, o = {}) {
  const s = { cx, cz, hx, hz, y0: y, y1: y + h, c: Math.cos(yaw), s: Math.sin(yaw), r: Math.hypot(hx, hz), on: true, ...o };
  solids.push(s);
  const i0 = Math.floor((cx - s.r) / CELL), i1 = Math.floor((cx + s.r) / CELL), j0 = Math.floor((cz - s.r) / CELL), j1 = Math.floor((cz + s.r) / CELL);
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const k = key(i, j); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(s); }
  return s;
}
const near = (x, z) => grid.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) ?? [];

/** Push a circle out of everything solid. Low things (under `step`) can be stood on. */
export function pushOut(p, r, tall = 1.7, step = 0.45) {
  for (let pass = 0; pass < 2; pass++) for (let gx = -1; gx <= 1; gx += 2) for (let gz = -1; gz <= 1; gz += 2) {
    for (const s of near(p.x + gx * r, p.z + gz * r)) {
      if (!s.on || s.y1 < p.y + step || s.y0 > p.y + tall) continue;
      const dx = p.x - s.cx, dz = p.z - s.cz, lx = dx * s.c - dz * s.s, lz = dx * s.s + dz * s.c;
      const qx = Math.max(-s.hx, Math.min(s.hx, lx)), qz = Math.max(-s.hz, Math.min(s.hz, lz));
      let ex = lx - qx, ez = lz - qz; const d = Math.hypot(ex, ez);
      if (d >= r) continue;
      let ox, oz;
      if (d > 1e-5) { ox = ex / d * (r - d); oz = ez / d * (r - d); } else {
        const px = s.hx - Math.abs(lx), pz = s.hz - Math.abs(lz);
        if (px < pz) { ox = (px + r) * Math.sign(lx || 1); oz = 0; } else { oz = (pz + r) * Math.sign(lz || 1); ox = 0; }
      }
      p.x += ox * s.c + oz * s.s; p.z += -ox * s.s + oz * s.c;
    }
  }
}
/** Highest walkable surface under a point. */
export function floorAt(x, z, y, step = 0.5) {
  let f = heightAt(x, z);
  for (const s of near(x, z)) {
    if (!s.on || s.y1 > y + step || s.y1 <= f) continue;
    const dx = x - s.cx, dz = z - s.cz;
    if (Math.abs(dx * s.c - dz * s.s) < s.hx + 0.12 && Math.abs(dx * s.s + dz * s.c) < s.hz + 0.12) f = s.y1;
  }
  return f;
}

/** Distance along a ray to the first solid or the ground; Infinity if none within `max`. */
let stamp = 0;
export function ray(ox, oy, oz, dx, dy, dz, max, { ground = true, camera = false } = {}) {
  let best = Infinity; stamp++;
  const n = Math.ceil(max / (CELL * 0.45)), st = max / n;
  for (let i = 0; i <= n; i++) {
    if (i * st > best + CELL) break;
    for (const s of near(ox + dx * i * st, oz + dz * i * st)) {
      if (s.stamp === stamp) continue; s.stamp = stamp;
      if (!s.on || s.see || (camera && s.nocam)) continue;
      const px = ox - s.cx, pz = oz - s.cz, lx = px * s.c - pz * s.s, lz = px * s.s + pz * s.c, vx = dx * s.c - dz * s.s, vz = dx * s.s + dz * s.c;
      let a = 0, b = Math.min(best, max), ok = true;
      for (const [o, v, lo, hi] of [[lx, vx, -s.hx, s.hx], [lz, vz, -s.hz, s.hz], [oy, dy, s.y0, s.y1]]) {
        if (Math.abs(v) < 1e-8) { if (o < lo || o > hi) { ok = false; break; } continue; }
        let t0 = (lo - o) / v, t1 = (hi - o) / v; if (t0 > t1) [t0, t1] = [t1, t0];
        a = Math.max(a, t0); b = Math.min(b, t1); if (a > b) { ok = false; break; }
      }
      if (ok && a < best) best = a;
    }
  }
  if (ground) {
    const m = Math.min(best, max); let prev = 0;
    for (let t = 1; t < m + 1.5; t += 1.5) {
      const q = Math.min(t, m); if (oy + dy * q < heightAt(ox + dx * q, oz + dz * q)) {
        let lo = prev, hi = q; for (let k = 0; k < 7; k++) { const c = (lo + hi) / 2; if (oy + dy * c < heightAt(ox + dx * c, oz + dz * c)) hi = c; else lo = c; }
        if (hi < best) best = hi; break;
      } prev = q; if (q === m) break;
    }
  }
  return best <= max ? best : Infinity;
}
/** Can a see b? (both are {x,y,z}) */
export function clear(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, d = Math.hypot(dx, dy, dz) || 1e-4;
  return ray(a.x, a.y, a.z, dx / d, dy / d, dz / d, d) === Infinity;
}

// ---- path-finding: A* on a 1 m grid
import { X0, X1, Z0, Z1 } from './world/terrain.js';
const W = X1 - X0, H = Z1 - Z0; let block;
export function buildNav() {
  block = new Uint8Array(W * H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const x = X0 + i + 0.5, z = Z0 + j + 0.5, y = heightAt(x, z), p = { x, y, z };
    pushOut(p, 0.42); if (Math.hypot(p.x - x, p.z - z) > 0.16) block[j * W + i] = 1;
  }
}
const cell = (x, z) => { const i = Math.floor(x - X0), j = Math.floor(z - Z0); return i < 0 || j < 0 || i >= W || j >= H ? -1 : j * W + i; };
export const open = (x, z) => { const c = cell(x, z); return c >= 0 && !block[c]; };
const straight = (ax, az, bx, bz) => { const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / 0.4); for (let i = 1; i <= n; i++) if (!open(ax + (bx - ax) * i / n, az + (bz - az) * i / n)) return false; return true; };
function openNear(x, z) { if (open(x, z)) return cell(x, z); for (let r = 1; r < 6; r++) for (let a = 0; a < 16; a++) { const c = cell(x + Math.cos(a / 8 * Math.PI) * r, z + Math.sin(a / 8 * Math.PI) * r); if (c >= 0 && !block[c]) return c; } return -1; }
const g = new Float32Array(W * H), from = new Int32Array(W * H), seen = new Uint32Array(W * H); let run = 0;
export function path(ax, az, bx, bz, limit = 9000) {
  if (straight(ax, az, bx, bz)) return [{ x: bx, z: bz }];
  const s = openNear(ax, az), e = openNear(bx, bz); if (s < 0 || e < 0) return null;
  run++; const ei = e % W, ej = (e / W) | 0, heap = [[0, s]]; g[s] = 0; seen[s] = run; from[s] = -1; let n = 0;
  const h = (c) => Math.hypot((c % W) - ei, ((c / W) | 0) - ej);
  const push = (it) => { heap.push(it); let i = heap.length - 1; while (i) { const q = (i - 1) >> 1; if (heap[q][0] <= heap[i][0]) break; [heap[q], heap[i]] = [heap[i], heap[q]]; i = q; } };
  const pop = () => { const t = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (;;) { let c = i * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[i][0] <= heap[c][0]) break; [heap[i], heap[c]] = [heap[c], heap[i]]; i = c; } } return t; };
  while (heap.length && n++ < limit) {
    const [fc, c] = pop(); if (c === e) break; if (fc > g[c] + h(c) + 1e-3) continue; const i = c % W, j = (c / W) | 0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      if (!di && !dj) continue; const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= W || b >= H) continue; const k = b * W + a;
      if (block[k] || (di && dj && (block[j * W + a] || block[b * W + i]))) continue;
      const ng = g[c] + (di && dj ? 1.414 : 1); if (seen[k] === run && g[k] <= ng) continue;
      seen[k] = run; g[k] = ng; from[k] = c; push([ng + h(k), k]);
    }
  }
  if (seen[e] !== run) return null;
  const pts = []; for (let c = e; c >= 0; c = from[c]) pts.push({ x: X0 + (c % W) + 0.5, z: Z0 + ((c / W) | 0) + 0.5 });
  pts.reverse(); const out = []; let a = { x: ax, z: az }, i = 0; // string-pull
  while (i < pts.length) { let k = i; while (k + 1 < pts.length && k - i < 26 && straight(a.x, a.z, pts[k + 1].x, pts[k + 1].z)) k++; out.push(pts[k]); a = pts[k]; i = k + 1; }
  out.push({ x: bx, z: bz }); if (!open(bx, bz)) out.pop();
  return out;
}
