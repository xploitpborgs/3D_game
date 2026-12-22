// The Gloom: things that crept out from under the roots. Bodies are sculpted like the hero, limbs are separate so they can move.
import * as THREE from 'three';
import { cone, ell, smin, polygonise, paint } from '../hero/sdf.js';
import { roughMaterial } from '../hero/body.js';
import { collide, heightAt } from '../world/layout.js';
import { clamp, damp, lerp, smooth } from '../util.js';

const C = (h) => new THREE.Color(h), { sin, cos, PI, hypot, atan2, max, min, abs } = Math;
const BONE = C(0xe6d3a8), DARK = C(0x120a10);

/** parts: [sdf, colour, blend]. A trailing `cut` sdf carves a hollow painted dark. */
export function sculpt(lo, hi, cell, parts, cut) {
  const f = (p) => { let d = 9; for (const [g, , k] of parts) d = k ? smin(d, g(p), k) : min(d, g(p)); return cut ? -smin(-d, cut(p), 0.02) : d; };
  return paint(polygonise(f, lo, hi, cell), (p, n) => {
    if (cut && cut(p) < 0.012) return DARK;
    let best = 9, c = DARK; for (const [g, col] of parts) { const d = g(p); if (d < best) { best = d; c = col; } }
    return c.clone().multiplyScalar(0.75 + 0.35 * n[1]);
  });
}
export const mir = (f) => (p) => f([abs(p[0]), p[1], p[2]]);
export const spike = (a, b, r) => (p) => cone(p, a, b, r, 0.004);
export const blob = (c, r) => (p) => ell(p, c, r);

function build() {
  const hide = C(0x6b4a86), hide2 = C(0x9a78a8), red = C(0x8e2f2a), red2 = C(0x4a1c1c), cap = C(0xb0305a), stem = C(0xd8c3a0), bark = C(0x5a4030), moss = C(0x6f8a2c);
  return {
    mossling: {
      body: sculpt([-0.42, -0.05, -0.42], [0.42, 0.82, 0.42], 0.02, [
        [blob([0, 0.29, 0], [0.3, 0.27, 0.28]), hide], [blob([0, 0.18, 0.05], [0.25, 0.15, 0.23]), hide2, 0.05], [mir(blob([0.13, 0.44, 0.2], [0.11, 0.045, 0.07])), hide, 0.05],
        [mir(spike([0.15, 0.48, 0], [0.27, 0.74, -0.04], 0.05)), BONE], [spike([0, 0.52, -0.04], [0, 0.74, -0.15], 0.06), moss, 0.03], [mir(spike([0.1, 0.45, -0.15], [0.16, 0.6, -0.3], 0.055)), moss, 0.03], [spike([0, 0.36, -0.22], [0, 0.44, -0.4], 0.06), moss, 0.03],
        [mir(spike([0.055, 0.27, 0.255], [0.055, 0.2, 0.285], 0.022)), BONE], [mir(spike([0.12, 0.15, 0.225], [0.12, 0.23, 0.26], 0.02)), BONE],
      ], blob([0, 0.215, 0.29], [0.17, 0.045, 0.09])),
      foot: sculpt([-0.12, -0.1, -0.12], [0.12, 0.1, 0.2], 0.018, [[blob([0, 0, 0.03], [0.085, 0.06, 0.12]), hide], [mir(spike([0.04, -0.01, 0.1], [0.05, -0.03, 0.17], 0.022)), BONE]]),
      eyes: [[0.115, 0.37, 0.235, 0.056]], hot: 0xffa21f,
    },
    gloomcap: {
      body: sculpt([-0.55, -0.04, -0.55], [0.55, 1.12, 0.55], 0.024, [
        [(p) => cone(p, [0, 0.12, 0], [0, 0.6, 0], 0.2, 0.13), stem], [mir((p) => cone(p, [0.1, 0.1, 0.03], [0.24, 0.02, 0.09], 0.07, 0.03)), stem, 0.05], [mir((p) => cone(p, [0.08, 0.1, -0.05], [0.18, 0.02, -0.2], 0.07, 0.03)), stem, 0.05],
        [(p) => max(ell(p, [0, 0.66, 0], [0.48, 0.36, 0.48]), 0.6 + 0.05 * cos(atan2(p[0], p[2]) * 7) - p[1]), cap, 0.03],
        ...[[0, 1.0, 0.05, 0.1], [0.27, 0.9, 0.12, 0.08], [-0.24, 0.92, 0.16, 0.09], [0.05, 0.86, 0.35, 0.075], [-0.32, 0.8, -0.1, 0.08], [0.18, 0.92, -0.25, 0.09], [-0.1, 0.92, -0.28, 0.07]].map(([x, y, z, r]) => [blob([x, y, z], [r, r * 0.6, r]), BONE]),
      ], blob([0, 0.27, 0.2], [0.055, 0.06, 0.07])),
      eyes: [[0.075, 0.42, 0.135, 0.042]], hot: 0x7dff6a,
    },
    thornback: {
      body: sculpt([-0.45, 0.05, -0.75], [0.45, 1.05, 0.95], 0.027, [
        [blob([0, 0.45, -0.05], [0.29, 0.27, 0.46]), red], [blob([0, 0.42, 0.45], [0.2, 0.19, 0.24]), red2, 0.1], [(p) => cone(p, [0, 0.36, 0.6], [0, 0.33, 0.76], 0.12, 0.095), red2, 0.05],
        [mir((p) => min(cone(p, [0.1, 0.3, 0.68], [0.19, 0.32, 0.8], 0.035, 0.028), cone(p, [0.19, 0.32, 0.8], [0.18, 0.5, 0.88], 0.028, 0.005))), BONE], [mir(spike([0.12, 0.55, 0.4], [0.24, 0.68, 0.34], 0.05)), red, 0.02],
        ...[-0.38, -0.16, 0.06, 0.26].map((z, i) => [spike([0, 0.62, z], [0, 0.98 - abs(i - 1.5) * 0.07, z - 0.14], 0.075), BONE]), ...[-0.3, -0.08, 0.14].map((z) => [mir(spike([0.16, 0.58, z], [0.33, 0.8, z - 0.12], 0.06)), BONE]),
      ]),
      foot: sculpt([-0.12, -0.36, -0.12], [0.12, 0.1, 0.14], 0.02, [[(p) => cone(p, [0, 0, 0], [0, -0.26, 0], 0.085, 0.055), red2], [blob([0, -0.29, 0.02], [0.07, 0.05, 0.08]), DARK]]),
      eyes: [[0.11, 0.51, 0.605, 0.038]], hot: 0xffc62e,
    },
    hollow: {
      body: sculpt([-1.15, -0.1, -1.1], [1.15, 3.1, 1.1], 0.056, [
        [(p) => cone(p, [0, 0.75, 0], [0, 2.1, 0], 0.72, 0.6) + 0.035 * sin(atan2(p[0], p[2]) * 11 + p[1] * 2), bark],
        ...[0.5, 1.7, 2.9, 4.1, 5.3].map((a) => [(p) => cone(p, [sin(a) * 0.4, 0.55, cos(a) * 0.4], [sin(a) * 0.88, 0.04, cos(a) * 0.88], 0.27, 0.1), bark, 0.15]),
        ...[[0.35, 0.1, 0.5], [-0.3, 0.25, 0.65], [0.05, -0.4, 0.8], [-0.42, -0.2, 0.45], [0.42, -0.25, 0.6]].map(([x, z, h]) => [spike([x, 2.3, z], [x * 1.7, 2.35 + h, z * 1.5], 0.17), bark, 0.1]),
        [blob([0.2, 2.62, 0.1], [0.45, 0.14, 0.4]), moss, 0.06], [mir(blob([0.62, 2.1, 0], [0.32, 0.2, 0.32])), moss, 0.05], [mir(blob([0.26, 2.02, 0.55], [0.2, 0.09, 0.14])), bark, 0.08],
        [mir(spike([0.12, 1.4, 0.62], [0.12, 1.24, 0.72], 0.06)), BONE], [mir(spike([0.27, 1.08, 0.6], [0.27, 1.25, 0.7], 0.06)), BONE],
      ], (p) => min(ell(p, [0, 1.25, 0.68], [0.36, 0.15, 0.26]), mir(blob([0.25, 1.8, 0.66], [0.13, 0.13, 0.14]))(p))),
      foot: sculpt([-0.42, -1.65, -0.42], [0.42, 0.25, 0.5], 0.05, [
        [(p) => cone(p, [0, 0, 0], [0, -0.7, 0.04], 0.19, 0.15), bark], [(p) => cone(p, [0, -0.7, 0.04], [0, -1.2, 0.16], 0.16, 0.2), bark, 0.06], [blob([0, -1.32, 0.18], [0.31, 0.27, 0.29]), bark, 0.08],
        [blob([0, 0.03, 0], [0.26, 0.14, 0.26]), moss, 0.04], ...[-0.16, 0, 0.16].map((x) => [spike([x, -1.42, 0.32], [x * 1.2, -1.58, 0.42], 0.07), BONE]),
      ]),
      eyes: [[0.25, 1.8, 0.6, 0.085]], hot: 0xff5a1a,
    },
  };
}

export const KINDS = {
  mossling: { name: 'Mossling', hp: 2, r: 0.32, h: 0.58, speed: 2.5, sight: 13, feet: [[0.14, 0.05, 0.02], [-0.14, 0.05, 0.02]] },
  gloomcap: { name: 'Gloomcap', hp: 3, r: 0.36, h: 1.0, speed: 1.1, sight: 16, feet: [] },
  thornback: { name: 'Thornback', hp: 4, r: 0.45, h: 0.85, speed: 2.2, sight: 16, feet: [[0.17, 0.35, 0.25], [-0.17, 0.35, 0.25], [0.17, 0.35, -0.3], [-0.17, 0.35, -0.3]] },
  hollow: { name: 'Old Hollow', hp: 26, r: 0.95, h: 2.7, speed: 1.6, sight: 17, feet: [[0.82, 2.0, 0.05], [-0.82, 2.0, 0.05]] },
};

export const GEO = {}; // more bodies register themselves here (see legion.js)
let geos;
const ball = new THREE.SphereGeometry(1, 16, 12), barGeo = new THREE.PlaneGeometry(1, 1);

const cache = new Map(), made = (fn) => { if (!cache.has(fn)) cache.set(fn, fn()); return cache.get(fn); }; // brutes share the husk's body, the queen her witches'

export class Monster {
  constructor(kind) {
    geos ??= build();
    const k = (this.k = KINDS[kind]), g = (geos[kind] ??= made(GEO[kind])); this.kind = kind;
    this.root = new THREE.Group(); this.body = new THREE.Group(); this.root.add(this.body);
    this.mat = roughMaterial(kind === 'hollow' ? { grain: 24, bump: 1.1, wear: 0.5, roughness: 0.95 } : { grain: 62, bump: 0.8, wear: 0.35, roughness: 0.75 });
    this.mat.emissive = new THREE.Color(0); 
    const add = (geo, m, par = this.body) => { const x = new THREE.Mesh(geo, m); x.castShadow = x.receiveShadow = true; par.add(x); return x; };
    add(g.body, this.mat);
    this.feet = k.feet.map((p) => { const f = add(g.foot, this.mat); f.position.set(...p); f.userData.home = f.position.clone(); return f; });
    for (const p of g.parts ?? []) { const f = add(p.geo, this.mat); f.position.set(...p.at); f.userData.role = p.role; this.feet.push(f); }
    this.eyeMat = new THREE.MeshStandardMaterial({ color: 0x0a0604, emissive: g.calm ? 0 : g.hot, emissiveIntensity: 2.2, roughness: 0.3 });
    for (const [x, y, z, r] of g.eyes) for (const s of [1, -1]) { const e = add(ball, this.eyeMat); e.position.set(x * s, y, z); e.scale.set(r, r * 0.8, r * 0.7); e.rotation.z = s * 0.35; }
    this.hot = new THREE.Color(g.hot);
    this.bar = new THREE.Mesh(barGeo, new THREE.ShaderMaterial({
      uniforms: { v: { value: 1 } }, transparent: true, depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 u; void main(){ u=uv; vec4 c=modelViewMatrix*vec4(0.,0.,0.,1.); c.xy+=position.xy*vec2(.62,.075); gl_Position=projectionMatrix*c; }',
      fragmentShader: 'varying vec2 u; uniform float v; void main(){ vec2 e=min(u,1.-u)*vec2(8.3,1.); vec3 c=min(e.x,e.y)<.16?vec3(.04,.05,.03):(u.x<v?mix(vec3(.72,.1,.05),vec3(1.,.42,.12),u.y):vec3(.12,.1,.08)); gl_FragColor=vec4(c,.92); }',
    }));
    this.bar.position.y = k.h + 0.28; this.bar.renderOrder = 20; this.bar.visible = false; this.root.add(this.bar);
    this.pos = this.root.position; this.alive = false; this.root.visible = false;
  }
  spawn(x, z) {
    this.pos.set(x, heightAt(x, z), z); this.home = { x, z }; this.hp = this.k.hp; this.alive = true; this.aware = false; this.enraged = false;
    this.state = 'wander'; this.t = 0; this.cool = 1 + Math.random(); this.vx = this.vz = 0; this.y = 0; this.vy = 0; this.face = Math.random() * 6.28; this.goal = this.face; this.phase = Math.random() * 9;
    this.flash = 0; this.squash = 0; this.root.visible = true; this.root.scale.setScalar(1); this.body.rotation.set(0, 0, 0); this.bar.visible = false; this.bar.material.uniforms.v.value = 1;
  }
  go(s) { this.state = s; this.t = 0; }
  /** Returns true if this blow finished it. */
  hit(dmg, dx, dz, power) {
    if (!this.alive || this.state === 'dying') return false;
    this.hp -= dmg; this.flash = 1; this.squash = 1; this.aware = true; const boss = this.kind === 'hollow';
    this.bar.material.uniforms.v.value = max(0, this.hp / this.k.hp); this.bar.visible = !boss;
    if (!boss) { this.vx = dx * power; this.vz = dz * power; this.vy = 2.4; }
    if (this.hp <= 0) { this.go('dying'); this.bar.visible = false; return true; }
    if (!boss) this.go('stun');
    return false;
  }
  /** w: {hero, heroY, heroUp, dead, hurt(m,dx,dz), shoot(m), ring(m), summon(m), puff, sound} */
  update(dt, w) {
    if (!this.root.visible) return;
    const { k, pos } = this, boss = this.kind === 'hollow'; this.t += dt; this.cool -= dt;
    const tg = (this.tg = w.pick(this)), dx = tg.x - pos.x, dz = tg.z - pos.z, d = hypot(dx, dz) || 1e-3, nx = dx / d, nz = dz / d, reach = d - k.r;
    const calm = this.state === 'wander' || this.state === 'chase'; // never interrupt an attack, a stagger or a death
    if (calm && !this.aware && !tg.none && d < k.sight) { this.aware = true; w.sound('notice', this); }
    if (calm && this.aware && (tg.none || d > k.sight * 2.4)) { this.aware = false; this.go('wander'); }
    let want = 0, turn = 6, glow = 0; const fast = this.enraged ? 1.4 : 1, aim = atan2(dx, dz);
    const strike = (r, up = 0.9) => { if (reach < r && tg.up < up) w.hurt(this, nx, nz, tg, boss ? 2 : 1); };

    switch (this.state) {
      case 'wander':
        if (this.aware) { this.go('chase'); break; }
        if (this.t > 2.5) { this.t = Math.random(); this.goal = hypot(pos.x - this.home.x, pos.z - this.home.z) > 4 ? atan2(this.home.x - pos.x, this.home.z - pos.z) : this.goal + (Math.random() - 0.5) * 3; }
        want = this.t < 1.4 ? k.speed * 0.3 : 0; turn = 2; break;
      case 'chase':
        this.goal = aim; want = k.speed * fast;
        if (this.kind === 'mossling') { if (reach < 1.7 && this.cool < 0) this.go('windup'); else if (reach < 1.1) want = 0; }
        if (this.kind === 'gloomcap') { want = d < 5 ? -k.speed * 1.5 : d > 9 ? k.speed : 0; if (d < 12 && this.cool < 0) this.go('windup'); }
        if (this.kind === 'thornback') { if (d < 8.5 && this.cool < 0) this.go('windup'); else if (d < 4) want = -k.speed * 0.5; }
        if (boss) { if (reach < 1.7) want = 0; if (this.cool < 0) { if (reach < 2.1) this.go('windup'); else if (d > 4.5 && Math.random() < dt * 1.4) this.go('hurl'); } }
        break;
      case 'windup': { // every attack is announced: the creature glows and rears back
        const len = { mossling: 0.45, gloomcap: 0.6, thornback: 0.75, hollow: 0.95 }[this.kind] / fast; this.goal = aim; glow = smooth(0, len, this.t); turn = this.t > len * 0.8 ? 0 : 7;
        if (this.t > len) {
          this.go('attack'); w.sound(this.kind, this);
          if (this.kind === 'mossling') { this.vx = sin(this.face) * 5.2; this.vz = cos(this.face) * 5.2; this.vy = 3.1; }
          if (this.kind === 'gloomcap') w.shoot(this, 0);
          if (boss) { w.ring(this); strike(1.9, 0.6); }
        }
        break; }
      case 'attack':
        turn = 0;
        if (this.kind === 'mossling') { strike(0.3); if (this.t > 0.2 && this.y <= 0) this.rest(0.7, 1.1); }
        else if (this.kind === 'thornback') { glow = 0.8; const v = 9 * smooth(0, 0.15, this.t); this.vx = sin(this.face) * v; this.vz = cos(this.face) * v; strike(0.32); if (Math.random() < dt * 30) w.puff(pos.x, pos.y + 0.1, pos.z); if (this.t > 1.05) this.rest(1.3, 1.2); }
        else if (this.t > (boss ? 0.5 : 0.35)) this.rest(boss ? 1.5 / fast : 0.7, boss ? 0.5 : 1.6);
        break;
      case 'hurl': this.goal = aim; glow = smooth(0, 0.7, this.t); if (this.t > 0.75) { w.sound('gloomcap', this); for (const a of this.enraged ? [-0.5, -0.25, 0, 0.25, 0.5] : [-0.3, 0, 0.3]) w.shoot(this, a); this.rest(1.1, 1); } break;
      case 'recover': if (this.t > this.pause) this.go(this.aware ? 'chase' : 'wander'); break;
      case 'stun': if (this.t > 0.45) { this.cool = max(this.cool, 0.35); this.go('chase'); } break;
      case 'dying': { const u = this.t / (boss ? 1.6 : 0.55); this.body.rotation.x = -smooth(0, 0.6, u) * 1.2; this.root.scale.setScalar(max(0.01, 1 - smooth(0.45, 1, u))); if (boss) glow = 1; if (u >= 1) { this.alive = false; this.root.visible = false; w.gone(this); } }
    }
    if (boss && !this.enraged && this.hp <= k.hp / 2 && this.alive) { this.enraged = true; w.summon(this); }

    // --- motion
    let a = this.goal - this.face; a = atan2(sin(a), cos(a)); this.face += a * damp(turn, dt);
    const steer = this.state === 'chase' || this.state === 'wander', drag = damp(steer ? 7 : this.state === 'attack' ? 0.6 : 5, dt);
    this.vx += ((steer ? sin(this.face) * want : 0) - this.vx) * drag; this.vz += ((steer ? cos(this.face) * want : 0) - this.vz) * drag;
    const ox = pos.x, oz = pos.z; pos.x += this.vx * dt; pos.z += this.vz * dt; pos.y = heightAt(pos.x, pos.z); collide(pos, k.r);
    if (this.kind === 'thornback' && this.state === 'attack' && this.t > 0.2 && hypot(pos.x - ox, pos.z - oz) < 4 * dt) { this.squash = 1; w.sound('thud', this); this.rest(1.9, 1); } // ran into something: dazed
    this.vy -= 13 * dt; this.y = max(0, this.y + this.vy * dt); if (this.y === 0) this.vy = max(0, this.vy);
    const sp = hypot(this.vx, this.vz); this.phase += dt * (3 + sp * 3.2);

    // --- pose
    this.squash *= Math.exp(-8 * dt); this.flash *= Math.exp(-11 * dt);
    const b = this.body, q = sin(this.phase * 2), walk = clamp(sp / 1.5), wind = this.state === 'windup' ? smooth(0, 0.35, this.t) : 0, hitLean = this.state === 'stun' ? 0.35 * (1 - this.t * 2) : 0;
    let sq = 1 - this.squash * 0.28 - wind * 0.16 + (this.y > 0 ? 0.1 : 0) + q * 0.025, hop = 0, lean = -hitLean;
    if (this.kind === 'mossling') { hop = walk * abs(sin(this.phase * 1.5)) * 0.13; sq += walk * (abs(sin(this.phase * 1.5)) - 0.5) * 0.14; }
    if (this.kind === 'gloomcap') { b.rotation.z = sin(this.phase) * (0.05 + walk * 0.09); if (this.state === 'attack') sq += 0.22 * (1 - this.t / 0.35); }
    if (this.kind === 'thornback') { lean += wind * -0.18 + (this.state === 'attack' ? 0.12 : 0); hop = walk * abs(q) * 0.04; }
    this.feet.forEach((f, i) => {
      const H = f.userData.home;
      if (this.kind === 'mossling') f.position.set(H.x, H.y + max(0, sin(this.phase * 1.5 + i * PI)) * 0.05 * walk, H.z + sin(this.phase * 1.5 + i * PI) * 0.08 * walk);
      if (this.kind === 'thornback') { const s = (i % 3 ? 1 : -1); f.rotation.x = this.state === 'windup' && i === 0 ? -0.5 + sin(this.t * 22) * 0.5 : sin(this.phase * 2.2) * s * 0.75 * walk; }
      if (boss) {
        const s = i ? -1 : 1, up = this.state === 'windup' ? smooth(0, 0.6, this.t) : this.state === 'hurl' ? smooth(0, 0.6, this.t) * (i ? 1 : 0.2) : 0, down = this.state === 'attack' ? smooth(0, 0.1, this.t) : this.state === 'recover' ? 1 - smooth(0.4, 1.1, this.t) : 0;
        const goal = -2.7 * up - 0.95 * down + sin(this.phase + i * PI) * 0.35 * walk; f.rotation.x += (goal - f.rotation.x) * damp(down > 0.3 ? 40 : 12, dt); f.rotation.z = s * (0.22 - 0.1 * down);
        if (i === 0) lean += -0.16 * up + 0.34 * down;
      }
    });
    if (boss) { b.rotation.z = sin(this.phase * 0.6) * 0.035; sq = 1 - this.squash * 0.05 + q * 0.008; hop = 0; }
    b.position.y = this.y + hop; b.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq)); if (this.state !== 'dying') b.rotation.x += (lean - b.rotation.x) * damp(18, dt);
    this.root.rotation.y = this.face; this.root.position.y = pos.y;
    this.mat.emissive.copy(this.hot).multiplyScalar(glow * (0.18 + 0.14 * sin(this.t * 28)) * (boss ? 0.4 : 1)).addScalar(this.flash * (boss ? 0.2 : 0.42));
    this.eyeMat.emissiveIntensity = this.aware ? 2.6 + glow * 4 : 1;
  }
  rest(pause, cool) { this.pause = pause; this.cool = cool * lerp(0.8, 1.3, Math.random()); this.go('recover'); }
}
