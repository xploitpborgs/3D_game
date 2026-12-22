// Fights told like a scene: the camera cuts, time slows, and you answer each move with one input.
// The beats are in fights.js; the blows are recordings of real people, and each lands on the exact spot it was meant for.
import * as THREE from 'three';
import { play, audio } from './audio.js';
import { ray } from './physics.js';
import { FIGHTS } from './fights.js';
import { FULL } from './talk.js';
import { clamp, damp, lerp, smooth } from '../../src/util.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), R = Math.random, calm = matchMedia('(prefers-reduced-motion: reduce)');
const KEY = { left: ['A', '◀'], right: ['D', '▶'], up: ['W', '▲'], down: ['S', '▼'], use: ['E', 'Tap'] };
/** Every blow: the recording, the moment it lands, how long before and after that to show, what hits, and from how far away (in legs). */
const BLOW = {
  jab: ['bag', 0.5, 0.17, 0.17, 'hand_l', 0.6], cross: ['bag', 1.13, 0.2, 0.22, 'hand_r', 0.62], gut: ['bag', 2.5, 0.17, 0.22, 'hand_r', 0.6],
  hook: ['punch1', 0.36, 0.34, 0.34, 'hand_r', 0.78], lead: ['punch2', 0.55, 0.42, 0.28, 'hand_l', 0.76],
  knee: ['knee', 0.42, 0.26, 0.12, 'knee', 0.68], kick: ['kick', 0.45, 0.38, 0.36, 'foot_r', 1.2], stomp: ['stomp', 0.43, 0.3, 0.22, 'foot_r', 0.72],
};
const WITH = { jaw: 'hook', head: 'lead', ribs: 'gut', throat: 'jab', knee: 'stomp' };

/** at: middle of the fight. yaw: the way Rusk faces. side: which side the camera may stand on (1 or -1). */
export function startFight(G, foe, name, { x, z, yaw, side = 1, lost = 'He was stronger.' }, onWin) {
  const P = G.player, cam = G.st.camera, ui = G.ui, beats = FIGHTS[name], u = V(Math.sin(yaw), 0, Math.cos(yaw)), s = V(u.z * side, 0, -u.x * side), y = P.pos.y, easy = 1 / Math.sqrt(G.hard);
  const D = (G.duel = { me: 100, foe, i: -1, phase: 'next', t: 0, wait: 0, gap: 1.25, want: 1.05, back: 0, myBack: 0, lean: 0, slow: 1, freeze: 0, grip: 0, aim: { x: 0, y: 0 }, live: false });
  let B = null, dir = 0, blows = [], later = [], shot = null, punchIn = 0, sayT = 0; const mid = V(x, y, z);
  foe.ghost = true; foe.body.detail(0); P.armed = P.crouched = false; ui.hint('', 0); ui.bars(true); play('alert');
  for (const b of [P.body, foe.body]) { b.speed = 0; b.aiming = b.armed = false; b.setMode('guard'); b.ik = {}; } P.body.face.mood = 'angry'; foe.body.face.mood = 'rage';
  const soon = (t, f) => later.push({ t, f }), towards = (q) => (q === foe ? -1 : 1); // which way along u someone faces

  // ---------------------------------------------------------------- where a blow lands, and what it does
  const spotOn = (q, spot) => { const f = u.clone().multiplyScalar(towards(q)), h = q.body.headPos(), k = q.body.S; if (spot === 'ribs' || spot === 'chest' || spot === 'knee') return q.body.b[spot === 'knee' ? 'calf_l' : spot === 'ribs' ? 'spine_02' : 'spine_03'].getWorldPosition(V()).addScaledVector(f, spot === 'knee' ? 0.07 : 0.15).add(V(0, spot === 'chest' ? 0.08 : 0.02, 0)); return h.addScaledVector(f, spot === 'throat' ? 0.06 : 0.1).add(V(0, (spot === 'throat' ? -0.19 : spot === 'jaw' ? -0.07 : -0.01) * k, 0)); };
  const jolt = (k) => { P.shake = k; D.freeze = 0.05 + 0.05 * Math.min(1, k); punchIn = k; if (!calm.matches) G.st.film.uHit.value = Math.min(1, k); };
  /** How a body takes it: light, head, gut, fly (thrown back) or down (to his knees). */
  function react(q, how, arm = 'R') {
    const b = q.body, w = arm === 'L' ? 1 : -1, back = (n) => { if (q === foe) D.back = Math.max(D.back, n); else D.myBack = Math.max(D.myBack, n); }; b.flinch = 0.8; b.ik = {}; b.setMode('guard');
    if (how === 'gut') { b.once('die3', { from: 0.06, to: 0.78, rate: 1.7, in: 0.07, out: 0.38 }); b.snap.set(0.35, 0, 0); back(0.16); }
    else if (how === 'light') { b.once('hit', { rate: 1.15, out: 0.2, head: 0.4 }); b.snap.set(-0.32, 0.55 * w, 0.12 * w); back(0.1); }
    else if (how === 'down') { b.once('die1', { from: 0.05, to: 0.8, rate: 1.25, in: 0.05, out: 0.3 }); b.snap.set(-0.55, 0.75 * w, 0.2 * w); back(0.5); D.stay = true; soon(0.55, () => b.once('die2', { from: 1.95, to: 2.68, rate: 1.05, in: 0.25, hold: true, stay: true })); }
    else { b.once('die1', { from: 0.05, to: how === 'fly' ? 1.5 : 1.05, rate: 1.3, in: 0.05, out: 0.4 }); b.snap.set(-0.5, 0.8 * w, 0.2 * w); back(how === 'fly' ? 0.95 : 0.34); }
  }
  /** Somebody hits, or tries to. land() runs at the moment it arrives. */
  function blow(who, move, spot, land, rate = 1.1) {
    const [clip, at, pre, post, limb, reach] = BLOW[move], q = who === P ? foe : P, b = { who, q, limb, spot, land, t: pre / rate, after: 0 };
    who.body.setMode('guard'); who.body.once(clip, { from: at - pre, to: at + post, rate, in: 0.07, out: 0.2, head: clip === 'bag' ? 0.5 : 0.8 }); play('swing');
    D.want = reach * who.body.mo.leg + (limb === 'knee' ? 0.26 : spot === 'ribs' || spot === 'chest' ? 0.24 : 0.27); blows.push(b); return b;
  }
  function moveBlows(dt) {
    for (const b of [...blows]) {
      b.t -= dt; const ik = b.who.body.ik;
      if (b.t > 0 || b.missed) { b.p = b.miss ?? spotOn(b.q, b.spot); if (b.t < -0.16) { delete ik[b.limb]; blows.splice(blows.indexOf(b), 1); } }
      if (b.t <= 0 && !b.done) { b.done = true; b.land(b); if (G.mode !== 'duel') return; }
      if (b.done && !b.missed && b.t < -0.2) { delete ik[b.limb]; blows.splice(blows.indexOf(b), 1); continue; }
      if (b.limb !== 'knee' && blows.includes(b)) ik[b.limb] = { p: b.p, w: b.t > 0 ? smooth(0.13, 0.01, b.t) : smooth(-0.2, -0.05, b.t) };
    }
  }
  const strike = (move, spot, hard, then) => blow(P, move, spot, (b) => { const arm = b.limb.endsWith('_l') ? 'L' : 'R'; play('punch'); if (hard || move === 'knee' || move === 'gut') play('thud'); G.fx.impact(b.p, false); react(foe, hard === 'down' ? 'down' : move === 'kick' ? 'fly' : ['gut', 'knee', 'stomp'].includes(move) ? 'gut' : hard ? 'head' : 'light', arm); if (move === 'knee') D.back = 0.45; jolt(move === 'kick' ? 1.5 : hard ? 1.1 : 0.55); then?.(); });
  const hurtMe = (n, arm = 'R') => { D.me -= n; react(P, n > 20 ? 'head' : 'light', arm); play('punch'); play('hurt'); jolt(1); if (D.me <= 0) { ui.qte(null); ui.bars(false); hush(); G.st.faceOff(); P.body.ik = {}; P.body.setMode('stand'); P.body.die(true); G.die(lost); } };

  // ---------------------------------------------------------------- the camera: distance along, sideways, height; the same for what it looks at; width of view
  const SHOTS = { front: [1.2, 1.25, 1.72, -0.1, 0, 1.46, 40], side: [-0.25, 2.35, 1.42, 0, 0, 1.2, 44], wide: [-0.5, 2.9, 1.3, 0.15, 0, 1.08, 46], low: [-1.0, 1.75, 0.62, 0.15, 0, 1.3, 50], overMe: [-1.25, 2.0, 1.62, 0.22, 0, 1.3, 42], overHim: [1.35, 1.6, 1.62, -0.05, 0, 1.36, 42] };
  const frame = (n) => { const [a, b, h, c, d, e, fov] = SHOTS[n], off = V().addScaledVector(u, a).addScaledVector(s, b).setY(h), o = V(mid.x, y + 1.35, mid.z), e1 = V(off.x, h - 1.35, off.z), l = e1.length(); e1.normalize(); const free = ray(o.x, o.y, o.z, e1.x, e1.y, e1.z, l + 0.3) - 0.2, k = clamp(free / l, 0.35, 1); off.x *= k; off.z *= k; shot = { off, to: V().addScaledVector(u, c).addScaledVector(s, d).setY(e), fov: fov / Math.sqrt(k), t: 0, roll: n === 'low' ? 0.07 * side : 0.02 * (R() - 0.5), turn: (R() < 0.5 ? -1 : 1) * 0.05 }; };
  const hush = () => { sayT = 0; ui.el.talk.hidden = true; };
  const speak = ([who, text]) => { const b = who === 'RUSK' ? P.body : foe.body, dur = Math.max(1.4, text.length * 0.055 + 0.7); ui.line(FULL[who] ?? who, text); sayT = dur; b.say(text, dur - 0.4); audio.say(who, text, (sec) => { if (sec) { sayT = sec + 0.4; b.say(text, sec); } }); };

  // ---------------------------------------------------------------- one beat after another
  function next() {
    later = []; B = beats[++D.i]; D.t = 0; D.live = D.dodged = false; D.lean = 0; D.want = 1.05; D.phase = 'wind'; D.behind = !!B.behind; D.n = 0; D.queued = false; P.body.ik = {}; foe.body.ik = {}; blows = []; ui.qte(null); frame(B.cam); if (B.say) speak(B.say);
    P.body.setMode('guard'); foe.body.setMode('guard');
    if (B.k === 'mash') { if (B.behind) { P.body.setMode('choked'); foe.body.setMode('choke'); } D.want = B.behind ? 0.4 : 0.56; D.grip = 0.4; D.wind = 0.45; }
    else if (B.k === 'dir') { D.wind = 9; soon(B.say ? 0.45 : 0.15, () => { D.his = blow(foe, B.move, 'head', (b) => { if (!D.dodged) hurtMe(26, b.limb.endsWith('_l') ? 'L' : 'R'); }, 0.95); }); }
    else if (B.k === 'aim') { foe.body.setMode('dazed'); D.wind = 0.4; D.aim = { x: (R() < 0.5 ? -1 : 1) * 0.16, y: 0.1 }; }
    else D.wind = B.k === 'kick' ? 0.35 : 0.25;
  }
  const done = (wait) => { D.phase = 'after'; D.t = 0; D.live = false; D.wait = wait; ui.qte(null); };
  const lands = () => { D.live = false; ui.qte(null); };
  function win(w = '') {
    if (B.k === 'combo') { // each press throws the next blow
      const last = D.n === B.hits.length - 1, m = B.hits[D.n++]; lands(); D.phase = 'blow'; strike(m, 'jaw', last, () => { if (last) done(0.8); else { D.phase = 'live'; D.live = true; D.t = 0; } }); return; }
    play('choose');
    if (B.k === 'mash') {
      if (B.behind) { const n = P.body.b.neck_01.getWorldPosition(V()), r = V(-u.z, 0, u.x), at = (a, h, o) => ({ p: n.clone().addScaledVector(r, a).addScaledVector(u, o).add(V(0, h, 0)), w: 1, open: true }); P.body.ik = { hand_r: at(0.17, -0.36, 0.1), hand_l: at(0.05, -0.28, 0.24) }; foe.body.ik = {}; P.body.snap.set(0.12, -0.45, 0); // the elbow goes back into his ribs
        react(foe, 'gut'); D.back = 0.75; play('punch'); play('thud'); jolt(0.9); done(1.35); soon(0.42, () => { D.behind = false; D.gap = 0.95; D.back = D.fb = 0; P.body.ik = {}; frame('side'); foe.body.shots = []; foe.body.setMode('dazed'); P.body.setMode('guard'); strike('hook', 'jaw', true); }); }
      else { P.body.ik = { hand_l: P.body.ik.hand_l }; foe.body.ik = {}; frame('side'); strike(B.end, 'ribs', true); done(1.15); } }
    else if (B.k === 'kick') { strike('kick', 'chest', true); done(1.5); }
    else if (B.k === 'dir') { // the fist goes where your head was
      D.dodged = true; const b = D.his; b.miss = b.p.clone().addScaledVector(u, -0.12); b.missed = true; D.lean = B.d === 'left' ? -0.3 : B.d === 'right' ? 0.3 : 0; P.body.shots = []; P.body.setMode(B.d === 'left' ? 'leanL' : B.d === 'right' ? 'leanR' : 'duck'); D.ease = 0.4; done(B.back ? 1.35 : 0.72);
      soon(0.4, () => { D.lean = 0; P.body.setMode('guard'); if (B.back) { frame(B.back === 'gut' ? 'low' : 'side'); strike(B.back, B.back === 'gut' ? 'ribs' : 'jaw', B.back !== 'gut'); } }); }
    else { D.hitAt = w; if (B.last) frame('side'); strike(WITH[w] ?? 'cross', w, B.last ? 'down' : true); done(B.last ? 2.1 : 1.1); }
  }
  function miss() {
    if (B.k === 'mash') { hurtMe(200); return; } if (B.k === 'dir') { lands(); done(1.1); return; } // it is already on its way
    if (B.last) D.i--; foe.body.setMode('guard'); blow(foe, 'cross', 'jaw', () => hurtMe(B.k === 'aim' ? 17 : 14)); done(1.0);
  }

  // ---------------------------------------------------------------- aiming, and what the checks may ask
  const target = (h) => { const p = foe.body.headPos(); p.y = Math.min(p.y, y + h); if (h < 1.3) p.lerp(V(foe.pos.x, y + h, foe.pos.z), 0.7); p.project(cam); return [clamp(p.x * 0.5 + 0.5, 0.1, 0.9), clamp(0.5 - p.y * 0.5, 0.16, 0.8)]; };
  D.spots = () => (B?.k === 'aim' ? B.spots.map(([n, h]) => [n, ...target(h)]) : []);
  D.tap = (w) => { if (!D.live) { D.queued = B?.k === 'combo'; return; } if (B.k === 'mash') D.grip += 0.09; else win(w); };
  D.info = () => ({ k: { combo: 'mash', kick: 'dir' }[B?.k] ?? B?.k, d: B?.k === 'kick' ? 'up' : B?.d, live: D.live, i: D.i, n: beats.length });
  function ask(dt0, dt, I) { // what is on the screen while it is your turn
    const key = (d) => KEY[d][I.touch ? 1 : 0], pressed = () => I.take('use') || I.take('fire') || I.take('jump');
    if (B.k === 'mash') { if (pressed()) { D.grip += 0.09; P.shake = 0.35; play('block'); } D.grip -= dt * (0.2 + 0.05 * G.hard); ui.qte({ k: key('use'), label: B.label, fill: clamp(D.grip), mash: true }); if (D.grip >= 1) win(); else if (D.grip <= 0) miss(); }
    else if (B.k === 'combo') { const T = 1.1 * easy; ui.qte({ k: key('use'), label: D.n ? 'Again' : 'Hit him', fill: 1 - D.t / T, mash: true }); if (pressed() || D.queued) { D.queued = false; win(); } else if (D.t > T) miss(); }
    else if (B.k === 'dir' || B.k === 'kick') { const d = B.d ?? 'up', T = 1.15 * easy, [mx, mz] = I.touch ? I.move() : [0, 0]; let got = null; for (const q of ['left', 'right', 'up', 'down']) if (I.take(q)) got = q; if (Math.hypot(mx, mz) > 0.6) got = Math.abs(mx) > Math.abs(mz) ? (mx > 0 ? 'right' : 'left') : mz > 0 ? 'up' : 'down'; ui.qte({ k: key(d), label: B.k === 'kick' ? 'Kick' : d === 'down' ? 'Duck' : 'Dodge', fill: 1 - D.t / T, d }); if (got === d) win(); else if (got || D.t > T) miss(); }
    else { const T = 2.4 * easy, S = D.spots(), A = D.aim, [mx, mz] = I.move(); A.x = clamp(A.x + I.mx * 0.0011 + mx * dt0 * 0.75, -0.42, 0.42); A.y = clamp(A.y + I.my * 0.0018 - mz * dt0 * 0.9, -0.36, 0.32); const ax = 0.5 + A.x, ay = 0.5 + A.y; let on = null, bd = 0.085; for (const [n, sx, sy] of S) { const d = Math.hypot((sx - ax) * cam.aspect, sy - ay) / Math.max(1, cam.aspect * 0.7); if (d < bd) { bd = d; on = n; } } ui.qte({ aim: [ax, ay], spots: S, on, fill: 1 - D.t / T, k: I.touch ? 'Tap a target' : 'Click', tap: D.tap }); if (I.take('fire') || I.take('use')) { if (on) win(on); else { play('dry'); D.t += 0.35; } } else if (D.t > T) miss(); }
  }
  function grapple() { // hands that really hold on
    const b = P.body, f = foe.body, n = b.b.neck_01.getWorldPosition(V()), pull = Math.sin(D.t * 11) * 0.012, T = D.t * 2.6 + D.i; b.snap.x += (R() - 0.5) * 0.09; f.snap.y += (R() - 0.5) * 0.07; b.snap.z = Math.sin(T) * 0.16; f.snap.z = Math.sin(T + 0.5) * 0.16; b.snap.y = Math.sin(T * 0.7) * 0.2;
    if (B.behind) { f.ik = { hand_r: { p: n.clone().addScaledVector(u, 0.1).addScaledVector(V(u.z, 0, -u.x), 0.12).add(V(0, -0.03 + pull, 0)), w: 1, open: true } }; const e = f.b.hand_r.getWorldPosition(V()); b.ik = { hand_l: { p: e.clone().add(V(0, -0.04, 0)).addScaledVector(u, 0.05), w: 0.95, open: true }, hand_r: { p: e.clone().lerp(f.b.lowerarm_r.getWorldPosition(V()), 0.55), w: 0.95, open: true } }; return; }
    const w = smooth(0, 0.3, D.phase === 'wind' ? D.t : 1), r = V(-u.z, 0, u.x), at = (q, side_, up, out) => q.b.neck_01.getWorldPosition(V()).addScaledVector(r, side_).addScaledVector(u, out).add(V(0, up + pull, 0));
    f.ik = { hand_l: { p: at(b, -0.1, -0.13, 0.12), w, open: true }, hand_r: { p: at(b, 0.1, -0.13, 0.12), w, open: true } }; b.ik = { hand_l: { p: at(f, 0.17, -0.1, -0.05), w, open: true }, hand_r: { p: f.b.hand_l.getWorldPosition(V()).lerp(f.b.lowerarm_l.getWorldPosition(V()), 0.4), w, open: true } };
  }

  D.update = (dt0, I) => {
    if ((D.freeze -= dt0) > 0) { if (D.freeze < 0.03) G.st.film.uHit.value = 0; if (I.take('use') && B?.k === 'combo') D.queued = true; return; } G.st.film.uHit.value = 0; if (sayT > 0 && (sayT -= dt0) <= 0) ui.el.talk.hidden = true;
    // while you decide, his fist keeps coming, slowly
    const his = B?.k === 'dir' && D.his, slow = D.live ? (his ? 0.12 / (1.15 * easy) : ['mash', 'combo'].includes(B.k) ? 1 : 0.35) : (D.ease -= dt0) > 0 ? 0.5 : 1; D.slow = his && D.live ? slow : D.slow + (slow - D.slow) * damp(18, dt0); const dt = dt0 * D.slow; D.t += D.live ? dt0 : dt;
    for (const q of [...later]) if ((q.t -= dt) <= 0) { later.splice(later.indexOf(q), 1); q.f(); if (G.mode !== 'duel') return; }
    if (D.phase === 'next') next();
    if (D.phase === 'wind' && (D.t > D.wind || (his && blows.includes(his) && his.t < 0.15))) { D.phase = 'live'; D.live = true; D.t = 0; play('tick'); I.hit = {}; }
    else if (D.phase === 'live') ask(dt0, dt, I);
    else if (D.phase === 'blow') { if (I.take('use') || I.take('fire') || I.take('jump')) D.queued = true; }
    else if (D.phase === 'after' && D.t > D.wait) { if (D.i >= beats.length - 1) { over(); return; } next(); }
    if (B?.k === 'mash' && ['wind', 'live'].includes(D.phase)) grapple(); moveBlows(dt); if (G.mode !== 'duel' || G.duel !== D) return;
    // where they stand
    D.gap += (D.want - D.gap) * damp(9, dt); if (!D.stay) D.back *= Math.exp(-1.9 * dt); D.myBack *= Math.exp(-2.6 * dt); D.fb = (D.fb ?? 0) + (D.back - (D.fb ?? 0)) * damp(14, dt); D.pb = (D.pb ?? 0) + (D.myBack - (D.pb ?? 0)) * damp(14, dt); dir += (D.lean - dir) * damp(16, dt);
    const sway = B?.k === 'mash' && D.live ? (0.5 - D.grip) * 0.22 : 0, rock = B?.k === 'mash' && ['wind', 'live'].includes(D.phase) ? Math.min(1, D.t * 2) : 0; D.rock = (D.rock ?? 0) + (rock - (D.rock ?? 0)) * damp(6, dt); const c = V(x, y, z).addScaledVector(u, -sway + Math.sin(G.time * 3.1) * 0.06 * D.rock).addScaledVector(s, Math.sin(G.time * 2.3) * 0.07 * D.rock), me = c.clone().addScaledVector(u, D.behind ? D.gap / 2 - 0.08 : -D.gap / 2 - D.pb).addScaledVector(s, -dir * side), him = c.clone().addScaledVector(u, D.behind ? -D.gap / 2 - 0.08 - (D.fb ?? 0) : D.gap / 2 + D.fb), a = Math.atan2(u.x, u.z);
    P.pos.set(me.x, y, me.z); foe.pos.set(him.x, y, him.z); P.body.root.rotation.y = a; foe.body.root.rotation.y = D.behind ? a : a + Math.PI; for (const q of [P, foe]) { q.body.root.position.copy(q.pos); q.body.root.visible = true; q.body.update(dt); }
    // the camera keeps both of them in the picture, held by hand
    shot.t += dt0; mid.lerp(P.pos.clone().lerp(foe.pos, 0.5), damp(5, dt0)); punchIn *= Math.exp(-7 * dt0); P.shake *= Math.exp(-6 * dt0); const T = G.time + shot.t, hand = calm.matches ? 0 : 0.012, off = shot.off.clone().applyAxisAngle(V(0, 1, 0), shot.turn * Math.min(2, shot.t)).multiplyScalar(1 - Math.min(0.1, shot.t * 0.05)), k = P.shake * 0.05; off.y = shot.off.y;
    cam.position.set(mid.x + off.x + Math.sin(T * 1.7) * hand, y + off.y + Math.sin(T * 2.3) * hand, mid.z + off.z + Math.cos(T * 1.3) * hand).add(V((R() - 0.5) * k, (R() - 0.5) * k, (R() - 0.5) * k)); cam.lookAt(mid.x + shot.to.x, y + shot.to.y, mid.z + shot.to.z); cam.rotateZ(shot.roll);
    G.st.faceLight(cam.position, (B?.cam === 'overHim' ? P : foe).body.headPos(), 1.15, 0.35); cam.fov = lerp(cam.fov, (shot.fov - punchIn * 4) * (cam.aspect < 1 ? 1.4 : 1) * (D.live ? 0.94 : 1), shot.t < 0.05 ? 1 : damp(9, dt0)); cam.updateProjectionMatrix();
  };
  const over = () => { hush(); G.st.faceOff(); ui.qte(null); ui.bars(false); G.duel = null; D.over = true; P.body.face.mood = foe.body.face.mood = null; foe.ghost = false; P.armed = P.body.armed = true; for (const b of [P.body, foe.body]) { b.ik = {}; for (const q of b.shots) { q.hold = false; q.to = q.t; q.fo = 0.35; } } P.body.setMode('stand'); foe.body.setMode('kneel'); P.snap = true; P.camYaw = yaw; onWin(); };
  frame(beats[0].cam); return D;
}
