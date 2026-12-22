// Captain Eli Rusk: movement, camera, rifle.
import * as THREE from 'three';
import { Person } from './people/person.js';
import { LOOK } from './cast-list.js';
import { pushOut, floorAt, ray, clear } from './physics.js';
import { X0, X1, Z0, Z1 } from './world/terrain.js';
import { clamp, damp, lerp } from '../../src/util.js';
import { play } from './audio.js';
import { turn } from './ai.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), R = Math.random, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
/** Distance along a ray to a standing person, and whether it is the head. */
export function hitPerson(q, o, d, max) {
  const b = q.body, h = b.headPos(), top = h.y - 0.13; let best = null; { const oc = o.clone().sub(h), B = oc.dot(d), C = oc.lengthSq() - 0.145 ** 2, D = B * B - C; if (D > 0) { const t = -B - Math.sqrt(D); if (t > 0 && t < max) best = { t, head: true }; } }
  const lx = (h.x + q.pos.x * 2) / 3 - o.x, lz = (h.z + q.pos.z * 2) / 3 - o.z, hd = d.x * d.x + d.z * d.z; if (hd < 1e-6) return best; const t0 = (lx * d.x + lz * d.z) / hd, px = o.x + d.x * t0 - (o.x + lx), pz = o.z + d.z * t0 - (o.z + lz), off = Math.hypot(px, pz); const r = 0.27; if (off < r) { const t = t0 - Math.sqrt((r * r - off * off) / hd), y = o.y + d.y * t; if (t > 0 && t < max && y > q.pos.y && y < top && (!best || t < best.t)) best = { t, head: false }; } return best;
}
export class Player {
  constructor(G) {
    this.G = G; this.body = new Person(LOOK.rusk, { gun: 'm4' }); this.body.show('hat', false); G.scene.add(this.body.root); this.pos = V(); this.vy = 0; this.camYaw = 0; this.camPitch = -0.06; this.dist = 2.7; this.shoulder = 0.5; this.hp = 100; this.armour = false; this.mag = 30; this.res = 120; this.cool = 0; this.spread = 0; this.kick = 0; this.hurtT = 9; this.stepD = 0; this.crouched = false; this.fov = 57; this.camPos = V(); this.ctl = true; this.shake = 0; this.dodge = 0; this.body.footGround = (a, b) => floorAt(a, b, this.pos.y, 0.35); this.height = 1.58;
  }
  get yaw() { return this.body.root.rotation.y; } get moving() { return this.body.speed > 2.2; } get aiming() { return this.body.aiming; }
  chest() { return V(this.pos.x, this.pos.y + (this.crouched ? 0.72 : 1.2), this.pos.z); } eye() { return V(this.pos.x, this.pos.y + (this.crouched ? 1.0 : 1.62), this.pos.z); }
  warp(x, z, yaw, y) { this.pos.set(x, y ?? 0, z); this.pos.y = floorAt(x, z, y ?? floorAt(x, z, 0.9, 0.6), 0.5); this.body.root.position.copy(this.pos); this.body.root.rotation.y = yaw; this.camYaw = yaw; this.camPitch = -0.06; this.vy = 0; this.body.speed = 0; this.snap = true; }
  wound(n, from) { const G = this.G; if (G.mode !== 'play' || this.god) return; this.hp -= n * (this.armour ? 0.6 : 1); this.hurtT = 0; this.body.hit(R() < 0.5 ? 1 : -1); this.shake = 0.5; play('hurt'); if (from) { G.hurtFrom = { x: from.x, z: from.z, t: 1.2 }; } if (this.hp <= 0) { this.body.die(true); G.die('You were killed.'); } }
  forward() { return V(Math.sin(this.camYaw) * Math.cos(this.camPitch), Math.sin(this.camPitch), Math.cos(this.camYaw) * Math.cos(this.camPitch)); }
  update(dt, I) {
    const G = this.G, b = this.body, live = this.ctl && G.mode === 'play'; this.hurtT += dt; if (this.hurtT > 5 && this.hp < 100 && this.hp > 0) this.hp = Math.min(100, this.hp + dt * (this.hp < 50 ? 13 : 7)); this.cool -= dt; this.spread *= Math.exp(-6 * dt); this.shake *= Math.exp(-6 * dt);
    let mx = 0, mz = 0, run = false; if (live) {
      const s = 0.0021 * (this.aiming ? 0.55 : 1); this.camYaw = wrap(this.camYaw - I.mx * s); this.camPitch = clamp(this.camPitch - I.my * s * (G.invert ? -1 : 1), -1.1, 0.85); [mx, mz] = I.move(); if (I.take('crouch')) { this.crouched = !this.crouched; G.onCrouch?.(); } run = I.held.run && Math.hypot(mx, mz) > 0.3 && !I.held.aim; if (run) this.crouched = false; b.aiming = !!I.held.aim && b.reload <= 0 && this.armed; if (I.held.fire && this.armed && b.reload <= 0) { b.aiming = true; this.hold = 0.7; } if ((this.hold = (this.hold ?? 0) - dt) > 0 && b.reload <= 0 && !run) b.aiming = true;
      if (I.take('jump') && this.ground) { this.vy = 4.3; this.ground = false; this.crouched = false; } if (I.take('reload')) this.reload(); if (I.held.fire && this.armed && b.aim > 0.55) this.fire();
    } else b.aiming = false;
    b.crouchT = this.crouched ? 1 : 0; const amt = Math.hypot(mx, mz), alarm = G.combat || this.hold > -2.5, sp = amt * (run ? 5.5 : b.aiming ? (this.crouched ? 1.1 : 1.65) : this.crouched ? 1.4 : alarm ? 3.05 : 1.75), sn = Math.sin(this.camYaw), cs = Math.cos(this.camYaw); this.vel ??= V(); const tx = (sn * mz - cs * mx) * sp / (amt || 1) * Math.min(1, amt) - this.vel.x, tz = (cs * mz + sn * mx) * sp / (amt || 1) * Math.min(1, amt) - this.vel.z, gapV = Math.hypot(tx, tz), most = (this.ground ? (amt > 0.05 ? (sp > 2 ? 22 : 15) : 20) : 7) * dt, kv = gapV > most ? most / gapV : 1; this.vel.x += tx * kv; this.vel.z += tz * kv; // an even push off the ground: brisk, but with weight
    const v = Math.hypot(this.vel.x, this.vel.z), px = this.pos.x, pz = this.pos.z; this.pos.x += this.vel.x * dt; this.pos.z += this.vel.z * dt; pushOut(this.pos, 0.3, this.crouched ? 1.1 : 1.7); for (const q of G.crowd()) if (q !== this && q.alive !== false && !q.ghost) { const dx = this.pos.x - q.pos.x, dz = this.pos.z - q.pos.z, d = Math.hypot(dx, dz); if (d < 0.6 && d > 0.01 && Math.abs(q.pos.y - this.pos.y) < 1.2) { this.pos.x += dx / d * (0.6 - d); this.pos.z += dz / d * (0.6 - d); } }
    if (this.pos.x < X0 + 4 || this.pos.x > X1 - 4 || this.pos.z < Z0 + 4 || this.pos.z > Z1 - 4) { this.pos.x = clamp(this.pos.x, X0 + 4, X1 - 4); this.pos.z = clamp(this.pos.z, Z0 + 4, Z1 - 4); G.mines(); }
    const f = floorAt(this.pos.x, this.pos.z, this.pos.y, 0.5); this.vy -= 13 * dt; this.pos.y += this.vy * dt; if (this.pos.y <= f || (this.ground && this.pos.y - f < 0.42 && this.vy <= 0)) { if (!this.ground && this.vy < -3) { play('step', this.pos.x, this.pos.z, 2); G.fx.dust(this.pos.x, f, this.pos.z, 1); } this.pos.y += (f - this.pos.y) * (this.pos.y < f - 0.6 ? 1 : damp(18, dt)); if (this.pos.y < f - 0.3) this.pos.y = f - 0.3; this.vy = 0; this.ground = true; } else this.ground = false;
    b.speed = lerp(b.speed, Math.min(v, Math.hypot(this.pos.x - px, this.pos.z - pz) / dt + 0.1), damp(34, dt)); if (amt < 0.05 && v < 0.05) b.speed = 0; b.tenseT = G.combat || b.aiming || this.hold > -2.5 ? 1 : 0; if (live) { if (b.aiming) turn(b, this.camYaw, 26, dt); else if (amt > 0.05) turn(b, Math.atan2(sn * mz - cs * mx, cs * mz + sn * mx), run ? 11 : 13, dt); } if (v > 0.2) { const l = Math.atan2(this.vel.x, this.vel.z) - this.yaw; b.dir.x = Math.sin(l); b.dir.z = Math.cos(l); }
    b.pitch = this.camPitch; b.air = lerp(b.air, this.ground || this.pos.y - f < 0.25 ? 0 : 1, damp(12, dt)); if (b.reload > 0) { b.reload -= dt / 1.9; if (b.reload <= 0) { b.reload = 0; const n = Math.min(30 - this.mag, this.res); this.mag += n; this.res -= n; } }
    const land = (b.phase + lerp(0.31, 0.18, clamp((v - 2) / 2))) * 2 % 1, heel = land < this.land - 0.5; this.land = land; if (heel && this.ground && v > 0.5) { /* heard as each heel lands */ play('step', this.pos.x, this.pos.z, this.crouched ? 0.4 : run ? 1.7 : 1); if (run) G.fx.dust(this.pos.x, this.pos.y, this.pos.z, 1); if (!this.crouched) G.noise(this.pos, run ? 9 : 3.5, 0.22); }
    b.root.position.copy(this.pos); b.update(dt); this.run = run;
  }
  reload() { if (this.body.reload > 0 || this.mag >= 30 || this.res <= 0 || !this.armed) return; this.body.reload = 1; play('reload'); }
  fire() {
    if (this.cool > 0) return; if (this.mag <= 0) { play('dry'); this.cool = 0.35; if (this.res > 0) this.reload(); else this.G.ui.hint('No ammunition left. Search fallen gunmen.'); return; } this.cool = 0.095; this.mag--; const G = this.G, cam = G.st.camera, d = this.forward(), o = cam.position.clone(), sp = 0.0035 + this.spread * 0.022 + (this.moving ? 0.014 : 0); d.x += (R() - 0.5) * sp * 2; d.y += (R() - 0.5) * sp * 2; d.z += (R() - 0.5) * sp * 2; d.normalize();
    const skip = Math.max(0, this.eye().sub(o).dot(d) - 0.1); o.addScaledVector(d, skip); let L = ray(o.x, o.y, o.z, d.x, d.y, d.z, 160), who = null, head = false; for (const q of G.targets()) { const h = hitPerson(q, o, d, Math.min(L, 160)); if (h) { L = h.t; who = q; head = h.head; } } const m = this.body.muzzle(), end = o.clone().addScaledVector(d, Math.min(L, 160)); { const e = this.eye(), t = end.clone().sub(e), tl = t.length(); t.normalize(); const q = ray(e.x, e.y, e.z, t.x, t.y, t.z, tl - 0.25); if (q < tl - 0.35) { end.copy(e).addScaledVector(t, q); who = null; L = q; } } // the wall in front of your face counts
    this.body.recoil = 1; this.spread = Math.min(1, this.spread + 0.17); this.camPitch += 0.0052 + R() * 0.004; this.camYaw += (R() - 0.5) * 0.006; this.shake = Math.max(this.shake, 0.12); G.fx.muzzle(m, d); G.fx.tracer(m, end); play('shot', m.x, m.z); G.shotFired(this.pos); if (who) { G.hitSomeone(who, head); } else if (L < 160) { G.fx.impact(end, R() < 0.25); play('dirt', end.x, end.z); }
  }
  camera(dt, cam) {
    const a = this.body.aim, f = this.forward(), h = lerp(this.height ?? 1.58, this.crouched ? 1.08 : 1.58, damp(8, dt)); this.height = h; const right = V(-Math.cos(this.camYaw), 0, Math.sin(this.camYaw)), pv = V(this.pos.x, this.pos.y + h, this.pos.z), want = lerp(this.G.inside() ? 1.9 : this.run ? 3.0 : 2.6, 1.5, a), sh = lerp(0.42, 0.55, a);
    let s = ray(pv.x, pv.y, pv.z, right.x, 0, right.z, sh + 0.25, { camera: true, ground: false }); s = Math.min(sh, Math.max(0, s - 0.22)); const o = pv.addScaledVector(right, s); let d = ray(o.x, o.y, o.z, -f.x, -f.y, -f.z, want + 0.3, { camera: true }); d = clamp(d - 0.25, 0.25, want); this.dist = d < this.dist || this.snap ? d : lerp(this.dist, d, damp(6, dt)); cam.position.copy(o).addScaledVector(f, -this.dist); if (this.shake > 0.01) { cam.position.x += (R() - 0.5) * this.shake * 0.05; cam.position.y += (R() - 0.5) * this.shake * 0.05; }
    cam.lookAt(cam.position.clone().add(f)); const fv = lerp(this.run ? 63 : 57, 40, a); this.fov = lerp(this.fov, fv, damp(10, dt)); cam.fov = this.fov * (cam.aspect < 1 ? 1.3 : 1); cam.updateProjectionMatrix(); this.body.root.visible = this.dist > 0.55; this.snap = false;
  }
}
