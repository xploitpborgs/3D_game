// The lie of the land. Metres; west (-x) is Iran, east is Afghanistan, +z is south.
import * as THREE from 'three';
import { fbm2, noise2, smooth, lerp, clamp } from '../../../src/util.js';

export const X0 = -160, X1 = 132, Z0 = -112, Z1 = 112; // playable, and the path-finding grid
export const WALL_X = -92, BREACH_Z = 14;              // the border

export const P = {
  spawn: { x: 107.3, z: -78.6 }, convoy: { x: 92, z: -76 }, checkpoint: { x: 47, z: -36 }, town: { x: 0, z: 0 },
  rahim: { x: 27, z: 6.6 }, farzana: { x: -26, z: 23.4 }, voss: { x: -9, z: -6.2 }, nadia: { x: 7, z: 15.5 },
  kamrani: { x: -121, z: 9 }, gate: { x: 72, z: 45 }, depot: { x: 76, z: 67 }, office: { x: 90, z: 78 }, hole: { x: 100, z: 60 },
};
const V = (x, z) => new THREE.Vector3(x, 0, z), curve = (...p) => new THREE.CatmullRomCurve3(p.map(([x, z]) => V(x, z)));
export const roads = [
  { w: 3.4, c: curve([165, -140], [125, -98], [92, -76], [68, -54], [47, -36], [35, -14], [28, -1], [12, 0], [-14, 0], [-38, 1], [-58, 9], [-80, 13], [-92, 14], [-108, 13], [-121, 14], [-150, 24], [-200, 40]) },
  { w: 2.9, c: curve([30, -3], [42, 12], [56, 24], [70, 32], [72, 46], [73, 58]) },
];
const pts = roads.flatMap((r) => r.c.getSpacedPoints(Math.round(r.c.getLength() / 1.5)).map((p) => [p.x, p.z, r.w]));
const flats = [ // [x, z, half x, half z, height, blend]
  [-2, 1, 46, 34, 0, 26], [76, 67, 27, 25, 0.4, 14], [-121, 9, 15, 15, 1.6, 14], [92, -76, 17, 13, 1.2, 22], [47, -36, 9, 9, 0.6, 14], [-8, -54, 13, 10, 0.9, 11], [18, 72, 18, 15, 0.7, 11],
];
const S = 1.5, OX = -270, OZ = -220, NX = 340, NZ = 294, H = new Float32Array(NX * NZ), MASK = new Uint8Array(NX * NZ * 4);
function raw(x, z) {
  let h = (fbm2(x * 0.017 + 7, z * 0.017 + 3, 4) - 0.5) * 9 + (fbm2(x * 0.09, z * 0.09, 3) - 0.5) * 0.9;
  for (const [fx, fz, hx, hz, fy, b] of flats) { const d = Math.hypot(Math.max(0, Math.abs(x - fx) - hx), Math.max(0, Math.abs(z - fz) - hz)); h = lerp(fy + (fbm2(x * 0.2, z * 0.2, 2) - 0.5) * 0.1, h, smooth(0, b, d)); }
  // a dry riverbed running down the border
  const wx = -79 + Math.sin(z * 0.05) * 4; h -= 2.1 * (1 - smooth(3, 9, Math.abs(x - wx)));
  const out = Math.max(X0 - x, x - X1, Z0 - z, z - Z1); // broken hills beyond the edge
  const ridge = 1 - Math.abs(fbm2(x * 0.021 + 60, z * 0.021 + 20, 4) * 2 - 1);
  h += smooth(-8, 62, out) * (8 + 34 * ridge * ridge) * (out > -8 ? 1 : 0);
  return h;
}
{
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const x = OX + i * S, z = OZ + j * S, k = j * NX + i; let d = 1e9, w = 3;
    for (const p of pts) { const q = (p[0] - x) ** 2 + (p[1] - z) ** 2; if (q < d) { d = q; w = p[2]; } } d = Math.sqrt(d);
    H[k] = raw(x, z); MASK[k * 4] = 255 * (1 - smooth(w * 0.75, w * 1.5, d + (noise2(x * 0.5, z * 0.5) - 0.5) * 1.6));
    const wx = -79 + Math.sin(z * 0.05) * 4; MASK[k * 4 + 1] = 255 * (1 - smooth(4, 8, Math.abs(x - wx)));
    const town = Math.hypot(Math.max(0, Math.abs(x) - 34), Math.max(0, Math.abs(z) - 24)), dep = Math.hypot(Math.max(0, Math.abs(x - 76) - 24), Math.max(0, Math.abs(z - 67) - 21));
    MASK[k * 4 + 2] = 255 * Math.max(1 - smooth(0, 10, town), 1 - smooth(0, 7, dep)) * 0.85;
    MASK[k * 4 + 3] = 255 * (1 - smooth(1, 7, dep)); // oil-stained yard
  }
  // Roads are graded: smooth the ground along them.
  const T = H.slice(); const R = 4;
  for (let j = R; j < NZ - R; j++) for (let i = R; i < NX - R; i++) { const k = j * NX + i, m = MASK[k * 4] / 255; if (m < 0.02) continue; let s = 0, n = 0; for (let b = -R; b <= R; b++) for (let a = -R; a <= R; a++) { s += T[(j + b) * NX + i + a]; n++; } H[k] = lerp(T[k], s / n - 0.05, m); }
}
export function heightAt(x, z) {
  const u = clamp((x - OX) / S, 0, NX - 1.001), v = clamp((z - OZ) / S, 0, NZ - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * NX + i;
  return a + b < 1 ? H[k] + (H[k + 1] - H[k]) * a + (H[k + NX] - H[k]) * b : H[k + NX + 1] + (H[k + NX] - H[k + NX + 1]) * (1 - a) + (H[k + 1] - H[k + NX + 1]) * (1 - b);
}
export const maskAt = (x, z, c) => { const i = Math.round((x - OX) / S), j = Math.round((z - OZ) / S); return i < 0 || j < 0 || i >= NX || j >= NZ ? 0 : MASK[(j * NX + i) * 4 + c] / 255; };
export function terrainGeometry() {
  const g = new THREE.BufferGeometry(), p = new Float32Array(NX * NZ * 3), idx = [];
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const k = j * NX + i; p[k * 3] = OX + i * S; p[k * 3 + 1] = H[k]; p[k * 3 + 2] = OZ + j * S; if (i < NX - 1 && j < NZ - 1) idx.push(k, k + NX, k + 1, k + 1, k + NX, k + NX + 1); }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('mask', new THREE.BufferAttribute(MASK, 4, true)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
