// Tiny implicit-surface sculpting kit: blend primitives, then polygonise with surface nets.
import * as THREE from 'three';

/** Round cone / capsule from a to b with radii ra, rb. Returns [distance, t along]. */
let T = 0;
export function cone(p, a, b, ra, rb) {
  const x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], px = p[0] - a[0], py = p[1] - a[1], pz = p[2] - a[2];
  T = Math.min(1, Math.max(0, (px * x + py * y + pz * z) / (x * x + y * y + z * z)));
  return Math.hypot(px - x * T, py - y * T, pz - z * T) - (ra + (rb - ra) * T);
}
export const lastT = () => T;
export function ell(p, c, r) {
  const x = (p[0] - c[0]) / r[0], y = (p[1] - c[1]) / r[1], z = (p[2] - c[2]) / r[2];
  const k = Math.hypot(x, y, z), g = Math.hypot(x / r[0], y / r[1], z / r[2]);
  return g < 1e-6 ? -Math.min(...r) : (k * (k - 1)) / g;
}
export const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };

export function polygonise(f, min, max, cell) {
  const n = [0, 1, 2].map((i) => Math.ceil((max[i] - min[i]) / cell) + 1), [nx, ny, nz] = n;
  const D = new Float32Array(nx * ny * nz), at = (i, j, k) => i + nx * (j + ny * k), p = [0, 0, 0], B = 5;
  // Skip blocks that are clearly far from the surface.
  for (let bk = 0; bk < nz; bk += B) for (let bj = 0; bj < ny; bj += B) for (let bi = 0; bi < nx; bi += B) {
    const h = (B - 1) / 2; p[0] = min[0] + (bi + h) * cell; p[1] = min[1] + (bj + h) * cell; p[2] = min[2] + (bk + h) * cell;
    const c = f(p), skip = Math.abs(c) > cell * B * 1.9;
    for (let k = bk; k < Math.min(bk + B, nz); k++) for (let j = bj; j < Math.min(bj + B, ny); j++) for (let i = bi; i < Math.min(bi + B, nx); i++) {
      if (skip) { D[at(i, j, k)] = c; continue; }
      p[0] = min[0] + i * cell; p[1] = min[1] + j * cell; p[2] = min[2] + k * cell; D[at(i, j, k)] = f(p);
    }
  }
  const id = new Int32Array(D.length).fill(-1), pos = [], idx = [];
  const E = []; for (let a = 0; a < 8; a++) for (const d of [1, 2, 4]) if (!(a & d)) E.push([a, a | d]);
  const v = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let m = 0;
    for (let c = 0; c < 8; c++) { v[c] = D[at(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))]; if (v[c] < 0) m |= 1 << c; }
    if (m === 0 || m === 255) continue;
    let x = 0, y = 0, z = 0, q = 0;
    for (const [a, b] of E) if ((v[a] < 0) !== (v[b] < 0)) {
      const t = v[a] / (v[a] - v[b]);
      x += (a & 1) + ((b & 1) - (a & 1)) * t; y += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t; z += (a >> 2) + ((b >> 2) - (a >> 2)) * t; q++;
    }
    id[at(i, j, k)] = pos.length / 3;
    pos.push(min[0] + (i + x / q) * cell, min[1] + (j + y / q) * cell, min[2] + (k + z / q) * cell);
  }
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; flip ? idx.push(a, c, b, a, d, c) : idx.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = D[at(i, j, k)] < 0;
    if (s !== D[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !s);
    if (s !== D[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !s);
    if (s !== D[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !s);
  }
  // Snap onto the surface and take smooth normals from the field itself.
  const nor = new Float32Array(pos.length), e = cell * 0.5;
  for (let i = 0; i < pos.length; i += 3) for (let pass = 0; pass < 2; pass++) {
    const x = pos[i], y = pos[i + 1], z = pos[i + 2];
    let gx = f([x + e, y, z]) - f([x - e, y, z]), gy = f([x, y + e, z]) - f([x, y - e, z]), gz = f([x, y, z + e]) - f([x, y, z - e]);
    const l = Math.hypot(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l;
    if (!pass) { const d = Math.max(-e, Math.min(e, f([x, y, z]))); pos[i] -= gx * d; pos[i + 1] -= gy * d; pos[i + 2] -= gz * d; }
    nor[i] = gx; nor[i + 1] = gy; nor[i + 2] = gz;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}

/** Paint vertex colours with fn(p, n) -> THREE.Color */
export function paint(g, fn) {
  const p = g.attributes.position, n = g.attributes.normal, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) fn([p.getX(i), p.getY(i), p.getZ(i)], [n.getX(i), n.getY(i), n.getZ(i)]).toArray(c, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}
