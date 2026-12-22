import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Tree } from '../../node_modules/@dgreenheck/ez-tree/src/lib/tree.js';
import { rng, scenery, patch, tex, shared, glslNoise, fbm2, lerp, smooth } from '../util.js';
import { heightAt, maskAt, normalAt, edge, pathDist, colliders, heightTex, maskTex, glslMapUv, WATER, POND, STONES, ELDER, CAMP } from './layout.js';
import barkOak from '../assets/bark_oak.webp';
import barkOakN from '../assets/bark_oak_n.webp';
import barkBirch from '../assets/bark_birch.webp';
import barkBirchN from '../assets/bark_birch_n.webp';
import barkPine from '../assets/bark_pine.webp';
import barkPineN from '../assets/bark_pine_n.webp';
import leafAsh from '../assets/leaf_ash.webp';
import leafAspen from '../assets/leaf_aspen.webp';
import leafOak from '../assets/leaf_oak.webp';
import leafPine from '../assets/leaf_pine.webp';
import flowerB from '../assets/flower_blue.glb';
import flowerW from '../assets/flower_white.glb';
import flowerY from '../assets/flower_yellow.glb';

const R = rng(7);

/** Foliage normals point where we say they do, whichever side of the card we see. */
const softNormals = (m) => patch(m, 'soft', (s) => {
  s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>',
    '#include <normal_fragment_begin>\nnormal = normalize(vNormal); nonPerturbedNormal = normal;');
});

export const bark = {};
for (const [k, c, n] of [['oak', barkOak, barkOakN], ['birch', barkBirch, barkBirchN], ['pine', barkPine, barkPineN]]) {
  bark[k] = scenery(new THREE.MeshStandardMaterial({
    map: tex(c, { srgb: true }), normalMap: tex(n), normalScale: new THREE.Vector2(1.6, 1.6), roughness: 0.95,
    color: k === 'pine' ? 0xd8c8b8 : 0xffffff,
  }));
}
const leafMat = (url, color, glow = 0.9) => softNormals(scenery(new THREE.MeshStandardMaterial({
  map: tex(url, { srgb: true, repeat: false }), color, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.75, envMapIntensity: 0.8,
}), { wind: 0.05, flex: 'smoothstep(1.,7.,wp.y)+.15', glow }));
const leaves = {
  oak: leafMat(leafOak, 0xdce8b0), ash: leafMat(leafAsh, 0xe4f0b4),
  aspen: leafMat(leafAspen, 0xffffff), pine: leafMat(leafPine, 0xb8cc9c, 0.4),
};

/** Place many copies of one mesh. Each item: {x,z,y?,s,sy?,ry?,rx?,rz?,color?} */
export function scatter(geo, mat, items, { cast = true, receive = true } = {}) {
  const m = new THREE.InstancedMesh(geo, mat, items.length);
  const o = new THREE.Object3D();
  items.forEach((it, i) => {
    o.position.set(it.x, it.y ?? heightAt(it.x, it.z), it.z);
    o.rotation.set(it.rx ?? 0, it.ry ?? 0, it.rz ?? 0, 'YXZ');
    o.scale.set(it.s, it.sy ?? it.s, it.sz ?? it.s);
    o.updateMatrix();
    m.setMatrixAt(i, o.matrix);
    if (it.color) m.setColorAt(i, it.color);
  });
  m.castShadow = cast; m.receiveShadow = receive;
  m.computeBoundingSphere();
  return m;
}

function growTree(preset, seed, tweak) {
  const t = new Tree();
  t.loadPreset(preset);
  t.options.seed = seed;
  tweak?.(t.options);
  t.generate();
  const b = t.branchesMesh.geometry, l = t.leavesMesh.geometry;
  // Rebuild bark UVs in real units along each branch, and flare the trunk into the ground.
  const p = b.attributes.position, uv = b.attributes.uv;
  const prev = new THREE.Vector3(), c = new THREE.Vector3(), q = new THREE.Vector3();
  let along = 0;
  for (let i = 0; i < p.count;) {
    let e = i + 1;
    while (e < p.count && uv.getX(e) > 1e-6) e++;
    c.set(0, 0, 0);
    for (let k = i; k < e; k++) c.add(q.fromBufferAttribute(p, k));
    c.divideScalar(e - i);
    const rad = q.fromBufferAttribute(p, i).distanceTo(c);
    along += c.distanceTo(prev); prev.copy(c);
    for (let k = i; k < e; k++) uv.setXY(k, uv.getX(k) * Math.max(1, Math.round(rad * 1.6)), along / 6);
    i = e;
  }
  l.computeBoundingBox();
  const mid = l.boundingBox.getCenter(new THREE.Vector3());
  const lp = l.attributes.position, ln = l.attributes.normal;
  for (let i = 0; i < lp.count; i++) {
    q.fromBufferAttribute(lp, i).sub(mid).normalize(); q.y = q.y * 0.8 + 0.45; q.normalize();
    ln.setXYZ(i, q.x, q.y, q.z);
  }
  return { branches: b, leaves: l, bark: bark[t.options.bark.type], leaf: leaves[t.options.leaves.type], radius: t.options.branch.radius[0] };
}
const lite = (count, size, kids) => (o) => {
  o.branch.levels = Math.min(o.branch.levels, 2);
  Object.assign(o.branch.sections, { 0: 5, 1: 3, 2: 2, 3: 1 });
  Object.assign(o.branch.segments, { 0: 5, 1: 3, 2: 3, 3: 3 });
  if (kids) o.branch.children[0] = kids;
  o.leaves.count = count; o.leaves.size *= size;
};
const trim = (o) => { o.branch.sections[1] = Math.min(o.branch.sections[1], 4); o.branch.segments[1] = 4; o.leaves.count = Math.ceil(o.leaves.count * 0.6); o.leaves.size *= 1.27; };

export function makeForest(scene) {
  const near = [
    { ...growTree('Oak Medium', 35729, trim), s: 0.25 },
    { ...growTree('Oak Medium', 1201, trim), s: 0.22 },
    { ...growTree('Ash Medium', 4021, trim), s: 0.2 },
    { ...growTree('Aspen Medium', 911, trim), s: 0.2, gold: true },
    { ...growTree('Pine Medium', 13977, (o) => { trim(o); o.branch.children[0] = 56; o.branch.segments[1] = 3; o.leaves.count = 16; o.leaves.size = 2.2; }), s: 0.3 },
  ];
  const far = [
    { ...growTree('Oak Medium', 77, lite(9, 2.3)), s: 0.25 },
    { ...growTree('Ash Medium', 78, lite(7, 2.3)), s: 0.22 },
    { ...growTree('Pine Medium', 79, lite(8, 2.7, 34)), s: 0.33 },
    { ...growTree('Aspen Medium', 80, lite(6, 2)), s: 0.22, gold: true },
  ];

  const taken = [];
  const free = (x, z, d) => taken.every((t) => (t.x - x) ** 2 + (t.z - z) ** 2 > d * d);
  const clearOf = (x, z, pad) => [POND, STONES, ELDER, CAMP].every((L) => Math.hypot(x - L.x, z - L.z) > L.r + pad);
  const groups = new Map();
  const put = (set, name, vi, key, x, z, s) => {
    const v = set[vi], k = `${name}|${vi}|${key}`;
    if (!groups.has(k)) groups.set(k, { v, items: [] });
    const hue = v.gold ? new THREE.Color().setRGB(lerp(0.5, 1, R()), 1, 0.55) : new THREE.Color().setScalar(lerp(0.75, 1.1, R()));
    groups.get(k).items.push({ x, z, y: heightAt(x, z) - 0.12, s: v.s * s, ry: R() * 6.28, rx: (R() - 0.5) * 0.06, color: hue });
  };

  // Inside the fence: well spaced, off the paths, with an open clearing at the start.
  for (let i = 0; i < 6000 && taken.length < 92; i++) {
    const a = R() * 6.28, r = Math.sqrt(R()) * 62, x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (r < 13 || r > edge(x, z) - 2.5 || pathDist(x, z) < 2.8 || !clearOf(x, z, 1.5) || !free(x, z, 6.2)) continue;
    const grove = fbm2(x * 0.045 + 60, z * 0.045 + 8, 2);
    const vi = grove > 0.6 ? 3 : grove < 0.42 ? 4 : (R() * 3) | 0, s = lerp(0.8, 1.2, R());
    taken.push({ x, z });
    put(near, 'n', vi, `${Math.round(x / 45)},${Math.round(z / 45)}`, x, z, s);
    colliders.push({ x, z, r: near[vi].radius * near[vi].s * s * 1.25 + 0.05, h: 9 });
  }
  const inner = taken.slice();
  // Beyond the fence: thickening woodland that closes off the view.
  for (let i = 0; i < 9000 && taken.length < 560; i++) {
    const a = R() * 6.28, x0 = Math.cos(a), z0 = Math.sin(a), e = edge(x0, z0), r = e + 2.4 + R() ** 1.25 * 46;
    const x = x0 * r, z = z0 * r;
    if (!free(x, z, lerp(3.7, 5.2, (r - e) / 46))) continue;
    taken.push({ x, z });
    const vi = [0, 0, 1, 2, 2, 2, 3][(R() * 7) | 0];
    put(far, 'f', vi, Math.floor(a / 6.28 * 8), x, z, lerp(0.8, 1.35, R()));
  }
  for (const { v, items } of groups.values()) {
    // Background trunks sit in shade already; only their crowns need to cast.
    scene.add(scatter(v.branches, v.bark, items.map(({ color, ...it }) => it), { cast: near.includes(v) }));
    const crowns = scatter(v.leaves, v.leaf, items); crowns.userData.softShadow = !near.includes(v); scene.add(crowns);
  }

  // The Elder Oak, a landmark visible from across the map.
  const elder = growTree('Oak Large', 5, (o) => { o.branch.start[1] = 0.42; o.branch.sections[2] = 3; });
  const at = [{ x: ELDER.x, z: ELDER.z, y: heightAt(ELDER.x, ELDER.z) - 0.3, s: 0.3, ry: 1 }];
  scene.add(scatter(elder.branches, bark.oak, at), scatter(elder.leaves, leaves.oak, at));
  colliders.push({ x: ELDER.x, z: ELDER.z, r: 1.25, h: 9 });

  // Bushes hug the fence line and the trunks, never the open ground.
  const bushes = [
    { ...growTree('Bush 1', 45590, (o) => { lite(5, 2.1)(o); }), s: 0.055 },
    { ...growTree('Bush 1', 88, (o) => { lite(5, 2.1)(o); }), s: 0.045 },
  ];
  const lists = [[], []];
  for (let i = 0; i < 230; i++) {
    const a = R() * 6.28, e = edge(Math.cos(a), Math.sin(a)), r = e + 0.7 + R() * 7;
    lists[i & 1].push({ x: Math.cos(a) * r, z: Math.sin(a) * r, s: bushes[i & 1].s * lerp(0.7, 1.4, R()), ry: R() * 6 });
  }
  for (const t of inner) if (R() < 0.4) {
    const a = R() * 6.28, x = t.x + Math.cos(a) * 1.3, z = t.z + Math.sin(a) * 1.3;
    if (pathDist(x, z) > 2.2) lists[0].push({ x, z, s: bushes[0].s * lerp(0.45, 0.75, R()), ry: a });
  }
  bushes.forEach((b, i) => {
    for (let q = 0; q < 4; q++) {
      const items = lists[i].filter((p) => (p.x > 0 ? 1 : 0) + (p.z > 0 ? 2 : 0) === q);
      if (!items.length) continue;
      const top = scatter(b.leaves, b.leaf, items); top.userData.softShadow = true;
      scene.add(scatter(b.branches, b.bark, items, { cast: false }), top);
    }
  });
  return inner;
}

// ---------------------------------------------------------------- grass
function tuft(blades, width, seed) {
  const r = rng(seed), pos = [], blade = [], idx = [];
  for (let b = 0; b < blades; b++) {
    const a = r() * 6.28, d = Math.sqrt(r()) * 0.17, ox = Math.cos(a) * d, oz = Math.sin(a) * d;
    const f = r() * 6.28, h = lerp(0.55, 1, r()), lean = lerp(0.15, 0.7, r()), base = pos.length / 3;
    for (const [t, side] of [[0, -1], [0, 1], [0.5, -0.8], [0.5, 0.8], [1, 0]]) {
      const w = side * width * (1 - t * 0.35), k = lean * t * t * 0.32;
      pos.push(ox + Math.cos(f) * w + Math.sin(f) * k, t * h, oz - Math.sin(f) * w + Math.cos(f) * k);
      blade.push(t, r() * 0.35 + b / blades * 0.65);
    }
    idx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2, base + 2, base + 3, base + 4);
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setAttribute('blade', new THREE.Float32BufferAttribute(blade, 2));
  g.setIndex(idx);
  return g;
}

/** A square of grass that endlessly wraps around the hero; density and height come from the terrain maps. */
export function makeGrass(patchSize, count, blades, width, height, seed) {
  const g = tuft(blades, width, seed), r = rng(seed + 1);
  g.setAttribute('seed', new THREE.InstancedBufferAttribute(Float32Array.from({ length: count * 4 }, () => r()), 4));
  g.instanceCount = count;
  const m = softNormals(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.8, envMapIntensity: 0.7 }));
  patch(m, `grass${patchSize}|${height}`, (s) => {
    Object.assign(s.uniforms, shared, { tH: { value: heightTex }, tMask: { value: maskTex } });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', /* glsl */`#include <common>
        attribute vec4 seed; attribute vec2 blade; uniform sampler2D tH, tMask; uniform float uTime; uniform vec3 uPlayer;
        varying vec4 vG; ${glslNoise} ${glslMapUv}`)
      .replace('#include <beginnormal_vertex>', `vec3 objectNormal = normalize(vec3(position.x*1.2, 1., position.z*1.2));`)
      .replace('#include <begin_vertex>', /* glsl */`
        const float P = ${patchSize.toFixed(1)};
        vec2 c = uPlayer.xz, w = mod(seed.xy*P - c + P*.5, P) - P*.5 + c;
        float dist = length(w - c);
        float dens = texture2D(tMask, mapUv(w)).g;
        float field = n2(w*.16);
        float sc = smoothstep(seed.z*.85, seed.z*.85+.18, dens) * smoothstep(P*.5, P*.36, dist);
        float a = seed.w*6.283; mat2 rot = mat2(cos(a),-sin(a),sin(a),cos(a));
        vec3 transformed = position;
        transformed.xz = rot*transformed.xz * (.6+.4*sc);
        float hh = ${height.toFixed(3)} * mix(.55,1.35,seed.z*.4+field*.6) * sc;
        transformed.y *= hh;
        float gust = sin(uTime*1.3+w.x*.35+w.y*.22)*.5+sin(uTime*2.9+w.x*1.1-w.y*.8)*.25+n2(w*.25-uTime*.7)*.9;
        transformed.xz += vec2(.8,.5)*gust*blade.x*blade.x*hh*.42;
        vec2 away = w + transformed.xz - uPlayer.xz; float ad = length(away);
        float gh = texture2D(tH, mapUv(w)).r;
        float press = smoothstep(.55,.08,ad) * smoothstep(1.3,.8,uPlayer.y-gh);
        transformed.xz += away/max(ad,.05)*press*blade.x*.22; transformed.y *= 1.-press*.7;
        transformed.xz += w; transformed.y += texture2D(tH, mapUv(transformed.xz)).r - .02;
        if (sc < .04) transformed = vec3(0.,-99.,0.);
        vG = vec4(blade.x, blade.y, field, n2(w*.9));`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vG; uniform vec3 uSunDir; uniform float uEvil;')
      .replace('#include <color_fragment>', /* glsl */`
        vec3 lo = vec3(.05,.085,.022), hi = mix(vec3(.20,.40,.075), vec3(.40,.47,.12), vG.z*vG.z);
        hi = mix(hi, vec3(.42,.36,.17), step(.86, vG.y)*.7);
        diffuseColor.rgb = mix(lo, hi*(.65+.6*vG.w), pow(vG.x,.85)) * (.8+.4*vG.y);
        diffuseColor.rgb = mix(diffuseColor.rgb, dot(diffuseColor.rgb,vec3(.5))*mix(vec3(1.25,.72,.48),vec3(1.5,.4,.25),vG.z), uEvil*.9);`)
      .replace('#include <lights_fragment_end>', /* glsl */`#include <lights_fragment_end>
        vec3 Vd = normalize((vec4(vViewPosition,0.)*viewMatrix).xyz);
        reflectedLight.directDiffuse += diffuseColor.rgb*vec3(1.,.95,.5)*vG.x*pow(max(dot(-Vd,uSunDir),0.),4.)*1.6;`);
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  return mesh;
}

// ---------------------------------------------------------------- undergrowth
function fernTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 1024;
  const x = c.getContext('2d'), r = rng(3);
  x.lineCap = 'round';
  for (let i = 0; i < 46; i++) {
    const t = i / 46, y = 1010 - t * 985, len = 116 * Math.pow(1 - t, 0.72) * Math.min(1, 0.5 + t * 4);
    for (const s of [-1, 1]) {
      const n = Math.max(3, (len / 6) | 0);
      for (let k = 0; k < n; k++) {
        const u = k / n, px = 128 + s * len * u, py = y - len * u * 0.42;
        const L = (1 - u * 0.8) * 11 + 2, g = 105 + r() * 55 + t * 30;
        x.fillStyle = `rgb(${g * 0.52 | 0},${g | 0},${g * 0.26 | 0})`;
        for (const q of [-1, 1]) { x.beginPath(); x.ellipse(px + s * 2, py + q * L * 0.42, 3.6, L * 0.62, s * 0.55 * q, 0, 6.3); x.fill(); }
      }
      x.strokeStyle = '#6d7a35'; x.lineWidth = 1.6; x.beginPath(); x.moveTo(128, y); x.lineTo(128 + s * len, y - len * 0.42); x.stroke();
    }
  }
  x.strokeStyle = '#6b5a2c'; x.lineWidth = 5; x.beginPath(); x.moveTo(128, 1024); x.lineTo(128, 30); x.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
function fernGeometry(seed) {
  const r = rng(seed), parts = [];
  for (let f = 0; f < 10; f++) {
    const g = new THREE.PlaneGeometry(0.24, 1, 2, 6), p = g.attributes.position, L = lerp(0.6, 0.95, r()), up = lerp(0.9, 1.25, r());
    for (let i = 0; i < p.count; i++) {
      const t = p.getY(i) + 0.5, x = p.getX(i), a = up * (1 - t * 0.95);
      p.setXYZ(i, x, L * (Math.sin(a) * t * 0.72) - Math.abs(x) * 0.25 + 0.02, L * t * (0.35 + 0.65 * Math.cos(a)));
    }
    g.computeVertexNormals();
    const n = g.attributes.normal;
    for (let i = 0; i < n.count; i++) n.setXYZ(i, n.getX(i) * 0.4, 0.9, 0.3);
    parts.push(g.rotateY((f / 10) * 6.283 + r() * 0.4));
  }
  return mergeGeometries(parts);
}

/** Flowers arrive as textured GLBs; bake each material down to vertex colours so a whole plant is one draw. */
async function flowerGeometry(bytes) {
  const { scene } = await new GLTFLoader().parseAsync(bytes.slice().buffer, '');
  scene.updateMatrixWorld(true);
  const parts = [];
  scene.traverse((o) => {
    if (!o.isMesh) return;
    const g = o.geometry.clone().applyMatrix4(o.matrixWorld), n = g.attributes.position.count, col = new Float32Array(n * 3);
    let px;
    const img = o.material.map?.image;
    if (img) {
      const c = document.createElement('canvas'); c.width = c.height = 64;
      const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, 64, 64); px = x.getImageData(0, 0, 64, 64).data;
    }
    const cc = new THREE.Color(), uv = g.attributes.uv;
    for (let i = 0; i < n; i++) {
      cc.copy(o.material.color);
      if (px) {
        const k = ((((uv.getY(i) % 1) + 1) % 1 * 63 | 0) * 64 + (((uv.getX(i) % 1) + 1) % 1 * 63 | 0)) * 4;
        cc.setRGB(px[k] / 255, px[k + 1] / 255, px[k + 2] / 255, THREE.SRGBColorSpace);
      }
      cc.toArray(col, i * 3);
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.Float32BufferAttribute(Float32Array.from({ length: n * 3 }, (_, i) => g.attributes.position.array[i]), 3));
    out.setAttribute('normal', new THREE.Float32BufferAttribute(Float32Array.from({ length: n * 3 }, (_, i) => g.attributes.normal.array[i]), 3));
    out.setAttribute('color', new THREE.BufferAttribute(col, 3));
    out.setIndex(Array.from(g.index.array));
    parts.push(out);
  });
  const g = mergeGeometries(parts);
  g.computeBoundingBox();
  const b = g.boundingBox, k = 1 / (b.max.y - b.min.y);
  return g.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2).scale(k, k, k);
}

function mushroom() {
  const cap = new THREE.LatheGeometry([[0, 0.1], [0.045, 0.092], [0.075, 0.07], [0.088, 0.045], [0.08, 0.038], [0.03, 0.05], [0, 0.052]].map((p) => new THREE.Vector2(...p)).reverse(), 14);
  const stem = new THREE.LatheGeometry([[0.024, -0.03], [0.018, 0.02], [0.015, 0.06]].map((p) => new THREE.Vector2(...p)), 8);
  const tint = (g, f) => {
    const p = g.attributes.position, c = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) f(p.getX(i), p.getY(i), p.getZ(i)).toArray(c, i * 3);
    return g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  };
  const top = new THREE.Color(0x8a4a22), rim = new THREE.Color(0xc89a62), pale = new THREE.Color(0xd8c8a8);
  return mergeGeometries([tint(cap, (x, y, z) => (y < 0.052 && Math.hypot(x, z) < 0.075 ? pale.clone() : top.clone().lerp(rim, smooth(0.03, 0.09, Math.hypot(x, z))))), tint(stem, () => pale.clone())]);
}

export async function makeUndergrowth(scene, trees) {
  const near = (t, a, b) => { const g = R() * 6.28, d = lerp(a, b, R()); return [t.x + Math.cos(g) * d, t.z + Math.sin(g) * d]; };
  const ok = (x, z, pad = 1.6) => pathDist(x, z) > pad && heightAt(x, z) > WATER + 0.12 && Math.hypot(x, z) < edge(x, z) + 3;

  const fernMat = softNormals(scenery(new THREE.MeshStandardMaterial({ map: fernTexture(), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.8 }),
    { wind: 0.035, flex: 'clamp(position.y*2.,0.,1.)', glow: 0.8 }));
  const ferns = [[], []];
  for (const t of [...trees, ...trees, ...trees]) { const [x, z] = near(t, 0.7, 3); if (ok(x, z)) ferns[R() * 2 | 0].push({ x, z, s: lerp(0.6, 1.05, R()), ry: R() * 6.28 }); }
  for (let i = 0; i < 260; i++) { const a = R() * 6.28, r = edge(Math.cos(a), Math.sin(a)) + lerp(-2.2, 5, R()), x = Math.cos(a) * r, z = Math.sin(a) * r; if (pathDist(x, z) > 1.5) ferns[i & 1].push({ x, z, s: lerp(0.7, 1.3, R()), ry: a * 9 }); }
  ferns.forEach((f, i) => scene.add(scatter(fernGeometry(i + 5), fernMat, f, { cast: false })));

  const shroomMat = scenery(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }), { fade: false });
  const shrooms = [];
  for (const t of trees) if (R() < 0.45) { const [cx, cz] = near(t, 0.55, 1.1); for (let k = 0; k < 5; k++) shrooms.push({ x: cx + (R() - 0.5) * 0.45, z: cz + (R() - 0.5) * 0.45, s: lerp(0.6, 1.7, R()), ry: R() * 6, rx: (R() - 0.5) * 0.3 }); }
  scene.add(scatter(mushroom(), shroomMat, shrooms));

  const fm = scenery(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.7 }), { wind: 0.02, flex: 'position.y', glow: 0.4 });
  const geos = await Promise.all([flowerB, flowerW, flowerY].map(flowerGeometry));
  geos.forEach((g, i) => {
    const items = [];
    for (let k = 0; k < 11; k++) {
      let cx, cz, tries = 0;
      do { const a = R() * 6.28, r = 4 + R() * 48; cx = Math.cos(a) * r; cz = Math.sin(a) * r; } while (tries++ < 40 && (maskAt(cx, cz, 1) < 0.8 || !ok(cx, cz, 2)));
      for (let j = 0; j < 7; j++) { const x = cx + (R() + R() - 1) * 2.2, z = cz + (R() + R() - 1) * 2.2; if (ok(x, z, 1.3)) items.push({ x, z, s: lerp(0.26, 0.42, R()), ry: R() * 6.28 }); }
    }
    scene.add(scatter(g, fm, items, { cast: false }));
  });
}
