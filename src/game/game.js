// Adventure mode: five levels of monsters, then five of open war. Clear the woods, then leave through the gate at the Standing Stones.
import * as THREE from 'three';
import { Monster } from './monsters.js';
import { Soldier } from './legion.js';
import { makeFx } from './fx.js';
import { rng, clamp, lerp } from '../util.js';
import { heightAt, edge, pathDist, collide, WATER, STONES, ELDER } from '../world/layout.js';

const $ = (id) => document.getElementById(id), { hypot, sin, cos, atan2, min, max } = Math;
export const LEVELS = [
  { name: 'First Light', gems: 10, foes: { mossling: 4 }, mood: [0xa9bfae, 0xffe3b8, 4.0, 1.0], tip: 'Something is stirring under the roots. Press J or click to swing your staff.' },
  { name: 'Spore Season', gems: 12, foes: { mossling: 4, gloomcap: 3 }, mood: [0xb4c4b8, 0xfff0d6, 3.6, 1.0], tip: 'Gloomcaps spit from a distance. Jump, then attack to dash at them.' },
  { name: 'Thornback Run', gems: 14, foes: { mossling: 3, gloomcap: 2, thornback: 3 }, mood: [0xc9bb98, 0xffd08a, 4.4, 1.02], tip: 'When a Thornback glows, sidestep. It is dazed after a charge.' },
  { name: 'The Long Dusk', gems: 16, foes: { mossling: 5, gloomcap: 4, thornback: 4 }, mood: [0xc79a7c, 0xffa865, 4.2, 1.02], tip: 'The light is going, and they are bolder now.' },
  { name: 'Old Hollow', gems: 8, foes: { mossling: 2, hollow: 1 }, mood: [0x8f86a0, 0xffb596, 3.4, 1.08], tip: 'Old Hollow waits by the Elder Oak. Jump over its shockwave.' },
  { name: 'The Front Line', war: true, gems: 6, allies: 4, foes: { husk: 5 }, waves: [{ husk: 5 }, { husk: 4, brute: 1 }], tip: 'The Woodfolk stand with you. Hold K to block, press C to roll clear.' },
  { name: 'Blood Altars', war: true, gems: 8, allies: 4, foes: { altar: 2, husk: 5 }, waves: [{ husk: 4, brute: 1 }], tip: 'Altars raise the dead. Break them first.' },
  { name: 'The Witchwood', war: true, gems: 10, allies: 4, foes: { witch: 3, husk: 4 }, waves: [{ witch: 2, husk: 4 }, { witch: 1, brute: 1, thornback: 2 }], tip: 'Step out of the burning circles. Parry a hex to throw it back.' },
  { name: 'The Long Siege', war: true, gems: 8, allies: 6, foes: { altar: 3, husk: 6, brute: 1 }, waves: [{ husk: 5, witch: 2 }, { brute: 2, thornback: 2, gloomcap: 2 }], tip: 'Everything she has left is coming. Stay near your friends.' },
  { name: 'The Hex Queen', war: true, gems: 6, allies: 6, foes: { queen: 1, husk: 4 }, waves: [], tip: 'She is weakest just after a spell. Close in and finish it.' },
];
export const WAR = LEVELS.findIndex((l) => l.war);
const WAR_MOOD = [0x4a2422, 0xff9a68, 3.9, 1.2], SOLDIERS = ['husk', 'brute', 'witch', 'altar', 'queen', 'ally'], COST = [20, 35, 60];
const HEARTS = 5, ORDER = ['mossling', 'gloomcap', 'thornback', 'hollow', ...SOLDIERS], HEART = '<svg viewBox="0 0 24 22" aria-hidden="true"><path d="M12 21C-5 10 3-2 12 5c9-7 17 5 0 16z"/></svg>';
const white = new THREE.Color(2.2, 1.9, 1.2), dust = new THREE.Color(0.42, 0.33, 0.22), gloom = new THREE.Color(0.5, 0.16, 0.62), TRAIL = new THREE.Color(1.1, 0.95, 0.7);

/** body: the hero's shared physics state {pos, vel, vy, grounded, face, stun, lock, inv, squash} */
export function makeGame({ scene, sky, war, renderer, hero, body, audio, note, title, onDance }) {
  const fx = makeFx(scene), pos = body.pos, foes = []; let level = 0, on = false, state = 'off', hp = HEARTS, combo = 0, comboT = 0, swing = null, clock = 0, hits = 0, got = 0, bonus = 0, need = 0, stateT = 0, shake = 0, best = 0, showWin = null;
  let stamina = 100, mana = 50, spent = 0, guardT = 9, spell = null, streak = 0, streakT = 0, pending = [], owned = 0, drumClock = 0, horde = 0;
  try { best = clamp(+localStorage.getItem('bramblewood.level') || 0, 0, LEVELS.length - 1); } catch { /* storage may be blocked */ }
  const save = () => { try { localStorage.setItem('bramblewood.level', best); } catch { /* fine */ } };
  const make = (k) => (SOLDIERS.includes(k) ? new Soldier(k) : new Monster(k)), allies = [];
  for (const k of ORDER) (k === 'ally' ? allies : foes).push(make(k)); // one of each up front, so shaders compile behind the loading screen
  [...foes, ...allies].forEach((f) => scene.add(f.root));
  const recruit = (kind, x, z) => { const list = kind === 'ally' ? allies : foes; let m = list.find((f) => f.kind === kind && !f.root.visible); if (!m) { m = make(kind); list.push(m); scene.add(m.root); } m.spawn(x, z); return m; };
  const up = (f) => f.alive && f.state !== 'dying', live = () => foes.filter(up), left = () => live().length + pending.reduce((n, w) => n + Object.values(w).reduce((a, b) => a + b, 0), 0);

  // ---------------------------------------------------------------- panels and counters
  $('hearts').innerHTML = HEART.repeat(HEARTS);
  const hud = () => {
    [...$('hearts').children].forEach((h, i) => h.classList.toggle('off', i >= hp)); $('hearts').setAttribute('aria-label', `${hp} of ${HEARTS} hearts`);
    $('gemN').textContent = `${got}/${need}`; const n = left(); $('foeN').textContent = n ? `${n} left` : 'cleared'; $('arm').textContent = hero.staffNames[hero.weapon] ?? '';
    const b = foes.find((f) => f.k.boss && f.alive && f.aware); if (b) $('bossName').textContent = b.k.name; $('boss').hidden = !b; if (b) $('bossHp').style.width = `${max(0, b.hp / b.k.hp) * 100}%`;
  };
  let acts = [];
  const panel = (head, text, buttons, stats = []) => {
    $('pHead').textContent = head; $('pText').textContent = text; acts = buttons;
    $('pStats').replaceChildren(...stats.map(([k, v]) => { const d = document.createElement('div'), a = document.createElement('dt'), b = document.createElement('dd'); a.textContent = k; b.textContent = v; d.append(a, b); return d; }));
    $('pBtns').replaceChildren(...buttons.map(([label, fn]) => { const b = document.createElement('button'); b.textContent = label; b.onclick = () => { $('panel').hidden = true; fn(); }; return b; }));
    $('panel').hidden = false; $('pBtns').firstChild.focus({ preventScroll: true });
  };

  // ---------------------------------------------------------------- levels
  const mood = ([fog, sun, power, exposure]) => { sky.fog.setHex(fog); scene.fog.color.copy(sky.fog); sky.sun.color.setHex(sun); sky.sun.intensity = power; renderer.toneMappingExposure = exposure; };
  function begin(i) {
    showWin = null;
    level = i; const L = LEVELS[i], r = rng(101 + i * 37); war.show(!!L.war); stamina = 100; mana = 60; spent = streak = streakT = horde = 0; spell = null; body.guard = false; body.slowmo = 0; pending = [...(L.waves ?? [])]; owned = i >= WAR + 3 ? 2 : i >= WAR ? 1 : 0; on = true; state = 'play'; stateT = 0; hp = HEARTS; hits = got = bonus = combo = clock = 0; need = L.gems; swing = null; clear();
    pos.set(0, heightAt(0, 0), 0); body.vel.set(0, 0, 0); body.vy = 0; body.grounded = true; body.stun = body.inv = 0; body.lock = false; hero.act(null); hero.move = -1; onDance(); mood(L.mood ?? WAR_MOOD); hero.equip(owned, false);
    // Pick open, dry ground that nothing solid overlaps.
    const spots = [], open = (rad, lo, hi, gap, path) => {
      for (let n = 0; n < 4000; n++) {
        const a = r() * 6.283, d = lerp(lo, hi, Math.sqrt(r())), p = { x: cos(a) * d, z: sin(a) * d }; if (d > edge(p.x, p.z) - 3 || (path && pathDist(p.x, p.z) > path)) continue; p.y = heightAt(p.x, p.z);
        if (p.y < WATER + 0.12 || spots.some((s) => hypot(s.x - p.x, s.z - p.z) < gap)) continue; const q = { ...p }; collide(q, rad); if (hypot(q.x - p.x, q.z - p.z) > 1e-4) continue; spots.push(p); return p;
      } return { x: 6, z: 6, y: heightAt(6, 6) };
    };
    for (let k = 0; k < L.gems; k++) { const p = open(0.5, 6, k < 4 ? 20 : 56, 5, k % 3 ? 3.5 : 0); fx.addGem(p.x, p.y + 0.55, p.z); }
    for (const [kind, n] of Object.entries(L.foes)) for (let k = 0; k < n; k++) { if (kind === 'hollow') recruit(kind, ELDER.x + 7, ELDER.z - 6); else { const far = kind === 'queen' || kind === 'altar', p = open(kind === 'altar' ? 1.3 : 0.9, far ? 20 : L.war ? 13 : 15, far ? 46 : L.war ? 24 : k < 2 ? 28 : 54, kind === 'altar' ? 12 : L.war ? 2.5 : 6, 0); recruit(kind, p.x, p.z); } }
    for (let k = 0; k < (L.allies ?? 0); k++) { const a = k / L.allies * 6.283 + 0.5, p = { x: cos(a) * 2.6, y: 0, z: sin(a) * 2.6 }; collide(p, 0.3); recruit('ally', p.x, p.z); }
    if (L.war) audio.horn();
    hud(); title(L.war ? `War: ${L.name}` : `Level ${i + 1}: ${L.name}`); note(L.tip, 5500); document.body.classList.add('adventure');
  }
  const clear = () => { [...foes, ...allies].forEach((f) => { f.alive = false; f.root.visible = false; }); fx.clear(); $('panel').hidden = true; };
  function leave() { on = false; state = 'off'; clear(); hero.act(null); body.lock = false; body.stun = 0; hero.root.visible = true; mood(LEVELS[0].mood); war.show(false); hero.equip(0, false); $('place').classList.remove('on'); body.guard = false; hero.guarding = 0; pending = []; document.body.classList.remove('adventure'); note('The woods are quiet. Explore as you like.'); }
  function cleared() {
    state = 'won'; stateT = 0; body.lock = true; body.vel.set(0, 0, 0); hero.act(null); hero.move = 1; onDance(); audio.fanfare(); const last = level === LEVELS.length - 1;
    if (!last && level + 1 > best) { best = level + 1; save(); }
    const t = Math.round(clock), stars = 1 + (hits <= 2 ? 1 : 0) + (t < 150 + min(level, 6) * 45 ? 1 : 0), stats = [['Rating', `${stars} of 3 stars`], ['Time', `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`], ['Gems', got + bonus], ['Hits taken', hits]];
    showWin = () => panel(last ? 'The forest is yours again' : `${LEVELS[level].name} cleared`, last ? 'The Hex Queen is ash, her army is dust, and the Woodfolk are already singing about it.' : level === WAR - 1 ? 'Old Hollow sleeps. But drums are beating beyond the trees: the witch is marching.' : `Next: ${LEVELS[level + 1].name}`,
      last ? [['Explore in peace', leave], ['Play again from level 1', () => begin(0)]] : [[level === WAR - 1 ? 'Go to war' : 'Next level', () => begin(level + 1)], ['Replay this level', () => begin(level)]], stats);
  }

  // ---------------------------------------------------------------- fighting
  const nearest = (reach, front) => { let b = null, bd = reach; for (const f of live()) { const dx = f.pos.x - pos.x, dz = f.pos.z - pos.z, d = hypot(dx, dz) - f.k.r; if (d < bd && (!front || d < 0.4 || (dx * sin(body.face) + dz * cos(body.face)) / hypot(dx, dz) > front)) { b = f; bd = d; } } return b; };
  const power = () => hero.staffPower[hero.weapon] ?? 1, HIT = new THREE.Color(2.4, 1.5, 0.7), STEEL = new THREE.Color(2.4, 2.4, 2.8);
  const strike = (f, dmg, push, heavy = false, magic = false) => {
    const dx = f.pos.x - pos.x, dz = f.pos.z - pos.z, d = hypot(dx, dz) || 1, y = min(f.pos.y + f.k.h * 0.6, pos.y + 0.95), x = f.pos.x - dx / d * f.k.r, z = f.pos.z - dz / d * f.k.r;
    if (!heavy && !magic && f.blocks?.(dmg / power(), dx / d, dz / d)) { audio.clash(false); fx.spark(x, y, z, STEEL, 10, 3, 0.07); f.vx = dx / d * 2; f.vz = dz / d * 2; return; }
    audio.hit(min(3, dmg)); shake = max(shake, 0.035 + 0.025 * min(4, dmg)); if (!magic) body.stop = heavy ? 0.09 : 0.05;
    fx.spark(x, y, z, HIT, 8 + min(4, dmg) * 4, 3.8, 0.1); fx.spark(x, y, z, gloom, 5, 2.2, 0.16, true); streak++; streakT = 2.6; if (!magic) mana = min(100, mana + 4);
    if (f.hit(dmg, dx / d, dz / d, push, heavy)) { audio.defeat(); if (!left() || f.k.boss) body.slowmo = 0.45; } hud();
  };
  const spend = (n) => { if (stamina < 4) { note('Out of breath', 900); return false; } stamina = max(0, stamina - n); spent = 0.55; return true; };
  const busy = () => body.lock || body.stun > 0 || (on && state !== 'play');
  const BLOWS = [['slash', 0.42, 1, 13], ['back', 0.4, 1, 13], ['kick', 0.46, 1.6, 15], ['slam', 0.62, 3, 24]];
  function attack() {
    if (busy() || hero.action === 'roll' || hero.action === 'cast') return;
    if (!body.grounded) { if (hero.action === 'ball' || body.dashed || !spend(15)) return; body.dashed = true; hero.act('ball'); audio.dash(); const f = nearest(7); swing = { ball: true, f, hit: new Set(), t: 0 }; if (!f) { body.vel.x = sin(body.face) * 9; body.vel.z = cos(body.face) * 9; body.vy = max(body.vy, 1.5); } return; }
    if (swing && swing.t < swing.len * 0.8) { swing.again = true; return; }
    combo = comboT > 0 ? (combo + 1) % 4 : 0; const [name, len, dmg, cost] = BLOWS[combo]; if (!spend(cost)) return; body.guard = false;
    const f = nearest(2.3); if (f) body.face = atan2(f.pos.x - pos.x, f.pos.z - pos.z);
    hero.equip(hero.weapon < 0 ? 0 : hero.weapon, true); hero.act(name); audio.swing(combo > 1); hero.move = -1; onDance();
    const push = f && hypot(f.pos.x - pos.x, f.pos.z - pos.z) - f.k.r < 0.65 ? 0.6 : 4.2; body.vel.x = sin(body.face) * push; body.vel.z = cos(body.face) * push;
    swing = { name, dmg: dmg * power(), t: 0, len, hit: new Set(), slam: name === 'slam', kick: name === 'kick' }; comboT = len + 0.5; body.slow = len;
  }
  const block = (v) => { if (v && (busy() || hero.action || !body.grounded)) return; if (v && !body.guard) guardT = 0; body.guard = v; if (v) { hero.move = -1; onDance(); hero.equip(max(0, hero.weapon), true); } };
  function roll() {
    if (busy() || !body.grounded || hero.action === 'roll' || !spend(22)) return; let a = body.face;
    if (body.want) { const [x, y] = body.want, c = body.yaw(); a = atan2(-sin(c) * y + cos(c) * x, -cos(c) * y - sin(c) * x); }
    body.face = a; body.vel.x = sin(a) * 8.6; body.vel.z = cos(a) * 8.6; swing = null; body.guard = false; hero.move = -1; onDance(); hero.act('roll'); audio.roll(); fx.spark(pos.x, pos.y + 0.1, pos.z, dust, 6, 1.6, 0.4, true);
  }
  function cast(i) {
    if (busy() || hero.action === 'roll' || hero.action === 'ball' || spell) return; if (mana < COST[i]) { note('Not enough magic. Land hits and collect gems', 1300); return; }
    mana -= COST[i]; spell = { i, t: 0 }; swing = null; body.guard = false; hero.move = -1; onDance(); hero.act('cast'); const f = nearest(16); if (f && i !== 1) body.face = atan2(f.pos.x - pos.x, f.pos.z - pos.z); fx.spark(pos.x, pos.y + 0.8, pos.z, [HIT, ICE, STEEL][i], 14, 1.5, 0.14);
  }
  const ICE = new THREE.Color(0.7, 1.6, 2.6);
  function release(i) {
    audio.spell(i); const y = pos.y + 0.75;
    if (i === 0) { const f = nearest(18, 0.5), v = new THREE.Vector3(sin(body.face), 0, cos(body.face)); if (f) v.set(f.pos.x - pos.x, f.pos.y + f.k.h * 0.55 - y, f.pos.z - pos.z).normalize(); fx.fire(new THREE.Vector3(pos.x + sin(body.face) * 0.4, y, pos.z + cos(body.face) * 0.4), v.multiplyScalar(15)); }
    if (i === 1) { fx.chill(pos); shake = 0.08; for (const f of live()) if (hypot(f.pos.x - pos.x, f.pos.z - pos.z) < 5 + f.k.r) { strike(f, 1, 1, false, true); if (up(f)) f.frozen = f.k.boss ? 1.2 : 2.8; } }
    if (i === 2) { shake = 0.2; live().map((f) => [hypot(f.pos.x - pos.x, f.pos.z - pos.z), f]).filter(([d]) => d < 14).sort((a, b) => a[0] - b[0]).slice(0, 5).forEach(([, f]) => { fx.lightning(f.pos.x, f.pos.z); fx.spark(f.pos.x, f.pos.y + 0.3, f.pos.z, STEEL, 16, 4, 0.12); strike(f, 4, 4, true, true); }); }
  }
  /** Returns 'parry' or 'block' when the staff stops it. */
  function hurt(from, dx, dz, dmg = 1, sure = false) {
    if (state !== 'play' || hero.action === 'ball' || hero.action === 'roll' || body.inv > 0) return null;
    if (!sure && body.guard && dx * sin(body.face) + dz * cos(body.face) < -0.1) {
      const x = pos.x + sin(body.face) * 0.4, z = pos.z + cos(body.face) * 0.4;
      if (guardT < 0.24) { audio.clash(true); fx.spark(x, pos.y + 0.75, z, STEEL, 26, 4.5, 0.11); body.slowmo = 0.14; mana = min(100, mana + 15); stamina = min(100, stamina + 20); shake = 0.08; note('Parried', 700); if (from?.stagger) from.stagger(); else if (from && !from.k.boss) { from.vx = -dx * 4; from.vz = -dz * 4; from.go('stun'); from.t = -0.8; } return 'parry'; }
      if (stamina > 5) { stamina = max(0, stamina - 20 * dmg); spent = 0.7; audio.clash(false); fx.spark(x, pos.y + 0.75, z, STEEL, 9, 2.8, 0.08); body.vel.x = dx * 3.5; body.vel.z = dz * 3.5; shake = 0.06; return 'block'; }
      note('Guard broken', 900);
    }
    hp = max(0, hp - dmg); hits++; body.guard = false; body.inv = 1.35; body.stun = 0.45; swing = spell = null; streak = 0; shake = 0.1 + dmg * 0.06; audio.hurt(); body.vel.set(dx * 6, 0, dz * 6); body.vy = 2.4; body.grounded = false; fx.spark(pos.x, pos.y + 0.7, pos.z, new THREE.Color(1.8, 0.35, 0.3), 14, 3, 0.12);
    hero.act(hp > 0 ? 'hurt' : 'faint'); hero.move = -1; onDance(); $('ouch').classList.remove('go'); void $('ouch').offsetWidth; $('ouch').classList.add('go'); hud();
    if (hp <= 0) { state = 'down'; stateT = 0; body.lock = true; } return null;
  }
  const near = (m) => clamp(1.2 - hypot(m.pos.x - pos.x, m.pos.z - pos.z) / 16);
  const world = {
    /** Who is this one fighting? Foes choose between the hero and the Woodfolk; Woodfolk take the nearest foe. */
    pick(m) {
      const friend = m.kind === 'ally', heroIn = !friend && state === 'play', T = m.pickT;
      if (!T || (m.pickAt -= 1) < 0 || !(T === body ? heroIn : up(T))) { let b = null, bd = 1e9; for (const f of friend ? live() : allies.filter(up)) { const d = hypot(f.pos.x - m.pos.x, f.pos.z - m.pos.z); if (d < bd) { b = f; bd = d; } } if (heroIn && hypot(pos.x - m.pos.x, pos.z - m.pos.z) * (m.k.boss ? 0.45 : 0.8) < bd) b = body; if (friend && bd > 24) b = null; m.pickT = b; m.pickAt = 40 + Math.random() * 30; }
      const t = m.pickT; if (!t) return { x: pos.x, z: pos.z, up: 0, r: 0.2, none: true }; if (t === body) return { x: pos.x, z: pos.z, up: world.heroUp, r: 0.2, hero: true }; return { x: t.pos.x, z: t.pos.z, up: 0, r: t.k.r, m: t };
    },
    may: (m) => !m.tg.hero || live().filter((f) => f !== m && f.tg?.hero && !f.k.boss && (f.state === 'windup' || f.state === 'attack')).length < 2, // they take turns, so you can read them
    hurt(m, dx, dz, tg, dmg) { if (tg.hero) hurt(m, dx, dz, dmg); else if (tg.m) { const t = tg.m, v = near(t); audio.monster('swing', v); fx.spark(t.pos.x, t.pos.y + t.k.h * 0.6, t.pos.z, HIT, 7, 2.6, 0.08); if (!t.blocks?.(dmg, dx, dz)) t.hit(m.kind === 'ally' ? 0.8 : dmg, dx, dz, 2.6); if (m.kind === 'ally') hud(); } },
    recruit(m) { if (live().length > 11) return false; const a = Math.random() * 6.28, p = { x: m.pos.x + sin(a) * 1.8, y: 0, z: m.pos.z + cos(a) * 1.8 }; collide(p, 0.4); const q = recruit('husk', p.x, p.z); world.smoke(q); world.sound('hex', m); hud(); return true; },
    smoke(m) { fx.spark(m.pos.x, m.pos.y + 0.7, m.pos.z, gloom, 16, 2.4, 0.4, true); },
    hex(x, z) { fx.hex(x, z); },
    heroUp: 0,
    shoot(m, spread) {
      const s = fx.spores.find((q) => !q.visible), T = m.tg; if (!s || !T) return; const a = atan2(T.x - m.pos.x, T.z - m.pos.z) + spread, y = m.pos.y + (m.k.boss ? 1.6 : 0.95), d = max(1, hypot(T.x - m.pos.x, T.z - m.pos.z)), v = m.kind === 'gloomcap' ? 5.6 : 7.5; s.userData.from = m; s.userData.mine = false;
      s.position.set(m.pos.x + sin(a) * (m.k.r + 0.2), y, m.pos.z + cos(a) * (m.k.r + 0.2)); s.userData.v.set(sin(a) * v, (heightAt(T.x, T.z) + T.up + 0.6 - y) / (d / v), cos(a) * v); s.userData.t = 0; s.visible = true; fx.spark(s.position.x, y, s.position.z, gloom, 8, 1.5, 0.16, true);
    },
    ring(m) { fx.ringAt(m.pos); shake = 0.22; for (let i = 0; i < 4; i++) fx.spark(m.pos.x + sin(m.face + i) * 1.4, m.pos.y + 0.1, m.pos.z + cos(m.face + i) * 1.4, dust, 7, 3, 0.5, true); },
    summon(m) { note(`${m.k.name} calls for help`); audio.monster('hollow', 1); for (let i = 0; i < 3; i++) { const p = { x: m.pos.x + sin(i * 2.1) * 3.5, y: 0, z: m.pos.z + cos(i * 2.1) * 3.5 }; collide(p, 0.5); const q = recruit(m.kind === 'queen' ? (i ? 'husk' : 'witch') : 'mossling', p.x, p.z); q.aware = true; fx.spark(p.x, heightAt(p.x, p.z) + 0.3, p.z, gloom, 14, 2.5, 0.3, true); } hud(); },
    puff(x, y, z) { fx.spark(x, y, z, dust, 2, 1.4, 0.42, true); },
    sound(name, m) { audio.monster(name, near(m)); },
    gone(m) {
      if (m.kind === 'ally') { note('One of the Woodfolk has fallen', 1800); return; } if (m.kind === 'altar') { audio.boom(near(m) + 0.3); fx.spark(m.pos.x, m.pos.y + 1, m.pos.z, HIT, 40, 6, 0.2); shake = 0.2; note('Altar broken', 1600); }
      fx.spark(m.pos.x, m.pos.y + 0.4, m.pos.z, gloom, m.kind === 'hollow' ? 50 : 18, 3, 0.34, true); const n = { mossling: 1, gloomcap: 2, thornback: 3, hollow: 14, husk: 1, brute: 4, witch: 3, altar: 5, queen: 24 }[m.kind];
      for (let i = 0; i < n; i++) fx.addGem(m.pos.x, m.pos.y + 0.5, m.pos.z, true); if (hp < HEARTS && Math.random() < 0.5) fx.addHeart(m.pos.x, m.pos.z); hud(); goal();
    },
  };
  function goal() {
    if (state !== 'play' || fx.portal.visible) return; const n = left();
    if (live().length <= 2 && pending.length) { // reinforcements
      const W = pending.shift(), b = Math.random() * 6.28; let k = 0; for (const [kind, c] of Object.entries(W)) for (let i = 0; i < c; i++) { const a = b + (k++ - 3) * 0.16, p = { x: pos.x + sin(a) * 17, y: 0, z: pos.z + cos(a) * 17 }; collide(p, 0.6); const q = recruit(kind, p.x, p.z); q.aware = true; world.smoke(q); }
      title('Reinforcements!', 1800); audio.horn(); hud(); return;
    }
    if (!n && got >= need) { fx.openPortal(STONES.x + 3, STONES.z + 2.6, atan2(-STONES.x, -STONES.z)); audio.gate(); note('The gate is open at the Standing Stones', 6000); } else if (!n) note(`All monsters beaten. ${need - got} gem${need - got === 1 ? '' : 's'} to find`, 3500); else if (got >= need) note(`All gems found. ${n} monster${n === 1 ? '' : 's'} left`, 3500);
  }

  function update(dt) {
    body.inv = max(0, body.inv - dt); comboT -= dt; stateT += dt; guardT += dt; spent -= dt; streakT -= dt; if (streakT <= 0) streak = 0; shake *= Math.exp(-9 * dt); world.heroUp = pos.y - heightAt(pos.x, pos.z); if (spent <= 0) stamina = min(100, stamina + (body.guard ? 14 : 38) * dt); if (on) mana = min(100, mana + 2.5 * dt); else mana = 100;
    if (spell && (spell.t += dt) > 0.25) { const i = spell.i; spell = null; release(i); }
    if (hero.action === 'roll') { const k = Math.exp(-2 * dt); body.vel.x *= k; body.vel.z *= k; }
    hero.guarding = body.guard ? 1 : 0; if (body.guard) { const f = nearest(9); if (f) { let a = atan2(f.pos.x - pos.x, f.pos.z - pos.z) - body.face; a = atan2(sin(a), cos(a)); body.face += a * min(1, dt * 14); } }
    if (on && state === 'play') clock += dt;
    if (swing) {
      swing.t += dt;
      if (swing.ball) { // spin dash: homes in, bounces off what it hits
        const f = swing.f;
        if (f && f.alive && f.state !== 'dying' && swing.t < 0.8) { const dx = f.pos.x - pos.x, dy = f.pos.y + f.y + f.k.h * 0.45 - pos.y - 0.45, dz = f.pos.z - pos.z, d = hypot(dx, dy, dz) || 1; body.vel.x = dx / d * 13; body.vel.z = dz / d * 13; body.vy = dy / d * 13; body.face = atan2(dx, dz); }
        for (const m of live()) if (!swing.hit.has(m) && hypot(m.pos.x - pos.x, m.pos.z - pos.z) < m.k.r + 0.5 && pos.y < m.pos.y + m.y + m.k.h + 0.2) { strike(m, 2 * power(), 4.5, true); body.vy = 5.4; const dx = pos.x - m.pos.x, dz = pos.z - m.pos.z, d = hypot(dx, dz) || 1; body.vel.x = dx / d * 2.6; body.vel.z = dz / d * 2.6; body.dashed = false; body.inv = max(body.inv, 0.35); hero.act(null); swing = null; break; }
        if (swing && body.grounded) { hero.act(null); swing = null; }
      } else {
        const u = swing.t / swing.len, open = swing.slam ? u > 0.46 && u < 0.62 : u > 0.3 && u < 0.62;
        if (open) for (const m of live()) {
          if (swing.hit.has(m) || pos.y > m.pos.y + m.k.h + 0.2) continue; const dx = m.pos.x - pos.x, dz = m.pos.z - pos.z, d = hypot(dx, dz) || 1, front = (dx * sin(body.face) + dz * cos(body.face)) / d;
          if (d - m.k.r < (swing.kick ? 1.1 : 1.35) && (swing.kick || d < m.k.r + 0.4 || front > (swing.slam ? 0.55 : 0.05))) { swing.hit.add(m); strike(m, swing.dmg, swing.slam ? 6 : swing.kick ? 6.5 : 2.6, swing.slam); }
        }
        if (open && swing.slam && !swing.boom) { swing.boom = true; audio.boom(0.5); shake = max(shake, 0.1); fx.spark(pos.x + sin(body.face) * 1.05, pos.y + 0.1, pos.z + cos(body.face) * 1.05, dust, 14, 2.6, 0.5, true); }
        if (swing.t >= swing.len) { const again = swing.again; swing = null; if (again) attack(); }
      }
    } else if (!body.grounded && body.vy < -1 && !body.stun && !hero.action && state === 'play') for (const m of live()) { // land on a head
      const top = m.pos.y + m.y + m.k.h; if (hypot(m.pos.x - pos.x, m.pos.z - pos.z) < m.k.r + 0.18 && pos.y < top + 0.12 && pos.y > top - 0.4) { strike(m, 1, 1.5, true); body.vy = 5.6; body.inv = max(body.inv, 0.3); body.dashed = false; break; }
    }
    if (body.grounded) body.dashed = false;
    // drawn while there is trouble about, slung across the back otherwise
    const danger = (swing && !swing.ball) || body.guard || (on && state === 'play' && nearest(9)); if (hero.weapon >= 0) { const d = !!danger && hero.move < 0; if (d !== hero.armed) hero.equip(hero.weapon, d); }
    fx.slash(hero.edge[0], hero.edge[1], !!swing && !swing.ball && !swing.kick && swing.t > swing.len * 0.26 && swing.t < swing.len * 0.7, hero.weapon === 2 ? HIT : TRAIL);
    for (const b of fx.bolts) if (b.visible) { const u = b.userData; u.t += dt; b.position.addScaledVector(u.v, dt); b.scale.setScalar(1 + sin(u.t * 40) * 0.2); fx.spark(b.position.x, b.position.y, b.position.z, HIT, 1, 0.7, 0.2); const f = live().find((m) => hypot(m.pos.x - b.position.x, m.pos.z - b.position.z) < m.k.r + 0.25 && b.position.y < m.pos.y + m.k.h + 0.3); if (f || u.t > 1.6 || b.position.y < heightAt(b.position.x, b.position.z)) { b.visible = false; audio.boom(0.5); fx.spark(b.position.x, b.position.y, b.position.z, HIT, 24, 4, 0.18); if (f) { strike(f, 3, 4, true, true); for (const m of live()) if (m !== f && hypot(m.pos.x - f.pos.x, m.pos.z - f.pos.z) < 1.5) strike(m, 1, 3, false, true); } } }
    const width = (id, v) => { $(id).style.width = `${v}%`; }; width('stam', stamina); width('mana', mana); $('stam').parentNode.classList.toggle('low', stamina < 15); [...$('spells').children].forEach((b, i) => b.classList.toggle('no', mana < COST[i]));
    if (streak > 2) { $('streak').innerHTML = `${streak}<small>hits</small>`; } $('streak').classList.toggle('on', streak > 2);
    drumClock += dt; const L = LEVELS[level], foe = on && state === 'play' && L.war; audio.drums(foe ? (nearest(12) ? 2 : 1) : 0, drumClock);
    if (!on) { fx.update(dt, null); return; }

    for (const m of foes) { if (m.frozen > 0 && up(m)) { m.frozen -= dt; m.flash = 0; m.mat.emissive.setRGB(0.08, 0.24, 0.5); m.eyeMat.emissiveIntensity = 0.2; if (m.frozen <= 0) fx.spark(m.pos.x, m.pos.y + 0.6, m.pos.z, ICE, 12, 3, 0.1); } else { m.frozen = 0; m.update(dt, world); } }
    for (const m of allies) m.update(dt, world);
    for (const h of fx.hexes) if (h.visible && !h.userData.hit && h.userData.t > 0.95) { h.userData.hit = true; audio.boom(0.35); shake = max(shake, 0.05); if (hypot(pos.x - h.position.x, pos.z - h.position.z) < 1.3 && world.heroUp < 1.6) hurt(null, 0, 0, 1, true); for (const m of allies) if (up(m) && hypot(m.pos.x - h.position.x, m.pos.z - h.position.z) < 1.3) m.hit(1, 0, 0, 0); }
    const alive = [...live(), ...allies.filter(up)]; // nobody stands inside anybody
    for (let i = 0; i < alive.length; i++) {
      const a = alive[i], hx = pos.x - a.pos.x, hz = pos.z - a.pos.z, hd = hypot(hx, hz) || 1e-3, hr = a.k.r + 0.17; if (a.kind !== 'ally' && hd < hr && pos.y < a.pos.y + a.k.h - 0.1 && state === 'play') { pos.x = a.pos.x + hx / hd * hr; pos.z = a.pos.z + hz / hd * hr; }
      for (let j = i + 1; j < alive.length; j++) { const b = alive[j], dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, d = hypot(dx, dz) || 1e-3, r = a.k.r + b.k.r; if (d < r) { const p = (r - d) / 2 / d; a.pos.x -= dx * p; a.pos.z -= dz * p; b.pos.x += dx * p; b.pos.z += dz * p; } }
    }
    collide(pos, 0.2);
    for (const s of fx.spores) if (s.visible) { const u = s.userData; u.t += dt; s.position.addScaledVector(u.v, dt); s.scale.setScalar(1 + sin(u.t * 20) * 0.12); const dx = pos.x - s.position.x, dz = pos.z - s.position.z, d = hypot(dx, dz); if (d < 0.34 && s.position.y > pos.y - 0.1 && s.position.y < pos.y + 1.3) { const v = hypot(u.v.x, u.v.z) || 1; if (u.mine) { /* ours now */ } else if (hurt(null, u.v.x / v, u.v.z / v) === 'parry') { u.mine = true; u.t = 0; const f = u.from; u.v.set(f.pos.x - s.position.x, f.pos.y + f.k.h * 0.55 - s.position.y, f.pos.z - s.position.z).normalize().multiplyScalar(12); } else u.t = 9; }
      const other = u.mine ? live() : allies.filter(up), t = other.find((m) => hypot(m.pos.x - s.position.x, m.pos.z - s.position.z) < m.k.r + 0.12 && s.position.y < m.pos.y + m.k.h + 0.2); if (t) { if (u.mine) strike(t, 4, 4, true, true); else t.hit(1, 0, 0, 0); u.t = 9; } if (u.t > 3 || s.position.y < heightAt(s.position.x, s.position.z)) { s.visible = false; fx.spark(s.position.x, s.position.y, s.position.z, gloom, 9, 1.8, 0.2, true); } }
    if (fx.ringLive) { const dx = pos.x - fx.ringPos.x, dz = pos.z - fx.ringPos.z, d = hypot(dx, dz) || 1; if (Math.abs(d - fx.ring) < 0.4 && world.heroUp < 0.3) hurt(null, dx / d, dz / d, 1, true); }
    fx.update(dt, state === 'play' ? pos : null, (g) => { if (g.bonus) bonus++; else { got++; goal(); } mana = min(100, mana + (g.bonus ? 4 : 12)); audio.gem(g.bonus ? 0 : got); hud(); }, () => { if (hp >= HEARTS) return false; hp++; audio.gem(7); hud(); return true; });
    if (fx.portal.visible && state === 'play' && hypot(fx.portal.position.x - pos.x, fx.portal.position.z - pos.z) < 0.95) cleared();
    if (state === 'won' && showWin && stateT > 1.5) { showWin(); showWin = null; }
    if (state === 'down' && stateT > 1.9) { state = 'over'; panel('Bramble needs a breather', 'The Gloom won this round. The level starts fresh.', [['Try again', () => begin(level)], ['Just explore', leave]]); }
    if (!$('boss').hidden || LEVELS[level].foes.hollow || LEVELS[level].foes.queen) hud(); if (!live().length && pending.length) goal();
    hero.root.visible = !(body.inv > 0 && body.inv < 1.3 && state === 'play' && hits && (body.inv * 11) % 1 < 0.3);
  }

  return {
    foes, allies, fx, begin, leave, update, attack, block, roll, cast,
    swap() { if (on ? state !== 'play' : false) return; const n = on ? owned + 1 : 3; hero.equip((hero.weapon + 1) % n, hero.armed); note(hero.staffNames[hero.weapon], 1200); hud(); }, best: () => best, get on() { return on; }, get paused() { return !$('panel').hidden && state === 'play'; }, get shake() { return shake; }, info: () => ({ state, level, hp, got, need, bonus, hits, foes: left(), stamina, mana, allies: allies.filter(up).length }),
    pause() { if (on && state === 'play' && $('panel').hidden) panel('Paused', LEVELS[level].war ? `War: ${LEVELS[level].name}` : `Level ${level + 1}: ${LEVELS[level].name}`, [['Resume', () => {}], ['Restart level', () => begin(level)], ['Just explore', leave]]); else if (state === 'play' && !$('panel').hidden) $('panel').hidden = true; },
    markers: (dot) => { if (!on) return; for (const g of fx.gems) if (g.on && !g.bonus) dot(g.x, g.z, '#5dffc0', 5); for (const f of live()) dot(f.pos.x, f.pos.z, '#ff4a3a', f.k.boss || f.kind === 'altar' ? 12 : 7); for (const f of allies) if (up(f)) dot(f.pos.x, f.pos.z, '#7fb8ff', 6); if (fx.portal.visible) dot(fx.portal.position.x, fx.portal.position.z, '#fff2b8', 11 + 4 * sin(performance.now() / 160)); },
  };
}
