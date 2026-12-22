import * as THREE from 'three';
import { JOINTS, PARENT, BONES, QUILLS, COL, buildBody, furMaterial, roughMaterial, bootGeometry, gloveGeometry, collarGeometry, buildFace } from './body.js';
import { K, POSE_SIZE, MOVES, ACTIONS, guard, idle, gait, air, cadence } from './moves.js';
import { damp, clamp, smooth, lerp } from '../util.js';
import { staffs } from './staff.js';
import { heightAt } from '../world/layout.js';

const ACT = Object.keys(ACTIONS);
const V = () => new THREE.Vector3(), Qn = () => new THREE.Quaternion();
const v1 = V(), v2 = V(), v3 = V(), v4 = V(), q1 = Qn(), q2 = Qn(), mat = new THREE.Matrix4(), eul = new THREE.Euler();

/** Rotation whose -Y runs along `dir` and whose X lines up with hinge `x`. */
const aim = (dir, x, out) => {
  v3.copy(dir).negate(); v4.crossVectors(x, v3).normalize(); const xx = new THREE.Vector3().crossVectors(v3, v4);
  return out.setFromRotationMatrix(mat.makeBasis(xx, v3, v4));
};

class Limb {
  constructor(bones, names, pole, flip) {
    const [a, b, c] = names.map((n) => new THREE.Vector3(...JOINTS[n]));
    Object.assign(this, { bones: names.map((n) => bones[n]), l1: a.distanceTo(b), l2: b.distanceTo(c), flip });
    const d1 = b.clone().sub(a).normalize(), d2 = c.clone().sub(b).normalize(), h = this.hinge(c.clone().sub(a).normalize(), pole, V());
    this.r1 = aim(d1, h, Qn()).invert(); this.r2 = aim(d2, h, Qn()).invert();
  }
  hinge(dir, pole, out) { return out.crossVectors(pole, dir).multiplyScalar(this.flip).normalize(); }
  /** All in model space. endQ receives the limb-aligned frame for the hand/foot. */
  solve(root, target, pole, parentQ, endQ) {
    const { l1, l2 } = this, dir = v1.copy(target).sub(root), L = clamp(dir.length(), Math.abs(l1 - l2) + 0.02, (l1 + l2) * 0.998); dir.normalize();
    const h = this.hinge(dir, pole, V()), perp = V().crossVectors(dir, h).multiplyScalar(this.flip).normalize();
    if (perp.dot(pole) < 0) perp.negate();
    const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), y = Math.sqrt(Math.max(0, l1 * l1 - x * x));
    const mid = V().copy(root).addScaledVector(dir, x).addScaledVector(perp, y), end = V().copy(root).addScaledVector(dir, L);
    const w1 = aim(mid.clone().sub(root).normalize(), h, Qn()).multiply(this.r1);
    const f2 = aim(end.clone().sub(mid).normalize(), h, Qn()); endQ.copy(f2);
    const w2 = f2.clone().multiply(this.r2);
    this.bones[0].quaternion.copy(parentQ).invert().multiply(w1);
    this.bones[1].quaternion.copy(w1).invert().multiply(w2);
    return w2;
  }
}

export class Hero {
  constructor(shells = 14) {
    this.root = new THREE.Group();                     // world position + heading
    this.pivot = new THREE.Group(); this.root.add(this.pivot); // flips and spins
    this.model = new THREE.Group(); this.pivot.add(this.model);
    const b = (this.bones = {});
    for (const n of BONES) { b[n] = new THREE.Bone(); b[n].name = n; }
    for (const n of BONES) {
      const p = JOINTS[n], o = PARENT[n] ? JOINTS[PARENT[n]] : [0, 0, 0];
      b[n].position.set(p[0] - o[0], p[1] - o[1], p[2] - o[2]); b[n].rotation.order = 'YXZ';
      (PARENT[n] ? b[PARENT[n]] : this.model).add(b[n]);
    }
    this.root.updateMatrixWorld(true);
    const skel = new THREE.Skeleton(BONES.map((n) => b[n])), geo = buildBody();
    this.shells = [];
    for (let i = 0; i <= shells; i++) {
      const m = new THREE.SkinnedMesh(geo, furMaterial(i / shells));
      m.bind(skel, new THREE.Matrix4()); m.frustumCulled = false; m.castShadow = i === 0; m.receiveShadow = true;
      this.model.add(m); this.shells.push(m);
    }
    const add = (bone, g, m, mirror) => { const x = new THREE.Mesh(g, m); if (mirror) x.scale.x = -1; x.castShadow = x.receiveShadow = true; b[bone].add(x); return x; };
    const leather = roughMaterial({ grain: 210, bump: 0.75, wear: 0.65 }), suede = roughMaterial({ grain: 330, bump: 0.6, wear: 0.4, roughness: 0.9 });
    const boot = bootGeometry(), glove = gloveGeometry();
    for (const s of 'LR') { add(`foot${s}`, boot, leather, s === 'R'); add(`hand${s}`, glove, suede, s === 'R').scale.multiplyScalar(1.12); }
    this.cloth = roughMaterial({ weave: true, bump: 0.8, wear: 0.35, roughness: 0.95, side: THREE.DoubleSide });
    add('chest', collarGeometry(), this.cloth);
    this.face = buildFace(); b.head.add(this.face.group);

    const arm = new THREE.Vector3(0.75, -0.1, -0.8).normalize(), leg = new THREE.Vector3(0, 0, 1);
    this.limb = {
      armL: new Limb(b, ['armL', 'foreL', 'handL'], arm, -1), armR: new Limb(b, ['armR', 'foreR', 'handR'], arm.clone().setX(-arm.x), -1),
      legL: new Limb(b, ['legL', 'shinL', 'footL'], leg, 1), legR: new Limb(b, ['legR', 'shinR', 'footR'], leg, 1),
    };
    this.pose = new Float32Array(POSE_SIZE); this.tmp = new Float32Array(POSE_SIZE);
    this.w = new Float32Array(3 + MOVES.length + ACT.length); this.w[0] = 1;
    this.move = -1; this.moveT = 0; this.action = null; this.actT = 0; this.phase = 0; this.blink = 2; this.time = 0;
    this.spring = Array.from({ length: QUILLS + 2 }, () => ({ x: 0, y: 0, vx: 0, vy: 0 }));
    this.lastVel = V(); this.lastHeadY = 0; this.lastTurn = 0;
    // One staff mesh per weapon in the hand, and a twin slung across the back.
    this.guarding = this.guardW = 0; this.armed = false; this.weapon = 0; this.edge = [V(), V()];
    const sticks = staffs(); this.staffNames = sticks.map((s) => s.name); this.staffPower = sticks.map((s) => s.power);
      this.staffs = sticks.map(({ geo, mat: m, tip }) => {
      const held = add('handR', geo, m), slung = add('chest', geo, m); held.position.set(-0.012, -0.095, 0); held.scale.setScalar(1);
      slung.position.set(0, 0.0, -0.175); slung.rotation.set(-1.57, 0.75, 0, 'ZXY'); held.visible = slung.visible = false; return { held, slung, tip };
    });
    this.makeTails();
  }
  /** Show weapon i in the hand (drawn) or on the back; -1 puts it away entirely. */
  equip(i, drawn) { this.weapon = i; this.armed = drawn; this.staffs.forEach((s, k) => { s.held.visible = k === i && drawn; s.slung.visible = k === i && !drawn; }); }

  /** i = 0..4, or -1 to stop. */
  play(i) { this.move = i === this.move ? -1 : i; this.moveT = 0; return this.move; }

  /** Start a fighting action by name, or null to drop back to normal movement. */
  act(name) { this.action = name; this.actT = 0; }

  // Two loose scarf ends: simulated in world space, so they stream out behind a sprint.
  makeTails() {
    this.tails = [0, 1].map((k) => {
      const n = 11, g = new THREE.BufferGeometry(), idx = [], cols = 5;
      for (let i = 0; i < n - 1; i++) for (let j = 0; j < cols - 1; j++) { const a = i * cols + j; idx.push(a, a + cols, a + 1, a + 1, a + cols, a + cols + 1); }
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * cols * 3), 3)); g.setIndex(idx);
      const c = new Float32Array(n * cols * 3); for (let i = 0; i < n * cols; i++) (Math.floor(i / cols) >= n - 2 ? COL.tip : COL.scarf).toArray(c, i * 3);
      g.setAttribute('color', new THREE.BufferAttribute(c, 3));
      // The weave needs a frame that travels with the cloth, not world space.
      const flat = new Float32Array(n * cols * 3); for (let i = 0; i < n * cols; i++) flat.set([(i % cols) * 0.018, Math.floor(i / cols) * 0.036, k], i * 3);
      g.setAttribute('flat3', new THREE.BufferAttribute(flat, 3));
      const m = roughMaterial({ weave: true, bump: 0.8, wear: 0.35, roughness: 0.95, side: THREE.DoubleSide }), prev = m.onBeforeCompile;
      m.onBeforeCompile = (s, r) => { prev(s, r); s.vertexShader = s.vertexShader.replace('varying vec3 vR;', 'varying vec3 vR; attribute vec3 flat3;').replace('vR=position;', 'vR=flat3;'); };
      m.customProgramCacheKey = () => 'scarfTail';
      const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true;
      return { mesh, n, cols, len: 0.036 - k * 0.006, off: new THREE.Vector3(0.028 + k * 0.03, 0.1 - k * 0.012, -0.115), p: Array.from({ length: n }, V), o: Array.from({ length: n }, V), init: false };
    });
  }
  updateTails(dt, t) {
    const chest = this.bones.chest, c = v4.setFromMatrixPosition(chest.matrixWorld).clone(), right = V().setFromMatrixColumn(chest.matrixWorld, 0), back = V().setFromMatrixColumn(chest.matrixWorld, 2).negate();
    for (const [k, T] of this.tails.entries()) {
      const a = T.off.clone().applyMatrix4(chest.matrixWorld);
      if (!T.init || a.distanceTo(T.p[0]) > 2) { T.p.forEach((p, i) => { p.copy(a); p.y -= i * T.len; T.o[i].copy(p); }); T.init = true; }
      const steps = Math.min(4, Math.ceil(dt * 90)), h = dt / steps;
      for (let s = 0; s < steps; s++) {
        for (let i = 1; i < T.n; i++) {
          const p = T.p[i], o = T.o[i], drag = Math.exp(-3.2 * h);
          v1.copy(p).sub(o).multiplyScalar(drag); o.copy(p); p.add(v1);
          p.y -= 5.5 * h * h;
          const g = Math.sin(t * 2.3 + i * 0.5 + k) * 0.5 + Math.sin(t * 5.1 + i * 0.8 + k * 2) * 0.35;
          p.x += (0.8 + g) * 0.75 * h * h; p.z += (0.5 + g * 1.2) * 0.75 * h * h; p.y += Math.max(0, g) * 1.2 * h * h;
        }
        for (let it = 0; it < 6; it++) {
          T.p[0].copy(a);
          for (let i = 1; i < T.n; i++) {
            const p = T.p[i], q = T.p[i - 1], d = v1.copy(p).sub(q), l = d.length() || 1e-5, f = (l - T.len) / l;
            if (i === 1) p.addScaledVector(d, -f); else { p.addScaledVector(d, -f * 0.5); q.addScaledVector(d, f * 0.5); }
            // Stay off the back and the ground.
            v2.copy(p).sub(c); const y = v2.y; v2.y = 0; const r = v2.length();
            if (y > -0.25 && y < 0.2 && r < 0.135) p.addScaledVector(v2.divideScalar(r || 1), 0.135 - r);
            else if (y <= -0.25 && r < 0.12) p.addScaledVector(back, (0.12 - r) * 0.5);
            const gy = heightAt(p.x, p.z) + 0.02; if (p.y < gy) p.y = gy;
          }
        }
        T.o[0].copy(a);
      }
      const P = T.mesh.geometry.attributes.position, across = V().copy(right);
      for (let i = 0; i < T.n; i++) {
        const dir = v1.copy(T.p[Math.min(i + 1, T.n - 1)]).sub(T.p[Math.max(i - 1, 0)]).normalize();
        across.addScaledVector(dir, -across.dot(dir)).normalize(); const nrm = v2.crossVectors(dir, across), w = lerp(0.022, 0.046, smooth(0, 4, i));
        for (let j = 0; j < T.cols; j++) { const u = j / (T.cols - 1) * 2 - 1, cup = (1 - u * u) * 0.012 + Math.sin(t * 6 - i * 0.9 + u * 2) * 0.004 * (i / T.n); v3.copy(T.p[i]).addScaledVector(across, u * w).addScaledVector(nrm, cup); P.setXYZ(i * T.cols + j, v3.x, v3.y, v3.z); }
      }
      P.needsUpdate = true; T.mesh.geometry.computeVertexNormals();
    }
  }

  /** s: {speed, vel, grounded, vy, slope} */
  update(dt, s) {
    const t = (this.time += dt), b = this.bones, n = MOVES.length, total = 3 + n + ACT.length;
    this.phase += cadence(s.speed) * dt * smooth(0, 0.4, s.speed);
    this.moveT += dt;

    // --- blend: 0 idle, 1 gait, 2 air, 3.. selected moves
    let on = 0; if (!s.grounded) on = 2; else if (s.speed > 0.25) on = 1; else if (this.move >= 0) on = 3 + this.move;
    if (this.action && (this.actT += dt) > ACTIONS[this.action].len) this.action = null;
    if (this.action) on = 3 + n + ACT.indexOf(this.action);
    if (on < 3 || on >= 3 + n) this.moveT = 0; // a move restarts cleanly when you stop walking
    this.pose.fill(0); let sum = 0;
    for (let i = 0; i < total; i++) {
      this.w[i] += ((i === on ? 1 : 0) - this.w[i]) * damp(on >= 3 + n ? 30 : on === 2 ? 16 : 10, dt);
      if (this.w[i] > 0.002) sum += this.w[i];
    }
    for (let i = 0; i < total; i++) {
      if (this.w[i] <= 0.002) continue;
      const p = this.tmp;
      if (i === 0) idle(p, t); else if (i === 1) gait(p, t, Math.max(s.speed, 0.3), this.phase, s.slope); else if (i === 2) air(p, t, s.vy); else if (i >= 3 + n) ACTIONS[ACT[i - 3 - n]].fn(p, i === on ? this.actT : 0); else MOVES[i - 3].fn(p, i === on ? this.moveT : (this.frozen ?? 0));
      if (i > 2 && i !== on) { p[K.flip] = 0; p[K.turn] = 0; }
      const w = this.w[i] / sum; for (let k = 0; k < POSE_SIZE; k++) this.pose[k] += p[k] * w;
    }
    if (on > 2 && on < 3 + n) this.frozen = this.moveT;
    this.guardW += (this.guarding - this.guardW) * damp(20, dt); if (this.guardW > 0.01 && !this.action) guard(this.pose, this.guardW);
    this.lift = this.pose[K.lift];
    const P = (k) => this.pose[K[k]];

    // --- torso
    this.pivot.position.y = P('lift') + 0.5; this.model.position.y = -0.5;
    this.pivot.rotation.set(P('flip'), P('turn'), 0, 'YXZ');
    b.hips.position.set(P('hipX'), JOINTS.hips[1] + P('hipY'), P('hipZ')); b.hips.rotation.set(P('hipRX'), P('hipRY'), P('hipRZ'));
    b.spine.rotation.set(P('spRX'), P('spRY'), P('spRZ')); b.chest.rotation.set(P('chRX'), P('chRY'), P('chRZ')); b.head.rotation.set(P('hdRX'), P('hdRY'), P('hdRZ'));
    b.tail.rotation.set(-P('tailY'), P('tailX'), 0);

    // --- limbs, solved in model space
    const hipQ = Qn().copy(b.hips.quaternion), spQ = hipQ.clone().multiply(b.spine.quaternion), chQ = spQ.clone().multiply(b.chest.quaternion);
    const spP = b.spine.position.clone().applyQuaternion(hipQ).add(b.hips.position), chP = b.chest.position.clone().applyQuaternion(spQ).add(spP);
    for (const S of ['L', 'R']) {
      const m = S === 'L' ? 1 : -1, sh = b[`arm${S}`].position.clone().applyQuaternion(chQ).add(chP);
      const tgt = V().set(P(S + 'hX') * m, P(S + 'hY'), P(S + 'hZ')).applyQuaternion(chQ).add(sh), pole = V().set(P(S + 'eX') * m, P(S + 'eY'), P(S + 'eZ')).normalize().applyQuaternion(chQ);
      const end = q1, w2 = this.limb[`arm${S}`].solve(sh, tgt, pole, chQ, end);
      end.multiply(q2.setFromEuler(eul.set(P(S + 'hRX'), P(S + 'hRY') * m, P(S + 'hRZ') * m)));
      b[`hand${S}`].quaternion.copy(w2).invert().multiply(end);
      const hp = b[`leg${S}`].position.clone().applyQuaternion(hipQ).add(b.hips.position), ft = V().set(P(S + 'fX') * m, P(S + 'fY'), P(S + 'fZ')), yaw = P(S + 'fRY') * m;
      const l2 = this.limb[`leg${S}`].solve(hp, ft, V().set(Math.sin(yaw) * 0.8, 0.05, 1).normalize(), hipQ, end);
      b[`foot${S}`].quaternion.copy(l2).invert().multiply(q2.setFromEuler(eul.set(P(S + 'fRX'), yaw, 0, 'YXZ'))); eul.order = 'XYZ';
    }
    this.root.updateMatrixWorld(true);

    // --- springy quills and ears react to acceleration and head motion
    const head = v1.setFromMatrixPosition(b.head.matrixWorld), hv = dt > 0 ? (head.y - this.lastHeadY) / dt : 0; this.lastHeadY = head.y;
    const turnV = clamp(((this.root.rotation.y + P('turn') + P('hdRY') + P('chRY') + P('hipRY')) - this.lastTurn) / Math.max(dt, 1e-3), -14, 14); this.lastTurn = this.root.rotation.y + P('turn') + P('hdRY') + P('chRY') + P('hipRY');
    this.spring.forEach((q, i) => {
      const k = 150 - (i % 3) * 25, d = 10, gust = Math.sin(t * 1.9 + i * 1.7) * 0.03;
      const tx = clamp(hv, -4, 4) * 0.13 + gust + Math.min(s.speed, 9) * 0.012 * Math.sin(t * 19 + i * 2), ty = -clamp(turnV, -7, 7) * 0.05 + gust;
      const h = Math.min(dt, 1 / 30); q.vx += ((tx - q.x) * k - q.vx * d) * h; q.vy += ((ty - q.y) * k - q.vy * d) * h; q.x = clamp(q.x + q.vx * h, -0.5, 0.5); q.y = clamp(q.y + q.vy * h, -0.5, 0.5);
    });
    for (let i = 0; i < QUILLS; i++) b[`quill${i}`].rotation.set(this.spring[i].x, this.spring[i].y, 0);
    for (const [i, S] of [[0, 'L'], [1, 'R']]) { const q = this.spring[QUILLS + i]; b[`ear${S}`].rotation.set(P('ear') + q.x * 0.6, 0, -q.y * 0.5 + (S === 'L' ? -1 : 1) * Math.max(0, -P('ear')) * 0.3); }

    // --- eyes
    this.blink -= dt; if (this.blink < -0.16) this.blink = 1.6 + Math.random() * 3.5;
    const shut = this.blink < 0 ? Math.sin((-this.blink / 0.16) * Math.PI) : 0, lid = lerp(P('lid'), 1, shut);
    for (const { lid: l, s: m } of this.face.lids) l.rotation.set(lerp(-1.05, 0.78, lid), 0, -P('lidTilt') * m * (1 - shut));
    for (const { map } of this.face.eyes) map.offset.set(-clamp(P('gazeX'), -1, 1) * 0.06, clamp(P('gazeY'), -1, 1) * 0.06);
    this.root.updateMatrixWorld(true);
    if (this.armed && this.weapon >= 0) { const { held, tip } = this.staffs[this.weapon]; this.edge[0].set(0, 0, tip).applyMatrix4(held.matrixWorld); this.edge[1].set(0, 0, tip * 0.45).applyMatrix4(held.matrixWorld); }
    this.updateTails(Math.min(dt, 0.05), t);
  }
}
