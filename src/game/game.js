// Adventure mode: five levels of gems and monsters. Clear the woods, then leave through the gate at the Standing Stones.
import * as THREE from 'three';
import { Monster } from './monsters.js';
import { makeFx } from './fx.js';
import { rng, clamp, lerp } from '../util.js';
import { heightAt, edge, pathDist, collide, WATER, STONES, ELDER } from '../world/layout.js';

const $ = (id) => document.getElementById(id), { hypot, sin, cos, atan2, min, max } = Math;
export const LEVELS = [
  { name: 'First Light', gems: 10, foes: { mossling: 4 }, mood: [0xa9bfae, 0xffe3b8, 4.0, 1.0], tip: 'Something is stirring under the roots. Press J or click to fight.' },
  { name: 'Spore Season', gems: 12, foes: { mossling: 4, gloomcap: 3 }, mood: [0xb4c4b8, 0xfff0d6, 3.6, 1.0], tip: 'Gloomcaps spit from a distance. Jump, then attack to dash at them.' },
  { name: 'Thornback Run', gems: 14, foes: { mossling: 3, gloomcap: 2, thornback: 3 }, mood: [0xc9bb98, 0xffd08a, 4.4, 1.02], tip: 'When a Thornback glows, sidestep. It is dazed after a charge.' },
  { name: 'The Long Dusk', gems: 16, foes: { mossling: 5, gloomcap: 4, thornback: 4 }, mood: [0xc79a7c, 0xffa865, 4.2, 1.02], tip: 'The light is going, and they are bolder now.' },
  { name: 'Old Hollow', gems: 8, foes: { mossling: 2, hollow: 1 }, mood: [0x8f86a0, 0xffb596, 3.4, 1.08], tip: 'Old Hollow waits by the Elder Oak. Jump over its shockwave.' },
];
const HEARTS = 5, ORDER = ['mossling', 'gloomcap', 'thornback', 'hollow'], HEART = '<svg viewBox="0 0 24 22" aria-hidden="true"><path d="M12 21C-5 10 3-2 12 5c9-7 17 5 0 16z"/></svg>';
const white = new THREE.Color(2.2, 1.9, 1.2), dust = new THREE.Color(0.42, 0.33, 0.22), gloom = new THREE.Color(1.1, 0.35, 1.5);

/** body: the hero's shared physics state {pos, vel, vy, grounded, face, stun, lock, inv, squash} */
export function makeGame({ scene, sky, renderer, hero, body, audio, note, title, onDance }) {
  const fx = makeFx(scene), pos = body.pos, foes = []; let level = 0, on = false, state = 'off', hp = HEARTS, combo = 0, comboT = 0, swing = null, clock = 0, hits = 0, got = 0, bonus = 0, need = 0, stateT = 0, shake = 0, best = 0, showWin = null;
  try { best = clamp(+localStorage.getItem('bramblewood.level') || 0, 0, LEVELS.length - 1); } catch { /* storage may be blocked */ }
  const save = () => { try { localStorage.setItem('bramblewood.level', best); } catch { /* fine */ } };
  for (const k of ORDER) foes.push(new Monster(k)); // one of each up front, so shaders compile behind the loading screen
  foes.forEach((f) => scene.add(f.root));
  const recruit = (kind, x, z) => { let m = foes.find((f) => f.kind === kind && !f.root.visible); if (!m) { m = new Monster(kind); foes.push(m); scene.add(m.root); } m.spawn(x, z); return m; };
  const live = () => foes.filter((f) => f.alive && f.state !== 'dying');

  // ---------------------------------------------------------------- panels and counters
  $('hearts').innerHTML = HEART.repeat(HEARTS);
  const hud = () => {
    [...$('hearts').children].forEach((h, i) => h.classList.toggle('off', i >= hp)); $('hearts').setAttribute('aria-label', `${hp} of ${HEARTS} hearts`);
    $('gemN').textContent = `${got}/${need}`; const n = live().length; $('foeN').textContent = n ? `${n} left` : 'cleared';
    const b = foes.find((f) => f.kind === 'hollow' && f.alive && f.aware); $('boss').hidden = !b; if (b) $('bossHp').style.width = `${max(0, b.hp / b.k.hp) * 100}%`;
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
    level = i; const L = LEVELS[i], r = rng(101 + i * 37); on = true; state = 'play'; stateT = 0; hp = HEARTS; hits = got = bonus = combo = clock = 0; need = L.gems; swing = null; clear();
    pos.set(0, heightAt(0, 0), 0); body.vel.set(0, 0, 0); body.vy = 0; body.grounded = true; body.stun = body.inv = 0; body.lock = false; hero.act(null); hero.move = -1; onDance(); mood(L.mood);
    // Pick open, dry ground that nothing solid overlaps.
    const spots = [], open = (rad, lo, hi, gap, path) => {
      for (let n = 0; n < 4000; n++) {
        const a = r() * 6.283, d = lerp(lo, hi, Math.sqrt(r())), p = { x: cos(a) * d, z: sin(a) * d }; if (d > edge(p.x, p.z) - 3 || (path && pathDist(p.x, p.z) > path)) continue; p.y = heightAt(p.x, p.z);
        if (p.y < WATER + 0.12 || spots.some((s) => hypot(s.x - p.x, s.z - p.z) < gap)) continue; const q = { ...p }; collide(q, rad); if (hypot(q.x - p.x, q.z - p.z) > 1e-4) continue; spots.push(p); return p;
      } return { x: 6, z: 6, y: heightAt(6, 6) };
    };
    for (let k = 0; k < L.gems; k++) { const p = open(0.5, 6, k < 4 ? 20 : 56, 5, k % 3 ? 3.5 : 0); fx.addGem(p.x, p.y + 0.55, p.z); }
    for (const [kind, n] of Object.entries(L.foes)) for (let k = 0; k < n; k++) { if (kind === 'hollow') recruit(kind, ELDER.x + 7, ELDER.z - 6); else { const p = open(0.9, 15, k < 2 ? 28 : 54, 6, 0); recruit(kind, p.x, p.z); } }
    hud(); title(`Level ${i + 1}: ${L.name}`); note(L.tip, 5500); document.body.classList.add('adventure');
  }
  const clear = () => { foes.forEach((f) => { f.alive = false; f.root.visible = false; }); fx.clear(); $('panel').hidden = true; };
  function leave() { on = false; state = 'off'; clear(); hero.act(null); body.lock = false; body.stun = 0; hero.root.visible = true; mood(LEVELS[0].mood); document.body.classList.remove('adventure'); note('The woods are quiet. Explore as you like.'); }
  function cleared() {
    state = 'won'; stateT = 0; body.lock = true; body.vel.set(0, 0, 0); hero.act(null); hero.move = 1; onDance(); audio.fanfare(); const last = level === LEVELS.length - 1;
    if (!last && level + 1 > best) { best = level + 1; save(); }
    const t = Math.round(clock), stars = 1 + (hits <= 2 ? 1 : 0) + (t < 150 + level * 45 ? 1 : 0), stats = [['Rating', `${stars} of 3 stars`], ['Time', `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`], ['Gems', got + bonus], ['Hits taken', hits]];
    showWin = () => panel(last ? 'The forest is yours again' : `${LEVELS[level].name} cleared`, last ? 'Old Hollow sleeps, and the Gloom has gone back under the roots.' : `Next: ${LEVELS[level + 1].name}`,
      last ? [['Explore in peace', leave], ['Play again from level 1', () => begin(0)]] : [['Next level', () => begin(level + 1)], ['Replay this level', () => begin(level)]], stats);
  }

  // ---------------------------------------------------------------- fighting
  const nearest = (reach, front) => { let b = null, bd = reach; for (const f of live()) { const dx = f.pos.x - pos.x, dz = f.pos.z - pos.z, d = hypot(dx, dz) - f.k.r; if (d < bd && (!front || d < 0.4 || (dx * sin(body.face) + dz * cos(body.face)) / hypot(dx, dz) > front)) { b = f; bd = d; } } return b; };
  const strike = (f, dmg, power) => {
    const dx = f.pos.x - pos.x, dz = f.pos.z - pos.z, d = hypot(dx, dz) || 1, y = f.pos.y + f.k.h * 0.55; audio.hit(dmg); shake = max(shake, 0.05 * dmg); body.stop = 0.05;
    fx.spark(f.pos.x - dx / d * f.k.r, min(y, pos.y + 0.8), f.pos.z - dz / d * f.k.r, white, 10 + dmg * 5, 3.6, 0.13);
    if (f.hit(dmg, dx / d, dz / d, power)) audio.defeat(); hud();
  };
  function attack() {
    if (body.lock || body.stun > 0 || (on && state !== 'play')) return;
    if (!body.grounded) { if (hero.action === 'ball' || body.dashed) return; body.dashed = true; hero.act('ball'); audio.dash(); const f = nearest(7); swing = { ball: true, f, hit: new Set(), t: 0 }; if (!f) { body.vel.x = sin(body.face) * 9; body.vel.z = cos(body.face) * 9; body.vy = max(body.vy, 1.5); } return; }
    if (swing && swing.t < swing.len * 0.72) { swing.again = true; return; }
    combo = comboT > 0 ? (combo + 1) % 3 : 0; const kick = combo === 2, f = nearest(kick ? 2 : 1.8);
    if (f) body.face = atan2(f.pos.x - pos.x, f.pos.z - pos.z);
    hero.act(kick ? 'kick' : combo ? 'punchL' : 'punchR'); audio.swing(kick); hero.move = -1; onDance();
    const push = f && hypot(f.pos.x - pos.x, f.pos.z - pos.z) - f.k.r < 0.5 ? 0.5 : 4.4; body.vel.x = sin(body.face) * push; body.vel.z = cos(body.face) * push;
    swing = { kick, t: 0, len: kick ? 0.46 : 0.3, hit: new Set() }; comboT = 0.75; body.slow = swing.len;
  }
  function hurt(from, dx, dz) {
    if (state !== 'play' || body.inv > 0 || hero.action === 'ball') return;
    hp--; hits++; body.inv = 1.5; body.stun = 0.45; swing = null; shake = 0.16; audio.hurt(); body.vel.set(dx * 6, 0, dz * 6); body.vy = 2.6; body.grounded = false; fx.spark(pos.x, pos.y + 0.7, pos.z, new THREE.Color(1.8, 0.35, 0.3), 14, 3, 0.12);
    hero.act(hp > 0 ? 'hurt' : 'faint'); hero.move = -1; onDance(); $('ouch').classList.remove('go'); void $('ouch').offsetWidth; $('ouch').classList.add('go'); hud();
    if (hp <= 0) { state = 'down'; stateT = 0; body.lock = true; }
  }
  const near = (m) => clamp(1.2 - hypot(m.pos.x - pos.x, m.pos.z - pos.z) / 16);
  const world = {
    hero: pos, heroUp: 0, dead: false, hurt,
    shoot(m, spread) {
      const s = fx.spores.find((q) => !q.visible); if (!s) return; const a = atan2(pos.x - m.pos.x, pos.z - m.pos.z) + spread, y = m.pos.y + (m.kind === 'hollow' ? 1.6 : 0.95), d = max(1, hypot(pos.x - m.pos.x, pos.z - m.pos.z)), v = 5.6;
      s.position.set(m.pos.x + sin(a) * (m.k.r + 0.2), y, m.pos.z + cos(a) * (m.k.r + 0.2)); s.userData.v.set(sin(a) * v, (pos.y + 0.6 - y) / (d / v), cos(a) * v); s.userData.t = 0; s.visible = true; fx.spark(s.position.x, y, s.position.z, gloom, 8, 1.5, 0.16, true);
    },
    ring(m) { fx.ringAt(m.pos); shake = 0.22; for (let i = 0; i < 4; i++) fx.spark(m.pos.x + sin(m.face + i) * 1.4, m.pos.y + 0.1, m.pos.z + cos(m.face + i) * 1.4, dust, 7, 3, 0.5, true); },
    summon(m) { note('Old Hollow calls for help'); audio.monster('hollow', 1); for (let i = 0; i < 3; i++) { const p = { x: m.pos.x + sin(i * 2.1) * 3.5, y: 0, z: m.pos.z + cos(i * 2.1) * 3.5 }; collide(p, 0.5); const q = recruit('mossling', p.x, p.z); q.aware = true; fx.spark(p.x, heightAt(p.x, p.z) + 0.3, p.z, gloom, 14, 2.5, 0.3, true); } hud(); },
    puff(x, y, z) { fx.spark(x, y, z, dust, 2, 1.4, 0.42, true); },
    sound(name, m) { audio.monster(name, near(m)); },
    gone(m) {
      fx.spark(m.pos.x, m.pos.y + 0.4, m.pos.z, gloom, m.kind === 'hollow' ? 50 : 18, 3, 0.34, true); const n = { mossling: 1, gloomcap: 2, thornback: 3, hollow: 14 }[m.kind];
      for (let i = 0; i < n; i++) fx.addGem(m.pos.x, m.pos.y + 0.5, m.pos.z, true); if (hp < HEARTS && Math.random() < 0.5) fx.addHeart(m.pos.x, m.pos.z); hud(); goal();
    },
  };
  function goal() {
    if (state !== 'play' || fx.portal.visible) return; const n = live().length;
    if (!n && got >= need) { fx.openPortal(STONES.x + 3, STONES.z + 2.6, atan2(-STONES.x, -STONES.z)); audio.gate(); note('The gate is open at the Standing Stones', 6000); } else if (!n) note(`All monsters beaten. ${need - got} gem${need - got === 1 ? '' : 's'} to find`, 3500); else if (got >= need) note(`All gems found. ${n} monster${n === 1 ? '' : 's'} left`, 3500);
  }

  function update(dt) {
    body.inv = max(0, body.inv - dt); comboT -= dt; stateT += dt; shake *= Math.exp(-9 * dt); world.heroUp = pos.y - heightAt(pos.x, pos.z); world.dead = state !== 'play';
    if (on && state === 'play') clock += dt;
    if (swing) {
      swing.t += dt;
      if (swing.ball) { // spin dash: homes in, bounces off what it hits
        const f = swing.f;
        if (f && f.alive && f.state !== 'dying' && swing.t < 0.8) { const dx = f.pos.x - pos.x, dy = f.pos.y + f.y + f.k.h * 0.45 - pos.y - 0.45, dz = f.pos.z - pos.z, d = hypot(dx, dy, dz) || 1; body.vel.x = dx / d * 13; body.vel.z = dz / d * 13; body.vy = dy / d * 13; body.face = atan2(dx, dz); }
        for (const m of live()) if (!swing.hit.has(m) && hypot(m.pos.x - pos.x, m.pos.z - pos.z) < m.k.r + 0.5 && pos.y < m.pos.y + m.y + m.k.h + 0.2) { strike(m, 2, 4.5); body.vy = 5.4; const dx = pos.x - m.pos.x, dz = pos.z - m.pos.z, d = hypot(dx, dz) || 1; body.vel.x = dx / d * 2.6; body.vel.z = dz / d * 2.6; body.dashed = false; body.inv = max(body.inv, 0.35); hero.act(null); swing = null; break; }
        if (swing && body.grounded) { hero.act(null); swing = null; }
      } else {
        if (swing.t > 0.07 && swing.t < swing.len * 0.7) for (const m of live()) { if (swing.hit.has(m) || pos.y > m.pos.y + m.k.h + 0.2) continue; const dx = m.pos.x - pos.x, dz = m.pos.z - pos.z, d = hypot(dx, dz); if (d - m.k.r < (swing.kick ? 1.15 : 0.95) && (swing.kick || d < m.k.r + 0.35 || (dx * sin(body.face) + dz * cos(body.face)) / d > 0.35)) { swing.hit.add(m); strike(m, swing.kick ? 2 : 1, swing.kick ? 7.5 : 3.2); } }
        if (swing.t >= swing.len) { const again = swing.again; swing = null; if (again) attack(); }
      }
    } else if (!body.grounded && body.vy < -1 && !body.stun && state === 'play') for (const m of live()) { // land on a head
      const top = m.pos.y + m.y + m.k.h; if (hypot(m.pos.x - pos.x, m.pos.z - pos.z) < m.k.r + 0.18 && pos.y < top + 0.12 && pos.y > top - 0.4) { strike(m, 1, 1.5); body.vy = 5.6; body.inv = max(body.inv, 0.3); body.dashed = false; break; }
    }
    if (body.grounded) body.dashed = false;
    if (!on) { fx.update(dt, null); return; }

    for (const m of foes) m.update(dt, world);
    const alive = live(); // nobody stands inside anybody
    for (let i = 0; i < alive.length; i++) {
      const a = alive[i], hx = pos.x - a.pos.x, hz = pos.z - a.pos.z, hd = hypot(hx, hz) || 1e-3, hr = a.k.r + 0.17; if (hd < hr && pos.y < a.pos.y + a.k.h - 0.1 && state === 'play') { pos.x = a.pos.x + hx / hd * hr; pos.z = a.pos.z + hz / hd * hr; }
      for (let j = i + 1; j < alive.length; j++) { const b = alive[j], dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, d = hypot(dx, dz) || 1e-3, r = a.k.r + b.k.r; if (d < r) { const p = (r - d) / 2 / d; a.pos.x -= dx * p; a.pos.z -= dz * p; b.pos.x += dx * p; b.pos.z += dz * p; } }
    }
    collide(pos, 0.2);
    for (const s of fx.spores) if (s.visible) { const u = s.userData; u.t += dt; s.position.addScaledVector(u.v, dt); s.scale.setScalar(1 + sin(u.t * 20) * 0.12); const dx = pos.x - s.position.x, dz = pos.z - s.position.z, d = hypot(dx, dz); if (d < 0.34 && s.position.y > pos.y - 0.1 && s.position.y < pos.y + 1.3) { hurt(null, u.v.x / 5.6, u.v.z / 5.6); u.t = 9; } if (u.t > 3 || s.position.y < heightAt(s.position.x, s.position.z)) { s.visible = false; fx.spark(s.position.x, s.position.y, s.position.z, gloom, 9, 1.8, 0.2, true); } }
    if (fx.ringLive) { const dx = pos.x - fx.ringPos.x, dz = pos.z - fx.ringPos.z, d = hypot(dx, dz) || 1; if (Math.abs(d - fx.ring) < 0.4 && world.heroUp < 0.3) hurt(null, dx / d, dz / d); }
    fx.update(dt, state === 'play' ? pos : null, (g) => { if (g.bonus) bonus++; else { got++; goal(); } audio.gem(g.bonus ? 0 : got); hud(); }, () => { if (hp >= HEARTS) return false; hp++; audio.gem(7); hud(); return true; });
    if (fx.portal.visible && state === 'play' && hypot(fx.portal.position.x - pos.x, fx.portal.position.z - pos.z) < 0.95) cleared();
    if (state === 'won' && showWin && stateT > 1.5) { showWin(); showWin = null; }
    if (state === 'down' && stateT > 1.9) { state = 'over'; panel('Bramble needs a breather', 'The Gloom won this round. The level starts fresh.', [['Try again', () => begin(level)], ['Just explore', leave]]); }
    if (!$('boss').hidden || level === LEVELS.length - 1) hud();
    hero.root.visible = !(body.inv > 0 && body.inv < 1.45 && state === 'play' && hits && (body.inv * 11) % 1 < 0.3);
  }

  return {
    foes, fx, begin, leave, update, attack, best: () => best, get on() { return on; }, get paused() { return !$('panel').hidden && state === 'play'; }, get shake() { return shake; }, info: () => ({ state, level, hp, got, need, bonus, hits, foes: live().length }),
    pause() { if (on && state === 'play' && $('panel').hidden) panel('Paused', `Level ${level + 1}: ${LEVELS[level].name}`, [['Resume', () => {}], ['Restart level', () => begin(level)], ['Just explore', leave]]); else if (state === 'play' && !$('panel').hidden) $('panel').hidden = true; },
    markers: (dot) => { if (!on) return; for (const g of fx.gems) if (g.on && !g.bonus) dot(g.x, g.z, '#5dffc0', 5); for (const f of live()) dot(f.pos.x, f.pos.z, '#ff4a3a', f.kind === 'hollow' ? 12 : 7); if (fx.portal.visible) dot(fx.portal.position.x, fx.portal.position.z, '#fff2b8', 11 + 4 * sin(performance.now() / 160)); },
  };
}
