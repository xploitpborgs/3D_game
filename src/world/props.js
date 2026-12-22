import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, scenery, patch, tex, shared, glslNoise, lerp } from '../util.js';
import { heightAt, edge, pathDist, colliders, POND, STONES, ELDER, CAMP, WATER } from './layout.js';
import { bark, scatter } from './plants.js';
import rock1 from '../assets/rock1.bin';
import rock2 from '../assets/rock2.bin';
import rock3 from '../assets/rock3.bin';
import rockUrl from '../assets/rock.webp';
import rockNUrl from '../assets/rock_n.webp';

const R = rng(21);

function readRock(bytes) {
  const b = bytes.slice().buffer, [v, n] = new Uint32Array(b, 0, 2), g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(b, 8, v * 3), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(b, 8 + v * 12, v * 3), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(b, 8 + v * 24, v * 2), 2));
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(b, 8 + v * 32, n), 1));
  return g;
}

/** A slightly crooked timber along +Y, with bark on the side and sawn rings on the ends. */
export function timber(len, r, seg = 9, bend = 0.03) {
  const g = new THREE.CylinderGeometry(r * 0.92, r, len, seg, 6), p = g.attributes.position, uv = g.attributes.uv, side = g.groups[0].count;
  const q = rng((len * 1000 + r * 777) | 0), k = q() * 9;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) / len, a = Math.atan2(p.getZ(i), p.getX(i)), s = 1 + 0.08 * Math.sin(a * 3 + y * 5 + k);
    p.setX(i, p.getX(i) * s + Math.sin(y * 4 + k) * bend * len * 0.3); p.setZ(i, p.getZ(i) * s);
  }
  const caps = new Set(); for (let i = side; i < g.index.count; i++) caps.add(g.index.getX(i));
  const col = new Float32Array(p.count * 3).fill(1);
  for (let i = 0; i < p.count; i++) {
    if (caps.has(i)) { uv.setXY(i, 0.52 + (uv.getX(i) - 0.5) * 0.04, 0.5 + (uv.getY(i) - 0.5) * 0.04); col.set([2.6, 2.0, 1.35], i * 3); }
    else uv.setXY(i, uv.getX(i) * Math.max(1, Math.round(r * 7)), uv.getY(i) * len * 0.7);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.clearGroups(); g.computeVertexNormals();
  return g;
}

export let flameMat;
export const flameGeo = new THREE.PlaneGeometry(0.75, 1.05).translate(0, 0.52, 0);

export function makeProps(scene, trees) {
  const rockMat = scenery(new THREE.MeshStandardMaterial({ map: tex(rockUrl, { srgb: true }), normalMap: tex(rockNUrl), color: new THREE.Color(2.5, 2.35, 2.2), roughness: 0.95 }));
  const rocks = [rock1, rock2, rock3].map(readRock), lists = [[], [], []];
  const rock = (x, z, s, o = {}) => {
    lists[o.v ?? (R() * 3 | 0)].push({ x, z, y: heightAt(x, z) + s * (o.up ?? 0.12), s, ry: R() * 6.28, rx: (R() - 0.5) * 0.5, ...o });
    if ((o.solid ?? s > 0.3)) colliders.push({ x, z, r: (o.cr ?? s * 0.85), h: o.top ?? s * 0.75 });
  };
  for (let i = 0; i < 26; i++) { // pond shore
    const a = i / 26 * 6.28 + R() * 0.2; let r = POND.r * 0.5;
    while (heightAt(POND.x + Math.cos(a) * r, POND.z + Math.sin(a) * r) < WATER + 0.05 && r < 20) r += 0.2;
    if (R() < 0.72) rock(POND.x + Math.cos(a) * r, POND.z + Math.sin(a) * r, lerp(0.14, 0.5, R() ** 2));
  }
  for (let i = 0, n = 0; i < 900 && n < 48; i++) {
    const a = R() * 6.28, r = 9 + R() * 50, x = Math.cos(a) * r, z = Math.sin(a) * r, s = lerp(0.12, 0.85, R() ** 2.2);
    if (pathDist(x, z) < 1.5 + s || r > edge(x, z) - 2 || Math.hypot(x - POND.x, z - POND.z) < POND.r + 2 || trees.some((t) => Math.hypot(t.x - x, t.z - z) < 1 + s)) continue;
    rock(x, z, s); n++;
    for (let k = 0; k < 2; k++) rock(x + (R() - 0.5) * s * 4, z + (R() - 0.5) * s * 4, s * lerp(0.15, 0.3, R()), { solid: false });
  }
  for (let i = 0; i < 9; i++) { // standing stones
    const a = i / 9 * 6.28 + 0.3, x = STONES.x + Math.cos(a) * 5.6, z = STONES.z + Math.sin(a) * 5.6, h = i === 4 ? 0.7 : lerp(1.1, 1.65, R());
    rock(x, z, 0.62, { v: 0, sy: h, sz: 0.42, ry: -a + 1.57, rx: (R() - 0.5) * 0.16, rz: (R() - 0.5) * 0.16, up: h * 0.9, cr: 0.6, top: 3 });
  }
  rock(STONES.x, STONES.z, 0.85, { v: 1, sy: 0.6, up: 0.22, cr: 0.8, top: 0.55, rx: 0 });
  lists.forEach((l, i) => scene.add(scatter(rocks[i], rockMat, l)));

  // ---- split-rail fence around the whole playable area
  const wood = scenery(new THREE.MeshStandardMaterial({ map: bark.oak.map, normalMap: bark.oak.normalMap, normalScale: new THREE.Vector2(1.4, 1.4), color: 0xc9b79c, roughness: 1, vertexColors: true }));
  const pts = [];
  for (let i = 0; i < 148; i++) { const a = i / 148 * Math.PI * 2, e = edge(Math.cos(a), Math.sin(a)) + 0.35; pts.push([Math.cos(a) * e, Math.sin(a) * e]); }
  const posts = pts.map(([x, z]) => ({ x, z, y: heightAt(x, z) + 0.42, s: 1, ry: R() * 6, rx: (R() - 0.5) * 0.14, rz: (R() - 0.5) * 0.14 }));
  scene.add(scatter(timber(1.25, 0.09), wood, posts));
  const rail = timber(1, 0.052, 7, 0.02), rails = new THREE.InstancedMesh(rail, wood, pts.length * 2), o = new THREE.Object3D(), up = new THREE.Vector3(0, 1, 0);
  pts.forEach(([x, z], i) => {
    const [x2, z2] = pts[(i + 1) % pts.length];
    for (let k = 0; k < 2; k++) {
      const a = new THREE.Vector3(x, heightAt(x, z) + 0.4 + k * 0.42 + (R() - 0.5) * 0.09, z), b = new THREE.Vector3(x2, heightAt(x2, z2) + 0.4 + k * 0.42 + (R() - 0.5) * 0.09, z2), d = b.clone().sub(a);
      o.position.copy(a).addScaledVector(d, 0.5); o.quaternion.setFromUnitVectors(up, d.clone().normalize()); o.scale.set(1, d.length() + 0.3, 1);
      o.updateMatrix(); rails.setMatrixAt(i * 2 + k, o.matrix);
    }
  });
  rails.castShadow = rails.receiveShadow = true; rails.frustumCulled = false;
  scene.add(rails);

  // ---- fallen logs and stumps
  const log = (x, z, ry, len, r) => {
    const m = new THREE.Mesh(timber(len, r, 14, 0.012), wood), dx = Math.sin(ry), dz = Math.cos(ry);
    const a = heightAt(x - dx * len / 2, z - dz * len / 2), b = heightAt(x + dx * len / 2, z + dz * len / 2);
    m.position.set(x, (a + b) / 2 + r * 0.72, z); m.rotation.set(Math.PI / 2 - Math.atan2(b - a, len), ry, 0, 'YXZ');
    m.castShadow = m.receiveShadow = true; scene.add(m);
    for (let t = -len / 2 + r; t <= len / 2 - r * 0.5; t += r) colliders.push({ x: x + dx * t, z: z + dz * t, r: r * 1.05, h: r * 1.55 });
  };
  const stump = (x, z, r, h) => {
    const m = new THREE.Mesh(timber(h + 0.3, r, 14, 0), wood); m.position.set(x, heightAt(x, z) + h / 2 - 0.15, z); m.rotation.y = R() * 6;
    m.castShadow = m.receiveShadow = true; scene.add(m); colliders.push({ x, z, r: r * 1.05, h });
  };
  log(-9, 16, 0.7, 5.2, 0.36); log(17, -36, 1.9, 6, 0.42); log(-42, -8, 0.2, 4.4, 0.33); log(40, 14, 2.4, 5, 0.38);
  stump(-6.5, 17.5, 0.36, 0.42); stump(12, 24, 0.32, 0.38); stump(-20, -33, 0.38, 0.5); stump(ELDER.x + 4.5, ELDER.z + 5, 0.4, 0.45);

  // ---- camp: fire ring, log seats, canvas tent
  log(CAMP.x + 2.2, CAMP.z - 0.3, 0.15, 2.1, 0.2); log(CAMP.x - 0.4, CAMP.z + 2.3, 1.7, 2, 0.2);
  const ring = [];
  for (let i = 0; i < 11; i++) { const a = i / 11 * 6.28; const x = CAMP.x + Math.cos(a) * 0.62, z = CAMP.z + Math.sin(a) * 0.62; ring.push({ x, z, y: heightAt(x, z) + 0.05, s: lerp(0.13, 0.18, R()), ry: R() * 6 }); }
  scene.add(scatter(rocks[1], rockMat, ring));
  colliders.push({ x: CAMP.x, z: CAMP.z, r: 0.85, h: 0.4 });
  const y0 = heightAt(CAMP.x, CAMP.z), sticks = [];
  for (let i = 0; i < 6; i++) sticks.push(timber(0.72, 0.045, 7).rotateZ(0.75).translate(0.16, 0.2, 0).rotateY(i * 1.05));
  const pyre = new THREE.Mesh(mergeGeometries(sticks), wood); pyre.position.set(CAMP.x, y0, CAMP.z); pyre.castShadow = true; scene.add(pyre);

  flameMat ??= new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: shared,
    vertexShader: 'varying vec2 vU; void main(){ vU=uv; vec4 c=modelViewMatrix*vec4(0.,0.,0.,1.); vec3 up=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz); gl_Position=projectionMatrix*vec4(c.xyz+vec3(1.,0.,0.)*position.x+up*position.y,1.); }',
    fragmentShader: `varying vec2 vU; uniform float uTime; ${glslNoise} void main(){ vec2 p=vec2(vU.x*2.-1.,vU.y);
      p.x+=(fbm(vec2(p.x*2.,p.y*2.5-uTime*2.2))-.47)*p.y*1.7; float n=fbm(vec2(p.x*4.,p.y*3.-uTime*3.));
      float f=smoothstep(.0,.55,(1.-p.y)*.95-abs(p.x)*1.5-n*.55*p.y-.05)*smoothstep(0.,.06,p.y);
      vec3 c=mix(vec3(1.,.16,.02),vec3(1.,.72,.25),smoothstep(.25,1.,f))*f*2.6; gl_FragColor=vec4(c,f); }`,
  });
  const flame = new THREE.Mesh(flameGeo, flameMat); flame.position.set(CAMP.x, y0 + 0.05, CAMP.z);
  const fire = new THREE.PointLight(0xff8a3a, 9, 9, 1.8); fire.position.set(CAMP.x, y0 + 0.8, CAMP.z);
  scene.add(flame, fire);

  const canvas = scenery(patch(new THREE.MeshStandardMaterial({ color: 0xb59a68, roughness: 1, side: THREE.DoubleSide }), 'cloth', (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vO; ${glslNoise}`)
      .replace('#include <color_fragment>', `float wv=sin(vO.z*420.)*sin(vO.y*420.); diffuseColor.rgb*=.72+.45*fbm(vO.zy*2.6)+.05*wv; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.14,.12,.07),smoothstep(.4,0.,vO.y+.25*fbm(vO.zy*5.))*.7);`);
  }));
  const W = 1.25, H = 1.65, L = 2.7, v = [], quad = (a, b, c, d, n = 10) => {
    const sag = (u, w) => Math.sin(u * Math.PI) * Math.sin(w * Math.PI) * 0.09, P = (u, w) => { const p = [0, 1, 2].map((k) => lerp(lerp(a[k], b[k], u), lerp(d[k], c[k], u), w)); p[0] *= 1 - sag(u, w); p[1] -= sag(u, w); return p; };
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const [A, B, C, D] = [P(i / n, j / n), P((i + 1) / n, j / n), P((i + 1) / n, (j + 1) / n), P(i / n, (j + 1) / n)]; v.push(...A, ...B, ...C, ...A, ...C, ...D); }
  };
  quad([-W, 0, -L / 2], [-W, 0, L / 2], [0, H, L / 2], [0, H, -L / 2]); quad([W, 0, L / 2], [W, 0, -L / 2], [0, H, -L / 2], [0, H, L / 2]);
  quad([W, 0, -L / 2], [-W, 0, -L / 2], [0, H, -L / 2], [0, H, -L / 2]);
  quad([-W, 0, L / 2], [-W * 0.55, 0, L / 2 + 0.25], [-0.02, H, L / 2], [0, H, L / 2]); quad([W * 0.55, 0, L / 2 + 0.25], [W, 0, L / 2], [0, H, L / 2], [0.02, H, L / 2]);
  const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); tg.computeVertexNormals();
  const tent = new THREE.Group(); tent.add(new THREE.Mesh(tg, canvas));
  for (const z of [-L / 2, L / 2]) { const p = new THREE.Mesh(timber(H + 0.25, 0.035, 7, 0), wood); p.position.set(0, H / 2 + 0.05, z); tent.add(p); }
  tent.traverse((m) => { m.castShadow = m.receiveShadow = true; });
  const tx = CAMP.x + 2.6, tz = CAMP.z + 3.8; tent.position.set(tx, heightAt(tx, tz) - 0.02, tz); tent.rotation.y = Math.PI + 0.6; scene.add(tent);
  for (const t of [-0.8, 0, 0.8]) colliders.push({ x: tx + Math.sin(tent.rotation.y) * t, z: tz + Math.cos(tent.rotation.y) * t, r: 1.05, h: 3 });

  return { wood, update(t) { fire.intensity = 8 + Math.sin(t * 11) * 1.3 + Math.sin(t * 17.3) * 1.2; } };
}

/** Drifting leaves, pollen in the light, and butterflies. All motion is on the GPU. */
export function makeAir(scene) {
  const inst = (geo, count, vert, frag, opts = {}) => {
    const g = new THREE.InstancedBufferGeometry(); g.index = geo.index; Object.assign(g.attributes, geo.attributes);
    g.setAttribute('seed', new THREE.InstancedBufferAttribute(Float32Array.from({ length: count * 4 }, () => R()), 4)); g.instanceCount = count;
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: shared, vertexShader: `attribute vec4 seed; uniform float uTime; uniform vec3 uPlayer; varying vec2 vU; varying vec4 vS;
      mat2 r2(float a){ return mat2(cos(a),-sin(a),sin(a),cos(a)); } void main(){ vU=uv; vS=seed; ${vert} }`, fragmentShader: `varying vec2 vU; varying vec4 vS; uniform float uTime, uEvil; void main(){ ${frag} }`, side: THREE.DoubleSide, ...opts }));
    m.frustumCulled = false; scene.add(m); return m;
  };
  const wrap = (sx, sy) => `vec3 B=vec3(${sx},${sy},${sx}); vec3 c=vec3(uPlayer.x,uPlayer.y+${sy}*.32,uPlayer.z);`;
  inst(new THREE.PlaneGeometry(0.075, 0.1), 130, `${wrap('34.', '9.')} vec3 p=seed.xyz*B; p.y-=uTime*(.35+seed.w*.4); p.x+=uTime*.3+sin(uTime*.9+seed.w*40.)*.5; p.z+=cos(uTime*.7+seed.x*40.)*.5;
    p=mod(p-c+B*.5,B)-B*.5+c; vec3 q=position; q.yz*=r2(uTime*(1.+seed.x*2.)+seed.y*9.); q.xz*=r2(uTime*(.6+seed.y)+seed.z*9.); gl_Position=projectionMatrix*viewMatrix*vec4(p+q,1.);`,
  `vec2 p=vU*2.-1.; if(abs(p.x)>(1.-p.y*p.y)*.8) discard; vec3 c=mix(vec3(.75,.42,.09),vec3(.42,.5,.12),vS.w); gl_FragColor=vec4(c*(.75+.25*step(.06,abs(p.x))),1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>`);
  inst(new THREE.PlaneGeometry(0.05, 0.05), 320, `${wrap('26.', '6.')} vec3 p=seed.xyz*B+vec3(sin(uTime*.3+seed.w*30.),sin(uTime*.23+seed.x*30.)*.6,cos(uTime*.27+seed.y*30.))*1.2; p=mod(p-c+B*.5,B)-B*.5+c;
    vec4 mv=viewMatrix*vec4(p,1.); mv.xy+=position.xy*(.5+seed.w); gl_Position=projectionMatrix*mv;`,
  `float d=length(vU-.5)*2.; float a=smoothstep(1.,0.,d)*(.45+.35*sin(uTime*1.5+vS.x*40.)); gl_FragColor=vec4(mix(vec3(1.,.9,.6)*.8,vec3(3.4,.8,.1),uEvil)*a,a);`, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const wings = mergeGeometries([new THREE.PlaneGeometry(0.075, 0.1).translate(0.0375, 0, 0), new THREE.PlaneGeometry(0.075, 0.1).translate(-0.0375, 0, 0)]);
  inst(wings, 26, `${wrap('30.', '3.')} float T=uTime*(.5+seed.w*.4)+seed.x*50.; vec3 p=seed.xyz*B+vec3(sin(T)+sin(T*2.3)*.4,sin(T*3.1)*.3,cos(T*.8)+cos(T*1.9)*.5)*1.8; p.y=mod(p.y,1.6); p.xz=mod(p.xz-c.xz+B.xz*.5,B.xz)-B.xz*.5+c.xz; p.y+=uPlayer.y-.7;
    float f=sin(uTime*(16.+seed.y*8.)+seed.z*9.)*1.1; vec3 q=vec3(position.x*cos(f),abs(position.x)*sin(f),position.y); q.xz*=r2(T*1.3); gl_Position=projectionMatrix*viewMatrix*vec4(p+q,1.);`,
  `vec2 p=vec2(abs(vU.x-.5)*2.,vU.y); p.x=vU.x; vec2 q=vU*2.-1.; if(length(q*vec2(1.,.9+.25*sin(q.y*6.)))>.95) discard; vec3 c=vS.w>.6?vec3(.95,.55,.12):vS.w>.3?vec3(.9,.9,.8):vec3(.3,.5,.95); c*=smoothstep(.98,.62,length(q))*.85+.12; gl_FragColor=vec4(c,1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>`);
}
