// Bramble's fighting sticks. Each lies along +Z and is gripped at the origin.
import * as THREE from 'three';
import { cone, ell, smin, polygonise, paint } from './sdf.js';
import { roughMaterial } from './body.js';

const C = (h) => new THREE.Color(h), WOOD = C(0x8a5f36), DARK = C(0x4a3020), ROPE = C(0xd2b27a), THORN = C(0xe2cfa0), IRON = C(0x55575c), EMBER = C(0xff7a1e);

function carve(parts, r, z0, z1) {
  const f = (p) => { let d = 9; for (const [g] of parts) d = smin(d, g(p), 0.006); return d; };
  return paint(polygonise(f, [-r, -r, z0], [r, r, z1], 0.0065), (p) => { let b = 9, c = WOOD; for (const [g, col] of parts) { const d = g(p); if (d < b) { b = d; c = col; } } return c; });
}
const shaft = (z0, z1, r0, r1, k) => (p) => { // crooked, knotty limb
  const q = [p[0] - 0.012 * Math.sin(p[2] * 5 + k), p[1] - 0.012 * Math.cos(p[2] * 4 + k), p[2]], knot = 0.005 * Math.max(0, Math.sin(p[2] * 17 + k)) ** 6;
  return cone(q, [0, 0, z0], [0, 0, z1], r0, r1) - knot + 0.0015 * Math.sin(Math.atan2(p[1], p[0]) * 7 + p[2] * 20);
};
const wrap = (z, w, r) => (p) => Math.max(Math.hypot(p[0] - 0.012 * Math.sin(p[2] * 5), p[1] - 0.012 * Math.cos(p[2] * 4)) - r - 0.0025 * Math.sin(p[2] * 330), Math.abs(p[2] - z) - w);

export function staffs() {
  const mat = () => roughMaterial({ grain: 95, bump: 0.9, wear: 0.5, roughness: 0.9 }), ember = mat();
  ember.emissive = new THREE.Color(0); // the crystal glows through its vertex colour
  const prev = ember.onBeforeCompile, key = ember.customProgramCacheKey();
  ember.onBeforeCompile = (s, r) => { prev(s, r); s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(3.2,.75,.12)*smoothstep(.7,.95,vColor.r)*smoothstep(.12,.0,vColor.b);'); };
  ember.customProgramCacheKey = () => `${key}|ember`;
  const spikes = []; for (let i = 0; i < 11; i++) { const a = i * 2.4, z = 0.5 + i * 0.021, x = Math.cos(a), y = Math.sin(a); spikes.push([(p) => cone(p, [x * 0.03, y * 0.03, z], [x * 0.092, y * 0.092, z + 0.014], 0.013, 0.002), THORN]); }
  const claws = [0, 2.1, 4.2].map((a) => { const x = Math.cos(a), y = Math.sin(a); return [(p) => Math.min(cone(p, [x * 0.02, y * 0.02, 0.62], [x * 0.062, y * 0.062, 0.7], 0.015, 0.012), cone(p, [x * 0.062, y * 0.062, 0.7], [x * 0.026, y * 0.026, 0.8], 0.012, 0.004)), DARK]; });
  return [
    { name: 'Oak staff', power: 1, tip: 0.72, mat: mat(), geo: carve([[shaft(-0.42, 0.72, 0.017, 0.024, 0), WOOD], [wrap(0, 0.07, 0.025), ROPE], [wrap(0.6, 0.03, 0.028), ROPE]], 0.06, -0.46, 0.77) },
    { name: 'Thorn club', power: 1.5, tip: 0.76, mat: mat(), geo: carve([[shaft(-0.3, 0.48, 0.018, 0.026, 1), DARK], [(p) => ell(p, [0.006, 0.0, 0.61], [0.054, 0.054, 0.16]), WOOD], [wrap(0, 0.07, 0.027), ROPE], [wrap(0.45, 0.016, 0.034), IRON], ...spikes], 0.11, -0.34, 0.8) },
    { name: 'Ember staff', power: 2, tip: 0.78, mat: ember, geo: carve([[shaft(-0.45, 0.63, 0.017, 0.023, 2), DARK], [wrap(0, 0.07, 0.025), ROPE], ...claws, [(p) => ell(p, [0, 0, 0.715], [0.034, 0.034, 0.055]), EMBER]], 0.09, -0.49, 0.83) },
  ];
}
