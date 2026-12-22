// The witch's army, and the woodfolk who stand against it. All of them walk on two legs and carry sticks.
import * as THREE from 'three';
import { Monster, KINDS, GEO, sculpt, mir, spike, blob } from './monsters.js';
import { cone, ell } from '../hero/sdf.js';
import { collide, heightAt, edge } from '../world/layout.js';
import { clamp, damp, lerp, smooth } from '../util.js';

const C = (h) => new THREE.Color(h), { sin, cos, PI, hypot, atan2, max, min, abs, random } = Math;
const BONE = C(0xd9c9a0), IRON = C(0x4b4c55), RUST = C(0x7d3d22), SKIN = C(0x6d7f63), RAG = C(0x35212b), WOOD = C(0x6a4526), ROBE = C(0x1d1026), TRIM = C(0x6e1a2c), PALE = C(0xb9c7a4), GOLD = C(0xc79a3a);
const FUR = C(0x8a5535), CREAM = C(0xcdb891), LEAF = C(0x3a5230), LEAF2 = C(0x66743a), BARK = C(0x5c4030), DARK = C(0x1b1016), RED = C(0xff3a14);

const part = (geo, x, y, z, role) => ({ geo, at: [x, y, z], role });
const club = (z, r, col = WOOD) => [(p) => cone(p, [0, -0.3, -0.12], [0, -0.3, z], 0.022, r) + 0.004 * sin(p[2] * 40 + p[0] * 60), col, 0.01];

Object.assign(GEO, {
  husk() {
    const leg = sculpt([-0.12, -0.42, -0.12], [0.12, 0.08, 0.18], 0.02, [[(p) => cone(p, [0, 0, 0], [0, -0.2, 0.02], 0.062, 0.046), RAG], [(p) => cone(p, [0, -0.2, 0.02], [0, -0.35, 0], 0.045, 0.04), SKIN, 0.02], [blob([0, -0.37, 0.04], [0.055, 0.04, 0.1]), RUST, 0.01]]);
    return {
      body: sculpt([-0.36, 0.3, -0.32], [0.36, 1.42, 0.36], 0.021, [
        [blob([0, 0.62, 0], [0.17, 0.25, 0.13]), RAG], [blob([0, 0.76, 0.02], [0.205, 0.13, 0.155]), IRON, 0.02], [mir(blob([0.2, 0.86, 0], [0.095, 0.07, 0.1])), RUST, 0.015], [mir(spike([0.21, 0.9, 0], [0.29, 1.04, 0], 0.035)), BONE],
        [blob([0, 1.05, 0.04], [0.135, 0.15, 0.135]), SKIN, 0.03], [blob([0, 0.99, 0.13], [0.085, 0.05, 0.06]), SKIN, 0.03], [(p) => max(ell(p, [0, 1.09, 0.01], [0.16, 0.165, 0.165]), 1.085 - p[1] + max(0, p[2] - 0.02) * 0.2), IRON], [mir(spike([0.12, 1.16, 0], [0.26, 1.33, 0.03], 0.045)), BONE], [spike([0, 1.22, 0.03], [0, 1.36, -0.04], 0.03), RUST],
        [mir(spike([0.04, 0.965, 0.175], [0.045, 1.02, 0.2], 0.014)), BONE], [(p) => max(ell(p, [0, 0.45, 0], [0.19, 0.17, 0.15]), p[1] - 0.52), RUST, 0.02],
      ]),
      parts: [part(leg, 0.09, 0.42, 0, 'leg'), part(leg, -0.09, 0.42, 0, 'leg'),
        part(sculpt([-0.14, -0.42, -0.2], [0.14, 0.1, 0.72], 0.022, [[(p) => cone(p, [0, 0, 0], [0, -0.3, 0.02], 0.055, 0.045), SKIN], club(0.6, 0.06), ...[0.42, 0.5, 0.58].flatMap((z) => [[mir(spike([0.04, -0.3, z], [0.12, -0.3, z], 0.018)), IRON], [spike([0, -0.26, z + 0.03], [0, -0.18, z + 0.03], 0.018), IRON]])]), -0.24, 0.84, 0.02, 'weapon'),
        part(sculpt([-0.26, -0.56, -0.1], [0.26, 0.12, 0.32], 0.022, [[(p) => cone(p, [0, 0, 0], [0, -0.24, 0.12], 0.055, 0.045), SKIN], [(p) => max(ell(p, [0, -0.22, 0.1], [0.235, 0.29, 0.12]), 0.15 - p[2]), WOOD], [blob([0, -0.22, 0.215], [0.07, 0.07, 0.05]), IRON]]), 0.24, 0.84, 0.02, 'shield')],
      eyes: [[0.055, 1.055, 0.16, 0.026]], hot: 0xff4a18,
    };
  },
  witch() {
    const hand = sculpt([-0.1, -0.4, -0.1], [0.1, 0.1, 0.24], 0.02, [[(p) => cone(p, [0, 0, 0], [0, -0.26, 0.08], 0.05, 0.085), ROBE], [blob([0, -0.3, 0.11], [0.04, 0.045, 0.045]), PALE], ...[-0.03, 0, 0.03].map((x) => [spike([x, -0.32, 0.13], [x * 1.4, -0.36, 0.2], 0.014), PALE])]);
    return {
      body: sculpt([-0.44, 0.05, -0.44], [0.44, 2.0, 0.44], 0.026, [
        [(p) => cone(p, [0, 0.42, 0], [0, 0.95, 0], 0.27, 0.12) + 0.018 * sin(atan2(p[0], p[2]) * 9 + p[1] * 3), ROBE], ...[0.3, 1.4, 2.6, 3.7, 4.9].map((a) => [spike([sin(a) * 0.17, 0.36, cos(a) * 0.17], [sin(a + 0.3) * 0.24, 0.1, cos(a + 0.3) * 0.24], 0.1), ROBE, 0.05]),
        [(p) => Math.hypot(Math.hypot(p[0], p[2]) - 0.15, (p[1] - 0.9) * 0.8) - 0.045, TRIM, 0.02], [mir(blob([0.15, 0.98, 0], [0.085, 0.06, 0.08])), ROBE, 0.03], [blob([0, 1.18, 0.03], [0.115, 0.135, 0.115]), PALE, 0.02], [spike([0, 1.17, 0.13], [0, 1.12, 0.25], 0.026), PALE, 0.015], [spike([0, 1.08, 0.1], [0, 1.0, 0.17], 0.03), PALE, 0.02],
        [(p) => ell(p, [0, 1.3, 0], [0.33, 0.028, 0.33]) + 0.012 * sin(atan2(p[0], p[2]) * 3), ROBE], [(p) => min(cone(p, [0, 1.3, 0], [0.02, 1.62, -0.05], 0.14, 0.06), cone(p, [0.02, 1.62, -0.05], [0.14, 1.84, -0.12], 0.06, 0.008)), ROBE, 0.02], [(p) => Math.hypot(Math.hypot(p[0], p[2]) - 0.145, p[1] - 1.345) - 0.02, TRIM],
        [mir((p) => cone(p, [0.1, 1.24, -0.02], [0.17, 0.92, 0.04], 0.035, 0.012)), DARK, 0.01],
      ]),
      parts: [part(hand, 0.18, 0.98, 0.02, 'hand'), part(sculpt([-0.16, -0.95, -0.12], [0.16, 0.95, 0.24], 0.024, [
        [(p) => cone(p, [0, 0, 0], [0, -0.26, 0.08], 0.05, 0.085), ROBE], [blob([0, -0.3, 0.11], [0.045, 0.045, 0.045]), PALE], [(p) => cone(p, [0.012 * sin(p[1] * 6), -0.88, 0.13], [0.012 * sin(p[1] * 6), 0.6, 0.13], 0.018, 0.026), WOOD, 0.008],
        [mir((p) => min(cone(p, [0.01, 0.6, 0.13], [0.09, 0.72, 0.13], 0.024, 0.018), cone(p, [0.09, 0.72, 0.13], [0.03, 0.88, 0.13], 0.018, 0.006))), WOOD, 0.01], [blob([0, 0.73, 0.13], [0.05, 0.055, 0.05]), RED]]), -0.18, 0.98, 0.02, 'staff')],
      eyes: [[0.045, 1.2, 0.13, 0.021]], hot: 0xc94bff,
    };
  },
  altar() {
    return {
      body: sculpt([-0.95, -0.1, -0.95], [0.95, 2.35, 0.95], 0.05, [
        [(p) => max(ell(p, [0, 0.1, 0], [0.88, 0.4, 0.88]), p[1] - 0.3), IRON], [(p) => cone(p, [0, 0.3, 0], [0, 1.15, 0], 0.4, 0.24) + 0.03 * sin(atan2(p[0], p[2]) * 6 + p[1] * 7), DARK, 0.06],
        ...[0, 1.257, 2.513, 3.77, 5.027].map((a) => [(p) => min(cone(p, [sin(a) * 0.6, 0.15, cos(a) * 0.6], [sin(a) * 0.66, 0.95, cos(a) * 0.66], 0.12, 0.08), cone(p, [sin(a) * 0.66, 0.95, cos(a) * 0.66], [sin(a) * 0.3, 1.75, cos(a) * 0.3], 0.08, 0.012)), BONE, 0.03]), [blob([0, 1.32, 0], [0.22, 0.26, 0.22]), RED],
      ]),
      parts: [], eyes: [[0.0001, 1.32, 0, 0.27]], hot: 0xff2a10,
    };
  },
  ally() {
    const leg = sculpt([-0.1, -0.34, -0.1], [0.1, 0.08, 0.16], 0.019, [[(p) => cone(p, [0, 0, 0], [0, -0.25, 0], 0.06, 0.042), FUR], [blob([0, -0.285, 0.035], [0.05, 0.035, 0.085]), CREAM, 0.01]]);
    return {
      body: sculpt([-0.34, 0.16, -0.5], [0.34, 1.36, 0.36], 0.021, [
        [blob([0, 0.5, 0], [0.165, 0.22, 0.135]), LEAF], [blob([0, 0.6, 0.02], [0.17, 0.1, 0.14]), LEAF2, 0.02], [blob([0, 0.88, 0.03], [0.165, 0.15, 0.15]), FUR, 0.02], [blob([0, 0.835, 0.15], [0.07, 0.05, 0.08]), CREAM, 0.03], [blob([0, 0.86, 0.225], [0.022, 0.018, 0.02]), DARK],
        [(p) => max(ell(p, [0, 0.9, -0.015], [0.195, 0.195, 0.185]), p[2] - 0.045), LEAF, 0.01], [mir((p) => cone(p, [0.1, 1.0, 0.01], [0.17, 1.25, -0.02], 0.055, 0.014)), FUR, 0.01], [spike([0, 1.05, -0.1], [0, 1.0, -0.28], 0.06), LEAF, 0.03],
        [(p) => min(cone(p, [0, 0.38, -0.1], [0, 0.5, -0.28], 0.05, 0.09), cone(p, [0, 0.5, -0.28], [0, 0.78, -0.33], 0.09, 0.02)), FUR, 0.02],
      ]),
      parts: [part(leg, 0.075, 0.33, 0, 'leg'), part(leg, -0.075, 0.33, 0, 'leg'),
        part(sculpt([-0.1, -0.4, -0.3], [0.1, 0.1, 0.72], 0.02, [[(p) => cone(p, [0, 0, 0], [0, -0.27, 0.02], 0.048, 0.04), FUR], [(p) => cone(p, [0, -0.3, -0.24], [0, -0.3, 0.64], 0.018, 0.026) + 0.003 * sin(p[2] * 30), WOOD, 0.01], [(p) => max(Math.hypot(p[0], p[1] + 0.3) - 0.034, abs(p[2] - 0.55) - 0.03), LEAF2]]), -0.19, 0.66, 0.02, 'weapon'),
        part(sculpt([-0.22, -0.46, -0.1], [0.22, 0.1, 0.3], 0.021, [[(p) => cone(p, [0, 0, 0], [0, -0.2, 0.11], 0.048, 0.04), FUR], [(p) => max(ell(p, [0, -0.17, 0.1], [0.185, 0.22, 0.11]), 0.145 - p[2]), BARK], [(p) => max(abs(p[0]) - 0.012, ell(p, [0, -0.17, 0.1], [0.19, 0.225, 0.12]), 0.15 - p[2]), LEAF2]]), 0.19, 0.66, 0.02, 'shield')],
      eyes: [[0.07, 0.915, 0.15, 0.024]], hot: 0x101008, calm: true,
    };
  },
});
GEO.brute = GEO.husk; GEO.queen = GEO.witch;

Object.assign(KINDS, {
  husk: { name: 'Husk', hp: 4, r: 0.27, h: 1.2, speed: 3.1, sight: 60, feet: [], dmg: 1, reach: 0.95, wind: 0.5, arm: 'soldier' },
  brute: { name: 'Brute', hp: 13, r: 0.44, h: 1.9, speed: 2.3, sight: 60, feet: [], dmg: 2, reach: 1.45, wind: 0.85, arm: 'soldier', size: 1.58 },
  witch: { name: 'Hex Witch', hp: 5, r: 0.3, h: 1.6, speed: 2.4, sight: 60, feet: [], arm: 'witch' },
  altar: { name: 'Blood Altar', hp: 12, r: 0.85, h: 1.7, speed: 0, sight: 60, feet: [], arm: 'altar' },
  queen: { name: 'The Hex Queen', hp: 52, r: 0.45, h: 2.7, speed: 2.8, sight: 90, feet: [], arm: 'witch', size: 1.7, boss: true },
  ally: { name: 'Woodfolk', hp: 9, r: 0.24, h: 1.0, speed: 3.9, sight: 60, feet: [], dmg: 1, reach: 0.95, wind: 0.36, arm: 'soldier' },
});
KINDS.hollow.boss = true;

export class Soldier extends Monster {
 
  spawn(x, z) { super.spawn(x, z); this.root.scale.setScalar(this.k.size ?? 1); this.side = random() < 0.5 ? 1 : -1; this.frail = 0; this.left = 3; this.tele = 3; this.phaseAt = 2; this.cool = 0.4 + random(); this.lie = 0; this.body.position.set(0, 0, 0); this.aware = true; this.go('chase'); }
  /** Shields turn aside weak blows from the front. */
  blocks(dmg, dx, dz) { return this.k.arm === 'soldier' && this.state === 'chase' && this.frail <= 0 && dmg < 2 && dx * sin(this.face) + dz * cos(this.face) < -0.4 && random() < 0.5; }
  hit(dmg, dx, dz, power, heavy) {
    if (!this.alive || this.state === 'dying') return false;
    const big = this.k.boss || this.k.arm === 'altar', tough = big || this.kind === 'brute';
    this.hp -= dmg * (this.frail > 0 ? 1.6 : 1); this.flash = 1; this.squash = 1; this.bar.material.uniforms.v.value = max(0, this.hp / this.k.hp); this.bar.visible = !this.k.boss;
    if (!big) { const f = tough ? 0.45 : 1; this.vx = dx * power * f; this.vz = dz * power * f; }
    if (this.hp <= 0) { this.go('dying'); this.fall = random() < 0.5 ? 1 : -1; this.vx = dx * 4; this.vz = dz * 4; this.bar.visible = false; return true; }
    if (!big && (!tough || heavy)) { this.go(heavy && !tough ? 'down' : 'stun'); }
    return false;
  }
  stagger() { this.frail = 1.5; this.go('stun'); this.t = -0.9; }
  update(dt, w) {
    if (!this.root.visible) return;
    const { k, pos } = this, size = k.size ?? 1, kind = k.arm, boss = k.boss; this.t += dt; this.cool -= dt; this.frail -= dt; this.tele -= dt;
    const tg = (this.tg = w.pick(this)), dx = tg.x - pos.x, dz = tg.z - pos.z, d = hypot(dx, dz) || 1e-3, nx = dx / d, nz = dz / d, gap = d - k.r - tg.r, aim = atan2(dx, dz);
    let gx = 0, gz = 0, turn = 8, glow = 0, face = aim; const rage = boss && this.hp < k.hp / 2 ? 1.35 : 1;

    if (kind === 'altar') {
      if (this.alive && this.state !== 'dying' && this.t > 6.5) { this.t = 0; if (this.left > 0 && w.recruit(this)) this.left--; }
      glow = 0.25 + 0.2 * sin(this.phase); this.phase += dt * (3 + 4 * smooth(5, 6.5, this.t)); face = this.face;
    } else switch (this.state) {
      case 'wander': this.go('chase'); break;
      case 'chase':
        if (tg.none) { const m = d > 2.6 ? k.speed * clamp((d - 2) / 2) : 0; gx = nx * m; gz = nz * m; break; }
        if (kind === 'witch') {
          const s = d < 5.5 ? -1 : d > 10 ? 1 : 0; gx = (nx * s + nz * this.side * 0.6) * k.speed; gz = (nz * s - nx * this.side * 0.6) * k.speed; if (random() < dt * 0.4) this.side *= -1;
          if (gap < 1.9 && this.tele < 0) { this.blink(w, tg); break; }
          if (this.cool < 0 && d < 15) { this.spell = boss ? ['fan', 'fire', 'fan', 'rain'][(this.n = (this.n ?? 0) + 1) % 4] : random() < 0.3 ? 'fire' : 'bolt'; this.go('windup'); }
        } else if (this.cool < 0 && gap < k.reach * 0.85 && w.may(this)) this.go('windup');
        else if (gap > 2.1 || (this.cool < 0 && gap > k.reach * 0.7 && w.may(this))) { gx = nx * k.speed; gz = nz * k.speed; } else { // wait your turn: circle, shield up
          const s = gap < 1.3 ? -0.7 : 0; gx = nx * s + nz * this.side * 0.9; gz = nz * s - nx * this.side * 0.9; if (random() < dt * 0.5) this.side *= -1;
        }
        break;
      case 'windup': {
        const len = (kind === 'witch' ? (boss ? 0.75 : 0.8) : k.wind) / rage; glow = smooth(0, len, this.t); if (this.t > len * 0.75) turn = 1.5; if (tg.none) { this.go('chase'); break; }
        if (this.t > len) {
          this.go('attack'); this.done = false;
          if (kind === 'witch') { w.sound('hex', this); if (this.spell === 'bolt') w.shoot(this, 0); else if (this.spell === 'fan') for (const a of [-0.45, -0.22, 0, 0.22, 0.45]) w.shoot(this, a); else if (this.spell === 'fire') w.hex(tg.x, tg.z); else for (let i = 0; i < 5; i++) w.hex(tg.x + (i ? sin(i * 1.6) * 2.6 : 0), tg.z + (i ? cos(i * 1.6) * 2.6 : 0)); } else w.sound('swing', this);
        }
        break; }
      case 'attack':
        turn = 0.5; face = this.face;
        if (kind === 'soldier') { const v = this.t < 0.16 ? 3.4 : 0; gx = sin(this.face) * v; gz = cos(this.face) * v; if (!this.done && this.t > 0.09 && this.t < 0.26 && gap < k.reach && tg.up < 0.85 * size && nx * sin(this.face) + nz * cos(this.face) > 0.35) { this.done = true; w.hurt(this, nx, nz, tg, k.dmg); } }
        if (this.t > (kind === 'witch' ? 0.45 : 0.42)) this.rest(kind === 'witch' ? (boss ? 1.5 / rage : 0.9) : 0.35 + random() * 0.3, kind === 'witch' ? (boss ? 1.1 : 2) : 0.7 + random() * 0.9);
        break;
      case 'recover': if (boss) this.frail = max(this.frail, 0.1); // spent, and open to a beating
        if (this.t > this.pause) this.go('chase'); break;
      case 'stun': face = this.face; if (this.t > 0.4) this.go('chase'); break;
      case 'down': face = this.face; if (this.t > 1.25) { this.cool = 0.5; this.go('chase'); } break;
      case 'dying': break;
    }
    if (this.state === 'dying') { // topple, lie there a moment, sink away
      const u = this.t / (boss ? 2 : 1.3); glow = kind === 'altar' || boss ? 1 : 0; if (u >= 1) { this.alive = false; this.root.visible = false; w.gone(this); return; }
      if (kind === 'altar') this.body.position.y = -smooth(0.2, 1, u) * 2.2; else this.body.position.y = -smooth(0.72, 1, u) * 0.5;
    }
    if (boss && this.alive && this.hp < k.hp * this.phaseAt / 3 && this.state !== 'dying') { this.phaseAt--; this.blink(w, tg); w.summon(this); }

    let a = face - this.face; a = atan2(sin(a), cos(a)); this.face += a * damp(turn, dt);
    const drag = damp(this.state === 'chase' ? 8 : this.state === 'attack' ? 12 : 4.5, dt); this.vx += (gx - this.vx) * drag; this.vz += (gz - this.vz) * drag;
    if (kind !== 'altar') { pos.x += this.vx * dt; pos.z += this.vz * dt; collide(pos, k.r); } pos.y = heightAt(pos.x, pos.z);
    this.squash *= Math.exp(-9 * dt); this.flash *= Math.exp(-12 * dt); const sp = hypot(this.vx, this.vz); if (kind !== 'altar') this.phase += dt * (kind === 'witch' ? 2.2 : 2 + sp * 2.9 / size);

    // --- pose
    const b = this.body, walk = clamp(sp / 1.6), q = sin(this.phase), wu = this.state === 'windup' ? smooth(0, (k.wind ?? 0.7) * 0.7, this.t) : 0, st = this.state === 'attack' ? smooth(0, 0.13, this.t) : this.state === 'recover' ? 1 - smooth(0, 0.3, this.t) : 0;
    const flat = this.state === 'dying' && kind !== 'altar' ? smooth(0, 0.45, this.t) : this.state === 'down' ? smooth(0, 0.25, this.t) * (1 - smooth(0.85, 1.2, this.t)) : 0; this.lie += (flat - this.lie) * damp(24, dt);
    const stag = this.state === 'stun' ? 0.32 : 0, lean = kind === 'altar' ? 0 : -this.lie * 1.5 - stag - wu * 0.18 + st * 0.35 + walk * 0.1;
    b.rotation.x += (lean - b.rotation.x) * damp(20, dt); b.rotation.y += ((kind === 'soldier' ? wu * -0.6 + st * 0.6 : 0) - b.rotation.y) * damp(22, dt); b.rotation.z = kind === 'altar' ? this.squash * sin(this.t * 60) * 0.03 : this.lie * (this.fall ?? 1) * 0.3 + q * 0.04 * walk;
    if (this.state !== 'dying') b.position.y = kind === 'witch' ? 0.16 + sin(this.phase) * 0.07 : abs(q) * 0.045 * walk + this.lie * 0.12;
    this.feet.forEach((f) => {
      const r = f.userData.role, s = f.position.x > 0 ? 1 : -1; let x = 0, y = 0, z = 0;
      if (r === 'leg') x = q * s * 0.75 * walk + this.lie * s * 0.4;
      if (r === 'weapon') { x = -0.35 - wu * 2.3 - (1 - wu) * st * -0.15 + q * 0.25 * walk + this.lie * -1; if (st) x = lerp(-0.35, -1.0, st); z = -0.12 - wu * 0.3; y = st * 0.5; }
      if (r === 'shield') { x = -0.45 - (this.state === 'chase' ? 0.3 : 0) + st * 0.5 - this.lie * 0.8; y = -0.25; z = 0.12; }
      if (r === 'hand') { x = -0.5 - wu * 1.7 + st * 0.6 + q * 0.1; z = 0.25; } if (r === 'staff') { x = -0.12 - wu * 0.35 - st * 0.6; z = -0.12; }
      const v = damp(st ? 38 : 16, dt); f.rotation.x += (x - f.rotation.x) * v; f.rotation.y += (y - f.rotation.y) * v; f.rotation.z += (z - f.rotation.z) * v;
    });
    const sq = 1 - this.squash * 0.07; b.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq)); this.root.rotation.y = this.face;
    this.mat.emissive.copy(this.hot).multiplyScalar(glow * (this.kind === 'ally' ? 0 : 0.13 + 0.08 * sin(this.t * 28))).addScalar(this.flash * 0.1);
    if (this.kind !== 'ally') this.eyeMat.emissiveIntensity = this.frail > 0 ? 0.3 : 2.4 + glow * 4;
  }
  blink(w, tg) { w.smoke(this); for (let i = 0; i < 12; i++) { const a = random() * 6.28, r = 7 + random() * 3, p = { x: tg.x + sin(a) * r, y: 0, z: tg.z + cos(a) * r }; if (hypot(p.x, p.z) > edge(p.x, p.z) - 2) continue; collide(p, this.k.r); this.pos.x = p.x; this.pos.z = p.z; break; } this.pos.y = heightAt(this.pos.x, this.pos.z); w.smoke(this); w.sound('blink', this); this.tele = this.k.boss ? 5 : 4.5; this.cool = max(this.cool, 0.5); this.go('chase'); }
}
