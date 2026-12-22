// Vehicles modelled in Blender (tools/blender/vehicles.py), finished here with paint, dust, rust, chips and soft contact shade.
import * as THREE from 'three';
const bin = 'assets/models/props.bin';
import { glslNoise } from '../../../src/util.js';
import { coarse } from '../lod.js';
import { tex } from '../../../src/util.js';
import { heightAt } from './terrain.js';

let D = null, scene = null; const all = [], queue = [], geo = {};
export async function loadProps() {
  const raw = new Uint8Array(await new Response((await fetch(bin)).body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), n = new DataView(raw.buffer).getUint32(0, true); D = { index: JSON.parse(new TextDecoder().decode(raw.subarray(4, 4 + n))), buf: raw.buffer, base: 4 + n };
}
// roughness, metalness, how much dust settles, how much it chips
const FINISH = { paint: [0.42, 0.1, 1, 1], tankpaint: [0.45, 0.25, 1, 0.8], wood: [0.82, 0, 0.8, 0.9], deco: [0.5, 0, 0.55, 0.7], cloth: [0.98, 0, 0.7, 0], trim: [0.8, 0, 0.8, 0], steel: [0.55, 0.6, 0.9, 0.7], chrome: [0.22, 0.9, 0.45, 0.3], amber: [0.3, 0, 0.3, 0], red: [0.3, 0, 0.3, 0], rubber: [0.95, 0, 1.25, 0] };
const PAINTED = new Set(['paint', 'wood']); const c1 = new THREE.Color(), c2 = new THREE.Color();
const photo = (k, srgb) => ({ value: tex(`assets/textures/world/${k}.webp`, { srgb }) }), PHOTO = { tRust: photo('rust', true), tRustN: photo('rust_n'), tDirt: photo('dirt', true), tDirtN: photo('dirt_n') };
function material(burnt) {
  const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, side: THREE.DoubleSide, clearcoat: burnt ? 0 : 1, clearcoatRoughness: 0.09, envMapIntensity: 1.15 }); m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, PHOTO);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 fin; varying vec4 vFin; varying vec3 vOP, vON;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFin=fin; vOP=position; vON=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vFin; varying vec3 vOP, vON; ${glslNoise}\nfloat vDust,vBare,vCoat; uniform sampler2D tRust,tRustN,tDirt,tDirtN;
        vec3 tri(sampler2D t,vec3 p,vec3 n,float s){ vec3 w=pow(abs(n),vec3(4.)); w/=w.x+w.y+w.z; return texture2D(t,p.zy*s).rgb*w.x+texture2D(t,p.xz*s).rgb*w.y+texture2D(t,p.xy*s).rgb*w.z; }`)
      .replace('#include <color_fragment>', /* glsl */`
      { float ao=vColor.a; vec3 n=normalize(vON), p=vOP; float a=n2(p.zy*2.3+p.x*1.7), b=n2(p.xz*6.1+p.y*5.), c=n2(p.zy*31.+p.x*23.), low=smoothstep(1.25,.25,p.y);
        diffuseColor.rgb=vColor.rgb*(.9+.2*a); float up=smoothstep(.35,.95,n.y);
        ${burnt ? `float ash=smoothstep(.45,.75,a*.6+b*.4); vec3 bn=mix(vec3(.022,.018,.016),vec3(.12,.105,.095),ash*.7+up*.25); float ru=smoothstep(.42,.7,n2(p.zy*1.4+p.x*2.+7.)*.6+b*.28+c*.12); bn=mix(bn,mix(vec3(.11,.046,.02),vec3(.19,.09,.045),b),ru*.7); diffuseColor.rgb=bn*(.7+1.5*tri(tRust,p,n,.7).g); diffuseColor.rgb=mix(diffuseColor.rgb,tri(tRust,p,n,.55)*.55,ru*.55); vDust=.0; vBare=ru;`
        : `float run=n2(vec2(p.z*9.+p.x*7.,p.y*.7))*(1.-up);
        vBare=vFin.w*smoothstep(.735,.77,b*.45+c*.4+low*.17+(1.-ao)*.12); diffuseColor.rgb=mix(diffuseColor.rgb,tri(tRust,p,n,1.1)*.8,vBare);
        vDust=clamp(vFin.z*(low*(.34+.6*a)+up*(.14+.42*b)+run*.30*(.35+low)+.1*c+(1.-ao)*.32+.02),0.,.86); diffuseColor.rgb=mix(diffuseColor.rgb,tri(tDirt,p,n,.8)*vec3(1.25,1.12,1.)*(.85+.3*c),vDust); vCoat=(1.-smoothstep(.45,.6,vFin.x))*(1.-vBare)*(1.-smoothstep(.12,.6,vDust));`}
        diffuseColor.rgb*=mix(.45,1.,ao); diffuseColor.a=1.; }`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor=${burnt ? '.97' : 'mix(mix(vFin.x,.8,vBare),.97,vDust)+.06*(n2(vOP.zy*4.+vOP.x)-.5)'};`).replace('#include <metalnessmap_fragment>', `float metalnessFactor=${burnt ? '0.' : 'mix(vFin.y,.25,vBare)*(1.-vDust)'};`)
      .replace('#include <normal_fragment_maps>', `{ vec3 q=mix(tri(tDirtN,vOP,normalize(vON),.8),tri(tRustN,vOP,normalize(vON),1.1),vBare)*2.-1.; float k=max(vDust,vBare)*.55*smoothstep(16.,2.,length(vViewPosition)); vec3 dx=normalize(dFdx(-vViewPosition)), up=normalize(cross(normal,dx)); normal=normalize(normal+(dx*q.x+up*q.y)*k); }`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>\n${burnt ? '' : 'material.clearcoat*=vCoat; material.clearcoatRoughness=clamp(.06+vDust*.9,.06,1.);'}`)
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=vColor.a; reflectedLight.indirectSpecular*=vColor.a*vColor.a;');
  }; m.customProgramCacheKey = () => 'veh' + burnt; return m;
}
const MAT = [material(false), material(true)], PANE = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.08, metalness: 0.75, envMapIntensity: 1.15 });
PANE.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP=position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vOP; ${glslNoise}\nfloat vD;`).replace('#include <color_fragment>', 'diffuseColor.rgb=vColor.rgb*.55; vD=clamp(.05+.22*n2(vOP.zy*.9+vOP.x*.7)+.06*n2(vOP.zy*23.+vOP.xx*19.),0.,.34); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.4,.3,.2),vD); diffuseColor.a=1.;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=roughness+vD*1.1;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=metalness*(1.-vD*1.6);'); };
/** Joins the wanted material slots of one model into a single geometry. */
function build(name, slots, tint, burnt) {
  const S = Object.entries(D.index[name]).filter(([k]) => slots(k)); let nv = 0, ni = 0; for (const [, s] of S) { nv += s.n; ni += s.i; } if (!nv) return null;
  const key = name + S.map((s) => s[0]).join(); let G = geo[key];
  if (!G) { const p = new Float32Array(nv * 3), nr = new Int8Array(nv * 4), f = new Uint8Array(nv * 4), ix = new Uint32Array(ni); let v = 0, i = 0; for (const [k, s] of S) { const q = new Int16Array(D.buf, D.base + s.p, s.n * 3); for (let j = 0; j < q.length; j++) p[v * 3 + j] = q[j] / 32767 * 8; nr.set(new Int8Array(D.buf, D.base + s.nr, s.n * 4), v * 4); const F = (FINISH[k] || [0.5, 0, 0, 0]).map((x) => Math.min(255, x * 204)); for (let j = 0; j < s.n; j++) f.set(F, (v + j) * 4); const t = new Uint32Array(D.buf, D.base + s.ix, s.i); for (let j = 0; j < s.i; j++) ix[i + j] = t[j] + v; v += s.n; i += s.i; }
    for (let j = 0; j < f.length; j++) f[j] = Math.round(f[j] * 1.25); // 0..1 (dust above 1 is clipped to 1)
    G = geo[key] = { position: new THREE.BufferAttribute(p, 3), normal: new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(nr, 4), 3, 0, true), fin: new THREE.BufferAttribute(f, 4, true), index: new THREE.BufferAttribute(ix, 1) }; }
  const g = new THREE.BufferGeometry(); g.setIndex(G.index); for (const k of ['position', 'normal', 'fin']) g.setAttribute(k, G[k]); const c = new Float32Array(nv * 4); let v = 0;
  for (const [k, s] of S) { const q = new Uint8Array(D.buf, D.base + s.c, s.n * 4), t = PAINTED.has(k) ? c1.set(tint) : c1.set(k === 'tankpaint' ? 0xbdb39c : 0xffffff); for (let j = 0; j < s.n; j++, v++) { c2.setRGB(q[j * 4] / 255, q[j * 4 + 1] / 255, q[j * 4 + 2] / 255, THREE.SRGBColorSpace); c[v * 4] = c2.r * t.r; c[v * 4 + 1] = c2.g * t.g; c[v * 4 + 2] = c2.b * t.b; c[v * 4 + 3] = q[j * 4 + 3] / 255; } }
  g.setAttribute('color', new THREE.BufferAttribute(c, 4)); return g;
}
// soft dark patch where the body blocks the sky
const SHADE = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, vertexShader: 'varying vec2 vQ; void main(){ vQ=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 vQ; void main(){ vec2 d=smoothstep(vec2(1.),vec2(.45),abs(vQ)); gl_FragColor=vec4(.02,.012,.006,d.x*d.y*.72); }' });
const BASE = { pickup: [0.95, 2.6], suv: [1.05, 2.6], mrap: [1.3, 3.2], tanker: [1.3, 4.3], lorry: [1.3, 4.3] };
/** Stand a vehicle on the ground, leaning with the slope. */
export function vehicle(name, x, z, yaw, { color = 0xffffff, burnt = false, lamp, wheelbase = 1.6, track = 0.8 } = {}) {
  const o = new THREE.Group(), add = (g, m, cast = true) => { if (!g) return; const q = new THREE.Mesh(g, m); q.castShadow = cast; q.receiveShadow = true; o.add(q); };
  add(build(name, (k) => k !== 'glass' && k !== 'lamp' && !(burnt && ['rubber', 'cloth', 'red', 'amber'].includes(k)), color, burnt), MAT[+burnt]); if (!burnt) { add(build(name, (k) => k === 'glass', 0xffffff), PANE, false); add(build(name, (k) => k === 'lamp', 0xffffff), lamp, false); }
  const s = Math.sin(yaw), c = Math.cos(yaw), F = heightAt(x + s * wheelbase, z + c * wheelbase), B = heightAt(x - s * wheelbase, z - c * wheelbase), L = heightAt(x + c * track, z - s * track), Rr = heightAt(x - c * track, z + s * track);
  o.position.set(x, (F + B) / 2 - (burnt ? 0.2 : 0), z); o.rotation.set(-Math.atan2(F - B, 2 * wheelbase), yaw, Math.atan2(L - Rr, 2 * track), 'YXZ'); o.updateMatrixWorld(true); all.push(o); { const [w, l] = BASE[name], n = 8, g = new THREE.PlaneGeometry(2, 2, n, n * 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = p.getX(i) * w * 1.35, b = p.getY(i) * l * 1.15, X = x + a * c + b * s, Z = z - a * s + b * c; p.setXYZ(i, X, heightAt(X, Z) + 0.035, Z); } g.index.array.reverse(); const q = new THREE.Mesh(g, SHADE); q.renderOrder = 1; if (scene) scene.add(q); else queue.push(q); }
  if (scene) scene.add(o); else queue.push(o); return o;
}
export const propsInto = (s) => { scene = s; for (const o of queue) s.add(o); queue.length = 0; };
/** Swap distant vehicles for coarser ones. */
export function propDetail(p) { for (const o of all) { const d = Math.hypot(o.position.x - p.x, o.position.z - p.z), l = d < 17 ? 0 : d < 45 ? 1 : 2; if (l === o.userData.lod) continue; o.userData.lod = l; for (const m of o.children) { m.userData.full ??= m.geometry; m.geometry = l ? coarse(m.userData.full, l === 1 ? 0.045 : 0.1) : m.userData.full; } } }
