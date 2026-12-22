// Gunmen, townspeople and allies. They look, listen, take cover, search, give up.
import * as THREE from 'three';
import { Person } from './people/person.js';
import { LOOK } from './cast-list.js';
import { pushOut, floorAt, ray, clear, path, open } from './physics.js';
import { clamp, damp, lerp } from '../../src/util.js';
import { play } from './audio.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), R = Math.random, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const turn = (who, a, rate, dt) => { who.root.rotation.y += wrap(a - who.root.rotation.y) * damp(rate, dt); };

export class Npc {
  constructor(G, name, look, x, z, yaw = 0, o = {}) {
    this.G = G; this.name = name; this.body = new Person(LOOK[look], { gun: o.gun ?? null }); this.pos = V(x, o.y ?? floorAt(x, z, 60, 0), z); if (o.y === undefined) this.pos.y = floorAt(x, z, 0.8 + this.pos.y * 0, 0.6); this.home = { x, z, yaw }; this.body.root.position.copy(this.pos); this.body.root.rotation.y = yaw; this.body.footGround = o.still ? null : (a, b) => floorAt(a, b, this.pos.y, 0.35);
    this.hp = o.hp ?? 100; this.route = null; this.pause = R() * 3; this.mode = o.mode ?? 'stand'; this.body.setMode(this.mode); this.fixed = !!o.fixed; this.alive = true; this.step = 0; G.scene.add(this.body.root); Object.assign(this, o.set ?? {}); this.acc = 0;
  }
  get x() { return this.pos.x; } get z() { return this.pos.z; } get yaw() { return this.body.root.rotation.y; }
  chest() { return V(this.pos.x, this.pos.y + (this.body.crouch > 0.5 ? 0.75 : 1.2), this.pos.z); } eye() { return V(this.pos.x, this.pos.y + (this.body.crouch > 0.5 ? 1.0 : 1.6), this.pos.z); }
  goTo(x, z) { this.route = path(this.pos.x, this.pos.z, x, z); return !!this.route; }
  /** Walk the current route. Returns true while still going. */
  walk(dt, speed, face = true) {
    if (!this.route?.length) { this.body.speed = lerp(this.body.speed, 0, damp(10, dt)); return false; }
    const t = this.route[0], dx = t.x - this.pos.x, dz = t.z - this.pos.z, d = Math.hypot(dx, dz); if (d < 0.45) { this.route.shift(); return this.route.length > 0; }
    const a = Math.atan2(dx, dz); if (face) turn(this.body, a, 9, dt); this.pos.x += dx / d * speed * dt; this.pos.z += dz / d * speed * dt; this.body.speed = lerp(this.body.speed, speed, damp(8, dt)); const l = a - this.yaw; this.body.dir.x = Math.sin(l); this.body.dir.z = Math.cos(l); this.settle(dt);
    if ((this.step -= speed * dt) < 0) { this.step = 0.85; play('step', this.pos.x, this.pos.z, 1); } return true;
  }
  settle(dt) { pushOut(this.pos, 0.3); for (const q of this.G.crowd()) if (q !== this && q.alive !== false) { const dx = this.pos.x - q.pos.x, dz = this.pos.z - q.pos.z, d = Math.hypot(dx, dz); if (d < 0.62 && d > 0.01 && Math.abs(q.pos.y - this.pos.y) < 1) { this.pos.x += dx / d * (0.62 - d) * 0.5; this.pos.z += dz / d * (0.62 - d) * 0.5; } } const f = floorAt(this.pos.x, this.pos.z, this.pos.y, 0.5); this.pos.y += (f - this.pos.y) * damp(14, dt); }
  update(dt) { // townspeople
    const G = this.G, p = G.player.pos, d = Math.hypot(p.x - this.pos.x, p.z - this.pos.z); this.body.lookAt = d < 5 && this.alive ? G.player.body.headPos() : null;
    if (this.scared > 0) { this.scared -= dt; this.body.setMode('cower'); this.body.speed = 0; } else if (this.beat) { this.body.setMode('stand'); if (!this.walk(dt, 1.25)) { this.pause -= dt; if (this.pause < 0) { this.pause = 3 + R() * 7; const b = this.beat[Math.floor(R() * this.beat.length)]; this.goTo(b[0], b[1]); } } }
    this.show(dt, d);
  }
  show(dt, d) { this.body.root.position.copy(this.pos); const far = d > 95; this.body.root.visible = !far; if (far) return; this.body.detail(d); this.acc += dt; if (d > 40 && (this.skip = !this.skip)) return; this.body.update(Math.min(0.1, this.acc)); this.acc = 0; }
  remove() { this.body.dispose(); this.alive = false; this.gone = true; }
}

const SAY = { see: ['There! The American!', 'Contact! Over there!', 'He is here! Shoot!'], hmm: ['Who is there?', 'Did you hear that?', 'Show yourself.'], lost: ['He was right here.', 'Spread out. Find him.', 'Check behind the trucks.'], give: ["Don't shoot! Please!", 'Enough! Enough!'], hit: ['I am hit!', 'Aah!'], down: ['They got Hamid!', 'Man down!'] };
export class Gunman extends Npc {
  constructor(G, look, x, z, yaw, o = {}) { super(G, o.name ?? 'GUNMAN', look, x, z, yaw, { gun: 'ak', ...o }); this.group = o.group; this.patrol = o.patrol ?? null; this.pi = 0; this.state = 'calm'; this.seen = 0; this.hostile = o.hostile ?? true; this.last = null; this.t = R(); this.burst = 0; this.shotT = 0; this.shy = 0; this.y0 = o.y; this.post = !!o.post; }
  say(k, p = 1) { if (R() < p) { play('shout', this.pos.x, this.pos.z); this.G.bark(SAY[k][Math.floor(R() * SAY[k].length)], this); } }
  sees(t) { // t: {pos, chest(), eye(), crouched, moving}
    const e = this.eye(), dx = t.pos.x - e.x, dz = t.pos.z - e.z, d = Math.hypot(dx, dz), G = this.G; let range = lerp(46, 25, G.st.sky.night) * (t.crouched ? 0.6 : 1) * (G.lit(t.pos) ? 1.35 : 1); if (this.state === 'fight') range = 75; range *= 1 - 0.75 * G.st.sky.storm; if (d > range) return 0;
    const a = Math.abs(wrap(Math.atan2(dx, dz) - this.yaw)); if (a > (this.state === 'fight' ? 1.9 : d < 1.4 ? 2.6 : 1.05)) return 0; if (!clear(e, t.eye()) && !clear(e, t.chest())) return 0; return clamp(1.25 - d / range) * (a < 0.5 ? 1 : 0.7);
  }
  alert(at, quiet) { if (!this.alive || this.state === 'yield' || this.state === 'flee') return; this.last = { x: at.x, z: at.z }; if (this.state !== 'fight') { this.state = 'fight'; this.phase = 'react'; this.t = 0.35 + R() * 0.7; this.seen = 1; this.lost = 0; if (!quiet) this.say('see'); } }
  notice(at, k) { if (this.state === 'fight' || !this.alive || !this.hostile || this.state === 'yield') return; this.seen = Math.min(0.95, this.seen + k); if (this.state === 'calm' && this.seen > 0.35) { this.state = 'check'; this.t = 0.8; this.say('hmm', 0.7); } this.last = { x: at.x, z: at.z }; }
  hurt(n, from, head) {
    if (!this.alive) return false; const G = this.G; if (this.state === 'yield') { G.shotSurrendered(); } this.hp -= head ? 200 : n; this.body.hit(R() < 0.5 ? 1 : -1); play('body', this.pos.x, this.pos.z);
    if (this.hp <= 0) { this.fall(from); return true; } this.shy = 1.2; this.alert(from, true); if (R() < 0.5) this.say('hit', 0.6);
    if (this.hp < 45 && G.foes(this.group).filter((q) => q.state === 'fight').length <= 1 && R() < 0.75) this.giveUp(); return false;
  }
  fall(from, quiet) { const a = Math.atan2(from.x - this.pos.x, from.z - this.pos.z); this.alive = false; this.state = 'dead'; this.body.die(Math.abs(wrap(a - this.yaw)) < 1.6); this.body.speed = 0; play('thud', this.pos.x, this.pos.z); if (this.body.gun) { this.dropGun(); } if (!quiet) this.G.fell(this); }
  dropGun() { const g = this.body.gun; g.updateMatrixWorld(true); this.G.scene.attach(g); g.visible = true; this.dropped = { g, v: V((R() - 0.5) * 1.5, 1, (R() - 0.5) * 1.5), t: 0 }; this.body.gun = null; this.body.armed = false; }
  giveUp() { this.state = 'yield'; this.route = null; this.body.aiming = false; this.body.crouchT = 0; this.body.setMode('kneel'); this.body.speed = 0; if (this.body.gun) this.dropGun(); this.say('give'); this.G.gaveUp(this); }
  cover(from) { // somewhere near that blocks a crouched man but lets a standing one shoot
    let best = null, bs = -1e9; const hi = V(from.x, from.y ?? this.pos.y + 1.4, from.z);
    for (let i = 0; i < 26; i++) { const a = R() * 6.28, r = 2 + R() * 13, x = this.pos.x + Math.cos(a) * r, z = this.pos.z + Math.sin(a) * r; if (!open(x, z)) continue; const y = floorAt(x, z, this.pos.y, 0.5), d = Math.hypot(x - from.x, z - from.z); if (d < 7 || d > 48) continue; const low = clear(V(x, y + 0.7, z), hi), top = clear(V(x, y + 1.5, z), hi); let s = -r * 0.35 - Math.abs(d - 19) * 0.12 + (low ? 0 : 7) + (top ? 3 : -5); for (const q of this.G.enemies) if (q !== this && q.alive && Math.hypot(q.pos.x - x, q.pos.z - z) < 3) s -= 4; if (s > bs) { bs = s; best = { x, z, low }; } } return best;
  }
  update(dt) {
    const G = this.G, P = G.player, d = Math.hypot(P.pos.x - this.pos.x, P.pos.z - this.pos.z), b = this.body;
    if (this.dropped) { const q = this.dropped; if ((q.t += dt) < 2) { q.v.y -= 9 * dt; q.g.position.addScaledVector(q.v, dt); const f = floorAt(q.g.position.x, q.g.position.z, this.pos.y + 0.3) + 0.04; if (q.g.position.y < f) { q.g.position.y = f; q.v.set(0, 0, 0); q.g.rotation.set(0, q.g.rotation.y, 1.5); } } }
    if (!this.alive) { if (b.dead < 2.5) this.show(dt, d); else b.root.visible = d < 95; return; }
    if (d > 130 && this.state !== 'fight') { b.root.visible = false; return; } this.t -= dt; this.shy -= dt; this.shotT -= dt; b.lookAt = null;
    if (this.hostile && this.state !== 'fight' && this.state !== 'yield' && this.state !== 'flee' && G.mode === 'play') {
      const s = this.sees(P); if (s > 0) { this.last = { x: P.pos.x, z: P.pos.z }; this.seen += dt * (0.22 + s * 1.5) * (P.crouched ? 0.7 : 1); if (this.seen > 0.35 && this.state === 'calm') { this.state = 'check'; this.t = 0.7; this.say('hmm', 0.6); } if (this.seen >= 1) G.raise(this, P.pos); } else this.seen = Math.max(0, this.seen - dt * (this.state === 'calm' ? 0.3 : 0.1));
      for (const q of G.enemies) if (!q.alive && !q.found && Math.hypot(q.pos.x - this.pos.x, q.pos.z - this.pos.z) < 9 && Math.abs(wrap(Math.atan2(q.pos.x - this.pos.x, q.pos.z - this.pos.z) - this.yaw)) < 1 && clear(this.eye(), V(q.pos.x, q.pos.y + 0.4, q.pos.z))) { q.found = true; this.notice(q.pos, 0.6); this.say('down'); }
    }
    this[this.state]?.(dt, d); this.show(dt, this.state === 'fight' ? Math.min(d, 39) : d);
  }
  calm(dt) { const b = this.body; b.crouchT = 0; b.aiming = false; if (!this.patrol) { b.speed = 0; turn(b, this.home.yaw + Math.sin(this.G.time * 0.25 + this.home.x) * 0.5, 2, dt); return; } if (!this.walk(dt, 1.3)) { if (this.t < 0) { this.pi = (this.pi + 1) % this.patrol.length; const q = this.patrol[this.pi]; this.goTo(q[0], q[1]); this.t = 5 + R() * 5; } else turn(b, this.yaw + Math.sin(this.G.time) * 0.02, 3, dt); } else this.t = 1.5 + R() * 2.5; }
  check(dt) { // something isn't right: look, then go and see
    const b = this.body; b.aiming = this.seen > 0.6; const a = Math.atan2(this.last.x - this.pos.x, this.last.z - this.pos.z); if (this.t > 0) { b.speed = 0; turn(b, a, 6, dt); return; } if (!this.going) { this.going = !this.post && this.goTo(this.last.x, this.last.z); this.look = 4; }
    if (this.going && this.walk(dt, 1.7)) return; this.look -= dt; turn(b, this.yaw + Math.sin(this.G.time * 1.3) * 0.5, 2, dt); if (this.look < 0) { this.going = false; this.seen = 0; this.state = 'calm'; this.t = 0; b.aiming = false; if (!this.patrol && !this.post) this.goBack = this.goTo(this.home.x, this.home.z); }
  }
  flee(dt) { this.body.aiming = false; this.body.crouchT = 0; if (!this.walk(dt, 5)) { if (this.ran) { this.body.root.visible = false; this.alive = false; this.state = 'gone'; } else { this.ran = true; this.goTo(this.G.exit.x, this.G.exit.z); } } }
  yield(dt) { this.body.speed = 0; turn(this.body, Math.atan2(this.G.player.pos.x - this.pos.x, this.G.player.pos.z - this.pos.z), 3, dt); }
  target() { const G = this.G, P = G.player, A = G.ally; if (A && A.alive && A.active) { const dp = P.pos.distanceTo(this.pos), da = A.pos.distanceTo(this.pos); if (da < dp * 0.8 && this.sees(A) > 0) return A; } return P; }
  fight(dt) {
    const G = this.G, b = this.body, T = this.target(), see = this.sees(T) > 0; if (see) { this.last = { x: T.pos.x, z: T.pos.z, y: T.pos.y + 1.3 }; this.lost = 0; } else this.lost = (this.lost ?? 0) + dt;
    const a = Math.atan2(this.last.x - this.pos.x, this.last.z - this.pos.z); b.pitch = see ? clamp(Math.atan2(T.chest().y - this.pos.y - 1.35, Math.hypot(T.pos.x - this.pos.x, T.pos.z - this.pos.z)), -0.6, 0.6) : 0;
    const ph = this.phase; if (ph === 'react') { turn(b, a, 10, dt); b.speed = 0; b.aiming = true; if (this.t < 0) this.plan(); }
    else if (ph === 'move') { b.crouchT = 0; const firing = see && this.shotT < 0.6; b.aiming = firing; if (firing) turn(b, a, 10, dt); const go = this.walk(dt, firing ? 2.4 : 4.3, !firing); if (firing) this.shoot(T, dt, 0.4); if (!go) { this.phase = 'hide'; this.t = 0.3 + R() * 0.8; } }
    else if (ph === 'hide') { b.speed = 0; b.crouchT = this.post ? 0 : 1; b.aiming = false; turn(b, a, 8, dt); if (this.t < 0) { this.phase = 'peek'; this.t = 1.5 + R() * 1.6; this.wait = 0.38 + R() * 0.35; } if (see && !this.post && this.pos.distanceTo(T.pos) < 5) this.phase = 'peek'; }
    else if (ph === 'peek') { b.speed = 0; b.crouchT = this.low === false && R() < 0.002 ? 1 : 0; b.aiming = true; turn(b, a, 12, dt); this.wait -= dt; if (this.wait < 0 && see) this.shoot(T, dt, 1); if (this.t < 0 || (this.shy > 0.9 && R() < 0.3)) { this.round = (this.round ?? 0) + 1; if (this.lost > 5) { this.phase = 'hunt'; this.goTo(this.last.x, this.last.z); if (R() < 0.6) this.say('lost'); } else if (this.round % 3 === 0 && !this.post) this.plan(); else { this.phase = 'hide'; this.t = 0.7 + R() * 1.6; } } }
    else if (ph === 'hunt') { b.crouchT = 0; b.aiming = true; if (see) { this.phase = 'react'; this.t = 0.25; return; } if (!this.walk(dt, 2.2)) { turn(b, this.yaw + Math.sin(G.time * 1.1 + this.home.x) * 0.6, 3, dt); if (this.lost > 24) { this.lost = 0; this.goTo(this.home.x, this.home.z); } else if (R() < dt * 0.3) { const q = 5 + R() * 6, k = R() * 6.28; this.goTo(this.last.x + Math.cos(k) * q, this.last.z + Math.sin(k) * q); } } }
  }
  plan() { if (this.post) { this.phase = 'peek'; this.t = 2; this.wait = 0.5; return; } const c = this.cover(this.last); if (c && this.goTo(c.x, c.z)) { this.phase = 'move'; this.low = !c.low; } else { this.phase = 'hide'; this.t = 0.4; } }
  shoot(T, dt, acc) {
    if (this.shotT > 0) return; const G = this.G; if (this.burst <= 0) { if (!G.mayShoot(this)) { this.shotT = 0.3; return; } this.burst = 2 + Math.floor(R() * 4); } this.burst--; this.shotT = this.burst > 0 ? 0.12 : 0.75 + R() * 0.9;
    const m = this.body.muzzle(), t = T.chest(), d = m.distanceTo(t); this.body.recoil = 1; const p = clamp(0.6 - d * 0.0105 - (T.moving ? 0.17 : 0) - (T.crouched ? 0.1 : 0) - (G.time - (G.fightAt ?? 0) < 2.5 ? 0.3 : 0), 0.05, 0.6) * acc * G.hard, hit = R() < p && clear(this.eye(), t); const e = hit ? t : t.clone().add(V((R() - 0.5) * (0.9 + d * 0.05), (R() - 0.25) * (0.9 + d * 0.035), (R() - 0.5) * (0.9 + d * 0.05))), dir = e.clone().sub(m).normalize();
    let L = hit ? d : ray(m.x, m.y, m.z, dir.x, dir.y, dir.z, 90); G.fx.muzzle(m, dir); play('ak', m.x, m.z); if (L === Infinity) L = 90; const end = m.clone().addScaledVector(dir, L); G.fx.tracer(m, end); if (hit) T.wound(9, this.pos); else { if (L < 90) G.fx.impact(end); if (T === G.player && R() < 0.6) play('crack', t.x + (R() - 0.5) * 3, t.z + (R() - 0.5) * 3); }
  }
}

/** Someone who fights beside you. */
export class Ally extends Npc {
  constructor(G, ...a) { super(G, ...a); this.active = false; this.hp = 220; this.shotT = 1; this.think = 0; }
  get crouched() { return this.body.crouch > 0.5; } get moving() { return this.body.speed > 1; }
  wound(n) { if (!this.alive || !this.active) return; this.hp -= n; this.body.hit(1); if (this.hp <= 0) { this.active = false; this.body.setMode('sitWounded'); this.body.speed = 0; this.down = true; this.G.allyDown(); } }
  update(dt) {
    const G = this.G, P = G.player, d = Math.hypot(P.pos.x - this.pos.x, P.pos.z - this.pos.z), b = this.body; if (!this.active) { super.update(dt); return; } this.shotT -= dt; this.think -= dt; let foe = null, fd = 45; if (G.combat) for (const q of G.enemies) if (!this.passive && q.alive && q.state === 'fight') { const e = q.pos.distanceTo(this.pos); if (e < fd && clear(this.eye(), q.chest())) { fd = e; foe = q; } }
    b.crouchT = P.crouched && !G.combat || this.passive && G.combat ? 1 : 0; if (foe) { b.aiming = true; turn(b, Math.atan2(foe.pos.x - this.pos.x, foe.pos.z - this.pos.z), 10, dt); b.speed = 0; this.route = null; if (this.shotT < 0) { this.n = (this.n ?? 0) + 1; this.shotT = this.n % 3 ? 0.14 : 1.1 + R(); const m = b.muzzle(), t = foe.chest(), hit = R() < 0.4 - fd * 0.005; if (!hit) t.x += (R() - 0.5) * 2; b.recoil = 1; G.fx.muzzle(m, t.clone().sub(m).normalize()); G.fx.tracer(m, t); play('ak', m.x, m.z); if (hit) foe.hurt(18, this.pos); } }
    else { b.aiming = false; if (d > 4 && this.think < 0) { this.think = 0.6; const a = P.yaw + 2.6; this.goTo(P.pos.x + Math.sin(a) * 2, P.pos.z + Math.cos(a) * 2) || this.goTo(P.pos.x, P.pos.z); } if (d < 2.6) this.route = null; if (d > 45) { this.pos.set(P.pos.x - Math.sin(P.camYaw) * 8, P.pos.y, P.pos.z - Math.cos(P.camYaw) * 8); this.settle(1); } this.walk(dt, clamp(d * 0.9, 1.4, 5.6)); b.lookAt = d < 6 ? P.body.headPos() : null; }
    this.show(dt, d);
  }
}
