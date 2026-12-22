// Building blocks: everything static is merged into one mesh per material.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { noise2, rng } from '../../../src/util.js';
import { solid } from '../physics.js';
import { heightAt } from './terrain.js';

const bins = new Map(), M = new THREE.Matrix4(), E = new THREE.Euler(), Q = new THREE.Quaternion(), V1 = new THREE.Vector3(), V2 = new THREE.Vector3(1, 1, 1);
export const R = rng(77);
export const pick = (a) => a[Math.floor(R() * a.length)];
const col = new THREE.Color();
/** Add geometry to the batch of `mat`. low: colour multiplier at the base (contact shade). */
export function put(mat, g, x, y, z, { ry = 0, rx = 0, rz = 0, color = 0xffffff, low = 1, lowH = 0.6 } = {}) {
  if (g.index) g = g.toNonIndexed(); else g = g.clone();
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k);
  const p = g.attributes.position; col.set(color);
  if (!g.attributes.color) {
    g.computeBoundingBox(); const y0 = g.boundingBox.min.y, c = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const k = low === 1 ? 1 : low + (1 - low) * Math.min(1, (p.getY(i) - y0) / lowH); c[i * 3] = col.r * k; c[i * 3 + 1] = col.g * k; c[i * 3 + 2] = col.b * k; }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  }
  g.applyMatrix4(M.compose(V1.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), V2));
  const key = `${Math.floor(x / 60)},${Math.floor(z / 60)}`; if (!bins.has(mat)) bins.set(mat, new Map()); const b = bins.get(mat); if (!b.has(key)) b.set(key, []); b.get(key).push(g);
}
export function flush(scene, { shadow = true } = {}) {
  for (const [mat, b] of bins) for (const list of b.values()) { const m = new THREE.Mesh(mergeGeometries(list), mat); m.castShadow = shadow && !mat.transparent; m.receiveShadow = true; scene.add(m); }
  bins.clear();
}
/** Merge into a movable group instead of the world (vehicles, doors, props that vanish). */
export function capture(fn) {
  const keep = new Map(bins); bins.clear(); fn(); const g = new THREE.Group();
  for (const [mat, b] of bins) { const m = new THREE.Mesh(mergeGeometries([...b.values()].flat()), mat); m.castShadow = m.receiveShadow = true; g.add(m); }
  bins.clear(); for (const [k, v] of keep) bins.set(k, v); return g;
}
/** A box with softened edges; origin at the middle of its base. */
export function block(w, h, d, bev = 0.02) {
  const b = Math.min(bev, w / 3, h / 3, d / 3), s = new THREE.Shape(), x = w / 2 - b, y = d / 2 - b;
  s.moveTo(-x, -y); s.lineTo(x, -y); s.lineTo(x, y); s.lineTo(-x, y); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: h - 2 * b, bevelThickness: b, bevelSize: b, bevelSegments: 1, steps: 1 }); g.rotateX(-Math.PI / 2); g.translate(0, b, 0); return g;
}
export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0);
export const cyl = (r0, r1, h, n = 14, open = false) => new THREE.CylinderGeometry(r1, r0, h, n, 1, open).translate(0, h / 2, 0);
/** Side profile [[z,y]…] extruded to width w along x. */
export function profile(p, w, bev = 0.03) {
  const s = new THREE.Shape(p.map(([a, b]) => new THREE.Vector2(a, b))), g = new THREE.ExtrudeGeometry(s, { depth: w - 2 * bev, bevelThickness: bev, bevelSize: bev, bevelSegments: 2 });
  g.translate(0, 0, -(w - 2 * bev) / 2); g.rotateY(-Math.PI / 2); return g; // z of the profile -> +z, depth -> x
}
/** Hand-plastered wall: subdivided, lumpy, leaning in a little, with a worn top. */
export function adobe(w, h, d, { lump = 0.045, wear = 0.09, lean = 0.02, seed = 0 } = {}) {
  const g = new THREE.BoxGeometry(w, h, d, Math.max(1, Math.round(w / 0.7)), Math.max(2, Math.round(h / 0.6)), Math.max(1, Math.round(d / 0.7))).translate(0, h / 2, 0), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const t = y / h, k = 1 - lean * t * Math.min(1, h / 3);
    const n = (noise2(x * 1.3 + seed + z, y * 1.3 + seed) - 0.5) * 2 * lump, m = (noise2(z * 1.3 + seed + x * 0.3, y * 1.1 + 9 + seed) - 0.5) * 2 * lump;
    const top = t > 0.97 ? -wear * noise2(x * 0.9 + z * 0.9 + seed, seed) * 1.6 : 0;
    p.setXYZ(i, (x + n) * k, y + top, (z + m) * k);
  }
  g.computeVertexNormals(); return g;
}
/** Local frame helper: at(x,z,yaw) returns fn mapping local offsets to world. */
export const frame = (x, z, yaw, y = heightAt(x, z)) => {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  return {
    x, y, z, yaw,
    put: (mat, g, lx, ly, lz, o = {}) => put(mat, g, x + lx * c + lz * s, y + ly, z - lx * s + lz * c, { ...o, ry: yaw + (o.ry ?? 0) }),
    solid: (lx, lz, w, d, ly, h, o) => solid(x + lx * c + lz * s, z - lx * s + lz * c, w / 2, d / 2, y + ly, h, yaw + (o?.ry ?? 0), o),
    at: (lx, lz) => ({ x: x + lx * c + lz * s, z: z - lx * s + lz * c }),
  };
};
