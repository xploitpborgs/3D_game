// Cheaper versions of a model for when it is far away: the same points, joined up with far fewer triangles.
import * as THREE from 'three';

const made = new WeakMap();
/** Snap points to a grid of `cell` metres, keep one per cell, and drop triangles that collapse. */
export function coarse(geo, cell) {
  let m = made.get(geo); if (!m) made.set(geo, (m = {})); if (m[cell]) return m[cell];
  const p = geo.attributes.position, n = geo.attributes.normal, ix = geo.index.array, rep = new Uint32Array(p.count), seen = new Map(), k = 1 / cell;
  for (let i = 0; i < p.count; i++) { const f = n ? (n.getX(i) > 0.3 ? 1 : n.getX(i) < -0.3 ? 2 : 0) * 9 + (n.getY(i) > 0.3 ? 1 : n.getY(i) < -0.3 ? 2 : 0) * 3 + (n.getZ(i) > 0.3 ? 1 : n.getZ(i) < -0.3 ? 2 : 0) : 0; const key = (((Math.round(p.getX(i) * k) + 512) * 1024 + Math.round(p.getY(i) * k) + 512) * 1024 + Math.round(p.getZ(i) * k) + 512) * 27 + f; const r = seen.get(key); if (r === undefined) { seen.set(key, i); rep[i] = i; } else rep[i] = r; }
  const place = new Uint32Array(p.count), spot = new Map(); for (let i = 0; i < p.count; i++) { const key = ((Math.round(p.getX(i) * k) + 512) * 1024 + Math.round(p.getY(i) * k) + 512) * 1024 + Math.round(p.getZ(i) * k) + 512; if (!spot.has(key)) spot.set(key, spot.size); place[i] = spot.get(key); }
  const out = []; for (let t = 0; t < ix.length; t += 3) { const a = ix[t], b = ix[t + 1], c = ix[t + 2]; if (place[a] !== place[b] && place[b] !== place[c] && place[a] !== place[c]) out.push(rep[a], rep[b], rep[c]); }
  const g = new THREE.BufferGeometry(); for (const [q, a] of Object.entries(geo.attributes)) g.setAttribute(q, a); g.morphAttributes = geo.morphAttributes; g.morphTargetsRelative = geo.morphTargetsRelative; g.setIndex(new THREE.BufferAttribute(new (p.count > 65535 ? Uint32Array : Uint16Array)(out), 1)); g.boundingSphere = geo.boundingSphere; return (m[cell] = g);
}
