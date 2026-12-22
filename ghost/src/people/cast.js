// Unpacks people.bin and builds the materials people are made of.
import * as THREE from 'three';
import { glslNoise, tex } from '../../../src/util.js';
import { SHAPES } from './face.js';
import bin from '../assets/people.bin';
import skin_m from '../assets/skin_m.webp'; import skin_m2 from '../assets/skin_m2.webp'; import skin_mm from '../assets/skin_mm.webp'; import skin_mo from '../assets/skin_mo.webp'; import skin_f from '../assets/skin_f.webp'; import skin_fm from '../assets/skin_fm.webp';
import ink from '../assets/ink.webp'; import short01 from '../assets/hair_short01.webp'; import short02 from '../assets/hair_short02.webp'; import short04 from '../assets/hair_short04.webp'; import long01 from '../assets/hair_long01.webp'; import lash from '../assets/hair_lash.webp';
import s1 from '../assets/male_casualsuit01.webp'; import s1n from '../assets/male_casualsuit01_n.webp'; import s6 from '../assets/male_casualsuit06.webp'; import s6n from '../assets/male_casualsuit06_n.webp';

const URL_ = { skin_m, skin_m2, skin_mm, skin_mo, skin_f, skin_fm, ink, short01, short02, short04, long01, lash, male_casualsuit01: s1, male_casualsuit01_n: s1n, male_casualsuit06: s6, male_casualsuit06_n: s6n }, tx = {};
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
    if (e.face) shapes(g, e, A);
  }
  DATA = idx; return idx;
}

/** The shapes a face can take, with matching normals so that light falls into the folds. */
function shapes(g, e, A) {
  const N = e.n * 3, P = g.attributes.position.array, D = {}, zero = new Float32Array(N); for (const k in e.face) { const [o, top] = e.face[k], d = A(Int8Array, o, N), f = (D[k] = new Float32Array(N)); for (let i = 0; i < N; i++) f[i] = d[i] / 127 * top; }
  const half = (src, side) => { if (!src) return; const f = new Float32Array(N); for (let i = 0; i < N; i += 3) { const x = Math.max(0, Math.min(1, P[i] * side / 0.024 + 0.5)); f[i] = src[i] * x; f[i + 1] = src[i + 1] * x; f[i + 2] = src[i + 2] * x; } return f; };
  D.smirk = half(D.smile, 1); D.cock = half(D.up, -1); g.morphTargetsRelative = true; g.morphAttributes.position = SHAPES.map((k) => new THREE.BufferAttribute(D[k] ?? zero, 3));
  if (e.name !== 'skin') return;
  const weld = new Uint32Array(e.n), seen = new Map(), ix = g.index.array; for (let i = 0; i < e.n; i++) { const k = `${P[i * 3]},${P[i * 3 + 1]},${P[i * 3 + 2]}`; if (!seen.has(k)) seen.set(k, i); weld[i] = seen.get(k); }
  const moved = new Uint8Array(e.n); for (const k in D) if (D[k]) for (let i = 0; i < N; i++) if (D[k][i]) moved[weld[i / 3 | 0]] = 1; const tri = []; for (let i = 0; i < ix.length; i += 3) if (moved[weld[ix[i]]] || moved[weld[ix[i + 1]]] || moved[weld[ix[i + 2]]]) tri.push(ix[i], ix[i + 1], ix[i + 2]);
  const normals = (d) => { const n = new Float32Array(N), c = (i, a) => P[i * 3 + a] + (d ? d[i * 3 + a] : 0); for (let t = 0; t < tri.length; t += 3) { const [a, b, q] = [tri[t], tri[t + 1], tri[t + 2]], ax = c(a, 0), ay = c(a, 1), az = c(a, 2), bx = c(b, 0) - ax, by = c(b, 1) - ay, bz = c(b, 2) - az, qx = c(q, 0) - ax, qy = c(q, 1) - ay, qz = c(q, 2) - az, x = by * qz - bz * qy, y = bz * qx - bx * qz, z = bx * qy - by * qx; for (const v of [a, b, q]) { const w = weld[v] * 3; n[w] += x; n[w + 1] += y; n[w + 2] += z; } }
    for (let i = 0; i < N; i += 3) { const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1; n[i] /= l; n[i + 1] /= l; n[i + 2] /= l; } return n; };
  const n0 = normals(null); g.morphAttributes.normal = SHAPES.map((k) => { if (!D[k]) return new THREE.BufferAttribute(zero, 3); const n = normals(D[k]), f = new Float32Array(N); for (let i = 0; i < e.n; i++) for (let a = 0; a < 3; a++) f[i * 3 + a] = n[weld[i] * 3 + a] - n0[weld[i] * 3 + a]; return new THREE.BufferAttribute(f, 3); });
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
  if (kind === 'skin') { // one per person: the drawn lines follow that person's expression
    const m = new THREE.MeshStandardMaterial({ map: T(o.skin ?? 'skin_m'), roughness: 0.58, color: o.tone ?? 0xffffff, vertexColors: false }), [amt, col] = o.beard ?? [0, 0]; const u = (m.userData.u = { tInk: { value: T('ink', false) }, uLook: { value: new THREE.Vector4(o.brow ?? 0.6, o.age ?? 0, amt, o.lips ?? 0) }, uEmo: { value: new THREE.Vector4() }, uHair: { value: new THREE.Color(o.brows ?? o.hair ?? 0x15110e) }, uBeard: { value: new THREE.Color(col || (o.hair ?? 0x15110e)) } });
    m.onBeforeCompile = (s) => { rest(s); Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n#ifdef GLOVE\nattribute vec4 color;\n#endif\nvarying vec4 vG;').replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef GLOVE\nvG=color;\n#else\nvG=vec4(1.);\n#endif');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vG; uniform sampler2D tInk; uniform vec4 uLook,uEmo; uniform vec3 uHair,uBeard;').replace('#include <map_fragment>', `#include <map_fragment>
        { float a=n3(vR*42.)*.6+n3(vR*160.)*.4; diffuseColor.rgb*=.95+.1*a; diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.3,.59,.11))),diffuseColor.rgb,.74);
          vec2 q=(vMapUv-vec2(.74,.29))/vec2(.26,.38); if(q.x>.004&&q.x<.996&&q.y>.004&&q.y<.996){ vec3 A=texture2D(tInk,vec2(q.x/3.,q.y)).rgb, B=texture2D(tInk,vec2((q.x+1.)/3.,q.y)).rgb, C=texture2D(tInk,vec2((q.x+2.)/3.,q.y)).rgb; vec3 line=vec3(.022,.008,.014);
            float hair=n3(vec3(vR.x*700.,vR.y*260.,vR.z*700.));
            diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.95,.42,.40),A.b*(.45+.55*uLook.w));
            float bd=uLook.z>.0?smoothstep(.78-uLook.z*.6,.98-uLook.z*.45,C.b*.86+hair*.3)*min(1.,uLook.z*1.5+.12):0.; diffuseColor.rgb=mix(diffuseColor.rgb,uBeard*(.7+.6*hair),bd);
            float bw=smoothstep(0.,.13,A.r-mix(.80,.42,uLook.x)+(hair-.5)*.22); diffuseColor.rgb=mix(diffuseColor.rgb,uHair*.55,bw*.96);
            float e=max(A.g,max(max(B.r*uEmo.x,B.g*max(uEmo.y,uLook.y*.55)),max(B.b*max(uEmo.z,uLook.y*.5),max(C.r*uEmo.w,C.g*uLook.y)))); diffuseColor.rgb=mix(diffuseColor.rgb,line,clamp(e,0.,1.)*.93); }
          if(vMapUv.y<.145&&vMapUv.x>.74) diffuseColor.rgb=vec3(.035,.006,.010); // inside of the mouth
          diffuseColor.rgb=mix(pow(vG.rgb,vec3(2.2))*(.75+.5*n3(vR*300.)),diffuseColor.rgb,vG.a); }`)
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal=bumpN(normal,n3(vR*700.)*.6+n3(vR*320.)*.4,.0006*smoothstep(3.,.9,length(vViewPosition)));')
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.05,.022,.014)*vG.a;'); };
    if (o.glove) m.defines = { ...m.defines, GLOVE: 1 }; m.customProgramCacheKey = () => 'skin' + !!o.glove; return m; }
  if (kind === 'teeth') return mk('teeth', () => new THREE.MeshStandardMaterial({ color: 0xcfc4b0, roughness: 0.4 }));
  if (kind === 'eye') { // drawn, not photographed: a bright white, an outlined iris and one highlight. Also one per person, because it turns.
    const m = new THREE.MeshStandardMaterial({ roughness: 0.25 }), u = (m.userData.u = { uEye: { value: new THREE.Vector4() }, uGaze: { value: new THREE.Vector2() }, uIris: { value: new THREE.Color(o.iris ?? 0x4a2a14) } });
    m.onBeforeCompile = (s) => { rest(s); Object.assign(s.uniforms, u); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 uEye; uniform vec2 uGaze; uniform vec3 uIris;').replace('#include <map_fragment>', `float glint=0.; { vec3 d=normalize(vR-vec3(vR.x<0.?-uEye.x:uEye.x,uEye.yz)); float cy=cos(uGaze.y),sy=sin(uGaze.y); vec3 g=vec3(sin(uGaze.x)*cy,sy,cos(uGaze.x)*cy), r=normalize(cross(vec3(0.,1.,0.),g)), t=cross(g,r); vec2 p=vec2(dot(d,r),dot(d,t)); float a=dot(d,g)>0.?length(p):1., w=fwidth(a)*.7+.004;
        vec3 c=vec3(.86,.82,.76)*mix(.45,1.,smoothstep(.36,.05,d.y))*mix(1.,.72,smoothstep(.3,.75,abs(d.x)));
        c=mix(c,vec3(.015,.008,.012),1.-smoothstep(.485-w,.485+w,a)); c=mix(c,uIris*mix(.55,1.3,smoothstep(.15,-.4,p.y)),1.-smoothstep(.415-w,.415+w,a)); c=mix(c,vec3(.008,.004,.006),1.-smoothstep(.2-w,.2+w,a));
        glint=1.-smoothstep(.095-w,.095+w,length(p-vec2(.17,.2))); diffuseColor.rgb=mix(c,vec3(1.),glint); }`).replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*(.12+glint*.8);'); };
    m.customProgramCacheKey = () => 'eye'; return m; }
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
