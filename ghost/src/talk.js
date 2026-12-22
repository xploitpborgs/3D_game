// Runs the ink script: lines, choices, timers, and the camera during a conversation.
import * as THREE from 'three';
import { Story } from 'inkjs';
import json from './story.ink';
import { ray } from './physics.js';
import { play } from './audio.js';
import { damp } from '../../src/util.js';
import { turn } from './ai.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const FULL = { RUSK: 'Rusk', AMBUSHER: 'The gunman', ORTEGA: 'Corporal Ortega', YUSUF: 'Yusuf', RAHIM: 'Captain Rahim', FARZANA: 'Farzana', VOSS: 'Dale Voss', KAMRANI: 'Kamrani', NADIA: 'Nadia Karim', QASEM: 'Haji Qasem', ZALMAY: 'Zalmay', MIRWAIS: 'Mirwais', WHITAKER: 'Colonel Whitaker, on the radio', RADIO: 'Radio', GUARD: 'Guard', 'GATE GUARD': 'Gate guard' };
export function makeTalk(G) {
  const T = { on: false, story: new Story(json) }, ui = G.ui, cam = G.st.camera; let q = null, t = 0, choices = null, left = 0, total = 0, shown = 0, shot = null, done = null, timerNext = 0;
  T.vars = T.story.variablesState; T.reset = () => { T.story.ResetState(); T.vars = T.story.variablesState; };
  T.save = () => T.story.state.ToJson(); T.load = (s) => { T.story.state.LoadJson(s); T.vars = T.story.variablesState; };
  T.start = (knot, partner, after) => { T.on = true; G.player.body.face.mood = null; if (partner?.body) partner.body.face.mood = null; T.partner = partner; done = after; T.story.ChoosePathString(knot); G.mode = 'talk'; G.input.release(); ui.bars(true); ui.prompt(''); ui.cross(false, 9); G.player.body.aiming = false; G.player.body.crouchT = 0; G.player.crouched = false; G.player.body.speed = 0; choices = null; shot = null; timerNext = 0; T.next(true); };
  const tags = (list) => { for (const g of list ?? []) { const [k, ...r] = g.split(':'), v = r.join(':').trim(); if (k === 'do') G.act(v); else if (k === 'note') ui.note(v); else if (k === 'clue') G.clue(v); else if (k === 'timer') timerNext = +v; else if (k === 'mood') T.mood = v; else if (k === 'react') T.react = v; } };
  T.next = (first) => {
    if (T.hold) return; const s = T.story;
    while (s.canContinue) { const raw = s.Continue().trim(), tg = s.currentTags; if (!raw) { tags(tg); if (T.hold) { ui.line(null, ''); return; } continue; } const m = raw.match(/^([A-Z][A-Z ]+): (.*)$/s); q = { who: m ? m[1] : null, text: m ? m[2] : raw }; T.mood = T.react = null; tags(tg); if (!T.on) return; ui.line(q.who && (FULL[q.who] ?? q.who), q.text); t = 0; shown = Math.max(1.5, q.text.length * 0.052 + 0.9); const a = G.actor(q.who); if (a) { a.say(q.text, shown - 0.5, T.mood); const o = q.who === 'RUSK' ? T.partner?.body : G.player.body; if (o && o !== a && T.react) o.face.mood = T.react; } if (q.who === 'WHITAKER' || q.who === 'RADIO') play('radio'); frame(q.who, first); first = false; return; }
    const cs = s.currentChoices; if (cs.length) { const silent = cs.findIndex((c) => c.tags?.includes('silent')), vis = cs.map((c, i) => i).filter((i) => i !== silent); if (silent >= 0) vis.push(silent); T.silent = silent; choices = vis; total = left = timerNext; timerNext = 0; ui.picks(vis.map((i) => (i === silent && /^(Say nothing|Hesitate)/.test(cs[i].text) ? '…' : cs[i].text)), (i) => T.pick(i)); G.input.free(); return; }
    T.end();
  };
  T.pick = (i) => { if (!choices || choices[i] === undefined) return; const c = choices[i]; take(c); };
  const take = (c) => { choices = null; ui.timer(null); ui.picks([]); play('choose'); T.story.ChooseChoiceIndex(c); T.next(); };
  T.skip = () => { if (T.on && !choices && t > 0.25 && !T.hold) { const a = G.actor(q?.who); if (a) a.speaking = 0; T.next(); } };
  T.end = () => { T.on = false; shot = null; G.st.faceOff(); ui.talkOff(); ui.bars(false); G.player.snap = true; G.player.body.face.mood = null; if (G.mode === 'talk') { G.mode = 'play'; G.relock(); } const f = done; done = null; f?.(); };
  T.abort = () => { T.on = false; G.st.faceOff(); T.hold = false; choices = null; shot = null; done = null; ui.talkOff(); ui.bars(false); };
  function frame(who, cut) { // over the listener's shoulder, towards whoever is talking
    for (const q of [G.player, T.partner, G.actorNpc(who)]) if (q?.body && !q.gone) { q.body.root.position.copy(q.pos); if (q !== G.player && !q.hidden) { q.body.root.visible = true; q.body.detail(0); } q.body.root.updateMatrixWorld(true); }
    const P = G.player, partner = T.partner && !T.partner.gone ? T.partner : null, sp = who === 'RUSK' ? P : G.actorNpc(who) ?? partner; const same = shot && shot.who === (who ?? 'nar'); if (same && !cut && partner && (shot.n = (shot.n ?? 0) + 1) < 2) return; if (same && !cut && !partner) return; if (!partner) { const dir = V(0, 0, -1).applyQuaternion(cam.quaternion); if (!shot) shot = { who: who ?? 'nar', from: cam.position.clone(), to: cam.position.clone().addScaledVector(dir, 3), fov: cam.fov, t: 0, drift: 0, side: V(1, 0, 0), push: dir }; return; }
    let a = sp ?? P, b = a === P ? partner : P; if (!who || !b) { a = partner ?? P; b = P; }
    const ha = a.body.headPos(), hb = b && b !== a ? b.body.headPos() : ha.clone().add(V(Math.sin(a.yaw) * 1.6, 0, Math.cos(a.yaw) * 1.6)); if (ha.distanceTo(hb) > 7) hb.copy(ha).add(V(Math.sin(a.yaw), 0, Math.cos(a.yaw)).multiplyScalar(1.8)); const d = a.lying ? hb.clone().sub(ha).setY(0).normalize().add(V(Math.sin(a.yaw), 0, Math.cos(a.yaw))).normalize().multiplyScalar(1.7) : hb.clone().sub(ha).setY(0), L = Math.max(0.4, d.length()); d.normalize(); const side = V(-d.z, 0, d.x), wide = !who || !partner, far = !a.lying && !b?.lying && ha.distanceTo(hb) > 0.75, kind = wide ? 'wide' : (far ? ['close', 'over', 'low', 'close', 'over', 'pair'] : ['close', 'low'])[(T.cut = (T.cut ?? -1) + 1) % (far ? 6 : 2)]; const S = { wide: [Math.max(2.3, L + 0.5), 1.15, 0.32, 46], close: [Math.min(1.35, L * 0.55 + 0.45), 0.5, 0.03, 23], over: [L + 0.62, 0.52, 0.13, 24], low: [Math.min(1.25, L * 0.5 + 0.45), 0.7, -0.3, 32], pair: [L * 0.5, 2.0, -0.05, 42] }[kind];
    let best = null; for (const s of T.side === -1 ? [-1, 1] : [1, -1]) { const from = ha.clone().addScaledVector(d, S[0]).addScaledVector(side, s * S[1]); from.y = Math.max(ha.y + S[2], G.player.pos.y + 0.6); const e = from.clone().sub(ha), l = e.length(); e.normalize(); const r = ray(ha.x, ha.y, ha.z, e.x, e.y, e.z, l + 0.2); const score = Math.min(r, l); if (!best || score > best.score + 0.2) best = { score, from: ha.clone().addScaledVector(e, Math.max(0.55, Math.min(l, r - 0.2))) }; }
    const to = wide ? ha.clone().lerp(hb, 0.32) : kind === 'pair' ? ha.clone().lerp(hb, 0.5) : ha.clone().addScaledVector(side, -0.05); if (wide) to.y -= 0.18; else to.y -= kind === 'close' ? 0.055 : 0.04; shot = { who: who ?? 'nar', from: best.from, to, fov: S[3], t: 0, n: 0, face: ha, roll: kind === 'low' ? 0.055 : 0, drift: (Math.random() - 0.5) * 0.12, side };
  }
  T.update = (dt, I) => {
    t += dt; const P = G.player, p = T.partner; if (I.take('use') || I.take('fire') || I.take('jump')) T.skip();
    if (p && !p.gone && p.pos && p !== P) { const a = Math.atan2(p.pos.x - P.pos.x, p.pos.z - P.pos.z); turn(P.body, a, 6, dt); P.body.lookAt = p.body.headPos(); p.body.lookAt = P.body.headPos(); if (!p.lying) turn(p.body, a + Math.PI, 4, dt); if (p.mode === 'stand' && !p.still && !p.body.armed) p.body.setMode(p.body.speaking > 0.2 ? 'talk' : p.rest ?? 'stand'); }
    P.body.setMode(P.body.speaking > 0.2 ? 'talk' : 'stand'); P.body.root.position.copy(P.pos); P.body.update(dt); if (p && p.body && p.body !== P.body) { p.body.root.position.copy(p.pos); p.body.update(dt); }
    if (choices) { if (total) { left -= dt; ui.timer(Math.max(0, left / total)); const b = Math.ceil(left); if (b !== T.beat && left < 6) { T.beat = b; play('beat', 0.7); } if (left <= 0) take(T.silent >= 0 ? T.silent : choices.at(-1)); } } else if (!T.hold && t > shown) T.next();
    if (shot) { shot.t += dt; cam.position.copy(shot.from).addScaledVector(shot.side, shot.drift * Math.min(1, shot.t * 0.12)); if (shot.push) cam.position.addScaledVector(shot.push, Math.min(0.35, shot.t * 0.05)); cam.lookAt(shot.to); if (shot.roll) cam.rotateZ(shot.roll); if (shot.face) G.st.faceLight(cam.position, shot.face); else G.st.faceOff(); const f = shot.fov * (cam.aspect < 1 ? 1.4 : 1) - Math.min(3, shot.t * 0.35); if (Math.abs(cam.fov - f) > 0.01) { cam.fov = f; cam.updateProjectionMatrix(); } P.body.root.visible = cam.position.distanceTo(P.body.headPos()) > 0.4; }
  };
  T.peek = () => ({ line: q, choices: choices?.map((i) => T.story.currentChoices[i].text) });
  return T;
}
