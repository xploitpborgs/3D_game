// Unpacks people.bin and builds the materials people are made of.
import * as THREE from 'three';
import { glslNoise, tex } from '../../../src/util.js';
import bin from '../assets/people.bin';
import skin_m from '../assets/skin_m.webp'; import skin_m2 from '../assets/skin_m2.webp'; import skin_mm from '../assets/skin_mm.webp'; import skin_mo from '../assets/skin_mo.webp'; import skin_f from '../assets/skin_f.webp'; import skin_fm from '../assets/skin_fm.webp';
import eye from '../assets/eye.webp'; import short01 from '../assets/hair_short01.webp'; import short02 from '../assets/hair_short02.webp'; import short04 from '../assets/hair_short04.webp'; import long01 from '../assets/hair_long01.webp'; import brow from '../assets/hair_brow.webp'; import lash from '../assets/hair_lash.webp';
import s1 from '../assets/male_casualsuit01.webp'; import s1n from '../assets/male_casualsuit01_n.webp'; import s6 from '../assets/male_casualsuit06.webp'; import s6n from '../assets/male_casualsuit06_n.webp';

const URL_ = { skin_m, skin_m2, skin_mm, skin_mo, skin_f, skin_fm, eye, short01, short02, short04, long01, brow, lash, male_casualsuit01: s1, male_casualsuit01_n: s1n, male_casualsuit06: s6, male_casualsuit06_n: s6n }, tx = {};
const T = (n, srgb = true) => (tx[n] ??= tex(URL_[n], { srgb }));
export let DATA = null;
export async function loadCast() {
  const raw = new Uint8Array(await new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  const n = new DataView(raw.buffer).getUint32(0, true), idx = JSON.parse(new TextDecoder().decode(raw.subarray(4, 4 + n))), base = 4 + n, B = raw.buffer;
  const A = (Type, o, c) => new Type(B, base + o, c);
  for (const p of Object.values(idx.people)) for (const e of p.parts) {
    const g = (e.geo = new THREE.BufferGeometry()), q = A(Int16Array, e.p, e.n * 3), pos = new Float32Array(e.n * 3); for (let i = 0; i < pos.length; i++) pos[i] = q[i] / 32767 * 2.2;
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(A(Int8Array, e.nr, e.n * 3), 3, true));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(A(Uint8Array, e.s, e.n * 4), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(A(Uint8Array, e.w, e.n * 4), 4, true)); g.setIndex(new THREE.BufferAttribute(A(Uint16Array, e.ix, e.i), 1));
    if (e.uv !== undefined) g.setAttribute('uv', new THREE.BufferAttribute(A(Uint16Array, e.uv, e.n * 2), 2, true));
    if (e.c !== undefined) g.setAttribute('color', new THREE.BufferAttribute(A(Uint8Array, e.c, e.n * 4), 4, true));
    const morph = ['talk', 'blink'].filter((k) => e[k] !== undefined); // mouth and eyelid shapes
    if (morph.length) { g.morphTargetsRelative = true; g.morphAttributes.position = ['talk', 'blink'].map((k) => { const f = new Float32Array(e.n * 3); if (e[k] !== undefined) { const d = A(Int8Array, e[k], e.n * 3); for (let i = 0; i < f.length; i++) f[i] = d[i] / 127 * 0.05; } return new THREE.BufferAttribute(f, 3); }); }
  }
  DATA = idx; return idx;
}

const rest = (s) => { // un-posed position, so patterns stick to the cloth
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vR;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvR=position;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vR; ${glslNoise}
    vec3 bumpN(vec3 n,float h,float k){ vec3 sx=dFdx(-vViewPosition), sy=dFdy(-vViewPosition), r1=cross(sy,n), r2=cross(n,sx); float d=dot(sx,r1); vec3 g=sign(d)*(dFdx(h)*r1+dFdy(h)*r2); return normalize(abs(d)*n-k*g); }`);
};
const CAMO = {
  us: [0xa3926f, 0x7c7a55, 0x6a5740, 0xb9ab88], afghan: [0x4f5a3c, 0x39452f, 0x675f42, 0x788060], iran: [0x6b6a4a, 0x57583f, 0x7b7454, 0x6b6a4a],
};
const mk = (key, make) => (tx['m:' + key] ??= make()), lin = (h) => { const c = new THREE.Color(h); return `vec3(${c.r.toFixed(4)},${c.g.toFixed(4)},${c.b.toFixed(4)})`; };
export function material(kind, o = {}) {
  if (kind === 'skin') return mk(`skin${o.skin}${o.tone}${o.hairline}`, () => {
    const m = new THREE.MeshStandardMaterial({ map: T(o.skin ?? 'skin_m'), roughness: 0.58, color: o.tone ?? 0xffffff, vertexColors: false });
    m.onBeforeCompile = (s) => { rest(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n#ifdef GLOVE\nattribute vec4 color;\n#endif\nvarying vec4 vG;').replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef GLOVE\nvG=color;\n#else\nvG=vec4(1.);\n#endif');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vG;').replace('#include <map_fragment>', `#include <map_fragment>
        { float a=n3(vR*42.)*.6+n3(vR*160.)*.4; diffuseColor.rgb*=.95+.1*a; diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.3,.59,.11))),diffuseColor.rgb,.74); diffuseColor.rgb=mix(pow(vG.rgb,vec3(2.2))*(.75+.5*n3(vR*300.)),diffuseColor.rgb,vG.a); }`)
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal=bumpN(normal,n3(vR*700.)*.6+n3(vR*320.)*.4,.0006*smoothstep(3.,.9,length(vViewPosition)));')
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.05,.022,.014)*vG.a;'); };
    if (o.glove) m.defines = { ...m.defines, GLOVE: 1 }; m.customProgramCacheKey = () => 'skin' + !!o.glove; return m; });
  if (kind === 'eye') return mk('eye', () => new THREE.MeshStandardMaterial({ map: T('eye'), roughness: 0.12, color: 0xd8d2cc }));
  if (kind.startsWith('hair:')) { const n = kind.slice(5); return mk(kind + o.hair, () => new THREE.MeshStandardMaterial({ map: T(n), color: n === 'lash' ? 0x222222 : o.hair ?? 0xffffff, alphaTest: n === 'lash' ? 0.5 : 0.38, side: THREE.DoubleSide, roughness: 0.62 })); }
  if (kind === 'beard') return mk('beard' + o.hair, () => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });
    m.onBeforeCompile = (s) => { rest(s); s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `float str=n3(vec3(vR.x*900.,vR.y*110.,vR.z*900.)); diffuseColor.rgb*=pow(vColor.rgb,vec3(2.2))*(.8+1.5*str); diffuseColor.a=smoothstep(.06,.62,vColor.a)*mix(.62,1.,str);`).replace('#include <normal_fragment_maps>', 'normal=bumpN(normal,str,.0035);'); }; m.customProgramCacheKey = () => 'beard'; return m; });
  if (kind.startsWith('suit:')) { const n = kind.slice(5), c = CAMO[o.camo], a = o.shirt ?? 0x8a8f96, b = o.pants ?? 0x8c7a5a; return mk(kind + o.camo + a + b, () => { const m = new THREE.MeshStandardMaterial({ map: T(n, false), normalMap: T(n + '_n', false), roughness: 0.92 });
    m.onBeforeCompile = (s) => { rest(s); s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `
      { float d=texture2D(map,vMapUv).r; vec3 q=vR*vec3(1.,1.35,1.); ${c ? `float a=n3(q*9.)*.62+n3(q*23.)*.38, b=n3(q*11.+7.)*.6+n3(q*31.+3.)*.4, e=n3(q*17.+19.)*.6+n3(q*47.)*.4;
        vec3 k=mix(${lin(c[0])},${lin(c[1])},smoothstep(.5,.56,a)); k=mix(k,${lin(c[2])},smoothstep(.57,.61,b)); k=mix(k,${lin(c[3])},smoothstep(.64,.67,e));` : `vec3 k=vR.y>${(o.belt ?? 1.02).toFixed(2)}?${lin(a)}:${lin(b)};`}
        diffuseColor.rgb=k*(.28+1.5*d)*(.88+.24*n3(vR*260.))*(.85+.15*smoothstep(0.,.5,vR.y)); }`).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal=bumpN(normal,n3(vR*vec3(9.,26.,9.)),.012);'); }; m.customProgramCacheKey = () => kind + o.camo + a + b; return m; }); }
  const cloth = kind === 'cloth', boot = kind === 'boot', ck = !cloth && o.camoGear; return mk(kind + (cloth ? o.cloth ?? '' : '') + ck, () => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: cloth ? 0.95 : 0.8, color: cloth ? o.cloth ?? 0xffffff : 0xffffff, side: cloth ? THREE.DoubleSide : THREE.FrontSide });
    m.onBeforeCompile = (s) => { rest(s); s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `{ float w=${cloth ? 'n3(vR*vec3(900.,260.,900.))*.5+n3(vR*vec3(260.,900.,260.))*.5' : 'n3(vR*420.)'}, g=n3(vR*7.)*.5+n3(vR*19.)*.5; float nearK=smoothstep(4.,1.2,length(vViewPosition)); vec3 c=pow(vColor.rgb,vec3(2.2)); ${ck ? 'c*=mix(vec3(1.),vec3(.72,.76,.6),smoothstep(.5,.56,n3(vR*24.))); c*=mix(vec3(1.),vec3(.7,.6,.5),smoothstep(.6,.64,n3(vR*31.+5.)));' : ''}
        diffuseColor.rgb*=c*(.82+.36*g)*(1.-nearK*.22*(1.-w))*mix(1.,.72,smoothstep(.55,.0,vR.y)*g*1.3); ${boot ? 'diffuseColor.rgb=mix(vec3(.012,.01,.008),diffuseColor.rgb,smoothstep(.024,.028,vR.y)); float lace=step(.05,vR.z)*step(.07,vR.y); diffuseColor.rgb*=1.-lace*.45*smoothstep(.3,.6,sin(vR.y*420.+vR.z*200.)*.5+.5);' : ''} }`).replace('#include <normal_fragment_maps>', cloth ? 'normal=bumpN(normal,n3(vR*vec3(11.,5.,11.))*.7+n3(vR*vec3(28.,12.,28.))*.3,.035);' : 'normal=bumpN(normal,n3(vR*260.),.0012);'); };
    m.customProgramCacheKey = () => kind + ck; return m; });
}
