// Plays recorded human movement on any of our skeletons: blends clips, then hands over world-space goals for hips, spine, hands and feet.
import * as THREE from 'three';
const bin = 'assets/models/motion.bin';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();
export let M = null; const I = {};
export async function loadMotion() {
  const raw = new Uint8Array(await new Response((await fetch(bin)).body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), n = new DataView(raw.buffer).getUint32(0, true); M = JSON.parse(new TextDecoder().decode(raw.subarray(4, 4 + n))); const base = 4 + n;
  M.bones.forEach((b, i) => { I[b] = i; }); for (const c of Object.values(M.clips)) { c.Q = new Int16Array(raw.buffer, base + c.q, c.n * M.bones.length * 4); c.P = new Int16Array(raw.buffer, base + c.p, c.n * 3); c.dur = c.n / M.fps; c.sp = c.v ? Math.hypot(...c.v) : 0; }
}
export class Motion {
  constructor(J) { // J: joints of this body, standing in its own rest pose
    this.J = J; this.leg = J.pelvis.y - J.foot_l.y; this.A = M.bones.map((b) => { const d = M.dirs[b], n = { upperarm: 'lowerarm', lowerarm: 'hand', thigh: 'calf', calf: 'foot' }[b.slice(0, -2)]; return d && n ? Q().setFromUnitVectors(J[`${n}_${b.at(-1)}`].clone().sub(J[b]).normalize(), V(...d)) : Q(); });
    for (const s of 'lr') { const f = J[`middle_01_${s}`].clone().sub(J[`hand_${s}`]).normalize(), a = J[`index_01_${s}`].clone().sub(J[`pinky_01_${s}`]), p = V().crossVectors(f, a).normalize(); if (p.y > 0) p.negate(); const fr = (z, y) => { const x = V().crossVectors(y, z).normalize(); return Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, V().crossVectors(z, x).normalize(), z)); }; this.A[I[`hand_${s}`]] = fr(V(s === 'l' ? 1 : -1, 0, 0), V(0, -1, 0)).multiply(fr(f, p).invert()); }
    const N = M.bones.length; this.L = new Float32Array(N * 4); this.D = M.bones.map(Q); this.W = M.bones.map(Q); this.hip = V(); this.pos = {}; for (const b of M.bones) this.pos[b] = V(); this.q = Q();
  }
  /** layers: [[clip name, time in seconds, weight], ...] */
  sample(layers) {
    const L = this.L; L.fill(0); let hx = 0, hy = 0, hz = 0, tw = 0; const N = M.bones.length;
    for (const [name, t, w, base] of layers) { if (w < 0.004) continue; const c = M.clips[name], f = c.loop ? (((t * M.fps) % c.n) + c.n) % c.n : Math.min(c.n - 1.001, Math.max(0, t * M.fps)), i = f | 0, j = (i + 1) % c.n, k = f - i, a = i * N * 4, b = j * N * 4; tw += w;
      for (let q = 0; q < N; q++) { const o = q * 4; let x = c.Q[a + o] * (1 - k), y = c.Q[a + o + 1] * (1 - k), z = c.Q[a + o + 2] * (1 - k), v = c.Q[a + o + 3] * (1 - k); const s = c.Q[a + o] * c.Q[b + o] + c.Q[a + o + 1] * c.Q[b + o + 1] + c.Q[a + o + 2] * c.Q[b + o + 2] + c.Q[a + o + 3] * c.Q[b + o + 3] < 0 ? -k : k; x += c.Q[b + o] * s; y += c.Q[b + o + 1] * s; z += c.Q[b + o + 2] * s; v += c.Q[b + o + 3] * s; const g = (x * L[o] + y * L[o + 1] + z * L[o + 2] + v * L[o + 3] < 0 ? -w : w) / 32767; L[o] += x * g; L[o + 1] += y * g; L[o + 2] += z * g; L[o + 3] += v * g; }
      if (base !== undefined) { const b0 = Math.min(c.n - 1, Math.round(base * M.fps)) * 3; hx -= c.P[b0] * w; hz -= c.P[b0 + 2] * w; } // begins where he is standing
      hx += (c.P[i * 3] * (1 - k) + c.P[j * 3] * k) * w; hy += (c.P[i * 3 + 1] * (1 - k) + c.P[j * 3 + 1] * k) * w; hz += (c.P[i * 3 + 2] * (1 - k) + c.P[j * 3 + 2] * k) * w; }
    if (!tw) return false; const s = this.leg / 8000 / tw, J = this.J, P = this.pos, D = this.D, W = this.W; P.pelvis.set(J.pelvis.x + hx * s, J.pelvis.y + hy * s, J.pelvis.z + hz * s);
    for (let q = 0; q < N; q++) { const o = q * 4, p = M.parents[q], n = M.bones[q]; this.q.set(L[o], L[o + 1], L[o + 2], L[o + 3]).normalize(); if (p < 0) D[q].copy(this.q); else { D[q].copy(D[p]).multiply(this.q); const pn = M.bones[p]; P[n].copy(J[n]).sub(J[pn]).applyQuaternion(W[p]).add(P[pn]); } W[q].copy(D[q]).multiply(this.A[q]); }
    return true;
  }
  w(b) { return this.W[I[b]]; }
}
