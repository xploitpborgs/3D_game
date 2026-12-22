// The fistfight. Break the choke, read the swing, block or slip it, answer.
import * as THREE from 'three';
import { play } from './audio.js';
import { clamp, damp } from '../../src/util.js';
import { turn } from './ai.js';

const R = Math.random;
export function startDuel(G, foe, onWin) {
  const P = G.player, touch = () => G.input.touch, key = (k, t) => `<kbd>${t && touch() ? t : k}</kbd>`; const D = { me: 100, him: 100, phase: 'choke', t: 0, grip: 0.45, side: 1, stun: 0, lock: 0, block: false, combo: 0, slow: 1 }; G.duel = D; foe.ghost = true; foe.body.detail(0);
  const cx = G.P.duel.x, cz = G.P.duel.z, gap = 0.98; P.pos.x = cx - 0.24; P.pos.z = cz; foe.pos.set(cx - 0.64, P.pos.y, cz); P.body.root.rotation.y = foe.body.root.rotation.y = Math.PI / 2; P.body.aiming = false; P.armed = P.body.armed = false; P.crouched = false; P.body.setMode('choked'); foe.body.setMode('choke'); play('alert');
  const cam = G.st.camera, at = new THREE.Vector3(), look = new THREE.Vector3(); let snap = true;
  const hitMe = (n) => { D.me -= n; P.body.hit(R() < 0.5 ? 1 : -1); P.shake = 0.9; P.hurtT = 0; play('punch'); play('hurt'); D.lock = 0.35; D.combo = 0; if (D.me <= 0) { P.body.setMode('stand'); P.body.die(true); G.die('Zalmay was stronger.'); } };
  const hitHim = (n, arm) => { D.him -= n; foe.body.hit(arm === 'L' ? -1 : 1); play('punch'); P.shake = 0.35; G.fx.dust(foe.pos.x, foe.pos.y + 1.4, foe.pos.z, 0.4); if (D.him <= 0) { D.phase = 'won'; D.t = 0; foe.body.setMode('dazed'); play('thud'); G.ui.duel(null); } };
  D.update = (dt0, I) => {
    D.slow += ((D.phase === 'swing' && D.t < 0.16 ? 0.4 : 1) - D.slow) * damp(20, dt0); const dt = dt0 * D.slow; D.t += dt; D.lock -= dt; let cue = ''; const fx = foe.pos.x - P.pos.x, fz = foe.pos.z - P.pos.z;
    if (D.phase === 'choke') {
      if (I.take('use') || I.take('fire')) { D.grip += 0.085; P.shake = 0.4; play('block'); } D.grip -= dt * 0.24; D.me -= dt * 4; cue = `${key('E', 'Use')}Break his grip`; G.ui.clock(clamp(D.grip)); P.body.setMode('choked');
      if (D.grip <= 0) { hitMe(200); return; } if (D.grip >= 1) { G.ui.clock(null); D.phase = 'open'; D.t = -0.9; hitHim(8, 'L'); P.pos.x = cx - gap / 2 - 0.1; foe.pos.x = cx + gap / 2 + 0.1; foe.body.root.rotation.y = -Math.PI / 2; P.body.setMode('brawl'); foe.body.setMode('dazed'); snap = true; G.checkHint('duel', `${key('Click', 'Fire')}Punch&ensp; ${key('Right mouse', 'Aim')}Hold to block&ensp; ${key('Space', 'Dodge')}Slip the big ones`, 9); }
    } else {
      turn(P.body, Math.atan2(fx, fz), 14, dt); turn(foe.body, Math.atan2(-fx, -fz), 14, dt); const d = Math.hypot(fx, fz); const [mx, mz] = I.move(); const k = (gap - d) * damp(6, dt); foe.pos.x += fx / d * k; foe.pos.z += fz / d * k; P.pos.x += clamp(mz * 0.7 * dt, -0.02, 0.02); P.pos.z = clamp(P.pos.z + mx * 0.9 * dt, 75.4, 80.6); foe.pos.z = clamp(foe.pos.z, 75.4, 80.6); P.pos.x = clamp(P.pos.x, 86.2, 90); foe.pos.x = clamp(foe.pos.x, 86.6, 91);
      D.block = !!I.held.aim && D.lock <= 0; D.dodge = (D.dodge ?? 0) - dt; P.body.setMode(D.block ? 'block' : D.dodge > 0 ? 'dazed' : 'brawl');
      if (I.take('jump') && D.lock <= 0 && D.dodge < -0.25) { D.dodge = 0.38; play('swing'); }
      if ((I.take('fire') || I.take('melee')) && D.lock <= 0 && !D.block && D.dodge <= 0 && D.phase !== 'won') { D.lock = 0.36; D.arm = D.arm === 'L' ? 'R' : 'L'; P.body.punch(D.arm); play('swing'); D.land = 0.1; }
      if (D.land > 0 && (D.land -= dt) <= 0) { const open = D.phase === 'open' || D.phase === 'stagger'; if (open) { D.combo++; hitHim(D.phase === 'stagger' ? 11 : 7, D.arm); if (D.phase === 'open' && D.combo > 2) { D.phase = 'wait'; D.t = 0; D.wait = 0.25; } } else if (R() < 0.3 && D.phase !== 'swing') hitHim(4, D.arm); else { play('block'); foe.body.hit(1); } }
      if (D.phase === 'open' && D.t > 0.8) { D.phase = 'wait'; D.t = 0; D.wait = 0.4 + R() * 0.6; }
      if (D.phase === 'stagger') { foe.body.setMode('dazed'); if (D.t > 1.35) { D.phase = 'wait'; D.t = 0; D.wait = 0.35 + R() * 0.5; D.combo = 0; } cue = 'Now!'; }
      if (D.phase === 'wait') { foe.body.setMode('block'); if (D.t > D.wait) { D.big = R() < 0.4; D.phase = 'wind'; D.t = 0; D.wind = D.big ? 0.95 : 0.55; D.left = D.big ? 1 : 1 + Math.floor(R() * 2.2); } }
      if (D.phase === 'wind') { foe.body.setMode(D.big ? 'windup' : 'brawl'); cue = D.big ? `${key('Space', 'Dodge')}Slip it` : D.t > 0.12 ? `${key('Right mouse', 'Aim')}Block` : ''; if (D.t > D.wind) { D.phase = 'swing'; D.t = 0; foe.body.setMode('brawl'); foe.body.punch(D.big ? 'R' : D.left % 2 ? 'L' : 'R'); play('swing'); D.done = false; } }
      if (D.phase === 'swing') { if (!D.done && D.t > 0.11) { D.done = true; if (D.dodge > 0) { D.phase = 'stagger'; D.t = 0; } else if (D.block) { play('block'); P.shake = 0.3; P.body.hit(1); if (D.big) hitMe(9); else D.me -= 1.5; } else hitMe(D.big ? 26 : 13); } if (D.phase === 'swing' && D.t > 0.34) { if (--D.left > 0) { D.phase = 'wind'; D.t = 0; D.wind = 0.34; } else { D.phase = 'open'; D.t = 0; D.combo = 0; foe.body.setMode(D.block ? 'dazed' : 'brawl'); } } }
      if (D.phase === 'won') { foe.body.setMode('kneel'); P.body.setMode('stand'); if (D.t > 1.6) { G.duel = null; foe.ghost = false; P.armed = P.body.armed = true; D.over = true; onWin(); return; } }
    }
    for (const q of [P, foe]) { q.body.root.position.copy(q.pos); q.body.update(dt); } if (D.phase !== 'won') G.ui.duel(D.me / 100, D.him / 100, cue);
    const mxx = (P.pos.x + foe.pos.x) / 2, mzz = (P.pos.z + foe.pos.z) / 2, y = P.pos.y; look.set(mxx + 0.1, y + 1.28, mzz); at.set(mxx - 0.55 + Math.sin(G.time * 0.4) * 0.25, y + 1.55, Math.max(74.6, mzz - 2.05)); if (snap) { cam.position.copy(at); snap = false; } else cam.position.lerp(at, damp(4, dt0)); const s = P.shake * 0.05; P.shake *= Math.exp(-6 * dt0); cam.position.x += (R() - 0.5) * s; cam.position.y += (R() - 0.5) * s; cam.lookAt(look); cam.fov = 50 * (cam.aspect < 1 ? 1.35 : 1); cam.updateProjectionMatrix();
  };
  return D;
}
