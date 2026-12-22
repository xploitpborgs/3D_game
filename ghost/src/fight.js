// Fights told like a scene: the camera cuts, time slows, and you answer each move with one input.
// A fight is a list of beats (see FIGHTS). mash: hammer a key. dir: go that way in time. aim: put the mark on a target and hit it.
import * as THREE from 'three';
import { play } from './audio.js';
import { clamp, damp, lerp } from '../../src/util.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), R = Math.random, calm = matchMedia('(prefers-reduced-motion: reduce)');
const KEY = { left: ['A', '◀'], right: ['D', '▶'], up: ['W', '▲'], down: ['S', '▼'], use: ['E', 'Tap'] };
export const FIGHTS = {
  truck: [
    { k: 'dir', d: 'left', cam: 'overMe', arm: 'R' },
    { k: 'mash', t: 6, cam: 'low', label: 'Hold him off', pose: ['block', 'choke'], gap: 0.62, end: 'shove' },
    { k: 'dir', d: 'down', cam: 'side', arm: 'L' },
    { k: 'aim', cam: 'overMe', spots: [['ribs', 1.12], ['jaw', 1.56]] },
    { k: 'aim', cam: 'low', spots: [['head', 1.6]], last: true },
  ],
  cole1: [
    { k: 'dir', d: 'right', cam: 'overMe', arm: 'L' },
    { k: 'aim', cam: 'side', spots: [['ribs', 1.12], ['jaw', 1.58]] },
    { k: 'mash', t: 6, cam: 'overHim', label: 'Break free', pose: ['block', 'choke'], gap: 0.6, end: 'shove' },
    { k: 'dir', d: 'down', cam: 'overMe', arm: 'R', counter: true },
    { k: 'aim', cam: 'side', spots: [['knee', 0.62], ['jaw', 1.58]], last: true },
  ],
  cole2: [
    { k: 'dir', d: 'left', cam: 'overMe', arm: 'R' },
    { k: 'dir', d: 'down', cam: 'side', arm: 'L', counter: true },
    { k: 'mash', t: 7, cam: 'front', label: 'Break his grip', pose: ['choked', 'choke'], gap: 0.4, behind: true, end: 'elbow' },
    { k: 'aim', cam: 'overMe', spots: [['throat', 1.48], ['ribs', 1.12]] },
    { k: 'dir', d: 'right', cam: 'overMe', arm: 'L', counter: true },
    { k: 'mash', t: 6, cam: 'overHim', label: 'Push him off', pose: ['block', 'choke'], gap: 0.6, end: 'shove' },
    { k: 'dir', d: 'up', cam: 'side', drive: true },
    { k: 'aim', cam: 'low', spots: [['head', 1.6]], last: true },
  ],
  office: [
    { k: 'mash', t: 7, cam: 'front', label: 'Break his grip', pose: ['choked', 'choke'], gap: 0.4, behind: true, end: 'elbow' },
    { k: 'dir', d: 'right', cam: 'overMe', arm: 'R' },
    { k: 'dir', d: 'left', cam: 'overMe', arm: 'L', counter: true },
    { k: 'aim', cam: 'side', spots: [['throat', 1.48], ['ribs', 1.12]] },
    { k: 'dir', d: 'down', cam: 'overMe', arm: 'R', counter: true },
    { k: 'mash', t: 6, cam: 'overHim', label: 'Push him off', pose: ['block', 'choke'], gap: 0.6, end: 'shove' },
    { k: 'dir', d: 'up', cam: 'side', drive: true },
    { k: 'aim', cam: 'side', spots: [['jaw', 1.58]], last: true },
  ],
};
FIGHTS.cole2hand = FIGHTS.cole2.filter((_, i) => ![2, 4].includes(i)); // you broke his hand: he can't hold on to you
FIGHTS.cole2help = [...FIGHTS.cole2.slice(0, 3), FIGHTS.cole2[7]];       // Zalmay does the rest
/** at: middle of the fight. yaw: the way Rusk faces. side: which side the camera may stand on (1 or -1). */
export function startFight(G, foe, name, { x, z, yaw, side = 1, lost = 'He was stronger.' }, onWin) {
  const P = G.player, cam = G.st.camera, ui = G.ui, beats = FIGHTS[name], u = V(Math.sin(yaw), 0, Math.cos(yaw)), s = V(u.z * side, 0, -u.x * side), y = P.pos.y;
  const D = { me: 100, foe, i: -1, phase: 'next', t: 0, wait: 0, gap: 0.98, lean: 0, back: 0, slow: 1, freeze: 0, grip: 0, aim: { x: 0, y: 0 }, live: false }; G.duel = D; foe.ghost = true; foe.body.detail(0); foe.body.speed = 0; foe.body.aiming = false;
  P.body.aiming = false; P.armed = P.body.armed = foe.body.armed = false; P.crouched = false; P.body.speed = 0; P.body.face.mood = 'angry'; foe.body.face.mood = 'rage'; ui.hint('', 0); ui.bars(true); play('alert'); let B = null, shot = null, dir = 0;
  const easy = 1 / Math.sqrt(G.hard), at = (who) => (who === P ? -1 : 1) * D.gap / 2;
  const frame = (n) => { const a = V(x, y, z), S = { front: [u.clone().multiplyScalar(1.15).addScaledVector(s, 1.2), 1.74, u.clone().multiplyScalar(-0.12), 1.5, 40], side: [s.clone().multiplyScalar(2.05).addScaledVector(u, -0.35), 1.5, V(), 1.28, 46], low: [s.clone().multiplyScalar(1.5).addScaledVector(u, -0.95), 0.5, u.clone().multiplyScalar(0.25), 1.42, 50], overMe: [u.clone().multiplyScalar(-1.45).addScaledVector(s, 1.12), 1.68, u.clone().multiplyScalar(0.45).addScaledVector(s, 0.12), 1.38, 44], overHim: [u.clone().multiplyScalar(0.95).addScaledVector(s, 1.7), 1.66, u.clone().multiplyScalar(-0.12), 1.42, 44] }[n]; shot = { from: a.clone().add(S[0]).setY(y + S[1]), to: a.clone().add(S[2]).setY(y + S[3]), fov: S[4], t: 0, roll: n === 'low' ? 0.09 * side : 0.03 * (R() - 0.5) }; };
  const jolt = (k) => { P.shake = k; D.freeze = 0.09; if (!calm.matches) G.st.film.uHit.value = 1; };
  const strike = (arm, hard) => { P.body.punch(arm); play('swing'); setHit(0.12, () => { foe.body.hit(arm === 'L' ? -1 : 1); foe.body.setMode('dazed'); play('punch'); if (hard) play('thud'); D.back = hard ? 0.3 : 0.14; jolt(hard ? 1 : 0.6); G.fx.dust(foe.pos.x, y + 1.3, foe.pos.z, 0.4); }); };
  const hurtMe = (n) => { D.me -= n; P.body.hit(R() < 0.5 ? 1 : -1); play('punch'); play('hurt'); jolt(1); if (D.me <= 0) { ui.qte(null); ui.bars(false); G.st.faceOff(); P.body.setMode('stand'); P.body.die(true); G.die(lost); } };
  let later = []; const setHit = (t, f) => later.push({ t, f });
  const next = () => { later = later.filter((q) => q.t > 0); D.i++; B = beats[D.i]; D.t = 0; D.live = false; D.lean = 0; D.want = B.gap ?? 0.98; D.phase = 'wind'; D.behind = !!B.behind; frame(B.cam); ui.qte(null); if (B.k === 'mash') { P.body.setMode(B.pose[0]); foe.body.setMode(B.pose[1]); D.grip = 0.4; D.wind = 0.35; } else if (B.k === 'dir') { P.body.setMode('brawl'); foe.body.setMode(B.drive ? 'block' : 'windup'); D.wind = 0.5; } else { P.body.setMode('brawl'); foe.body.setMode('dazed'); D.wind = 0.45; D.aim = { x: (R() < 0.5 ? -1 : 1) * 0.16, y: 0.1 }; } };
  const done = (wait) => { D.phase = 'after'; D.t = 0; D.live = false; D.wait = wait; ui.qte(null); };
  const win = (w = '') => { play('choose');
    if (B.k === 'mash') { D.want = 0.98; D.behind = false; P.body.setMode('brawl'); strike(B.end === 'elbow' ? 'L' : 'R', B.end === 'shove'); done(0.75); }
    else if (B.k === 'dir' && B.drive) { D.want = 0.6; P.body.setMode('block'); setHit(0.16, () => { play('crash', foe.pos.x, foe.pos.z); foe.body.hit(1); foe.body.setMode('dazed'); D.back = 0.45; jolt(1.4); }); done(0.95); }
    else if (B.k === 'dir') { P.body.setMode(B.d === 'down' ? 'duck' : 'brawl'); D.lean = B.d === 'left' ? -0.42 : B.d === 'right' ? 0.42 : 0; P.body.setMode(B.d === 'left' ? 'leanL' : B.d === 'right' ? 'leanR' : 'duck'); foe.body.setMode('brawl'); foe.body.punch(B.arm); play('swing'); if (B.counter) setHit(0.42, () => { D.lean = 0; P.body.setMode('brawl'); strike(B.arm === 'R' ? 'L' : 'R', false); }); done(B.counter ? 1.15 : 0.7); }
    else { D.hitAt = w; strike(R() < 0.5 ? 'L' : 'R', true); if (B.last) setHit(0.3, () => foe.body.setMode('kneel')); done(B.last ? 1.5 : 0.85); } };
  const miss = () => { if (B.k === 'mash') { hurtMe(200); return; } foe.body.setMode('brawl'); foe.body.punch(B.arm ?? 'R'); play('swing'); const last = B.last; if (last) D.i--; setHit(0.13, () => hurtMe(B.k === 'aim' ? 17 : 26)); done(0.9); };
  const target = (h) => { const p = foe.body.headPos(); p.y = Math.min(p.y, y + h); if (h < 1.3) p.lerp(V(foe.pos.x, y + h, foe.pos.z), 0.7); p.project(cam); return [clamp(p.x * 0.5 + 0.5, 0.1, 0.9), clamp(0.5 - p.y * 0.5, 0.16, 0.8)]; };
  D.spots = () => (B?.k === 'aim' ? B.spots.map(([n, h]) => [n, ...target(h)]) : []);
  D.tap = (w) => { if (!D.live) return; if (B.k === 'mash') D.grip += 0.09; else win(w); };
  D.info = () => ({ k: B?.k, d: B?.d, live: D.live, i: D.i, n: beats.length });
  D.update = (dt0, I) => {
    if ((D.freeze -= dt0) > 0) { if (D.freeze < 0.03) G.st.film.uHit.value = 0; I.take('use'); return; } G.st.film.uHit.value = 0;
    D.slow += ((D.live && B.k !== 'mash' ? 0.3 : 1) - D.slow) * damp(18, dt0); const dt = dt0 * D.slow; D.t += D.live ? dt0 : dt; for (const q of [...later]) if ((q.t -= dt) <= 0) { later.splice(later.indexOf(q), 1); q.f(); if (G.mode !== 'duel') return; }
    if (D.phase === 'next') next();
    if (D.phase === 'wind' && D.t > D.wind) { D.phase = 'live'; D.live = true; D.t = 0; play('tick'); I.hit = {}; }
    else if (D.phase === 'live') {
      const k = B.k; if (k === 'mash') { if (I.take('use') || I.take('fire') || I.take('jump')) { D.grip += 0.09; P.shake = 0.35; play('block'); } D.grip -= dt * (0.2 + 0.05 * G.hard); ui.qte({ k: KEY.use[I.touch ? 1 : 0], label: B.label, fill: clamp(D.grip), mash: true }); if (D.grip >= 1) win(); else if (D.grip <= 0) miss(); }
      else if (k === 'dir') { const T = 1.25 * easy, [mx, mz] = I.touch ? I.move() : [0, 0]; let got = null; for (const d of ['left', 'right', 'up', 'down']) if (I.take(d)) got = d; if (Math.hypot(mx, mz) > 0.6) got = Math.abs(mx) > Math.abs(mz) ? (mx > 0 ? 'right' : 'left') : mz > 0 ? 'up' : 'down'; ui.qte({ k: KEY[B.d][I.touch ? 1 : 0], label: B.drive ? 'Drive him back' : B.d === 'down' ? 'Duck' : 'Dodge', fill: 1 - D.t / T, d: B.d }); if (got === B.d) win(); else if (got || D.t > T) miss(); }
      else { const T = 2.6 * easy, S = D.spots(), A = D.aim; const [mx, mz] = I.move(); A.x = clamp(A.x + I.mx * 0.0011 + mx * dt0 * 0.75, -0.42, 0.42); A.y = clamp(A.y + I.my * 0.0018 - mz * dt0 * 0.9, -0.36, 0.32); const ax = 0.5 + A.x, ay = 0.5 + A.y; let on = null, bd = 0.085; for (const [n, sx, sy] of S) { const d = Math.hypot((sx - ax) * cam.aspect, sy - ay) / Math.max(1, cam.aspect * 0.7); if (d < bd) { bd = d; on = n; } } ui.qte({ aim: [ax, ay], spots: S, on, fill: 1 - D.t / T, k: I.touch ? 'Tap a target' : 'Click', tap: D.tap }); if (I.take('fire') || I.take('use')) { if (on) win(on); else { play('dry'); D.t += 0.35; } } else if (D.t > T) miss(); }
    } else if (D.phase === 'after' && D.t > D.wait) { if (D.i >= beats.length - 1) { over(); return; } next(); }
    if (G.mode !== 'duel' || G.duel !== D) return;
    D.gap += (D.want - D.gap) * damp(9, dt); D.back *= Math.exp(-2.4 * dt); dir += (D.lean - dir) * damp(13, dt); const me = V(x, y, z).addScaledVector(u, at(P)).addScaledVector(s, -dir * side), him = V(x, y, z).addScaledVector(u, at(foe) + D.back); if (D.behind) { him.copy(V(x, y, z).addScaledVector(u, -D.gap / 2 - 0.12)); me.copy(V(x, y, z).addScaledVector(u, D.gap / 2 - 0.12)); }
    P.pos.set(me.x, y, me.z); foe.pos.set(him.x, y, him.z); const a = Math.atan2(u.x, u.z); P.body.root.rotation.y = a; foe.body.root.rotation.y = D.behind ? a : a + Math.PI; for (const q of [P, foe]) { q.body.root.position.copy(q.pos); q.body.root.visible = true; q.body.update(dt); }
    shot.t += dt0; cam.position.copy(shot.from).addScaledVector(shot.to.clone().sub(shot.from).normalize(), Math.min(0.28, shot.t * 0.12)); P.shake *= Math.exp(-6 * dt0); const k = P.shake * 0.06; cam.position.add(V((R() - 0.5) * k, (R() - 0.5) * k, (R() - 0.5) * k)); cam.lookAt(shot.to); cam.rotateZ(shot.roll); G.st.faceLight(cam.position, (B?.cam === 'overHim' ? P : foe).body.headPos(), 1.15, 0.35); cam.fov = lerp(cam.fov, shot.fov * (cam.aspect < 1 ? 1.4 : 1) * (D.live ? 0.93 : 1), shot.t < 0.05 ? 1 : damp(6, dt0)); cam.updateProjectionMatrix();
  };
  const over = () => { G.st.faceOff(); ui.qte(null); ui.bars(false); G.duel = null; D.over = true; P.body.face.mood = foe.body.face.mood = null; foe.ghost = false; P.armed = P.body.armed = true; P.body.setMode('stand'); P.snap = true; P.camYaw = yaw; onWin(); };
  frame(beats[0].cam); return D;
}
