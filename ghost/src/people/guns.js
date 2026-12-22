// Weapons. Origin at the pistol grip, barrel along +Z.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { block, profile } from '../world/kit.js';
import { plain } from '../world/materials.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), cache = {};
function part(list, g, x, y, z, c, rx = 0) { g = g.index ? g.toNonIndexed() : g.clone(); for (const k of Object.keys(g.attributes)) if (!['position', 'normal'].includes(k)) g.deleteAttribute(k); g.rotateX(rx); g.translate(x, y, z); const q = new THREE.Color(c), a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) q.toArray(a, i); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); list.push(g); }
const tube = (r, l, n = 12) => new THREE.CylinderGeometry(r, r, l, n).rotateX(Math.PI / 2).translate(0, 0, l / 2);
function rifle(kind) {
  const l = [], K = 0x1d1c1a, S = 0x2b2927;
  if (kind === 'ak') {
    const W = 0x6e3b1c; part(l, profile([[-0.05, 0.02], [0.2, 0.02], [0.2, 0.085], [-0.04, 0.09]], 0.036, 0.004), 0, 0, 0, S); part(l, new THREE.CylinderGeometry(0.019, 0.019, 0.2, 10).rotateX(Math.PI / 2), 0, 0.083, 0.06, S); part(l, profile([[-0.265, -0.045], [-0.265, 0.065], [-0.05, 0.075], [-0.05, 0.03]], 0.032, 0.006), 0, 0, 0, W); part(l, profile([[-0.03, 0.025], [-0.055, -0.085], [-0.015, -0.095], [0.018, 0.02]], 0.028, 0.006), 0, 0, 0, W);
    part(l, profile([[0.2, 0.025], [0.4, 0.035], [0.4, 0.075], [0.2, 0.08]], 0.04, 0.008), 0, 0, 0, W); part(l, tube(0.0125, 0.2), 0, 0.098, 0.2, W); part(l, tube(0.0085, 0.27), 0, 0.058, 0.4, K); part(l, tube(0.012, 0.05), 0, 0.058, 0.65, K); part(l, block(0.008, 0.045, 0.016, 0.002), 0, 0.066, 0.6, K); part(l, block(0.02, 0.02, 0.04, 0.003), 0, 0.1, 0.19, K);
    part(l, profile([[0.075, 0.03], [0.095, -0.06], [0.14, -0.145], [0.185, -0.125], [0.15, -0.05], [0.14, 0.03]], 0.024, 0.003), 0, 0, 0, 0x35322e);
  } else {
    const T = 0x8a7753; part(l, profile([[-0.06, 0.015], [0.17, 0.02], [0.17, 0.09], [-0.06, 0.09]], 0.034, 0.004), 0, 0, 0, K); part(l, tube(0.0155, 0.13), 0, 0.066, -0.19, K); part(l, profile([[-0.225, -0.035], [-0.225, 0.085], [-0.1, 0.085], [-0.1, 0.045], [-0.19, -0.035]], 0.036, 0.006), 0, 0, 0, T); part(l, profile([[-0.02, 0.02], [-0.05, -0.085], [-0.008, -0.092], [0.022, 0.015]], 0.028, 0.006), 0, 0, 0, T);
    part(l, block(0.044, 0.05, 0.25, 0.008), 0, 0.04, 0.3, T); part(l, block(0.022, 0.01, 0.4, 0.002), 0, 0.09, 0.2, K); for (const s of [-1, 1]) part(l, block(0.01, 0.018, 0.22, 0.002), s * 0.025, 0.055, 0.3, K); part(l, tube(0.0085, 0.2), 0, 0.066, 0.42, K); part(l, tube(0.0125, 0.055), 0, 0.066, 0.6, K);
    part(l, profile([[0.05, 0.02], [0.06, -0.09], [0.075, -0.14], [0.125, -0.13], [0.112, -0.08], [0.105, 0.02]], 0.024, 0.003), 0, 0, 0, 0x4a443a); part(l, block(0.034, 0.018, 0.05, 0.003), 0, 0.1, 0.09, K); part(l, tube(0.021, 0.07, 14), 0, 0.137, 0.055, K); part(l, new THREE.CircleGeometry(0.018, 14), 0, 0.137, 0.1255, 0x7a2f22); part(l, new THREE.CircleGeometry(0.018, 14).rotateY(Math.PI), 0, 0.137, 0.0545, 0x2a3a4a); part(l, block(0.014, 0.09, 0.022, 0.004), 0, -0.045, 0.34, K); part(l, block(0.022, 0.024, 0.07, 0.003), 0.032, 0.055, 0.35, K);
  }
  return mergeGeometries(l);
}
export function makeRifle(kind = 'm4') {
  const m = new THREE.Mesh((cache[kind] ??= rifle(kind)), plain({ roughness: 0.52, metalness: 0.35 })); m.castShadow = true; const g = new THREE.Group(); g.add(m); const ak = kind === 'ak';
  // f: finger direction, n: palm normal (both in gun space)
  g.userData = { grip: { p: V(-0.012, -0.03, -0.012), f: V(0.25, -0.25, 0.95).normalize(), n: V(1, 0, -0.2).normalize(), curl: 1.35 }, fore: ak ? { p: V(0.0, 0.015, 0.25), f: V(-0.75, 0.25, 0.6).normalize(), n: V(-0.25, 1, 0).normalize(), curl: 1.0 } : { p: V(0.0, 0.02, 0.24), f: V(-0.75, 0.25, 0.6).normalize(), n: V(-0.25, 1, 0).normalize(), curl: 1.0 }, mag: V(0, -0.1, 0.09), hull: ak ? [[0, -0.045, -0.265], [0, 0.065, -0.265], [0, 0.0, -0.17], [0, 0.07, -0.12], [0, 0.11, 0.0], [0, 0.1, 0.12], [0, -0.09, -0.04], [0, -0.04, -0.03], [0, -0.05, 0.11], [0, -0.14, 0.15], [0, 0.03, 0.25], [0, 0.08, 0.3], [0, 0.04, 0.4], [0, 0.06, 0.55], [0, 0.06, 0.7]].flatMap(([x, y, z]) => [V(x - 0.022, y, z), V(x + 0.022, y, z)]) : [[0, -0.035, -0.225], [0, 0.085, -0.225], [0, 0.03, -0.16], [0, 0.085, -0.12], [0, 0.09, -0.05], [0, 0.155, 0.06], [0, 0.155, 0.12], [0, -0.09, -0.03], [0, -0.04, -0.03], [0, -0.09, 0.09], [0, -0.14, 0.1], [0, 0.015, 0.2], [0, 0.09, 0.3], [0, -0.09, 0.34], [0, 0.03, 0.42], [0, 0.066, 0.55], [0, 0.066, 0.65]].flatMap(([x, y, z]) => [V(x - 0.022, y, z), V(x + 0.022, y, z)]), muzzle: V(0, ak ? 0.058 : 0.066, ak ? 0.71 : 0.66) }; return g;
}
export const makePistol = () => makeRifle('m4');
