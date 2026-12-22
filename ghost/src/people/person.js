// A person: skeleton, clothes, and every way they can move. Faces +Z; right hand is -X.
import * as THREE from 'three';
import { Face } from './face.js';
import { DATA, material } from './cast.js';
import { damp, clamp, lerp, smooth } from '../../../src/util.js';
import { coarse } from '../lod.js';
import { Clearance } from './clearance.js';
import { Feet } from './feet.js';
import { Motion, M } from './motion.js';
import { makeRifle, makePistol } from './guns.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Qn = () => new THREE.Quaternion(), M4 = new THREE.Matrix4(), EU = new THREE.Euler();
const euler = (x, y, z, q) => q.setFromEuler(EU.set(x, y, z, 'YXZ'));
const aimQ = (dir, hinge, out) => { const y = dir.clone().negate(), z = V().crossVectors(hinge, y).normalize(), x = V().crossVectors(y, z); return out.setFromRotationMatrix(M4.makeBasis(x, y, z)); };
const frameQ = (f, p, out) => { const x = V().crossVectors(p, f).normalize(), y = V().crossVectors(f, x).normalize(); return out.setFromRotationMatrix(M4.makeBasis(x, y, f)); };

class Limb {
  constructor(bones, joints, pole, flip) {
    const [a, b, c] = joints; Object.assign(this, { bones, l1: a.distanceTo(b), l2: b.distanceTo(c), flip });
    const h = V().crossVectors(pole, c.clone().sub(a).normalize()).multiplyScalar(flip).normalize();
    this.r1 = aimQ(b.clone().sub(a).normalize(), h, Qn()).invert(); this.r2 = aimQ(c.clone().sub(b).normalize(), h, Qn()).invert();
  }
  solve(root, target, pole, parentQ) {
    const { l1, l2 } = this, dir = target.clone().sub(root), L = clamp(dir.length(), Math.abs(l1 - l2) + 0.04, (l1 + l2) * 0.997); dir.normalize();
    const h = V().crossVectors(pole, dir).multiplyScalar(this.flip).normalize(), perp = V().crossVectors(dir, h).multiplyScalar(this.flip).normalize(); if (perp.dot(pole) < 0) perp.negate();
    const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), y = Math.sqrt(Math.max(0, l1 * l1 - x * x)), mid = root.clone().addScaledVector(dir, x).addScaledVector(perp, y), end = root.clone().addScaledVector(dir, L);
    const w1 = aimQ(mid.clone().sub(root).normalize(), h, Qn()).multiply(this.r1), w2 = aimQ(end.clone().sub(mid).normalize(), h, Qn()).multiply(this.r2);
    this.bones[0].quaternion.copy(parentQ).invert().multiply(w1); this.bones[1].quaternion.copy(w1).invert().multiply(w2); this.end = end; this.root = root; this.mid = mid; return w2;
  }
}
// Pose channels. Hands are measured from the shoulder, feet from under the hips, in metres for a 1.8 m body.
const CH = ['py', 'pz', 'px', 'prx', 'pry', 'prz', 'srx', 'sry', 'srz', 'hrx', 'hry', 'hrz', ...['L', 'R'].flatMap((s) => ['x', 'y', 'z', 'ex', 'ey', 'ez', 'curl', 'roll'].map((c) => 'a' + s + c)), ...['L', 'R'].flatMap((s) => ['x', 'y', 'z', 'p', 'yaw', 'k'].map((c) => 'f' + s + c)), 'gun', 'tilt', 'lift'];
const K = Object.fromEntries(CH.map((c, i) => [c, i]));
const BASE = { aLx: 0.13, aLy: -0.5, aLz: 0.05, aLex: 0.35, aLey: 0, aLez: -1, aLcurl: 0.45, aLroll: 0, aRx: 0.13, aRy: -0.5, aRz: 0.05, aRex: 0.35, aRey: 0, aRez: -1, aRcurl: 0.45, aRroll: 0, fLx: 0.02, fRx: 0.02, fLyaw: 0.14, fRyaw: 0.14, fLk: 0.12, fRk: 0.12, py: -0.012 };
const both = (o) => { const r = {}; for (const k in o) if (k[1] === '_') { r[k[0] + 'L' + k.slice(2)] = o[k]; r[k[0] + 'R' + k.slice(2)] = o[k]; } else r[k] = o[k]; return r; };
/** Held poses: t is seconds in the pose, k a personal offset. */
export const POSES = {
  stand: (t, k) => both({ py: -0.014 + Math.sin(t * 1.5 + k) * 0.003, px: Math.sin(t * 0.4 + k) * 0.022, prz: Math.sin(t * 0.4 + k) * 0.025, srz: -Math.sin(t * 0.4 + k) * 0.03, srx: 0.03 + Math.sin(t * 1.5 + k) * 0.012, a_y: -0.5 + Math.sin(t * 1.5 + k) * 0.004 }),
  armsFolded: (t, k) => ({ srx: -0.03 + Math.sin(t * 1.5 + k) * 0.012, px: 0.03, prz: 0.04, srz: -0.05, aLx: -0.14, aLy: -0.27, aLz: 0.25, aLex: 0.9, aLey: -0.5, aLez: -0.2, aRx: -0.15, aRy: -0.22, aRz: 0.23, aRex: 0.9, aRey: -0.5, aRez: -0.2, aLcurl: 0.6, aRcurl: 0.5 }),
  talk: (t, k) => ({ srx: 0.02, sry: Math.sin(t * 0.9 + k) * 0.06, aRx: 0.08 + Math.sin(t * 1.7 + k) * 0.05, aRy: -0.26 + Math.sin(t * 2.3 + k) * 0.05, aRz: 0.27 + Math.sin(t * 1.9) * 0.04, aRcurl: 0.25, aRroll: -0.9, aLx: 0.12, aLy: -0.42 + Math.max(0, Math.sin(t * 1.1 + k)) * 0.16, aLz: 0.12 + Math.max(0, Math.sin(t * 1.1 + k)) * 0.14, px: 0.02, aLcurl: 0.35 }),
  sitWounded: (t, k) => ({ py: -0.79, pz: -0.05, prx: -0.3, srx: 0.18 + Math.sin(t * 1.9 + k) * 0.03, hrx: 0.1, hrz: 0.06, fLz: 0.8, fLx: 0.05, fLp: -1.35, fLy: 0.02, fRz: 0.46, fRx: 0.06, fRp: -0.1, aRx: -0.02, aRy: -0.28, aRz: 0.34, aRcurl: 0.7, aLx: 0.2, aLy: -0.5, aLz: 0.02, aLcurl: 0.2 }),
  lieWounded: (t, k) => ({ py: -0.8, pz: -0.05, prx: -0.72, srx: 0.22 + Math.sin(t * 2.3 + k) * 0.045, hrx: 0.38, hrz: 0.18, fLz: 0.8, fLp: -1.35, fLy: 0.02, fRz: 0.66, fRy: 0.03, fRx: 0.16, fRp: -0.9, aRx: -0.2, aRy: -0.32, aRz: 0.15, aRcurl: 0.75, aLx: 0.36, aLy: -0.42, aLz: -0.03, aLcurl: 0.2 }),
  tied: (t, k) => ({ py: -0.79, prx: -0.12, srx: 0.22 + Math.sin(t * 3 + k) * 0.03, sry: Math.sin(t * 2.1) * 0.07, hrx: -0.1, fLz: 0.42, fRz: 0.4, fLx: 0.05, fRx: 0.05, aLx: -0.12, aLy: -0.42, aLz: -0.2, aRx: -0.12, aRy: -0.42, aRz: -0.2, aLex: 1, aRex: 1, aLez: -0.3, aRez: -0.3, aLcurl: 0.8, aRcurl: 0.8 }),
  kneel: (t, k) => ({ py: -0.47, prx: 0.05, srx: 0.3 + Math.sin(t * 2.6 + k) * 0.05, hrx: -0.05, fLz: -0.42, fRz: -0.42, fLy: 0.08, fRy: 0.08, fLp: 1.2, fRp: 1.2, fLx: 0.05, fRx: 0.05, aLx: 0.1, aLy: -0.45, aLz: 0.18, aRx: 0.1, aRy: -0.45, aRz: 0.18 }),
  handsUp: (t, k) => ({ srx: -0.03, aLx: 0.2, aLy: 0.2 + Math.sin(t * 3 + k) * 0.01, aLz: 0.12, aRx: 0.2, aRy: 0.2, aRz: 0.12, aLex: 1, aLey: -0.6, aLez: 0, aRex: 1, aRey: -0.6, aRez: 0, aLcurl: 0.1, aRcurl: 0.1, py: -0.04 }),
  cower: (t, k) => ({ py: -0.42, prx: 0.25, srx: 0.55, hrx: 0.2, sry: Math.sin(t * 9 + k) * 0.015, fLz: 0.2, fRz: -0.16, aLx: -0.02, aLy: 0.02, aLz: 0.18, aRx: -0.02, aRy: 0.02, aRz: 0.18, aLex: 1, aRex: 1, aLez: 0.4, aRez: 0.4, aLcurl: 0.7, aRcurl: 0.7 }),
  brawl: (t, k) => ({ py: -0.09 + Math.sin(t * 5 + k) * 0.012, pry: -0.45, srx: 0.16, sry: 0.12, hry: 0.33, fLz: 0.24, fRz: -0.2, fLx: 0.05, fRx: 0.07, fRyaw: 0.6, aLx: -0.02, aLy: -0.05, aLz: 0.34, aRx: -0.05, aRy: -0.08, aRz: 0.24, aLex: 0.6, aLey: -1, aLez: 0, aRex: 0.6, aRey: -1, aRez: 0, aLcurl: 1.5, aRcurl: 1.5 }),
  block: () => ({ py: -0.14, pry: -0.3, srx: 0.3, hrx: 0.18, fLz: 0.2, fRz: -0.2, fRyaw: 0.6, aLx: -0.1, aLy: 0.08, aLz: 0.26, aRx: -0.1, aRy: 0.08, aRz: 0.24, aLex: 0.5, aLey: -1, aLez: 0.3, aRex: 0.5, aRey: -1, aRez: 0.3, aLcurl: 1.5, aRcurl: 1.5 }),
  windup: (t) => { const q = Math.min(1, t * 4); return { ...POSES.brawl(t, 0), pry: 0.35 * q, sry: 0.35 * q, srx: 0.06, aRx: 0.24, aRy: -0.02, aRz: lerp(0.24, -0.2, q), aRex: 1, aRey: -0.2, aRez: -0.6 }; },
  dazed: (t, k) => ({ py: -0.12, srx: 0.42, hrx: 0.25, srz: Math.sin(t * 4) * 0.12, prz: Math.sin(t * 4 + 1) * 0.06, fLz: 0.12, fRz: -0.16, aLy: -0.44, aLz: 0.16, aRy: -0.44, aRz: 0.16 }),
  choke: (t) => ({ py: -0.06, prx: 0.1, srx: 0.06 + Math.sin(t * 8) * 0.03, fLz: 0.28, fRz: -0.24, aLx: -0.16, aLy: -0.02, aLz: 0.36, aRx: -0.16, aRy: 0.03, aRz: 0.3, aLex: 1, aRex: 1, aLey: -0.4, aRey: -0.4, aLcurl: 1.4, aRcurl: 1.4 }),
  choked: (t) => ({ py: -0.03, prx: -0.12, srx: -0.18 + Math.sin(t * 9) * 0.05, sry: Math.sin(t * 7) * 0.12, hrx: -0.3, fLz: 0.18, fRz: 0.1, aLx: -0.12, aLy: 0.05, aLz: 0.17, aRx: -0.12, aRy: 0.05, aRz: 0.17, aLex: 1, aRex: 1, aLcurl: 1.3, aRcurl: 1.3 }),
  duck: (t) => ({ ...POSES.block(), py: -0.5, prx: 0.25, srx: 0.45, hrx: -0.35, fLz: 0.3, fRz: -0.28, fRp: 0.6 }),
  leanL: (t) => ({ ...POSES.block(), py: -0.2, px: 0.12, prz: -0.16, srz: -0.42, hrz: 0.2 }), leanR: (t) => ({ ...POSES.block(), py: -0.2, px: -0.12, prz: 0.16, srz: 0.42, hrz: -0.2 }),
  guard: (t, k) => POSES.brawl(t, k), // the recorded stance takes over from this one, see motion()
  tea: (t, k) => ({ ...POSES.stand(t, k), aRx: 0, aRy: -0.24, aRz: 0.27, aRcurl: 0.9 }),
  close: (t, k) => ({ srx: 0.05, hrx: 0.1, aLx: -0.02, aLy: -0.16, aLz: 0.3, aRx: -0.02, aRy: -0.3, aRz: 0.3, aLcurl: 0.3, aRcurl: 0.3 }),
};

/** Middle of the left eyeball at rest. */
function eyeball(g) { if (!g.userData.eye) { const a = g.attributes.position.array, lo = [9, 9, 9], hi = [-9, -9, -9]; for (let i = 0; i < a.length; i += 3) if (a[i] > 0) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], a[i + k]); hi[k] = Math.max(hi[k], a[i + k]); } const r = (hi[1] - lo[1]) / 2; g.userData.eye = { x: (lo[0] + hi[0]) / 2, y: (lo[1] + hi[1]) / 2, z: hi[2] - r, w: r }; } return g.userData.eye; }

const moving = (q) => (q.speed > 0.15 ? 1 : 0);
export class Person {
  /** look: {body, skin, tone, hair, camo, shirt, pants, cloth, hide:[tags]}, gun: 'rifle'|'ak'|null */
  constructor(look, { gun = null } = {}) {
    const D = (this.D = DATA.people[look.body]); this.look = look; this.k = Math.random() * 9; this.S = D.height / 1.8;
    this.root = new THREE.Group(); this.body = new THREE.Group(); this.root.add(this.body); const B = (this.b = {}), J = (this.J = {}); this.rest = {};
    DATA.bones.forEach((n, i) => { J[n] = V(...D.joints[i]); B[n] = new THREE.Bone(); }); DATA.bones.forEach((n, i) => { const p = DATA.parents[i]; B[n].position.copy(J[n]).sub(p < 0 ? V() : J[DATA.bones[p]]); (p < 0 ? this.body : B[DATA.bones[p]]).add(B[n]); });
    this.mo = new Motion(J); this.moW = 0; this.headW = 0; this.shots = []; this.ik = {}; this.snap = V(); this.air = 0;
    this.root.updateMatrixWorld(true); const sk = (this.skeleton = new THREE.Skeleton(DATA.bones.map((n) => B[n]))); this.meshes = []; this.faces = [];
    for (const e of D.parts) {
      if (look.hide?.includes(e.tag)) continue; const m = new THREE.SkinnedMesh(e.geo, material(e.mat, { ...look, glove: e.mat === 'skin' && e.c !== undefined, camoGear: !!look.camo && ['vest', 'helmet'].includes(e.name) }));
      m.bind(sk, new THREE.Matrix4()); m.boundingSphere = new THREE.Sphere(V(0, 0.9, 0), 2.7); m.userData.small = ['lashes', 'teeth', 'eyes', 'brows'].includes(e.name); m.userData.full = e.geo; m.castShadow = !['lashes', 'teeth', 'eyes', 'beard', 'brows'].includes(e.name); m.receiveShadow = true; m.userData.tag = e.tag; if (e.geo.morphAttributes.position) this.faces.push(m); if (e.name === 'skin') this.skinU = m.material.userData.u; if (e.name === 'eyes') { this.eyeU = m.material.userData.u; const c = eyeball(e.geo); this.eyeU.uEye.value.set(c.x, c.y, c.z, c.w); } this.body.add(m); this.meshes.push(m);
    }
    const arm = (s, x) => new Limb([B[`upperarm_${s}`], B[`lowerarm_${s}`]], [J[`upperarm_${s}`], J[`lowerarm_${s}`], J[`hand_${s}`]], V(x * 0.3, -0.1, -1).normalize(), -1), leg = (s) => new Limb([B[`thigh_${s}`], B[`calf_${s}`]], [J[`thigh_${s}`], J[`calf_${s}`], J[`foot_${s}`]], V(0, 0, 1), 1);
    this.arm = { L: arm('l', 1), R: arm('r', -1) }; this.leg = { L: leg('l'), R: leg('r') }; this.hand = {};
    for (const [s, q] of [['L', 'l'], ['R', 'r']]) { // which way the fingers and palm point at rest
      const f = J[`middle_01_${q}`].clone().sub(J[`hand_${q}`]).normalize(), a = J[`index_01_${q}`].clone().sub(J[`pinky_01_${q}`]), p = V().crossVectors(f, a).normalize(); if (s === 'L') p.negate(); if (p.y > 0) p.negate();
      this.hand[s] = { q0: frameQ(f, p, Qn()).invert(), axis: V().crossVectors(p, f).normalize().negate(), f, p };
    }
    this.p = new Float32Array(CH.length); this.t = new Float32Array(CH.length); this.set(this.p, POSES.stand(0, 0)); this.phase = Math.random(); this.mode = 'stand'; this.modeT = Math.random() * 9; this.time = this.k; this.speaking = 0; this.face = new Face(look.mood); this.lookX = this.lookY = 0;
    this.speed = 0; this.dir = { x: 0, z: 1 }; this.crouch = 0; this.crouchT = 0; this.aim = 0; this.aiming = false; this.pitch = 0; this.dead = -1; this.flinch = 0; this.flinchDir = 1; this.punchT = -1; this.punchArm = 'L'; this.reload = 0; this.lookAt = null; this.lx = this.ly = 0; this.recoil = 0; this.footGround = null; this.feet = new Feet(); this.gaitOf = {}; this.gw = {}; this.wasMoving = false; this.lean = this.push = 0; this.oldSpeed = 0; this.tense = 0; this.tenseT = 1; this.hipTurn = 0; this.swayX = this.swayY = 0; this.lastYaw = 0;
    if (gun) { this.gun = gun === 'pistol' ? makePistol() : makeRifle(gun); this.body.add(this.gun); this.armed = true; this.gunW = 1; this.clear = new Clearance(this, DATA.bones, this.gun); this.bulky = this.meshes.some((m) => m.userData.tag === 'scarf'); /* he shoulders it beside a thick scarf */ } this.gunW ??= 0;
  }
  set(arr, o) { arr.fill(0); for (const k in BASE) arr[K[k]] = BASE[k]; for (const k in o) arr[K[k]] = o[k]; }
  setMode(m) { if (m !== this.mode) { this.mode = m; this.modeT = 0; } }
  show(tag, on) { for (const m of this.meshes) if (m.userData.tag === tag) m.visible = on; }
  /** Play a one-off recording. full: head and all; from/to in seconds. */
  once(name, { from = 0, to = M.clips[name].dur, rate = 1, in: fi = 0.08, out = 0.22, w = 1, hold = false, head = 1, stay = false } = {}) { this.shots = this.shots.filter((q) => q.v > 0.05).slice(-2); for (const q of this.shots) q.to = Math.min(q.to, q.t); this.shots.push({ name, t: from, to, rate, fi, fo: out, w, hold, head, v: 0, base: stay ? from : undefined }); }
  /** Fewer triangles the further away someone stands. */
  detail(d) { const l = d < 13 ? 0 : d < 32 ? 1 : 2; if (l === this.lod) return; this.lod = l; for (const m of this.meshes) { if (!m.userData.full) continue; m.geometry = l && !m.userData.small ? coarse(m.userData.full, l === 1 ? 0.024 : 0.05) : m.userData.full; if (m.userData.small) m.visible = l < 2 && !m.userData.off; } }
  punch(arm) { this.punchT = 0; this.punchArm = arm; const c = arm === 'L' ? 'punch2' : 'punch1', at = M.clips[c].at; this.once(c, { from: at - 0.16, to: at + 0.2, rate: 1.35, in: 0.05, out: 0.16, head: 0.4 }); }
  die(back = true) { if (this.dead < 0) { this.dead = 0; this.armed = false; const run = this.speed > 3.4 && this.dir.z > 0.5, c = run ? 'die4' : back ? (Math.random() < 0.6 ? 'die1' : 'die3') : 'die2'; this.once(c, { rate: c === 'die2' ? 1.5 : 1.25, hold: true, in: 0.12 }); } }
  hit(side = 1) { this.flinch = 1; this.flinchDir = side; if (this.dead < 0 && !this.aiming && this.speed < 1) this.once('hit', { w: 0.7, rate: 1.2, head: 0.6 }); }

  update(dt) {
    const t = (this.time += dt), p = this.p, T = this.t, moving = this.speed > 0.15 && this.dead < 0; this.modeT += dt;
    this.set(T, moving && ['stand', 'talk', 'armsFolded', 'cower'].includes(this.mode) ? {} : (POSES[this.mode] ?? POSES.stand)(this.modeT, this.k));
    this.crouch += (this.crouchT - this.crouch) * damp(9, dt); const cr = this.crouch;
    if (moving) this.gait(T, dt, cr); else if (cr > 0.01) { T[K.py] = lerp(T[K.py], -0.4, cr); T[K.fLz] += 0.24 * cr; T[K.fRz] -= 0.24 * cr; T[K.fRp] += 0.75 * cr; T[K.fRy] += 0.07 * cr; T[K.srx] += 0.2 * cr; T[K.hrx] -= 0.12 * cr; }
    if (this.dead >= 0) this.dead += dt;
    const rate = this.dead >= 0 ? 16 : moving ? 24 : ['brawl', 'guard', 'block', 'duck', 'leanL', 'leanR'].includes(this.mode) ? 16 : 9; const d = damp(rate, dt); for (let i = 0; i < p.length; i++) p[i] += (T[i] - p[i]) * d;
    this.aim += ((this.aiming ? 1 : 0) - this.aim) * damp(19, dt); this.tense += (this.tenseT - this.tense) * damp(8, dt); this.flinch *= Math.exp(-7 * dt); this.snap.multiplyScalar(Math.exp(-(this.snap.length() > 0.25 ? 9 : 5) * dt)); this.recoil *= Math.exp(-15 * dt); const armedNow = this.armed && this.dead < 0 && !['brawl', 'guard', 'block', 'duck', 'leanL', 'leanR', 'dazed', 'windup', 'choke', 'choked', 'sitWounded', 'handsUp', 'kneel'].includes(this.mode); this.gunW += ((armedNow ? 1 : 0) - this.gunW) * damp(10, dt);
    this.apply(dt, t);
  }
  gait(T, dt, cr) {
    const v = this.speed, cad = clamp(0.72 + v * 0.19, 0.8, 1.75), run = smooth(2.2, 4.2, v), duty = lerp(0.62, 0.36, run), S = Math.min(0.62, v * duty / cad / 2); this.cad = cad; // motion() moves the phase on
    for (const [s, off] of [['L', 0], ['R', 0.5]]) {
      const f = (this.phase + off) % 1; let z, y = 0, pt = 0; if (f < duty) { const q = f / duty; z = S * (1 - 2 * q); pt = q < 0.18 ? -0.28 * (1 - q / 0.18) * (1 - run * 0.7) : q > 0.62 ? ((q - 0.62) / 0.38) ** 1.5 * lerp(0.62, 0.95, run) : 0; y = q > 0.62 ? ((q - 0.62) / 0.38) ** 2 * lerp(0.055, 0.1, run) : 0; }
      else { const q = (f - duty) / (1 - duty), e = q * q * (3 - 2 * q); z = S * (-1 + 2 * e); y = Math.sin(q * Math.PI) ** 0.9 * lerp(0.075, 0.27, run) + (1 - q) ** 3 * lerp(0.055, 0.1, run); pt = lerp(lerp(0.62, 1.15, run), -0.28, Math.min(1, q * 1.15)); }
      const m = s === 'L' ? 1 : -1; T[K[`f${s}x`]] = -0.018 + this.dir.x * z * m; T[K[`f${s}z`]] = this.dir.z * z; T[K[`f${s}y`]] = y; T[K[`f${s}p`]] = pt * (this.dir.z >= -0.2 ? 1 : -0.5); T[K[`f${s}yaw`]] = 0.08;
      const o = (f + 0.5) % 1, sw = Math.cos(o * 2 * Math.PI) * lerp(0.16, 0.24, run); T[K[`a${s}z`]] = 0.03 + sw + run * 0.09; T[K[`a${s}y`]] = lerp(-0.5, -0.29, run) + Math.abs(sw) * 0.12; T[K[`a${s}x`]] = lerp(0.12, 0.06, run); T[K[`a${s}curl`]] = lerp(0.45, 1, run);
    }
    const c = Math.cos(this.phase * 4 * Math.PI), s1 = Math.sin(this.phase * 2 * Math.PI), c1 = Math.cos(this.phase * 2 * Math.PI);
    T[K.py] = lerp(lerp(-0.022, -0.075, run), -0.3, cr) + c * lerp(-0.013, 0.024, run); T[K.px] = s1 * -0.018 * (1 - run); T[K.pry] = -c1 * 0.1 * this.dir.z; T[K.prz] = s1 * 0.035; T[K.prx] = lerp(0.02, 0.1, run); T[K.srx] = lerp(0.03, 0.12, run) + cr * 0.34; T[K.sry] = c1 * 0.16 * this.dir.z; T[K.srz] = -s1 * 0.03; T[K.hry] = -c1 * 0.06 * this.dir.z; T[K.hrx] = -lerp(0.02, 0.14, run) - cr * 0.25;
  }
  /** Which recordings are playing, and how strongly they override the drawn pose. */
  motion(dt) {
    const L = [], v = this.speed / this.mo.leg, moving = this.speed > 0.15 && this.dead < 0 && !['sitWounded', 'lieWounded', 'tied', 'kneel', 'choke', 'choked', 'brawl', 'guard', 'block', 'dazed', 'windup', 'duck', 'leanL', 'leanR'].includes(this.mode), armed = this.armed && (this.tense > 0.5 || this.aim > 0.3), cr = this.crouch, th = Math.atan2(this.dir.x, this.dir.z), at = Math.abs(th), side = th < 0 ? -1 : 1;
    let base = 0; this.turnHip = this.hipTurn *= moving ? 1 : Math.exp(-14 * dt);
    if (moving) {
      // Forwards, sideways and backwards each have a recording; for the angles between, the hips turn into the movement and the chest stays on target.
      const fw = 1 - smooth(0.75, 1.15, at), bk = smooth(1.95, 2.4, at), sd = Math.max(0, 1 - fw - bk), A = [], first = !this.wasMoving;
      // Every pace is one recording near its own true speed. A walk and a run are never mixed, except for the moment of changing from one to the other.
      const want = {}, pace = (key, set, w) => { if (w < 0.004) return; const off = (n) => Math.abs(Math.log(v / M.clips[n].sp)); let best = this.gaitOf[key] ?? set[0]; if (!set.includes(best) || first) best = set[0]; for (const n of set) if (off(n) < off(best) - (first ? 0 : 0.12)) best = n; this.gaitOf[key] = best; want[best] = (want[best] ?? 0) + w; };
      if (armed) { pace('f', ['walk', 'rrun', 'run'], fw); if (side > 0) pace('l', ['rleft', 'rrunB'], sd); else pace('r', ['rright', 'rrunA'], sd); pace('b', ['rback', 'rrunback'], bk); } else { pace('f', ['walk', 'rrun', 'run'], fw + sd); pace('b', ['rback', 'rrunback'], bk); }
      if (first) { this.gw = {}; this.phase = 0; } const ease = first ? 1 : damp(11, dt); for (const n of new Set([...Object.keys(this.gw), ...Object.keys(want)])) { const w = (this.gw[n] = lerp(this.gw[n] ?? 0, want[n] ?? 0, ease)); if (w > 0.004) A.push([n, w]); else delete this.gw[n]; }
      let hip = armed ? fw * th + sd * (th - side * 1.571) + bk * (th - side * 3.1416) : bk > 0.5 ? th - side * 3.1416 : clamp(th, -1.2, 1.2);
      this.hipTurn += (clamp(hip, -1.2, 1.2) - this.hipTurn) * damp(16, dt); this.turnHip = this.hipTurn;
      let stride = 0; for (const [n, w] of A) stride += M.clips[n].sp * M.clips[n].dur * w; const rate = clamp(v / Math.max(0.2, stride), 0.45, 2.3); this.phase = (this.phase + rate * dt + 1) % 1; for (const [n, w] of A) L.push([n, (this.phase + M.clips[n].ph) * M.clips[n].dur, w]); base = 1; }
    else if (this.mode === 'guard' && this.dead < 0) { const q = (this.time * 0.55 + this.k) % 2; base = 1; L.push(['bag', 0.02 + 0.28 * smooth(0, 1, q < 1 ? q : 2 - q), 1]); } // hands up, weight on the toes
    else if (this.aim > 0.02 && this.gunW > 0.3 && this.dead < 0 && cr < 0.95) { base = this.aim * (1 - cr); L.push(['aim', this.time, 1]); }
    if (this.air > 0.01 && this.dead < 0) { L.push(['jump', 0.28, this.air * 3]); base = Math.max(base, this.air); }
    this.moW += (base - this.moW) * damp(base > this.moW ? 20 : 13, dt); let hold = 0, head = 0; for (let i = this.shots.length - 1; i >= 0; i--) { const q = this.shots[i]; q.t = Math.min(q.to, q.t + dt * q.rate); const end = q.t >= q.to && !q.hold; q.v = clamp(q.v + dt / (end ? -q.fo : q.fi)); if (end && q.v <= 0) { this.shots.splice(i, 1); continue; } hold = Math.max(hold, q.v * q.w); head = Math.max(head, q.v * q.w * q.head); }
    this.wasMoving = moving; if (!L.length && this.lastL) L.push(...this.lastL); else if (L.length) this.lastL = L.map((q) => [...q]); let sumL = 0; for (const q of L) sumL += q[2]; const k = this.moW * (1 - hold) / (sumL || 1); for (const q of L) q[2] *= k; for (const q of this.shots) L.push([q.name, q.t, q.v * q.w, q.base]);
    this.mW = this.moW * (1 - hold) + hold; this.shotW = hold; this.headW = head; if (this.mW > 0.003) { if (!this.mo.sample(L)) this.mW = 0; } else this.mW = 0;
  }
  apply(dt, t) {
    if (dt > 0) { const y = this.root.rotation.y, dy = Math.atan2(Math.sin(y - this.lastYaw), Math.cos(y - this.lastYaw)) / dt; this.lastYaw = y; const k = damp(7, dt), calm = 1 - this.aim; this.lean += (clamp(-dy * this.speed * 0.012, -0.14, 0.14) * calm - this.lean) * k; this.push += (clamp((this.speed - this.oldSpeed) / dt * 0.012, -0.12, 0.16) * calm - this.push) * k; this.oldSpeed = this.speed; }
    this.motion(dt); const m = this.mW, mo = this.mo;
    const p = this.p, P = (k) => p[K[k]], b = this.b, J = this.J, S = this.S, fl = this.flinch * Math.sin(Math.min(1, 1 - this.flinch) * 9) * 0.35 + this.flinch * 0.22;
    this.body.rotation.x = P('tilt'); this.body.position.y = P('lift') * S;
    // torso
    const pq = euler(P('prx'), P('pry'), P('prz'), b.pelvis.quaternion); b.pelvis.position.copy(J.pelvis).add(V(P('px') * S, P('py') * S, P('pz') * S));
    if (m) { const q = mo.w('pelvis').clone(); if (this.turnHip) q.premultiply(Qn().setFromAxisAngle(V(0, 1, 0), this.turnHip)); pq.slerp(q, m); b.pelvis.position.lerp(mo.pos.pelvis, m); if (this.speed > 0.15 && this.dead < 0) { const low = this.crouch * m * S * (1 - this.shotW); b.pelvis.position.y -= 0.25 * low; b.pelvis.position.z -= 0.05 * low; } } // keeping low: the same steps, hips down and knees bent
    const aimW = this.aim * this.gunW, sx = P('srx') + aimW * 0.05 - fl * 0.6 - this.recoil * 0.05, ready = this.gun ? this.gunW * (1 - this.aim) * Math.max(this.tense, this.crouch) : 0, sy = P('sry') + fl * this.flinchDir - aimW * (0.5 + P('pry') + P('sry')) - ready * 0.32, sz = P('srz'), pt = -this.pitch * aimW * 0.75;
    euler((sx + pt) * 0.3, sy * 0.3, sz * 0.3, b.spine_01.quaternion); euler((sx + pt) * 0.35, sy * 0.35, sz * 0.35, b.spine_02.quaternion); euler((sx + pt) * 0.35, sy * 0.35, sz * 0.35, b.spine_03.quaternion);
    if (m) { let par = mo.w('pelvis'); const pit = euler((this.recoil * -0.05 - this.pitch * aimW * 0.75 + (this.speed > 0.15 ? this.crouch * 0.34 : 0) + this.push + this.snap.x * 0.6) / 3, (-this.turnHip * 0.85 - ready * 0.25 + this.snap.y * 0.6) / 3, (this.lean + this.snap.z * 0.6) / 3, Qn()); for (const n of ['spine_01', 'spine_02', 'spine_03']) { const w = mo.w(n); b[n].quaternion.slerp(par.clone().invert().multiply(w).premultiply(pit), m); par = w; } }
    if (m && this.gunW > 0.02 && this.dead < 0 && !this.shotW) { // a rifleman stands half side-on, but his back stays upright: take the sideways tilt out of the spine
      const whole = pq.clone().multiply(b.spine_01.quaternion).multiply(b.spine_02.quaternion).multiply(b.spine_03.quaternion), u = V(0, 1, 0).applyQuaternion(whole), fix = Qn().setFromAxisAngle(V(0, 0, 1), (Math.atan2(u.x, u.y) * 0.85) * m * this.gunW / 2); let par = pq.clone();
      for (const n of ['spine_01', 'spine_02']) { b[n].quaternion.premultiply(par.clone().invert().multiply(fix).multiply(par)); par = par.multiply(b[n].quaternion); }
    }
    const q1 = pq.clone().multiply(b.spine_01.quaternion), q2 = q1.clone().multiply(b.spine_02.quaternion), chQ = q2.clone().multiply(b.spine_03.quaternion);
    const s1 = b.spine_01.position.clone().applyQuaternion(pq).add(b.pelvis.position), s2 = b.spine_02.position.clone().applyQuaternion(q1).add(s1), ch = b.spine_03.position.clone().applyQuaternion(q2).add(s2);
    // eyes and head follow whoever matters
    let lx = 0, ly = 0; if (this.lookAt && this.dead < 0) { const h = b.head.getWorldPosition(V()), d = this.lookAt.clone().sub(h); lx = Math.atan2(d.x, d.z) - this.root.rotation.y; lx = Math.atan2(Math.sin(lx), Math.cos(lx)); if (Math.abs(lx) > 1.9) lx = 0; lx = clamp(lx, -1.05, 1.05); ly = clamp(Math.atan2(d.y, Math.hypot(d.x, d.z)), -0.5, 0.5); }
    this.lookX = lx - this.lx; this.lookY = ly - this.ly; this.lx += (lx - this.lx) * damp(5, dt); this.ly += (ly - this.ly) * damp(5, dt);
    const chE = EU.setFromQuaternion(chQ, 'YXZ'), nod = this.speaking > 0 ? Math.sin(t * 5.1) * 0.025 + Math.sin(t * 2.3) * 0.03 : 0; let hy = P('hry') + this.lx - (this.lx ? clamp(chE.y, -0.8, 0.8) : 0) + Math.max(aimW, m * (1 - this.headW)) * -chE.y * 0.95, hx = P('hrx') - this.ly + nod + aimW * (-(chE.x) - this.pitch) - (1 - aimW) * m * (1 - this.headW) * chE.x * 0.8; const hz = P('hrz') + aimW * -0.12 - m * (1 - this.headW) * chE.z * 0.8;
    euler(hx * 0.4, hy * 0.4, hz * 0.4, b.neck_01.quaternion); euler(hx * 0.6, hy * 0.6, hz * 0.6, b.head.quaternion);
    if (this.headW > 0.01) { b.neck_01.quaternion.slerp(mo.w('spine_03').clone().invert().multiply(mo.w('neck_01')), this.headW); b.head.quaternion.slerp(mo.w('neck_01').clone().invert().multiply(mo.w('head')), this.headW); }
    if (this.snap.lengthSq() > 1e-4) for (const [n, k] of [['neck_01', 0.5], ['head', 0.6]]) b[n].quaternion.premultiply(euler(this.snap.x * k, this.snap.y * k, this.snap.z * k, Qn())); // a blow to the head
    // gun: low ready -> shouldered
    let gp, gq; const sh = {}; for (const s of ['L', 'R']) { const q = s === 'L' ? 'l' : 'r'; const cq = b[`clavicle_${q}`].quaternion.identity(); if (m) cq.slerp(mo.w('spine_03').clone().invert().multiply(mo.w(`clavicle_${q}`)), m); sh[s] = b[`upperarm_${q}`].position.clone().applyQuaternion(cq).add(b[`clavicle_${q}`].position).applyQuaternion(chQ).add(ch); }
    if (this.gun) {
      const run = smooth(3.6, 5, this.speed) * (1 - this.aim), a = this.aim, r = this.reload > 0 ? Math.sin(clamp(this.reload) * Math.PI) : 0, cy = sh.R.y, rdy = Math.max(this.tense * (1 - run * 0.6), this.crouch) * (1 - a), step = this.phase * Math.PI * 4, bob = moving(this) * Math.min(1, this.speed / 5);
      // three ways to carry it: across the chest, muzzle down; up and ready when there is trouble or he crouches; in the shoulder to aim
      const carry = V(-0.055, sh.R.y - ch.y - 0.2 + run * 0.03, 0.2), up = V(-0.125, sh.R.y - ch.y - 0.085, 0.23), low = carry.lerp(up, rdy); low.y += Math.sin(step) * 0.012 * bob; low.x += Math.cos(step / 2) * 0.012 * bob; const cr = this.crouch * (1 - a); low.y += (0.02 + moving(this) * 0.04) * cr; low.applyQuaternion(chQ).add(ch);
      const hi = V(sh.R.x + (this.bulky ? -0.02 : 0.055), cy + 0.042 + Math.sin(this.pitch) * 0.3, sh.R.z + 0.3 * Math.cos(this.pitch) - this.recoil * 0.045); gp = low.lerp(hi, a);
      const qa = euler(0.62 - run * 0.22, 0.42 + run * 0.12, 0.12 + run * 0.1, Qn()), qb = euler(0.3, 0.45, 0.06, Qn()), ql = chQ.clone().slerp(Qn(), cr).multiply(qa.slerp(qb, rdy)), qh = euler(-this.pitch - this.recoil * 0.05, 0, 0, Qn()); gq = ql.slerp(qh, a); if (r) { gq.multiply(euler(-0.35 * r, 0.1 * r, 0.5 * r, Qn())); gp.y -= 0.03 * r; }
      if (this.gunW > 0.4 && this.dead < 0) this.clear.solve(gp, gq, ch, chQ, lerp(0.006, 0.0, a), 1 - a, dt);
      this.gun.position.copy(gp); this.gun.quaternion.copy(gq); this.gun.visible = this.gunW > 0.4; this.gunR = r;
    }
    // arms
    for (const s of ['L', 'R']) {
      const q = s === 'L' ? 'l' : 'r', m0 = s === 'L' ? 1 : -1; let x = P(`a${s}x`), y = P(`a${s}y`), z = P(`a${s}z`), curl = P(`a${s}curl`); if (false) { const k = this.punchT < 0.11 ? smooth(0, 0.11, this.punchT) : 1 - smooth(0.14, 0.36, this.punchT); x = lerp(x, -0.17, k); y = lerp(y, 0.03, k); z = lerp(z, 0.62, k); }
      const tgt = V(x * m0 * S, y * S, z * S).applyQuaternion(chQ).add(sh[s]), pole = V(P(`a${s}ex`) * m0, P(`a${s}ey`), P(`a${s}ez`)).normalize().applyQuaternion(chQ), g = this.gun ? this.gunW : 0; let hq = null;
      if (g > 0.01) { // hands follow the weapon
        const G = this.gun.userData, h = s === 'R' ? G.grip : G.fore, gt = h.p.clone().applyQuaternion(gq).add(gp); if (s === 'L' && this.gunR > 0.02) gt.lerp(G.mag.clone().applyQuaternion(gq).add(gp).add(V(0, -0.14 * Math.sin(clamp(this.reload * 2 % 1) * Math.PI), 0)), clamp(this.gunR * 1.6)); hq = gq.clone().multiply(frameQ(h.f, h.n, Qn())).multiply(this.hand[s].q0);
        gt.add(this.hand[s].f.clone().applyQuaternion(hq).multiplyScalar(-0.075 * S));
        if (s === 'L') { const back = V(0, 0, -0.01).applyQuaternion(gq), far = (this.arm.L.l1 + this.arm.L.l2) * 0.985; for (let i = 0; i < 14 && gt.distanceTo(sh.L) > far; i++) gt.add(back); /* a supporting hand that can't reach slides back along the rifle */ }
        tgt.lerp(gt, g); pole.lerp(V(m0 * (s === 'R' ? 0.75 : 0.35), -1, -0.1).normalize(), g).normalize(); curl = lerp(curl, h.curl, g);
      }
      const cq = chQ.clone().multiply(b[`clavicle_${q}`].quaternion), am = m * (1 - g);
      if (am > 0.01) { const S0 = mo.pos[`upperarm_${q}`], E = mo.pos[`lowerarm_${q}`], H = mo.pos[`hand_${q}`]; tgt.lerp(H.clone().sub(S0).add(sh[s]), am); const ax = H.clone().sub(S0).normalize(), pl = E.clone().sub(S0); pl.addScaledVector(ax, -pl.dot(ax)); if (pl.lengthSq() > 1e-5) pole.lerp(pl.normalize(), am).normalize(); if (this.shots.some((k) => k.name[0] === 'p' || k.name === 'bag') || this.mode === 'guard') curl = lerp(curl, 1.5, am); }
      const ik = this.ik[`hand_${q}`]; if (ik?.w > 0.01) { const to = this.toBody(ik.p); if (!ik.open) to.addScaledVector(to.clone().sub(sh[s]).normalize(), -0.085 * S); tgt.lerp(to, ik.w); if (ik.open) pole.lerp(V(m0 * 0.55, -1, -0.15).normalize(), ik.w).normalize(); } // a fist lands exactly where it should
      const w = this.arm[s].solve(sh[s], tgt, pole, cq); if (s === 'L') this.offGun = g * this.arm[s].end.distanceTo(tgt); const free = w.clone(); if (am > 0.01) free.slerp(mo.w(`hand_${q}`), am); if (P(`a${s}roll`) && am < 0.5) free.multiply(Qn().setFromAxisAngle(this.hand[s].f, P(`a${s}roll`) * m0)); if (hq && g > 0.01) free.slerp(hq, g); b[`hand_${q}`].quaternion.copy(w).invert().multiply(free);
      const ax = this.hand[s].axis; for (const f of ['index', 'middle', 'ring', 'pinky']) { const trig = f === 'index' && s === 'R' && g > 0.5 ? 0.45 : 1; for (const [i, k] of [['01', 0.95], ['02', 1.1], ['03', 0.7]]) b[`${f}_${i}_${q}`].quaternion.setFromAxisAngle(ax, curl * k * trig * 0.95); } b[`thumb_02_${q}`].quaternion.setFromAxisAngle(ax, curl * 0.3); b[`thumb_03_${q}`].quaternion.setFromAxisAngle(ax, curl * 0.4);
    }
    if (this.punchT >= 0) { this.punchT += dt; if (this.punchT > 0.4) this.punchT = -1; }
    // legs
    for (const s of ['L', 'R']) {
      const q = s === 'L' ? 'l' : 'r', m0 = s === 'L' ? 1 : -1, hp = b[`thigh_${q}`].position.clone().applyQuaternion(pq).add(b.pelvis.position), a = J[`foot_${q}`], fy = P(`f${s}y`), pitch = P(`f${s}p`), yaw = P(`f${s}yaw`) * m0, ft = V(a.x + P(`f${s}x`) * m0 * S - Math.sign(a.x) * 0.02, a.y + fy * S, a.z + P(`f${s}z`) * S);
      if (pitch > 0) { ft.y += Math.sin(Math.min(1.4, pitch)) * 0.13 * S; ft.z += (1 - Math.cos(pitch)) * 0.1 * S; } else if (pitch < -0.5) ft.y += 0.05 * S;
      const pole = V(P(`f${s}k`) * m0 + Math.sin(yaw) * 0.5, 0.08, 1).normalize(); let fq = null; if (m) { const T0 = mo.pos[`thigh_${q}`], K1 = mo.pos[`calf_${q}`], F1 = mo.pos[`foot_${q}`], tf = F1.clone(), k = K1.clone().sub(T0), ax = F1.clone().sub(T0).normalize(); k.addScaledVector(ax, -k.dot(ax)); if (k.lengthSq() < 1e-4) k.set(0, 0, 1).applyQuaternion(mo.w(`thigh_${q}`)); k.normalize(); fq = mo.w(`foot_${q}`).clone(); if (this.turnHip) { const R = Qn().setFromAxisAngle(V(0, 1, 0), this.turnHip); tf.sub(mo.pos.pelvis).applyQuaternion(R).add(mo.pos.pelvis); k.applyQuaternion(R); fq.premultiply(R); } if (this.dead < 0) tf.y = Math.max(tf.y, a.y * 0.86); ft.lerp(tf, m); pole.lerp(k, m).normalize(); }
      const ik = this.ik[`foot_${q}`]; if (ik?.w > 0.01) { const to = this.toBody(ik.p); to.addScaledVector(to.clone().sub(hp).normalize(), -0.09 * S); ft.lerp(to, ik.w); }
      const boxing = this.mode === 'guard' && this.shots.every((k) => k.name === 'bag' || k.name.startsWith('punch') || k.name === 'hit');
      let fy2 = 0; if (this.dead < 0 && this.lod !== 2 && this.air < 0.3 && (boxing || !this.shotW && ['stand', 'talk', 'armsFolded', 'cower'].includes(this.mode))) fy2 = this.feet.hold(s, ft, m > 0.5 ? mo.pos[`ball_${q}`].y < J[`ball_${q}`].y + 0.055 : fy < 0.02, this.root.position, this.root.rotation.y, dt, this.speed > 0.15); else this.feet.f[s] = null;
      if (this.footGround && this.dead < 0) { const c = Math.cos(this.root.rotation.y), n = Math.sin(this.root.rotation.y); ft.y += clamp(this.footGround(this.root.position.x + ft.x * c + ft.z * n, this.root.position.z - ft.x * n + ft.z * c) - this.root.position.y, -0.3, 0.35); }
      const w = this.leg[s].solve(hp, ft, pole, pq), fr = euler(pitch, yaw + P('pry') * 0.2, 0, Qn()); if (fq) fr.slerp(fq, m); if (fy2) { fr.premultiply(Qn().setFromAxisAngle(V(0, 1, 0), fy2)); } b[`foot_${q}`].quaternion.copy(w).invert().multiply(fr); b[`ball_${q}`].quaternion.setFromAxisAngle(V(1, 0, 0), -clamp(pitch, 0, 0.7) * 0.8); if (m) b[`ball_${q}`].quaternion.slerp(mo.w(`foot_${q}`).clone().invert().multiply(mo.w(`ball_${q}`)), m);
    }
    // face
    if (this.speaking > 0) this.speaking -= dt; const F = this.face, blow = ['dazed', 'choked'].includes(this.mode) ? 0.8 : 0; if (this.speaking <= 0) F.hush(); if (this.lod > 0) return;
    F.update(dt, { dead: this.dead, pain: clamp(Math.max(this.flinch * 1.3, blow)), aiming: this.aiming, gx: this.lookX, gy: this.lookY }); for (const m of this.faces) if (m.morphTargetInfluences) for (let i = 0; i < F.v.length; i++) m.morphTargetInfluences[i] = F.v[i];
    if (this.skinU) this.skinU.uEmo.value.set(F.get('down') + F.get('inner') * 0.5, Math.max(F.get('inner') * 0.75, F.get('up'), F.get('cock') * 0.6), Math.max(F.get('smile'), F.get('snarl') * 1.1, F.get('smirk') * 0.8, F.get('ee') * 0.5), F.get('frown') * 1.1 + F.get('press') * 0.3); if (this.eyeU) this.eyeU.uGaze.value.set(F.gx, F.gy);
  }
  /** A point in the world, seen from this body. */
  toBody(p) { const r = this.root, c = Math.cos(r.rotation.y), n = Math.sin(r.rotation.y), x = p.x - r.position.x, z = p.z - r.position.z; return V(x * c - z * n, p.y - r.position.y, x * n + z * c); }
  /** Say a line: how it feels, and lips that follow it. */
  say(text, dur, mood) { this.speaking = dur; this.face.say(text, dur); if (mood !== undefined) this.face.mood = mood; }
  muzzle(out = V()) { this.root.updateMatrixWorld(true); return this.gun ? out.copy(this.gun.userData.muzzle).applyMatrix4(this.gun.matrixWorld) : out.copy(this.root.position).setY(this.root.position.y + 1.4); }
  headPos(out = V()) { return this.b.head.getWorldPosition(out).add(V(0, 0.09, 0)); }
  dispose() { this.root.removeFromParent(); this.skeleton.dispose(); }
}
