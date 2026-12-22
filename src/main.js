import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { shared, clamp, lerp, damp, smooth } from './util.js';
import { heightAt, maskAt, edge, collide, colliders, masks, N, SIZE, WATER, POND, STONES, ELDER, CAMP } from './world/layout.js';
import { makeSky } from './world/sky.js';
import { makeGround, makePond } from './world/ground.js';
import { makeForest, makeGrass, makeUndergrowth } from './world/plants.js';
import { makeProps, makeAir } from './world/props.js';
import { Hero } from './hero/hero.js';
import { MOVES } from './hero/moves.js';
import { makeWar } from './world/war.js';
import { makeGame, WAR } from './game/game.js';
import { makeInput } from './input.js';
import { makeAudio } from './audio.js';

const $ = (id) => document.getElementById(id);
const canvas = $('view'), go = $('go');
const breathe = () => new Promise((r) => setTimeout(r, 16));

boot().catch((e) => {
  console.error(e);
  go.textContent = 'This browser could not start WebGL 2. Try a current Chrome, Edge, Firefox or Safari.';
});

async function boot() {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, 0.12, 420);
  const loaded = new Promise((r) => { THREE.DefaultLoadingManager.onLoad = r; });

  const sky = makeSky(scene, renderer);
  scene.add(makeGround(), makePond()); await breathe();
  const trees = makeForest(scene); await breathe();
  await makeUndergrowth(scene, trees); await breathe();
  const props = makeProps(scene, trees); makeAir(scene);
  const war = makeWar(scene, props.wood);
  const grass = [makeGrass(30, 15000, 6, 0.0085, 0.2, 1), makeGrass(76, 26000, 5, 0.017, 0.24, 2)];
  scene.add(...grass); await breathe();
  const hero = new Hero(12);
  scene.add(hero.root, ...hero.tails.map((t) => t.mesh)); await breathe();

  // ---------------------------------------------------------------- post-processing and quality
  const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(256, 256), 0.16, 0.7, 1.0));
  composer.addPass(new OutputPass());
  composer.addPass(new ShaderPass({
    uniforms: { tDiffuse: { value: null } },
    vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: `varying vec2 vU; uniform sampler2D tDiffuse; void main(){ vec3 c=texture2D(tDiffuse,vU).rgb; float l=dot(c,vec3(.3,.59,.11));
      c=mix(vec3(l),c,1.12); c=mix(c,c*vec3(1.05,1.01,.92),smoothstep(.3,.9,l)); c=mix(c,c*vec3(.93,1.,1.05),smoothstep(.35,.0,l));
      vec2 q=vU-.5; c*=1.-dot(q,q)*.55; gl_FragColor=vec4(c,1.); }`,
  }));
  const LEVELS = [
    { name: 'low', dpr: 0.9, shadow: 1024, grass: 0.4, shell: 3, post: false },
    { name: 'medium', dpr: 1.15, shadow: 2048, grass: 0.7, shell: 2, post: true },
    { name: 'high', dpr: 1.75, shadow: 4096, grass: 1, shell: 1, post: true },
  ];
  let level = matchMedia('(pointer:coarse)').matches ? 1 : 2, L = LEVELS[level], autoQ = true;
  const resize = () => {
    const w = innerWidth, h = innerHeight, d = Math.min(devicePixelRatio, L.dpr);
    renderer.setPixelRatio(d); renderer.setSize(w, h, false); composer.setPixelRatio(d); composer.setSize(w, h);
    camera.aspect = w / h; camera.fov = w < h ? 62 : 50; camera.updateProjectionMatrix();
  };
  const setLevel = (i) => {
    level = i; L = LEVELS[i];
    sky.sun.shadow.mapSize.set(L.shadow, L.shadow); sky.sun.shadow.map?.dispose(); sky.sun.shadow.map = null;
    for (const g of grass) g.geometry.instanceCount = Math.round(g.geometry.attributes.seed.count * L.grass);
    scene.traverse((o) => { if (o.userData.softShadow) o.castShadow = i === 2; }); // background shadows only on high
    hero.shells.forEach((s, k) => { s.visible = k % L.shell === 0; });
    $('bQual').textContent = `Graphics: ${L.name}`; resize();
  };
  setLevel(level); addEventListener('resize', resize);

  // ---------------------------------------------------------------- interface
  const audio = makeAudio();
  let playing = false, noteUntil = 0;
  const note = (s, ms = 2200) => { $('note').textContent = s; $('note').classList.add('on'); noteUntil = performance.now() + ms; };
  const buttons = MOVES.map((m, i) => {
    const b = document.createElement('button'), k = document.createElement('b'); k.textContent = i + 1; b.append(k, m.name); b.setAttribute('aria-pressed', 'false');
    b.onclick = () => { choose(i); b.blur(); }; $('moves').append(b); return b;
  });
  const showMove = () => buttons.forEach((b, k) => b.setAttribute('aria-pressed', k === hero.move));
  const choose = (i) => { if (!playing || body.lock) return; if (i < 0) hero.move = -1; else hero.play(i); showMove(); };
  const sound = () => { const on = audio.toggle(); $('bSound').textContent = on ? 'Sound on' : 'Sound off'; $('bSound').setAttribute('aria-pressed', on); };
  const help = () => { $('help').hidden = !$('help').hidden; };
  let wantJump = 0;
  const input = makeInput(canvas, { move: choose, jump: () => { if (playing) wantJump = 0.14; }, attack: () => { if (playing && !game.paused) game.attack(); }, pause: () => playing && game.pause(), block: (v) => game.block(playing && v), roll: () => { if (playing && !game.paused) game.roll(); }, cast: (i) => { if (playing && !game.paused) game.cast(i); }, swap: () => playing && game.swap(), sound, help });
  $('bSound').onclick = (e) => { sound(); e.currentTarget.blur(); };
  $('bHelp').onclick = (e) => { help(); e.currentTarget.blur(); };
  $('bQual').onclick = (e) => { autoQ = false; setLevel((level + 2) % 3); e.currentTarget.blur(); };
  $('jump').addEventListener('pointerdown', () => { wantJump = 0.14; });
  $('roll').addEventListener('pointerdown', () => { if (playing && !game.paused) game.roll(); });
  $('guard').addEventListener('pointerdown', (e) => { e.currentTarget.setPointerCapture(e.pointerId); game.block(playing); }); for (const n of ['pointerup', 'pointercancel']) $('guard').addEventListener(n, () => game.block(false));
  [...$('spells').children].forEach((b, i) => { b.onclick = () => { if (playing && !game.paused) game.cast(i); b.blur(); }; });
  $('hit').addEventListener('pointerdown', () => { if (playing && !game.paused) game.attack(); });

  // Map: painted once from the same data that shapes the world.
  const mapCtx = $('map').getContext('2d'), base = document.createElement('canvas'); base.width = base.height = 300;
  const MR = 72; { // metres shown from centre to rim
    const x = base.getContext('2d'), im = x.createImageData(300, 300);
    for (let j = 0; j < 300; j++) for (let i = 0; i < 300; i++) {
      const wx = (i / 150 - 1) * MR, wz = (j / 150 - 1) * MR, k = (Math.round((wz / SIZE + 0.5) * N) * (N + 1) + Math.round((wx / SIZE + 0.5) * N)) * 4, out = Math.hypot(wx, wz) > edge(wx, wz);
      let c = [88 + masks[k + 1] * 0.05, 112 + masks[k + 1] * 0.08, 62]; if (masks[k] > 120) c = [196, 168, 116]; if (heightAt(wx, wz) < WATER) c = [70, 118, 130]; if (out) c = [38, 54, 36];
      im.data.set([...c, 235], (j * 300 + i) * 4);
    }
    x.putImageData(im, 0, 0); x.fillStyle = 'rgba(36,58,30,.85)';
    for (const t of trees) { x.beginPath(); x.arc((t.x / MR + 1) * 150, (t.z / MR + 1) * 150, 4.5, 0, 7); x.fill(); }
    x.fillStyle = '#f6efdc'; for (const p of [STONES, ELDER, CAMP]) { x.beginPath(); x.arc((p.x / MR + 1) * 150, (p.z / MR + 1) * 150, 6, 0, 7); x.fill(); }
  }
  const drawMap = () => {
    mapCtx.clearRect(0, 0, 300, 300); mapCtx.drawImage(base, 0, 0);
    game.markers((x, z, c, r) => { mapCtx.fillStyle = c; mapCtx.strokeStyle = 'rgba(10,18,10,.8)'; mapCtx.lineWidth = 2; mapCtx.beginPath(); mapCtx.arc((x / MR + 1) * 150, (z / MR + 1) * 150, r, 0, 7); mapCtx.fill(); mapCtx.stroke(); });
    mapCtx.save(); mapCtx.translate((pos.x / MR + 1) * 150, (pos.z / MR + 1) * 150); mapCtx.rotate(-hero.root.rotation.y + Math.PI);
    mapCtx.fillStyle = '#ffb13d'; mapCtx.strokeStyle = '#2a1a04'; mapCtx.lineWidth = 3; mapCtx.beginPath(); mapCtx.moveTo(0, -16); mapCtx.lineTo(11, 12); mapCtx.lineTo(0, 6); mapCtx.lineTo(-11, 12); mapCtx.closePath(); mapCtx.stroke(); mapCtx.fill(); mapCtx.restore();
  };
  const PLACES = [[POND, 'Mirror Pond'], [STONES, 'The Standing Stones'], [ELDER, 'The Elder Oak'], [CAMP, 'Wanderer’s Camp']]; let here = null, placeUntil = 0;
  const title = (s, ms = 2800) => { $('place').textContent = s; $('place').classList.add('on'); placeUntil = performance.now() + ms; };

  // ---------------------------------------------------------------- movement
  const pos = hero.root.position.set(0, heightAt(0, 0), 0), vel = new THREE.Vector3();
  const cam = { yaw: 0.45, pitch: 0.13, dist: 3.1, d: 3.1, look: new THREE.Vector3().copy(pos) };
  /** Shared with the fighting code. stun, inv and slow are seconds left; lock ignores input. */
  const body = { pos, vel, vy: 0, grounded: true, face: 0.25, squash: 0, stun: 0, inv: 0, slow: 0, stop: 0, lock: false, dashed: false };
  body.yaw = () => cam.yaw;
  let stepN = 0, slopeS = 0; hero.root.rotation.y = body.face; hero.move = 2;
  const game = makeGame({ scene, sky, war, renderer, hero, body, audio, note, title, onDance: showMove });

  const floorAt = (x, z, y) => {
    let f = heightAt(x, z);
    for (const c of colliders) { if (c.h > 1.2) continue; const d2 = (c.x - x) ** 2 + (c.z - z) ** 2; if (d2 < c.r * c.r * 0.9) { const top = heightAt(c.x, c.z) + c.h; if (y > top - 0.16) f = Math.max(f, top); } }
    return f;
  };
  function walk(dt) {
    const s = input.read(dt), drive = playing && !body.lock && body.stun <= 0 && !hero.action ? s.mag : 0; body.want = s.mag ? [s.x, s.y] : null;
    body.stun = Math.max(0, body.stun - dt); body.slow = Math.max(0, body.slow - dt);
    const wade = clamp((WATER - pos.y) / 0.4), top = (s.run ? 8.2 : 4.0) * (s.stick ? smooth(0.05, 0.9, s.mag) : 1) * (1 - wade * 0.45) * (body.guard ? 0.42 : 1);
    const sy = Math.sin(cam.yaw), cy = Math.cos(cam.yaw); // camera sits at +(sy,cy) from the hero
    const dx = -sy * s.y + cy * s.x, dz = -cy * s.y - sy * s.x, k = damp(hero.action === 'ball' || hero.action === 'roll' ? 0.4 : body.stun > 0 || body.slow > 0 ? 5 : body.grounded ? (drive ? 9 : 12) : 3, dt);
    vel.x += ((drive ? dx * top : 0) - vel.x) * k; vel.z += ((drive ? dz * top : 0) - vel.z) * k;
    const px = pos.x, pz = pos.z;
    pos.x += vel.x * dt; pos.z += vel.z * dt;

    if (collide(pos, 0.2) && drive) note('The fence marks the edge of Bramblewood'); // nobody gets past, however they got here
    if (dt > 0) { const f = Math.min(1, Math.hypot(pos.x - px, pos.z - pz) / dt / Math.max(0.01, Math.hypot(vel.x, vel.z))); if (f < 0.9) { vel.x = lerp(vel.x, (pos.x - px) / dt, 0.4); vel.z = lerp(vel.z, (pos.z - pz) / dt, 0.4); } }

    const floor = floorAt(pos.x, pos.z, pos.y);
    wantJump -= dt;
    if (body.grounded && wantJump > 0 && !body.lock && body.stun <= 0) { body.vy = 5.3; body.grounded = false; wantJump = 0; audio.jump(); }
    if (body.grounded) { if (pos.y - floor > 0.35) { body.grounded = false; body.vy = 0; } else pos.y += (floor - pos.y) * damp(22, dt); } else {
      body.vy -= 14.5 * dt; pos.y += body.vy * dt; if (pos.y <= floor && body.vy < 0) { pos.y = floor; body.grounded = true; if (body.vy < -3) { audio.land(); body.squash = 1; } body.vy = 0; }
    }
    const speed = Math.hypot(vel.x, vel.z);
    if (drive && speed > 0.2 && !body.guard) { let d = Math.atan2(vel.x, vel.z) - body.face; d = Math.atan2(Math.sin(d), Math.cos(d)); body.face += d * damp(12, dt); if (performance.now() / 1000 - s.lastLook > 1.4) cam.yaw += -s.x * dt * 0.7; }
    hero.root.rotation.y = body.face;
    const sl = speed > 0.4 ? (heightAt(pos.x + vel.x / speed * 0.5, pos.z + vel.z / speed * 0.5) - heightAt(pos.x, pos.z)) / 0.5 : 0; slopeS += (sl - slopeS) * damp(6, dt);
    const n = Math.floor(hero.phase * 2 + 0.2);
    if (n !== stepN) { stepN = n; if (body.grounded && speed > 0.6) audio.foot(pos.y < WATER - 0.02 ? 'water' : maskAt(pos.x, pos.z, 0) > 0.5 ? 'path' : 'grass', 0.55 + speed * 0.07); }
    return speed;
  }
  function moveCamera(dt, speed) {
    cam.yaw += input.yaw; cam.pitch = clamp(cam.pitch + input.pitch, -0.18, 1.15); input.yaw = input.pitch = 0;
    cam.dist = clamp(cam.dist * input.zoom, 1.7, 8.5); input.zoom = 1;
    cam.d += (cam.dist * (1 + smooth(4.5, 8, speed) * 0.16) - cam.d) * damp(5, dt);
    const tx = pos.x, ty = pos.y + lerp(0.92, 0.72, clamp((cam.d - 1.7) / 3)) + (hero.lift || 0) * 0.65, tz = pos.z;
    cam.look.x += (tx - cam.look.x) * damp(14, dt); cam.look.z += (tz - cam.look.z) * damp(14, dt); cam.look.y += (ty - cam.look.y) * damp(9, dt);
    const c = Math.cos(cam.pitch); camera.position.set(cam.look.x + Math.sin(cam.yaw) * c * cam.d, cam.look.y + Math.sin(cam.pitch) * cam.d, cam.look.z + Math.cos(cam.yaw) * c * cam.d);
    camera.position.y = Math.max(camera.position.y, Math.max(heightAt(camera.position.x, camera.position.z), WATER) + 0.3);
    camera.lookAt(cam.look);
    if (game.shake > 0.004) { const q = game.shake, t = shared.uTime.value * 60; camera.position.x += Math.sin(t * 1.1) * q * 0.4; camera.position.y += Math.sin(t * 1.7) * q * 0.4; }
    if (!playing) { const wide = innerWidth > innerHeight; camera.setViewOffset(innerWidth, innerHeight, wide ? -innerWidth * 0.17 : 0, wide ? 0 : innerHeight * 0.17, innerWidth, innerHeight); } else if (camera.view?.enabled) camera.clearViewOffset();
  }

  // ---------------------------------------------------------------- loop
  let last = performance.now(), fpsT = 0, fpsN = 0, mapT = 0;
  function tick(dt) {
    if (game.paused) dt = 0;
    if (body.stop > 0) { body.stop -= dt; dt *= 0.12; }
    if (body.slowmo > 0) { body.slowmo -= dt; dt *= 0.3; } // a beat of hit-stop sells the punch
    shared.uTime.value += dt;
    const speed = walk(dt);
    body.squash *= Math.exp(-9 * dt); hero.root.scale.set(1 + body.squash * 0.05, 1 - body.squash * 0.09, 1 + body.squash * 0.05);
    game.update(dt);
    hero.update(dt, { speed, grounded: body.grounded, vy: body.vy, slope: slopeS });
    shared.uPlayer.value.set(pos.x, pos.y + 0.75, pos.z);
    moveCamera(dt, speed); sky.follow(pos); props.update(shared.uTime.value);
    audio.groove(playing && hero.move === 1 && speed < 0.25 && body.grounded, hero.moveT);
    const now = performance.now();
    if (playing) {
      const p = PLACES.find(([q]) => Math.hypot(pos.x - q.x, pos.z - q.z) < q.r + 3)?.[1] ?? null;
      if (p !== here) { here = p; if (p && now > placeUntil) title(p); }
      if (now > placeUntil) $('place').classList.remove('on'); if (now > noteUntil) $('note').classList.remove('on');
      if ((mapT += dt) > 0.05) { mapT = 0; drawMap(); }
    }
  }
  const render = () => (L.post ? composer.render() : renderer.render(scene, camera));
  function frame(now) {
    const raw = (now - last) / 1000; last = now;
    tick(Math.min(raw, 0.05)); render();
    if (autoQ && playing && raw < 0.5 && document.visibilityState === 'visible') { // step down once if the machine is struggling
      fpsT += raw; if (++fpsN >= 90) { if (fpsN / fpsT < 38 && level > 0) { setLevel(level - 1); note(`Graphics set to ${L.name} for smoother play`); } fpsT = fpsN = 0; }
    }
  }
  await loaded; await renderer.compileAsync(scene, camera);
  if (location.hash === '#debug') window.game = { THREE, renderer, scene, camera, hero, cam, pos, vel, input, tick, render, setLevel, edge, heightAt, choose, body, game, audio, setFace: (f) => { body.face = f; }, play: () => start(false) };
  if (location.hash !== '#debug') renderer.setAnimationLoop(frame);
  const start = (fight, level) => {
    if (playing) return; playing = true; document.body.classList.remove('title'); document.activeElement?.blur(); audio.start().catch(() => {});
    hero.move = -1; showMove(); cam.dist = fight ? 4.7 : 3.9; cam.pitch = 0.26; fpsT = fpsN = 0;
    if (fight) game.begin(level ?? game.best());
  };
  go.disabled = false; go.textContent = game.best() ? `Continue at level ${game.best() + 1}` : 'Start the adventure'; go.onclick = () => start(true);
  $('war').hidden = false; $('war').onclick = () => start(true, WAR);
  $('calm').hidden = false; $('calm').onclick = () => start(false);
}
