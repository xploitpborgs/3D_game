// Episode two, "The Ninth Name": who stands where, what the script can trigger, where to go next, and how it ends.
import * as THREE from 'three';
import { Npc, Gunman, Ally } from './ai.js';
import { startFight } from './fight.js';
import { esc } from './ui.js';
import { play, audio } from './audio.js';
import { heightAt, P, WALL_X, BREACH_Z } from './world/terrain.js';
import { movable, smokes2 } from './world/places.js';
import { ray, floorAt } from './physics.js';
import { rng, shared } from '../../src/util.js';

const PI = Math.PI, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** What episode two needs to know about episode one. */
export const CARRY = ['first', 'treated', 'yusuf', 'toll', 'rahim', 'farzana', 'voss', 'kamrani', 'nadia', 'qasem', 'zalmay', 'saved', 'town_afraid', 'kills', 'spared', 'rahim_hurt', 'ending'];
/** Four pasts to start from without having played episode one. */
export const PASTS = {
  exposed: ['You told the world', { first: 'spared', treated: 'ortega', yusuf: 'dead', toll: 'paid', rahim: 'truth', farzana: 'promised', voss: 'recorded', kamrani: 'gone', nadia: 'close', saved: 'ledger', zalmay: 'spared', spared: 2, ending: 'exposed' }],
  blamed: ['You took the blame', { first: 'killed', treated: 'none', yusuf: 'dead', toll: 'bluff', rahim: 'lie', farzana: 'taken', voss: 'gone', kamrani: 'gone', nadia: 'cold', saved: 'none', zalmay: 'dead', kills: 4, ending: 'blamed' }],
  bought: ['You took the money', { first: 'killed', treated: 'ortega', yusuf: 'dead', toll: 'paid', rahim: 'lie', farzana: 'pressed', voss: 'taken', kamrani: 'gone', nadia: 'trusted', saved: 'ledger', zalmay: 'dead', kills: 3, ending: 'bought' }],
  gone: ['You disappeared', { first: 'spared', treated: 'yusuf', yusuf: 'alive', toll: 'around', rahim: 'truth', farzana: 'refused', voss: 'refused', kamrani: 'traded', nadia: 'trusted', saved: 'mirwais', zalmay: 'spared', spared: 3, ending: 'gone' }],
};

/** Blowing sand round the camera. */
function dust(scene) {
  const n = 1500, R = rng(7), p = new Float32Array(n * 3), s = new Float32Array(n); for (let i = 0; i < n; i++) { p.set([R(), R(), R()], i * 3); s[i] = i < 260 ? 1.2 + R() * 2.2 : 0.012 + R() * 0.03; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('s', new THREE.BufferAttribute(s, 1)); const u = { uTime: shared.uTime, uK: { value: 0 }, uCol: { value: new THREE.Color() }, uH: { value: 1 } };
  const m = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, vertexShader: `attribute float s; uniform float uTime,uH; varying float vB,vD; void main(){ vec3 b=vec3(26.,7.,26.), q=position*b; float big=step(.5,s); q.x+=uTime*mix(13.,5.5,big)*(.7+.6*position.y); q.z+=uTime*mix(3.,1.2,big)+sin(uTime*1.7+position.x*40.)*.5; q.y+=sin(uTime*2.+position.z*30.)*.4; vec3 w=mod(q-cameraPosition,b)-b*.5; vec4 v=viewMatrix*vec4(cameraPosition+w,1.); vB=big; vD=smoothstep(.6,2.6,-v.z)*smoothstep(13.,9.,length(w.xz)); gl_Position=projectionMatrix*v; gl_PointSize=min(s*uH*projectionMatrix[1][1]/max(.3,-v.z),big>.5?420.:5.); }`, fragmentShader: 'uniform float uK; uniform vec3 uCol; varying float vB,vD; void main(){ float r=length(gl_PointCoord-.5)*2.; float a=smoothstep(1.,.0,r); gl_FragColor=vec4(uCol*(vB>.5?1.:1.35),a*vD*uK*(vB>.5?.10:.75)); }' });
  const o = new THREE.Points(g, m); o.frustumCulled = false; o.visible = false; o.renderOrder = 5; scene.add(o); return { set(k, col, h) { o.visible = k > 0.03; u.uK.value = k; u.uCol.value.copy(col); u.uH.value = h * 0.5; } };
}

export function makeEp2(G, { talkTo, vanish, near, setTime, ACT, store, title, SAVE, card }) {
  const { st, ui } = G, S = () => G.talk.vars, f = () => G.flags, sand = dust(st.scene); let storm = 0, envT = 0;
  const npc = (id, name, look, p, yaw, o = {}) => (G.npcs[id] = new Npc(G, name, look, p.x, p.z, yaw, { ...o, y: p.y ?? o.y }));
  const put = (q, x, z, yaw, y) => { q.hidden = false; q.gone = false; q.body.root.visible = true; q.pos.set(x, y ?? floorAt(x, z, heightAt(x, z) + 0.6, 0.8), z); q.body.root.position.copy(q.pos); q.body.root.rotation.y = yaw; q.home = { x, z, yaw }; };
  const hide = (id) => G.npcs[id] && vanish(id), v2 = (k) => S()['e2_' + k], rahimAlly = () => S().rahim === 'truth' && S().ending !== 'bought', ortegaAlly = () => S().treated === 'ortega' && S().ending !== 'bought';
  // where each past begins: Rusk, the friend, Cole, and the middle of the fight
  const ROOF = 3.61, OPEN = { exposed: { me: [5.9, 9.5, ROOF], who: 'nadia', at: [4.5, 9.4, PI / 2, ROOF], cole: [8.0, 9.6], mid: [6.9, 9.5, PI / 2], t: 0.05 }, blamed: { me: [25.2, 4.2], who: 'rahim', at: [25.2, 5.9, PI], cole: [27.4, 3.0], mid: [26.6, 2.7, PI / 2], t: 0.08 }, bought: { me: [-7.0, -4.6], who: 'voss', at: [-8.2, -6.0, 0.6], cole: [-4.6, -3.7], mid: [-5.4, -3.8, PI / 2], t: 0.02 }, gone: { me: [-118.9, 7.2], who: 'kamrani', at: [-120.7, 8.0, 1.7], cole: [-116.4, 5.8], mid: [-117.2, 6.0, PI / 2], t: 0.02 } };
  const open = () => OPEN[S().ending] ?? OPEN.blamed;

  function populate() {
    const v = S(), F = f(), o = open(); movable.graves.visible = true; movable.roof.visible = false; movable.ash.visible = true; movable.ledger.visible = false; for (const k of ['barrier', 'hole', 'gate']) { ACT[{ barrier: 'checkpoint_open', hole: 'open_depot', gate: 'gate_open' }[k]](); movable[k].t = 1; movable[k].go(movable[k], 1); } for (const s of smokes2) G.fx.source('smoke', ...s);
    const r = (G.ally = G.npcs.rahim = new Ally(G, 'RAHIM', 'rahim', P.rahim.x, P.rahim.z, PI, { gun: 'ak' })); r.body.armed = true; if (rahimAlly() && F.theory && !F.kiln) put(r, P.g_nine.x - 1.8, P.g_nine.z + 1.6, 2.4);
    npc('nadia', 'NADIA', 'nadia', P.nadia, 0.6); npc('farzana', 'FARZANA', 'farzana', P.farzana, PI); npc('kamrani', 'KAMRANI', 'kamrani', P.kamrani, 1.9); npc('voss', 'VOSS', 'voss', P.voss, 0.2, { set: { rest: 'armsFolded' }, mode: 'armsFolded' }); npc('digger', 'DIGGER', 'elder', P.digger, 0.6); npc('cole', 'COLE', 'cole', { x: 8, z: 9.5 }, 0); npc('colonel', 'COLONEL', 'whitaker', { x: 16, z: 72 }, 0); npc('idris', 'IDRIS', 'idris', { ...P.idris, y: P.ko }, PI); npc('zalmay', 'ZALMAY', 'zalmay', { x: 14, z: 72 }, 0);
    if (v.saved === 'mirwais') npc('mirwais', 'MIRWAIS', 'mirwais', P.tea, 0.1); if (v.yusuf === 'alive' && v.treated === 'yusuf') { npc('yusuf', 'YUSUF', 'yusuf', P.yusuf2, PI); if (!F.kiln || v.e2_yusuf) hide('yusuf'); }
    for (const id of ['cole', 'colonel', 'zalmay']) hide(id); if (v.ending !== 'bought') hide('voss'); if (v.farzana === 'pressed' || v.e2_first === 'proof') hide('farzana'); if (v.ending !== 'exposed' && v.saved !== 'ledger') hide('nadia');
    if (!F.out) { const n = G.npcs[o.who]; put(n, o.at[0], o.at[1], o.at[2], o.at[3]); } if (F.storm) { hide('farzana'); hide('mirwais'); if (v.e2_nadia !== 'with') put(G.npcs.nadia, P.n_door.x, P.n_door.z, 0); } if (F.kiln) guards();
    if (!F.storm) for (const [l, x, z, y, beat] of [['man1', -1.6, -3.0, PI, null], ['man2', 14.4, -2.7, PI, null], ['man3', -14, 1, 1, [[-14, 1], [10, 1.5], [-30, -2], [18, -1.5]]], ['woman1', -22, 20.4, 0.4, [[-22, 20], [-24, 12], [-24.5, 1], [-12, 18]]]]) { if (v.saved === 'mirwais' && l === 'man1') continue; const q = new Npc(G, 'TOWNSMAN', l, x, z, y); q.beat = beat; if (!beat) q.body.setMode('talk'); q.rest = q.body.mode; G.folk.push(q); }
  }
  function guards() {
    const v = S(), g = (n, look, x, z, y, o = {}) => { const q = new Gunman(G, look, x, z, y, { group: 'kiln', name: 'GUARD', hostile: true, ...o }); q.id = n; G.enemies.push(q); return q; };
    g('roof', 'merc1', 13.6, 77.4, PI, { y: P.ko + 3.72, post: true, fixed: true }); g('door', 'merc2', 18.2, 73.4, PI); g('west', 'merc1', 7, 68, PI, { patrol: [[7, 68], [6.6, 65.4], [12, 65]] }); g('east', 'merc2', 26, 69, PI, { patrol: [[26, 69], [27, 65], [21, 65.4]] }); g('mid', 'merc1', 16.2, 67, PI, { patrol: [[16.2, 67.4], [16, 65], [20, 68.6]] }); g('far', 'merc2', 31.2, 68.4, -2);
    const drop = (n) => { const i = G.enemies.findIndex((q) => q.id === n); if (i >= 0) { G.enemies[i].remove(); G.enemies.splice(i, 1); } }; if (ortegaAlly()) drop('roof'); if (v.e2_yusuf) { drop('west'); drop('far'); } if (v.e2_sent) { drop('mid'); drop('east'); }
  }
  const drop = (...ids) => { for (const q of G.enemies) if (ids.includes(q.id) && q.alive && q.state !== 'fight') q.remove(); };
  const passed = (x, z, y) => { const p = G.player, a = Math.atan2(x - p.pos.x, z - p.pos.z); p.warp(p.pos.x, p.pos.z, a, y); };

  // ---------------------------------------------------------------- what the script can ask for
  const E = {
    e2_cole_in() { const o = open(), c = G.npcs.cole; put(c, o.cole[0], o.cole[1], Math.atan2(o.me[0] - o.cole[0], o.me[1] - o.cole[1]), o.me[2]); c.body.armed = false; play('door', c.pos.x, c.pos.z); },
    e2_fight1() { G.after = () => duel('cole1', open().mid, 'Cole tidied you up.', () => talkTo('e2_fight1_won', G.npcs.cole)); },
    e2_cole_out() { hide('cole'); f().out = true; G.talk.partner = G.npcs[open().who]; G.after = () => { ui.episode('Ghost Company', 'Episode 2: The Ninth Name'); play('title'); setTime(0.12); }; },
    e2_overheard() { play('radio'); }, e2_open_leads() { f().theory = true; if (rahimAlly()) { G.after = () => { ui.hint('Rahim goes to hold the road. You take the town.', 6); hide('rahim'); }; } },
    e2_dust() { f().dust = true; setTime(0.4); play('radio'); G.after = () => { const w = S().e2_first === 'proof'; if (w) hide('farzana'); }; }, e2_storm() { f().storm = true; setTime(0.55); G.after = () => { for (const q of G.folk) q.remove(); G.folk = []; hide('farzana'); hide('mirwais'); put(G.npcs.nadia, P.n_door.x, P.n_door.z, 0); G.npcs.nadia.lying = false; G.npcs.nadia.body.setMode('stand'); }; },
    e2_fade() { G.talk.hold = true; ui.card('', true); audio.mood = 1; setTimeout(() => { if (!G.talk.on) return; G.talk.hold = false; ui.card('', false); setTime(0.62); G.talk.next(true); }, 3600); },
    e2_ortega() { f().ortega = true; }, e2_rahim() { f().rahim = true; },
    e2_open_kiln() { f().kiln = true; G.after = () => { guards(); if (f().rahim) { put(G.ally, 12, 9.5 - 6, 0); G.ally.active = true; } if (S().e2_nadia === 'with') follow(); if (G.npcs.yusuf) put(G.npcs.yusuf, P.yusuf2.x, P.yusuf2.z, PI); ui.hint(G.input.touch ? 'You can hardly see them. They can hardly see you.' : 'You can hardly see them. They can hardly see you. <kbd>C</kbd>Move quietly&ensp;<kbd>F</kbd>Choke out', 9); }; },
    e2_thin() { drop(...(S().e2_sent && !f().sent ? ((f().sent = true), ['mid', 'east']) : ['west', 'far'])); },
    e2_cole_kiln() { const c = G.npcs.cole; put(c, 16, 77.3, 0, P.ko); if (S().zalmay === 'spared') put(G.npcs.zalmay, 16.9, 76.6, 0, P.ko); play('door', 16, 77); },
    e2_fight2() { G.after = () => { const v = S(); put(G.npcs.idris, 13.2, 81.6, 2.2, P.ko); if (G.npcs.zalmay) { hide('zalmay'); } duel(v.zalmay === 'spared' ? 'cole2help' : v.e2_cole === 'hand' ? 'cole2hand' : 'cole2', [16, 79.4, PI], 'Cole took the boy. Nobody will ever count to fifteen.', () => { const c = G.npcs.cole; put(c, 17.8, 78.6, PI * 0.8, P.ko); c.body.setMode('kneel'); G.player.warp(16.2, 79.6, 2, P.ko); if (v.zalmay === 'spared') put(G.npcs.zalmay, 18.9, 77.7, -2.2, P.ko); talkTo('e2_fight2_won', c); }); }; },
    e2_cole_dies() { const c = G.npcs.cole; play('shot', c.pos.x, c.pos.z); c.body.die(true); c.alive = false; }, e2_cole_walks() { play('door', 16, 77); setTimeout(() => S().e2_colefate === 'gone' && hide('cole'), 2400); },
    e2_sister() { put(G.npcs.farzana, 14.2, 80.3, 0, P.ko); play('door', 16, 77); },
    e2_colonel_in() { hide('zalmay'); G.after = () => { const c = G.npcs.colonel, w = S(); put(c, 16, 77.9, 0, P.ko); G.player.warp(16, 80.1, PI, P.ko); put(G.npcs.idris, 14.6, 81.5, 2.4, P.ko); if (w.e2_nadia === 'with') { put(G.npcs.nadia, 17.7, 81.7, PI, P.ko); G.npcs.nadia.active = false; } if (f().rahim) { put(G.ally, 12.9, 79.6, 1.6, P.ko); G.ally.active = false; G.ally.ghost = true; G.ally.body.aiming = false; } play('alert'); talkTo('e2_colonel', c); }; },
    e2_colonel_out() { hide('colonel'); if (S().e2_ending === 'traded' || S().e2_ending === 'run') hide('idris'); G.talk.partner = null; G.talk.focus = V(17.8, P.ko, 78.6); G.talk.wide = 1; play('door', 16, 77); }, e2_calm() { f().calm = true; setTime(1); play('radio'); },
    ending2() { G.after = finish; },
  };
  function follow() { const n = G.npcs.nadia, a = new Ally(G, 'NADIA', 'nadia', n.pos.x, n.pos.z, 0); n.remove(); G.npcs.nadia = a; a.active = a.passive = true; }
  function duel(name, [x, z, yaw], lost, won) { const p = G.player, y = p.pos.y, c = G.npcs.cole, side = (k) => ray(x, y + 1.2, z, Math.cos(yaw) * k, 0, -Math.sin(yaw) * k, 5); G.mode = 'duel'; ui.hint('', 0); c.lying = c.still = false; c.mode = 'stand'; p.warp(x - Math.sin(yaw) * 0.6, z - Math.cos(yaw) * 0.6, yaw, y); startFight(G, c, name, { x, z, yaw, side: side(1) >= side(-1) ? 1 : -1, lost }, () => { c.body.setMode('kneel'); c.mode = 'kneel'; c.still = c.lying = true; G.mode = 'play'; won(); }); }

  // ---------------------------------------------------------------- things to walk up to
  const calm = () => !G.foes('kiln').some((q) => q.state === 'fight'), lead = () => f().theory && !f().storm && !G.combat, look = () => f().out && !f().theory;
  const SPOTS = [
    { p: () => P.digger, r: 2.4, t: 'The gravedigger', on: () => f().out && !f().storm, go: () => talkTo('e2_digger_talk', G.npcs.digger) }, { p: () => P.g_nine, r: 2.3, t: 'The open grave', h: 0.5, on: look, go: () => talkTo('e2_bricks_find', null, null, P.g_nine) },
    { p: () => P.g_shovel, r: 2.1, t: 'Something under the thorns', h: 0.4, on: look, go: () => talkTo('e2_shovel_find', null, null, P.g_shovel) }, { p: () => P.g_tracks, r: 2.3, t: 'Footprints', h: 0.3, on: look, go: () => talkTo('e2_tracks_find', null, null, P.g_tracks) },
    { p: () => P.farzana, r: 2.6, t: 'The blue door', on: () => lead() && v2('farzana') === 'unmet', go: () => (G.npcs.farzana.hidden ? talkTo('e2_house_empty', null, null, { ...P.farzana, wide: 1.3 }) : talkTo('e2_farzana_talk', G.npcs.farzana)) },
    { p: () => proof(), r: 2.5, t: { ledger: 'Nadia, and the ledger', mirwais: 'Mirwais' }, h: 0.9, on: () => lead() && v2('proof') === 'unmet', go: () => { const s = S().saved, n = s === 'ledger' ? G.npcs.nadia : s === 'mirwais' ? G.npcs.mirwais : null; if (s === 'ledger' && v2('first') === 'farzana') { n.body.setMode('sitWounded'); n.lying = true; } talkTo('e2_proof_talk', n, null, n ? null : P.ashes); } },
    { p: () => G.npcs.nadia.pos, r: 2.7, t: 'Nadia', on: () => f().storm && !f().kiln && !G.npcs.nadia.hidden, go: () => { audio.mood = 1; talkTo('e2_nadia_talk', G.npcs.nadia, () => { audio.mood = 0; }); } },
    { p: () => P.yusuf2, r: 2.8, t: 'A man with his hands open', on: () => f().kiln && G.npcs.yusuf && !G.npcs.yusuf.hidden && !v2('yusuf') && calm(), go: () => talkTo('e2_yusuf_talk', G.npcs.yusuf) },
    { p: () => P.k_radio, r: 3, t: 'Use Cole’s radio', on: () => f().kiln && v2('cole') === 'radio' && !v2('sent') && calm(), go: () => talkTo('e2_radio_use', null) },
  ];
  Object.defineProperty(SPOTS[5], 't', { get: () => ({ ledger: 'Nadia, and the ledger', mirwais: 'Mirwais' })[S().saved] ?? 'The burnt floor' });
  const proof = () => ({ ledger: P.nadia, mirwais: P.tea })[S().saved] ?? P.ashes;
  function marks() { const F = f(), m = []; if (G.combat || !F.out) return m; const home = G.player.pos.x < WALL_X - 1 ? { name: 'Gap in the wall', x: WALL_X, z: BREACH_Z } : null; if (home) return [home]; if (!F.theory) return Math.hypot(G.player.pos.x - P.graves.x, G.player.pos.z - P.graves.z) > 15 ? [{ name: 'Burial ground', ...P.graves }] : []; if (!F.storm) { if (v2('farzana') === 'unmet') m.push({ name: 'Blue door', ...P.farzana }); if (v2('proof') === 'unmet') m.push({ ledger: { name: 'Nadia: guesthouse roof', x: 11.7, z: 6 }, mirwais: { name: 'Mirwais', ...P.tea } }[S().saved] ?? { name: 'Burnt office', ...P.officeDoor }); return m; } if (!F.kiln) return [{ name: 'Nadia', ...P.n_door }]; return [{ name: 'Kilns', ...P.k_door }]; }
  function goals() {
    const F = f(); if (G.combat) return [['Survive', 0]]; if (!F.out) return []; if (!F.theory) { if (!F.graves) return [['Go to the burial ground, north of the mosque', 0]]; return [['Talk to the gravedigger', v2('digger') !== 'unmet'], ['Look into the ninth grave', v2('bricks')], ['Search under the thorns', v2('shovel')], ['Follow the footprints', v2('tracks')]]; }
    if (!F.storm) return [[v2('leads') ? 'Reach the second lead. Cole got there first.' : 'Two leads. Cole is going to the other one.', 0]]; if (!F.kiln) return [['Get to the guesthouse door', 0]]; return [['Get into the brick kiln', 0]];
  }
  function flow() {
    const p = G.player.pos, F = f(); if (F.out && !F.graves && Math.hypot(p.x - P.graves.x, p.z - P.graves.z) < 15) F.graves = true;
    if (F.graves && !F.theory && v2('digger') !== 'unmet' && v2('bricks') && v2('shovel') && v2('tracks')) { const r = rahimAlly() ? G.ally : null; if (r) { put(r, p.x + 1.7, p.z + 0.6, -PI / 2); talkTo('e2_theory_talk', r); } else talkTo('e2_theory_talk', null, null, P.g_nine); return; }
    if (F.kiln && !F.inside && G.inside() && p.z > 77.2) { F.inside = true; for (const q of G.enemies) if (q.alive) { q.state = 'calm'; q.hostile = false; } G.save('kiln'); G.ally.active = false; for (const q of G.enemies) q.remove(); G.combat = false; G.player.warp(16.3, 80.2, 0, P.ko); talkTo('e2_kiln', G.npcs.idris); }
  }
  const inside = () => { const p = G.player.pos; return p.x > 10.8 && p.x < 21.2 && p.z > 76.3 && p.z < 83.7 && Math.abs(p.y - P.ko) < 1.5; };
  /** Weather, every frame. */
  function tick(dt) { const F = f(), want = G.ep !== 2 || G.mode === 'title' || F.calm ? 0 : F.storm ? 0.82 : F.dust ? 0.3 : 0; if (Math.abs(want - storm) > 0.001) { storm += Math.max(-dt * 0.2, Math.min(dt * 0.09, want - storm)); envT += dt; st.sky.storm = storm; st.setTime(st.sky.time, envT > 0.5 && !(envT = 0)); } sand.set(G.ep === 2 ? storm * (inside() ? 0.12 : 1) : 0, st.scene.fog.color, st.height?.() ?? innerHeight); }
  const settle = () => { const F = f(); storm = G.ep !== 2 || F.calm ? 0 : F.storm ? 0.82 : F.dust ? 0.3 : 0; st.sky.storm = storm; };

  // ---------------------------------------------------------------- start, resume, end
  function start(past) {
    store.del(SAVE); G.ep = 2; G.past = past; G.talk.reset(); for (const k of CARRY) if (past[k] !== undefined) S()[k] = past[k]; G.clues = []; G.flags = {}; G.hints = { shoot: true }; G.time = 0; G.clean(); settle(); const p = G.player, o = open(); p.mag = 30; p.res = 120; p.armour = past.voss === 'taken'; setTime(o.t); st.setTime(o.t, true); p.warp(o.me[0], o.me[1], 0, o.me[2]);
    G.mode = 'wait'; ui.menu([], { off: true }); ui.el.hud.hidden = false; ui.card({ exposed: 'Two days later.\n\nIt was the front page in three countries.', blamed: 'Two days later.\n\nTwenty-five counts. One signature.', bought: 'Two days later.\n\nA third is a lot of money.', gone: 'Two days later.\n\nThey sent the flag to the wrong address.' }[S().ending], true); audio.start();
    const go = () => { ui.card('', false); G.relock(); p.snap = true; p.camera(0.016, st.camera); talkTo('e2_open', G.npcs[o.who]); }; G.skipIntro = go; setTimeout(() => G.mode === 'wait' && G.skipIntro === go && ((G.skipIntro = null), go()), 3800);
  }
  /** After a save is loaded: the people are already in place. */
  function restore(s) { const F = f(); F.inside = false; settle(); if (F.kiln) { if (F.rahim && s.ally) { G.ally.active = true; G.ally.hp = s.ahp; } if (S().e2_nadia === 'with') follow(); } }
  function resumed() { const p = G.player.pos; if (inside()) G.player.warp(16, 72.4, 0); for (const q of [G.ally, G.npcs.nadia]) if (q?.active) { q.pos.set(p.x + (q === G.ally ? 1.4 : -1.4), p.y, p.z - 1.2); q.settle(1); } }
  const ENDS = { witness: ['Twenty-Five Names', 'He pressed his thumb to a page, and this time somebody was watching.'], law: ['One Key', 'There is a prisoner in Rahim’s cell. For once, it’s to keep the others out.'], run: ['Nobody at All', 'Two men have disappeared into the same desert this week. It’s getting crowded.'], traded: ['Certified Correct', 'You found the fifteenth man. You signed for him.'] };
  function finish() {
    const v = S(), k = v.e2_ending || 'traded', li = []; G.mode = 'end'; ui.el.goal.classList.remove('on'); ui.el.notes.innerHTML = ''; ui.hint('', 0); G.input.free(); store.del(SAVE); const done = new Set(store.get('ghost-company-endings-2') ?? []); done.add(k); store.set('ghost-company-endings-2', [...done]);
    li.push({ hand: 'You broke Cole’s hand, and he fought you with the other one.', radio: 'You took Cole’s radio.', asked: 'You asked Cole the right question.', none: 'You said nothing, and Cole took you seriously.' }[v.e2_cole]); li.push({ helped: 'You helped the gravedigger set a stone straight.', pressed: 'You pressed the gravedigger until he told you who paid.', silent: 'You let the gravedigger talk.' }[v.e2_digger]); li.push({ sister: 'You worked out that Farzana had hidden her brother.', self: 'You decided that the ninth man was a traitor. He wasn’t.', qasem: 'You thought that the ninth man was a prisoner. He wasn’t.', none: 'You went looking without a theory.' }[v.e2_theory]);
    li.push({ told: 'Farzana told you where Idris was.', forced: 'Farzana told you where Idris was because she was afraid of you.', letter: 'Farzana had already gone. She left you a letter.', taken: 'You went for the proof first, and Cole took Farzana.' }[v.e2_farzana]); li.push({ safe: 'You got to the proof before Cole did.', lost: 'You went to Farzana first, and Cole got to the proof.' }[v.e2_proof]); li.push(v.e2_kiss ? 'You waited out the worst of the storm with Nadia.' : v.e2_nadia === 'with' ? 'You took Nadia into the storm.' : 'You made Nadia stay behind.'); if (v.e2_yusuf) li.push('Yusuf paid you back for the bandage.'); if (v.e2_sent) li.push('You sent two of Cole’s men to stand in a river.'); if (f().ortega) li.push('Ortega covered you from the ridge.');
    li.push(v.e2_idris === 'trusts' ? 'Idris believed you.' : 'You told Idris that he was as guilty as you.'); if (v.zalmay === 'spared') li.push('Zalmay remembered that you let him go.'); li.push({ dead: 'You killed Cole.', tied: 'You kept Cole alive to testify.', gone: 'You let Cole walk.' }[v.e2_colefate]); li.push(v.kills ? `Across two episodes, ${v.kills} ${v.kills === 1 ? 'person' : 'people'} died by your hand. ${v.spared ? `You spared ${v.spared}.` : ''}` : 'You still haven’t killed anybody.');
    ui.card(ENDS[k][0], true); setTimeout(() => { ui.menu([['Play episode 2 again', () => start(G.past ?? store.get('ghost-company-carry') ?? PASTS.exposed[1])], ['Main menu', () => title()]], { veil: true, panel: `<div id="end"><h2>${ENDS[k][0]}</h2><p class="big">${ENDS[k][1]}</p><h3>What you did</h3><ul>${li.filter(Boolean).map((t) => `<li>${esc(t)}</li>`).join('')}</ul><h3>Episode 2 endings found: ${done.size} of 4</h3><p>To be continued: R.W. is Ruth Whitaker.</p></div>` }); ui.card('', false); }, 2600);
  }
  return { populate, SPOTS, marks, goals, flow, tick, ACT: E, start, restore, resumed, inside, settle, finish };
}
