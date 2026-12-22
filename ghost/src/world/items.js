// Photo-scanned items (tools/assets/items.py): crates, barrels, rocks, bushes, furniture. Repeated ones are drawn together.
import * as THREE from 'three';
import { heightAt } from './terrain.js';
import { glslNoise } from '../../../src/util.js';

let D = null; const mats = {}, geos = {}, queue = [], groups = [], loader = new THREE.TextureLoader();
export async function loadItems() {
  const raw = new Uint8Array(await new Response((await fetch('assets/models/items.bin')).body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), n = new DataView(raw.buffer).getUint32(0, true);
  D = { ...JSON.parse(new TextDecoder().decode(raw.subarray(4, 4 + n))), buf: raw.buffer, base: 4 + n };
}
const T = (f, srgb) => { const t = loader.load(`assets/textures/items/${f}.webp`); t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
function material(key, plant) {
  const k = key + plant; if (mats[k]) return mats[k]; const t = D.tex[key], arm = t.arm && T(key + '_arm');
  const m = new THREE.MeshStandardMaterial({ map: t.diff ? T(key, true) : null, normalMap: t.nor ? T(key + '_nor') : null, roughnessMap: arm || null, metalnessMap: plant ? null : arm || null, metalness: arm && !plant ? 1 : 0, aoMap: null, alphaTest: t.alpha && !/glass|flame/.test(key) ? 0.42 : 0, side: plant || t.alpha ? THREE.DoubleSide : THREE.FrontSide });
  if (/glass/.test(key)) { m.transparent = true; m.opacity = 0.35; m.depthWrite = false; }
  m.onBeforeCompile = (s) => { // a little desert dust on whatever faces up, and nearly no two alike
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWq,vWu; varying float vRn;').replace('#include <project_vertex>', '#include <project_vertex>\n{ mat4 im=mat4(1.);\n#ifdef USE_INSTANCING\nim=instanceMatrix;\n#endif\nvec4 w=modelMatrix*im*vec4(transformed,1.); vWq=w.xyz; vWu=normalize(mat3(modelMatrix)*mat3(im)*objectNormal); vec3 o=(modelMatrix*im)[3].xyz; vRn=fract(sin(dot(o.xz,vec2(12.9,78.2)))*43758.5); }');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWq,vWu; varying float vRn; ${glslNoise}`).replace('#include <map_fragment>', `#include <map_fragment>
      diffuseColor.rgb*=.84+.3*vRn; ${plant ? 'diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.3,.59,.11))),diffuseColor.rgb,.8)*vec3(1.25,1.12,.86);' : 'float dst=clamp(smoothstep(.25,.95,vWu.y)*(.22+.5*n2(vWq.xz*3.+vWq.y))+.10*n2(vWq.xz*9.+vWq.y*7.),0.,.6); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.29,.18),dst);'}`);
    if (plant) s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.indirectDiffuse+=diffuseColor.rgb*.12;');
  }; m.customProgramCacheKey = () => 'item' + plant; return (mats[k] = m);
}
function geometry(name, lod) {
  const k = name + lod; if (geos[k]) return geos[k]; const e = D.items[name];
  return (geos[k] = e.lod[Math.min(lod, e.lod.length - 1)].map((q) => {
    const g = new THREE.BufferGeometry(), p = new Int16Array(D.buf, D.base + q.p, q.n * 4), f = new Float32Array(q.n * 3), u = new Uint16Array(D.buf, D.base + q.u, q.n * 2), uv = new Float32Array(q.n * 2);
    for (let i = 0; i < q.n; i++) { for (let a = 0; a < 3; a++) f[i * 3 + a] = p[i * 4 + a] / 32767 * e.s; uv[i * 2] = q.uo[0] + u[i * 2] / 65535 * q.us[0]; uv[i * 2 + 1] = 1 - (q.uo[1] + u[i * 2 + 1] / 65535 * q.us[1]); }
    g.setAttribute('position', new THREE.BufferAttribute(f, 3)); g.setAttribute('normal', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new Int8Array(D.buf, D.base + q.nr, q.n * 4), 4), 3, 0, true)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(D.buf, D.base + q.ix, q.i), 1)); if (e.plant && lod) g.setDrawRange(0, Math.floor(q.i / 3 * [1, 0.4, 0.12][lod]) * 3); return { g, m: material(q.m, e.plant), glass: /glass|flame/.test(q.m) };
  }));
}
export const size = (name) => D.items[name].box;
/** Stand an item in the world. y defaults to the ground. s: scale, one number or [x,y,z]; rx/rz: tilt; */
export function item(name, x, z, yaw = 0, { y = heightAt(x, z), s = 1, rx = 0, rz = 0 } = {}) { queue.push({ name, m: new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, yaw, rz, 'YXZ')), Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s)) }); }
/** One loose item that the story can move or hide. */
export function loose(name, s = 1) { const o = new THREE.Group(); for (const { g, m, glass } of geometry(name, 0)) { const q = new THREE.Mesh(g, m); q.castShadow = !glass; q.receiveShadow = true; o.add(q); } o.scale.setScalar(s); return o; }
/** Everything queued so far becomes groups of the same item standing within 30 metres of each other. */
export function itemsInto(scene) {
  const by = new Map(); for (const q of queue) { const e = q.m.elements, c = D.items[q.name].plant ? 38 : 30, k = `${q.name}|${Math.floor(e[12] / c)}|${Math.floor(e[14] / c)}`; if (!by.has(k)) by.set(k, []); by.get(k).push(q); } queue.length = 0;
  for (const l of by.values()) {
    const name = l[0].name, parts = geometry(name, 0), c = new THREE.Vector3(); for (const q of l) c.add(new THREE.Vector3().setFromMatrixPosition(q.m)); c.divideScalar(l.length);
    const ms = parts.map(({ g, m, glass }) => { const im = new THREE.InstancedMesh(g, m, l.length); l.forEach((q, i) => im.setMatrixAt(i, q.m)); im.castShadow = !glass; im.receiveShadow = true; im.computeBoundingSphere(); scene.add(im); return im; });
    groups.push({ name, ms, c, lod: 0, plant: D.items[name].plant, big: Math.max(...D.items[name].box) });
  }
}
/** Far groups use lighter versions, and the smallest things disappear. */
export function itemDetail(p) {
  for (const G of groups) { const d = Math.hypot(G.c.x - p.x, G.c.z - p.z), big = G.big > 1 ? 1.5 : 1, l = d < 20 * big ? 0 : d < 46 * big ? 1 : 2; const hide = G.big < 0.7 && d > (G.plant ? 58 : 70); for (const m of G.ms) m.visible = !hide; if (l === G.lod) continue; G.lod = l; const q = geometry(G.name, l); G.ms.forEach((m, i) => { if (q[i]) { m.geometry = q[i].g; } }); }
}
