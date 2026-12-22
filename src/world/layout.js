// Where everything is. All positions are metres in the XZ plane; the hero starts at the origin.
import * as THREE from 'three';
import { fbm2, smooth, lerp, clamp } from '../util.js';

export const SIZE = 260;      // terrain square
export const N = 320;         // terrain cells per side
export const WATER = -1.05;   // pond surface height

export const POND = { x: 27, z: -21, r: 11 };
export const STONES = { x: -31, z: -25, r: 9 };
export const ELDER = { x: -29, z: 27, r: 9 };
export const CAMP = { x: 29, z: 27, r: 7 };

/** Distance from the centre to the fence, by direction. */
export const edge = (x, z) => {
  const a = Math.atan2(z, x);
  return 62 + 3.5 * Math.sin(3 * a + 1) + 2.5 * Math.sin(5 * a + 0.4);
};

// Footpaths: a loop past each landmark, plus spokes from the clearing.
const v = (x, z) => new THREE.Vector3(x, 0, z);
const loop = new THREE.CatmullRomCurve3([
  v(CAMP.x - 3, CAMP.z - 3), v(4, 38), v(ELDER.x + 6, ELDER.z - 4), v(-42, 2),
  v(STONES.x + 3, STONES.z + 3), v(-3, -39), v(13, -31), v(12.5, -13), v(27, -5.5), v(43, 6)], true);
const spokes = [
  [v(0, 0), v(9, 10), v(17, 15), v(CAMP.x - 4, CAMP.z - 4)],
  [v(0, 0), v(-10, 7), v(-15, 18), v(ELDER.x + 7, ELDER.z - 5)],
  [v(0, 0), v(-9, -10), v(-20, -13), v(STONES.x + 4, STONES.z + 4)],
  [v(0, 0), v(6, -8), v(12.5, -13)],
].map((p) => new THREE.CatmullRomCurve3(p));
const pathPts = [loop.getSpacedPoints(260), ...spokes.map((s) => s.getSpacedPoints(50))].flat();
export function pathDist(x, z) {
  let d = 1e9;
  for (const p of pathPts) { const q = (p.x - x) ** 2 + (p.z - z) ** 2; if (q < d) d = q; }
  return Math.sqrt(d);
}

const rawHeight = (x, z) => {
  const r = Math.hypot(x, z), e = edge(x, z);
  let h = (fbm2(x * 0.026 + 40, z * 0.026 + 11, 3) - 0.5) * 6.5 * smooth(4, 34, r);
  h += (fbm2(x * 0.16, z * 0.16, 2) - 0.5) * 0.35;
  h += smooth(e - 2, e + 45, r) * 9 * (0.55 + 0.9 * fbm2(x * 0.03 + 5, z * 0.03, 2)); // wooded rim
  for (const L of [STONES, ELDER, CAMP]) {
    const d = Math.hypot(x - L.x, z - L.z);
    h = lerp(0.5, h, smooth(L.r * 0.7, L.r * 2, d));
  }
  const pd = Math.hypot(x - POND.x, z - POND.z) * (0.86 + 0.32 * fbm2(x * 0.13 + 3, z * 0.13, 2));
  h = lerp(-0.62, h, smooth(POND.r, POND.r * 2.1, pd));
  h -= 2.1 * (1 - smooth(POND.r * 0.35, POND.r * 1.08, pd));
  return h;
};

const M = N + 1;
export const heights = new Float32Array(M * M);
/** r: footpath, g: grass density, b: leaf litter, a: wet shore */
export const masks = new Uint8Array(M * M * 4);

for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
  const x = (i / N - 0.5) * SIZE, z = (j / N - 0.5) * SIZE, k = j * M + i;
  const r = Math.hypot(x, z), e = edge(x, z);
  const pd = r < e + 6 ? pathDist(x, z) : 99;
  const path = 1 - smooth(0.55, 1.75, pd + (fbm2(x * 0.7, z * 0.7, 2) - 0.5) * 1.3);
  const h = rawHeight(x, z) - path * 0.07;
  heights[k] = h;
  let litter = smooth(0.5, 0.68, fbm2(x * 0.055 + 90, z * 0.055 + 33, 3)) * 0.85;
  litter = Math.max(litter * smooth(9, 20, r), smooth(e - 5, e + 6, r));
  const wet = 1 - smooth(WATER + 0.05, WATER + 0.55, h);
  const camp = 1 - smooth(1.6, 3.4, Math.hypot(x - CAMP.x, z - CAMP.z));
  const dirt = Math.max(path, camp);
  const grass = clamp(1 - dirt * 1.35) * (1 - wet) * (1 - litter * 0.72);
  masks.set([dirt * 255, grass * 255, litter * 255, wet * 255], k * 4);
}

const grid = (x) => clamp((x / SIZE + 0.5) * N, 0, N - 1e-3);
export function heightAt(x, z) {
  const gx = grid(x), gz = grid(z), i = gx | 0, j = gz | 0, fx = gx - i, fz = gz - j, k = j * M + i;
  return lerp(lerp(heights[k], heights[k + 1], fx), lerp(heights[k + M], heights[k + M + 1], fx), fz);
}
export function maskAt(x, z, c) {
  return masks[(Math.round(grid(z)) * M + Math.round(grid(x))) * 4 + c] / 255;
}
export function normalAt(x, z, out = new THREE.Vector3()) {
  const e = 0.6;
  return out.set(heightAt(x - e, z) - heightAt(x + e, z), 2 * e, heightAt(x, z - e) - heightAt(x, z + e)).normalize();
}

const half = Uint16Array.from(heights, THREE.DataUtils.toHalfFloat);
export const heightTex = new THREE.DataTexture(half, M, M, THREE.RedFormat, THREE.HalfFloatType);
export const maskTex = new THREE.DataTexture(masks, M, M, THREE.RGBAFormat);
for (const t of [heightTex, maskTex]) { t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; }
/** GLSL: world xz -> texel-centred uv for the two maps above. */
export const glslMapUv = `vec2 mapUv(vec2 p){ return ((p/${SIZE.toFixed(1)}+.5)*${N.toFixed(1)}+.5)/${M.toFixed(1)}; }`;

/** Solid circles the hero slides around: {x, z, r, h}. h is the top height above ground (for jumping onto/over). */
export const colliders = [];
/** Push a point out of solid things, deep water and the fence. Returns true if it touched the fence. */
export function collide(p, radius, solids = true) {
  if (solids) for (const c of colliders) {
    if (c.off) continue; // war props only exist in the witch's domain
    const ex = p.x - c.x, ez = p.z - c.z, r = c.r + radius, d2 = ex * ex + ez * ez;
    if (d2 < r * r && p.y < heightAt(c.x, c.z) + c.h - 0.14) { const d = Math.sqrt(d2) || 1e-3; p.x = c.x + (ex / d) * r; p.z = c.z + (ez / d) * r; }
  }
  for (let i = 0; i < 30 && heightAt(p.x, p.z) < WATER - 0.42; i++) { const ex = p.x - POND.x, ez = p.z - POND.z, d = Math.hypot(ex, ez) || 1; p.x += (ex / d) * 0.05; p.z += (ez / d) * 0.05; }
  const r = Math.hypot(p.x, p.z), lim = edge(p.x, p.z) - 0.15 - radius;
  if (r > lim) { p.x *= lim / r; p.z *= lim / r; return true; }
  return false;
}
