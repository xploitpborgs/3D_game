import * as THREE from 'three';
import { shared, patch, glslNoise, damp } from '../util.js';
import { heightAt } from '../world/layout.js';

const GEM_COLORS = [0x23e0a0, 0xff3f6e, 0x4aa8ff, 0xffc02e, 0xb565ff].map((c) => new THREE.Color(c));
const PI2 = Math.PI / 2, MAX = 96, P = 260;

export function makeFx(scene) {
  // ---- gems: one faceted stone, many copies, each with a soft column of light so it can be spotted from afar
  const cut = new THREE.LatheGeometry([[0, -0.2], [0.15, 0.03], [0.15, 0.06], [0.095, 0.125], [0, 0.125]].map((p) => new THREE.Vector2(...p)), 8).toNonIndexed(); cut.computeVertexNormals();
  const gemMat = patch(new THREE.MeshStandardMaterial({ roughness: 0.08, metalness: 0.15, flatShading: true, envMapIntensity: 2.2 }), 'gem', (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float fc = pow(1.-abs(dot(normalize(vViewPosition), normal)), 1.5); totalEmissiveRadiance += diffuseColor.rgb*(.35+1.1*fc);`);
  });
  const mesh = new THREE.InstancedMesh(cut, gemMat, MAX); mesh.castShadow = true; mesh.frustumCulled = false;
  const beamMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 u; varying vec3 c; void main(){ u=uv; c=instanceColor; vec4 w=instanceMatrix*vec4(0.,0.,0.,1.); vec3 r=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0])); w.xyz+=r*position.x*length(instanceMatrix[0].xyz)+vec3(0.,position.y*length(instanceMatrix[1].xyz),0.); gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: 'varying vec2 u; varying vec3 c; void main(){ float x=1.-abs(u.x*2.-1.); gl_FragColor=vec4(c*x*x*pow(1.-u.y,1.6)*.42,1.); }',
  });
  const beams = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.34, 1).translate(0, 0.5, 0), beamMat, MAX); beams.frustumCulled = false;
  const gems = Array.from({ length: MAX }, () => ({ on: false })), o = new THREE.Object3D(), zero = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < MAX; i++) { mesh.setMatrixAt(i, zero); beams.setMatrixAt(i, zero); mesh.setColorAt(i, GEM_COLORS[0]); beams.setColorAt(i, GEM_COLORS[0]); }

  // ---- hearts dropped by monsters
  const hs = new THREE.Shape(); hs.moveTo(0, -0.14); hs.bezierCurveTo(-0.26, 0.05, -0.13, 0.22, 0, 0.09); hs.bezierCurveTo(0.13, 0.22, 0.26, 0.05, 0, -0.14);
  const heartGeo = new THREE.ExtrudeGeometry(hs, { depth: 0.05, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 3 }).translate(0, 0, -0.025);
  const heartMat = new THREE.MeshStandardMaterial({ color: 0xff2f4a, emissive: 0xff1030, emissiveIntensity: 0.7, roughness: 0.25 });
  const hearts = Array.from({ length: 6 }, () => { const m = new THREE.Mesh(heartGeo, heartMat); m.visible = false; m.castShadow = true; scene.add(m); return m; });

  // ---- sparks and dust
  const pg = new THREE.BufferGeometry(), pp = new Float32Array(P * 3).fill(-99), pc = new Float32Array(P * 4), parts = Array.from({ length: P }, () => ({ life: 0, v: new THREE.Vector3() })); let head = 0;
  pg.setAttribute('position', new THREE.BufferAttribute(pp, 3)); pg.setAttribute('tint', new THREE.BufferAttribute(pc, 4));
  const points = new THREE.Points(pg, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { h: { value: 800 } },
    vertexShader: 'attribute vec4 tint; varying vec4 c; uniform float h; void main(){ c=tint; vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_PointSize=h*abs(tint.a)/-p.z; }',
    fragmentShader: 'varying vec4 c; void main(){ float d=length(gl_PointCoord-.5)*2.; if(d>1.) discard; float a=pow(1.-d,1.4); gl_FragColor=vec4(c.rgb, c.a<0. ? a*.35 : a); }',
  })); points.frustumCulled = false;

  // ---- spores, shockwaves, the way out
  const sporeMat = new THREE.MeshStandardMaterial({ color: 0x2a0b30, emissive: 0xc23cff, emissiveIntensity: 1.8, roughness: 0.4 }), sg = new THREE.IcosahedronGeometry(0.15, 2);
  const spores = Array.from({ length: 18 }, () => { const m = new THREE.Mesh(sg, sporeMat); m.visible = false; m.userData.v = new THREE.Vector3(); scene.add(m); return m; });
  const wave = new THREE.Mesh(new THREE.TorusGeometry(1, 0.05, 8, 72).rotateX(PI2), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 1.1, 0.25), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); wave.visible = false;
  const portal = new THREE.Group(), swirl = new THREE.ShaderMaterial({
    uniforms: shared, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 u; void main(){ u=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 u; uniform float uTime; ${glslNoise} void main(){ float r=length(u), a=atan(u.y,u.x); float n=fbm(vec2(a*1.6+r*5.-uTime*1.4, r*4.-uTime*.7)); float e=smoothstep(1.,.8,r); gl_FragColor=vec4(mix(vec3(.1,.9,.7),vec3(1.,.85,.4),n*r*1.3)*(n*1.5*r+pow(r,7.)*1.2+.04)*e*.6,1.); }`,
  });
  const disc = new THREE.Mesh(new THREE.CircleGeometry(1.15, 48), swirl), rim = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.055, 10, 60), new THREE.MeshStandardMaterial({ color: 0x30281a, emissive: 0xffc860, emissiveIntensity: 1.6 }));
  const pillar = new THREE.InstancedMesh(new THREE.PlaneGeometry(2.6, 26).translate(0, 13, 0), beamMat, 1); pillar.setMatrixAt(0, new THREE.Matrix4()); pillar.setColorAt(0, new THREE.Color(1.3, 1.1, 0.6)); pillar.frustumCulled = false;
  // the beam shader reads scale from the matrix, so unit scale keeps the plane's own size
  disc.position.y = rim.position.y = 1.35; portal.add(disc, rim); portal.visible = pillar.visible = false;
  scene.add(mesh, beams, points, wave, portal, pillar);

  // ---- witchcraft: fire bolts, frost, lightning, cursed ground, and the arc a swung staff leaves behind
  const glow = (r, g, b, more = {}) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, ...more });
  const bolts = Array.from({ length: 8 }, () => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.17, 2), glow(4, 1.5, 0.35)); m.visible = false; m.userData.v = new THREE.Vector3(); scene.add(m); return m; });
  const frost = new THREE.Mesh(wave.geometry, glow(0.5, 1.6, 3)); frost.visible = false; scene.add(frost);
  const strikes = Array.from({ length: 6 }, () => { const p = []; let x = 0, z = 0; for (let y = 0; y < 15; y++) { const nx = (Math.random() - 0.5) * 0.9, nz = (Math.random() - 0.5) * 0.9, w = 0.055; for (const [ox, oz] of [[w, 0], [0, w]]) p.push(x - ox, y, z - oz, x + ox, y, z + oz, nx + ox, y + 1, nz + oz, x - ox, y, z - oz, nx + ox, y + 1, nz + oz, nx - ox, y + 1, nz - oz); x = nx; z = nz; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); const m = new THREE.Mesh(g, glow(3, 3.4, 6, { side: THREE.DoubleSide })); m.visible = false; m.userData.t = 0; scene.add(m); return m; });
  const hexGeo = new THREE.CylinderGeometry(1, 1, 1, 40, 1, true).translate(0, 0.5, 0), hexes = Array.from({ length: 12 }, () => {
    const m = new THREE.Mesh(hexGeo, new THREE.ShaderMaterial({ uniforms: { k: { value: 0 }, uTime: shared.uTime }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec2 u; uniform float k, uTime; ${glslNoise} void main(){ float n=fbm(vec2(u.x*22.,u.y*3.-uTime*3.)); float a=k<1. ? pow(1.-u.y,3.)*(.35+k*.9) : smoothstep(1.,.1,u.y+n*.6)*(2.-k)*2.6; gl_FragColor=vec4(mix(vec3(.8,.06,1.),vec3(1.8,.5,.12),k<1.?k*.5:.85)*a,1.); }` })); m.visible = false; scene.add(m); return m; });
  const TN = 16, tp = new Float32Array(TN * 6), tc = new Float32Array(TN * 6), tg = new THREE.BufferGeometry(), ti = []; for (let i = 0; i < TN - 1; i++) ti.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  tg.setAttribute('position', new THREE.BufferAttribute(tp, 3)); tg.setAttribute('color', new THREE.BufferAttribute(tc, 3)); tg.setIndex(ti); const trail = new THREE.Mesh(tg, glow(1, 1, 1, { vertexColors: true, side: THREE.DoubleSide })); trail.frustumCulled = false; scene.add(trail); let heat = 0;

  const fx = {
    gems, hearts, spores, portal, mesh, points, bolts, hexes,
    fire(p, dir) { const b = bolts.find((m) => !m.visible); if (!b) return; b.position.copy(p); b.userData.v.copy(dir); b.userData.t = 0; b.visible = true; },
    chill(p) { frost.position.set(p.x, p.y + 0.3, p.z); fx.cold = 0.4; frost.visible = true; }, cold: 0,
    lightning(x, z) { const s = strikes.find((m) => !m.visible); if (s) { s.position.set(x, heightAt(x, z), z); s.rotation.y = Math.random() * 6; s.userData.t = 0.22; s.visible = true; } },
    hex(x, z) { const h = hexes.find((m) => !m.visible); if (h) { h.position.set(x, heightAt(x, z) - 0.25, z); h.userData.t = 0; h.userData.hit = false; h.visible = true; } },
    /** Feed the staff's tip and middle every frame while it swings. */
    slash(tip, mid, live, color) {
      heat = Math.max(0, heat + (live ? 0.34 : -0.12)); if (heat > 1) heat = 1; trail.visible = heat > 0; if (!trail.visible) { fx.fresh = true; return; }
      if (fx.fresh) { for (let i = 0; i < TN; i++) tp.set([tip.x, tip.y, tip.z, mid.x, mid.y, mid.z], i * 6); fx.fresh = false; }
      tp.copyWithin(6, 0, (TN - 1) * 6); tp.set([tip.x, tip.y, tip.z, mid.x, mid.y, mid.z], 0);
      for (let i = 0; i < TN; i++) { const a = (1 - i / (TN - 1)) ** 2 * heat * 0.75; tc.set([color.r * a, color.g * a, color.b * a, 0, 0, 0], i * 6); }
      tg.attributes.position.needsUpdate = tg.attributes.color.needsUpdate = true;
    },
    spark(x, y, z, color, n = 12, speed = 3, size = 0.12, dust = false) {
      for (let i = 0; i < n; i++) { const k = head++ % P, q = parts[k]; q.life = q.max = 0.35 + Math.random() * 0.4; q.size = size * (0.5 + Math.random()); q.dust = dust; q.c = color; q.v.set(Math.random() - 0.5, Math.random() * 0.8 - (dust ? 0 : 0.2), Math.random() - 0.5).normalize().multiplyScalar(speed * (0.4 + Math.random())); pp.set([x, y, z], k * 3); }
    },
    addGem(x, y, z, bonus = false) {
      const i = gems.findIndex((g) => !g.on); if (i < 0) return null; const g = gems[i], c = GEM_COLORS[Math.floor(Math.random() * 5)];
      Object.assign(g, { on: true, x, y, z, bonus, t: Math.random() * 6, age: 0, c, vx: 0, vy: 0, vz: 0 }); if (bonus) { const a = Math.random() * 6.28; g.vx = Math.cos(a) * 2; g.vz = Math.sin(a) * 2; g.vy = 4; }
      mesh.setColorAt(i, c); beams.setColorAt(i, c); mesh.instanceColor.needsUpdate = beams.instanceColor.needsUpdate = true; return g;
    },
    addHeart(x, z) { const h = hearts.find((m) => !m.visible); if (h) { h.position.set(x, heightAt(x, z) + 0.45, z); h.visible = true; } },
    ringAt(p) { wave.position.set(p.x, p.y + 0.12, p.z); wave.visible = true; fx.ring = 0.8; }, ring: 0, ringPos: wave.position,
    openPortal(x, z, face) { portal.position.set(x, heightAt(x, z), z); portal.rotation.y = face; pillar.position.copy(portal.position); pillar.setMatrixAt(0, new THREE.Matrix4().setPosition(portal.position)); pillar.position.set(0, 0, 0); pillar.instanceMatrix.needsUpdate = true; portal.visible = pillar.visible = true; },
    clear() { gems.forEach((g) => { g.on = false; }); hearts.forEach((h) => { h.visible = false; }); spores.forEach((s) => { s.visible = false; }); wave.visible = frost.visible = portal.visible = pillar.visible = false; for (const m of [...bolts, ...strikes, ...hexes]) m.visible = false; fx.update(0, null); },
    /** Gems and hearts drift toward the hero when close. onGem/onHeart fire on pickup. */
    update(dt, hero, onGem, onHeart) {
      gems.forEach((g, i) => {
        if (!g.on) { mesh.setMatrixAt(i, zero); beams.setMatrixAt(i, zero); return; }
        g.t += dt; g.age += dt;
        if (g.bonus && g.age < 1.2) { g.vy -= 12 * dt; g.x += g.vx * dt; g.z += g.vz * dt; g.y += g.vy * dt; const f = heightAt(g.x, g.z) + 0.42; if (g.y < f) { g.y = f; g.vy *= -0.4; g.vx *= 0.6; g.vz *= 0.6; } }
        if (hero) { const dx = hero.x - g.x, dy = hero.y + 0.55 - g.y, dz = hero.z - g.z, d = Math.hypot(dx, dy, dz); if (d < 0.62) { g.on = false; fx.spark(g.x, g.y, g.z, g.c, 14, 2.6, 0.1); onGem(g); } else if (d < 2 && (!g.bonus || g.age > 0.5)) { const k = damp(7, dt); g.x += dx * k; g.y += dy * k; g.z += dz * k; } }
        o.position.set(g.x, g.y + Math.sin(g.t * 2.2) * 0.06, g.z); o.rotation.set(0.12, g.t * 1.8, 0); o.scale.setScalar(g.bonus ? 0.72 : 1.05); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix);
        o.rotation.set(0, 0, 0); o.scale.set(g.bonus ? 0 : 1, g.bonus ? 0 : 3.4, 1); o.updateMatrix(); beams.setMatrixAt(i, o.matrix);
      });
      mesh.instanceMatrix.needsUpdate = beams.instanceMatrix.needsUpdate = true;
      for (const h of hearts) if (h.visible) { h.rotation.y += dt * 2.4; if (hero && Math.hypot(hero.x - h.position.x, hero.z - h.position.z) < 0.75 && onHeart()) { h.visible = false; fx.spark(h.position.x, h.position.y, h.position.z, new THREE.Color(1.6, 0.3, 0.4), 14, 2, 0.12); } }
      parts.forEach((q, k) => { if (q.life <= 0) { pc[k * 4 + 3] = 0; pp[k * 3 + 1] = -99; return; } q.life -= dt; q.v.y -= (q.dust ? -0.4 : 7) * dt; if (q.dust) q.v.multiplyScalar(Math.exp(-3 * dt)); pp[k * 3] += q.v.x * dt; pp[k * 3 + 1] += q.v.y * dt; pp[k * 3 + 2] += q.v.z * dt; const u = Math.max(0, q.life / q.max); pc.set([q.c.r, q.c.g, q.c.b, q.dust ? -q.size * (1.8 - u) * u ** 0.3 : q.size * u], k * 4); });
      pg.attributes.position.needsUpdate = pg.attributes.tint.needsUpdate = true;
      if (wave.visible) { fx.ring += dt * 7; wave.scale.set(fx.ring, 1 + fx.ring * 0.25, fx.ring); wave.material.opacity = 1 - fx.ring / 9.5; if (fx.ring > 9.5) wave.visible = false; }
      if (frost.visible) { fx.cold += dt * 13; frost.scale.set(fx.cold, 2.4, fx.cold); frost.material.opacity = 1 - fx.cold / 5.4; if (fx.cold > 5.4) frost.visible = false; }
      for (const s of strikes) if (s.visible) { s.userData.t -= dt; s.material.opacity = Math.random() < 0.3 ? 0.3 : 1; if (s.userData.t <= 0) s.visible = false; }
      for (const h of hexes) if (h.visible) { h.userData.t += dt; const t = h.userData.t; h.material.uniforms.k.value = t < 0.95 ? t / 0.95 : 1 + (t - 0.95) / 0.55; h.scale.set(1.2, t < 0.95 ? 0.75 : 0.75 + Math.min(1, (t - 0.95) * 9) * 2.1, 1.2); if (t > 1.5) h.visible = false; }
      if (portal.visible) rim.rotation.z += dt * 0.5;
    },
    get ringLive() { return wave.visible; },
  };
  return fx;
}
