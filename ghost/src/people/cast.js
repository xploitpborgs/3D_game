// Unpacks people.bin and builds the materials people are made of.
import * as THREE from 'three';
import { glslNoise, tex } from '../../../src/util.js';
import { SHAPES } from './face.js';
const bin = 'assets/models/people.bin';
const tx = {}, DIR = 'assets/textures/people/', FILE = { short01: 'hair_short01', short02: 'hair_short02', short04: 'hair_short04', long01: 'hair_long01', lash: 'hair_lash' };
const T = (n, srgb = true) => (tx[n] ??= tex(`${DIR}${n.startsWith('eyebrow') ? 'hair_' + n : FILE[n] ?? n}.webp`, { srgb }))
  , weave = (k) => (tx['w:' + k] ??= tex(`assets/textures/world/${k}_n.webp`));
export let DATA = null;
export async function loadCast() {
  const raw = new Uint8Array(await new Response((await fetch(bin)).body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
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
const SOFT = THREE.ShaderChunk.lights_physical_pars_fragment.replace('float dotNL = saturate( dot( geometryNormal, directLight.direction ) );', 'float rawNL = dot( geometryNormal, directLight.direction ), dotNL = saturate( rawNL );').replace('reflectedLight.directDiffuse += irradiance *', 'irradiance = directLight.color * saturate( ( vec3( rawNL ) + vec3( .22, .10, .06 ) ) / vec3( 1.22, 1.10, 1.06 ) );\n\treflectedLight.directDiffuse += irradiance *');
/** Cloth seen close has a weave: the same scanned fabric, laid over the un-posed body from the front, the side and the top. */
const WEAVE = `vec3 weave(vec3 n,vec3 r,float s,float k,out float rough){ vec3 g=abs(normalize(cross(dFdx(r),dFdy(r)))); g=pow(g,vec3(4.)); g/=g.x+g.y+g.z; vec3 a=texture2D(tW,r.zy*s).xyz,b=texture2D(tW,r.xz*s).xyz,c=texture2D(tW,r.xy*s).xyz; vec3 t=a*g.x+b*g.y+c*g.z; rough=t.z; vec2 q=(t.xy*2.-1.)*k; vec3 dx=normalize(dFdx(-vViewPosition)), up=normalize(cross(n,dx)); return normalize(n+dx*q.x+up*q.y); }`;
const mk = (key, make) => (tx['m:' + key] ??= make()), lin = (h) => { const c = new THREE.Color(h); return `vec3(${c.r.toFixed(4)},${c.g.toFixed(4)},${c.b.toFixed(4)})`; };
export function material(kind, o = {}) {
  if (kind === 'skin') { // one per person: the creases follow that person's expression
    const m = new THREE.MeshPhysicalMaterial({ map: T(o.skin ?? 'skin_m'), roughness: 0.52, ior: 1.42, color: o.tone ?? 0xffffff, vertexColors: false, specularIntensity: 0.75 }), [amt, col] = o.beard ?? [0, 0]; const u = (m.userData.u = { tInk: { value: T('ink', false) }, uLook: { value: new THREE.Vector4(o.brow ?? 0.6, o.age ?? 0, amt, o.lips ?? 0) }, uEmo: { value: new THREE.Vector4() }, uHair: { value: new THREE.Color(o.brows ?? o.hair ?? 0x15110e) }, uBeard: { value: new THREE.Color(col || (o.hair ?? 0x15110e)) } });
    m.onBeforeCompile = (s) => { rest(s); Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n#ifdef GLOVE\nattribute vec4 color;\n#endif\nvarying vec4 vG;').replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef GLOVE\nvG=color;\n#else\nvG=vec4(1.);\n#endif');
      s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_pars_fragment>', SOFT).replace('#include <common>', '#include <common>\nvarying vec4 vG; uniform sampler2D tInk; uniform vec4 uLook,uEmo; uniform vec3 uHair,uBeard; float gCrease=0.,gStub=0.,gPore=0.,gLip=0.;').replace('#include <map_fragment>', `#include <map_fragment>
        { float near=smoothstep(2.4,.5,length(vViewPosition)); vec3 mapC=texture2D(map,vMapUv).rgb; float a=n3(vR*42.)*.6+n3(vR*160.)*.4; diffuseColor.rgb*=.93+.14*a;
          diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.3,.59,.11))),diffuseColor.rgb,.84);
          gPore=n3(vR*1500.)*.5+n3(vR*820.)*.35+n3(vR*380.)*.15; diffuseColor.rgb*=1.-.13*near*(gPore-.35);
          diffuseColor.rgb*=mix(vec3(1.),vec3(1.10,.93,.90),smoothstep(.55,.75,n3(vR*23.+3.))*.6); // blood under the skin is uneven
          float scalp=smoothstep(.30,.16,dot(mapC,vec3(.33)));
          vec2 q=(vMapUv-vec2(.74,.29))/vec2(.26,.38); if(q.x>.004&&q.x<.996&&q.y>.004&&q.y<.996){ vec3 A=texture2D(tInk,vec2(q.x/3.,q.y)).rgb, B=texture2D(tInk,vec2((q.x+1.)/3.,q.y)).rgb, C=texture2D(tInk,vec2((q.x+2.)/3.,q.y)).rgb;
            float hair=n3(vec3(vR.x*900.,vR.y*300.,vR.z*900.)), dots=smoothstep(.55,.8,n3(vR*1150.));
            gLip=A.b; diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.92,.66,.64),A.b*(.35+.65*uLook.w));
            float bd=uLook.z>.0?C.b*min(1.,uLook.z*1.6+.15):0.; gStub=bd; vec3 bc=uBeard*(.6+.8*hair); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.62,.62,.66),bd*.55); diffuseColor.rgb=mix(diffuseColor.rgb,bc,bd*clamp(dots*1.1+smoothstep(.45,.9,uLook.z)*.55*hair+(1.-near)*.35,0.,.9));
            float e=max(max(B.r*uEmo.x,B.g*max(uEmo.y,uLook.y*.6)),max(B.b*max(uEmo.z,uLook.y*.55),max(C.r*uEmo.w,C.g*uLook.y))); gCrease=clamp(e,0.,1.); diffuseColor.rgb*=mix(vec3(1.),vec3(.66,.50,.46),gCrease*.75); diffuseColor.rgb*=mix(vec3(1.),vec3(.45,.33,.32),A.g*.55); }
          if(vMapUv.y<.145&&vMapUv.x>.74) diffuseColor.rgb=vec3(.045,.010,.012); // inside of the mouth
          diffuseColor.rgb=mix(pow(vG.rgb,vec3(2.2))*(.75+.5*n3(vR*300.)),diffuseColor.rgb,vG.a); }`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.86,clamp(roughness+.20*(gPore-.4)+.10*(n3(vR*30.)-.5)+gStub*.22-gLip*.20,.2,.95),vG.a);')
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n { float nk=smoothstep(2.6,.6,length(vViewPosition)); normal=bumpN(normal,gPore*1.0-gCrease*2.2+n3(vR*240.)*.5,.00042*nk); }')
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.indirectDiffuse*=mix(vec3(1.),vec3(1.10,.98,.94),vG.a);'); };
    if (o.glove) m.defines = { ...m.defines, GLOVE: 1 }; m.customProgramCacheKey = () => 'skin' + !!o.glove; return m; }
  if (kind === 'teeth') return mk('teeth', () => new THREE.MeshStandardMaterial({ color: 0x9c8f7c, roughness: 0.32 }));
  if (kind === 'eye') { // a wet ball: fibres in the iris, a dark ring round it, red veins, shade from the lid. One per person, because it turns.
    const m = new THREE.MeshPhysicalMaterial({ roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.1 }), u = (m.userData.u = { uEye: { value: new THREE.Vector4() }, uGaze: { value: new THREE.Vector2() }, uIris: { value: new THREE.Color(o.iris ?? 0x4a2a14) } });
    m.onBeforeCompile = (s) => { rest(s); Object.assign(s.uniforms, u); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 uEye; uniform vec2 uGaze; uniform vec3 uIris; float gLid=1.;').replace('#include <map_fragment>', `{ vec3 d=normalize(vR-vec3(vR.x<0.?-uEye.x:uEye.x,uEye.yz)); float cy=cos(uGaze.y),sy=sin(uGaze.y); vec3 g=vec3(sin(uGaze.x)*cy,sy,cos(uGaze.x)*cy), r=normalize(cross(vec3(0.,1.,0.),g)), t=cross(g,r); vec2 p=vec2(dot(d,r),dot(d,t)); float a=dot(d,g)>0.?length(p):1., an=atan(p.y,p.x);
        float vein=smoothstep(.62,.80,1.-abs(n2(vec2(an*7.,a*5.)+n2(vec2(an*19.,a*9.)))*2.-1.))*smoothstep(.45,.9,a); vec3 c=mix(vec3(.60,.55,.50),vec3(.62,.36,.31),clamp(vein*.35+smoothstep(.55,.95,a)*.38,0.,1.));
        float fib=n2(vec2(an*26.,a*7.))*.6+n2(vec2(an*61.,a*13.))*.4, coll=smoothstep(.26,.20,a); vec3 ir=mix(vec3(dot(uIris,vec3(.33))),uIris,.62)*(.42+1.15*fib)*mix(1.,1.5,smoothstep(.2,-.35,p.y)); ir=mix(ir,ir*vec3(1.5,1.2,.8),coll*.6); ir*=1.-.75*smoothstep(.33,.44,a);
        c=mix(c,ir,1.-smoothstep(.405,.455,a)); c=mix(c,vec3(.004),1.-smoothstep(.150,.175,a));
        gLid=mix(.34,1.,smoothstep(.40,.02,d.y))*mix(1.,.62,smoothstep(.35,.8,abs(d.x)))*mix(.75,1.,smoothstep(-.42,-.18,d.y)); diffuseColor.rgb=c*gLid; }`).replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.indirectSpecular*=gLid; reflectedLight.indirectDiffuse*=gLid;\n#ifdef USE_CLEARCOAT\n clearcoatSpecularIndirect*=gLid*gLid;\n#endif'); };
    m.customProgramCacheKey = () => 'eye'; return m; }
  if (kind.startsWith('hair:')) { const n = kind.slice(5), lash = n === 'lash', brow = n.startsWith('eyebrow'), col = brow ? o.brows ?? o.hair : o.hair; return mk(kind + col, () => { const m = new THREE.MeshPhysicalMaterial({ map: T(n), color: lash ? 0x0c0908 : 0xffffff, transparent: lash || brow, depthWrite: !(lash || brow), alphaTest: lash || brow ? 0.04 : 0.16, alphaToCoverage: !(lash || brow), side: THREE.DoubleSide, roughness: 0.5, specularIntensity: lash ? 0.1 : 0.6, polygonOffset: brow, polygonOffsetFactor: -2 });
    if (!lash) m.onBeforeCompile = (s) => { rest(s); s.uniforms.uTint = { value: new THREE.Color(col ?? 0x2a2018) }; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uTint;').replace('#include <map_fragment>', `vec4 hx=texture2D(map,vMapUv); float hl=dot(hx.rgb,vec3(.3,.59,.11)), st=n2(vMapUv*vec2(420.,30.)); diffuseColor=vec4(uTint*(.55+2.6*hl)*(.75+.5*st)${brow ? '*.8' : ''},hx.a${brow ? '*.92' : ''});`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=roughness+.25*(st-.3);'); }; m.customProgramCacheKey = () => (lash ? 'lash' : 'hair' + brow); return m; }); }
  if (kind === 'beard') return mk('beard' + o.hair, () => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });
    m.onBeforeCompile = (s) => { rest(s); s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `float str=n3(vec3(vR.x*1100.,vR.y*150.,vR.z*1100.)); diffuseColor.rgb*=pow(vColor.rgb,vec3(2.2))*(.8+1.5*str); diffuseColor.a=smoothstep(.06,.62,vColor.a)*mix(.62,1.,str);`).replace('#include <normal_fragment_maps>', 'normal=bumpN(normal,str,.0035);'); }; m.customProgramCacheKey = () => 'beard'; return m; });
  if (kind.startsWith('suit:')) { const n = kind.slice(5), c = CAMO[o.camo], a = o.shirt ?? 0x8a8f96, b = o.pants ?? 0x8c7a5a; return mk(kind + o.camo + a + b, () => { const m = new THREE.MeshStandardMaterial({ map: T(n, false), normalMap: T(n + '_n', false), roughness: 0.92, normalScale: new THREE.Vector2(1.2, 1.2) });
    m.onBeforeCompile = (s) => { rest(s); s.uniforms.tW = { value: weave('linen') }; s.fragmentShader = s.fragmentShader.replace('vec3 bumpN(', 'uniform sampler2D tW; ' + WEAVE + '\nvec3 bumpN('); s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `
      { float d=texture2D(map,vMapUv).r; vec3 q=vR*vec3(1.,1.35,1.); ${c ? `float a=n3(q*9.)*.62+n3(q*23.)*.38, b=n3(q*11.+7.)*.6+n3(q*31.+3.)*.4, e=n3(q*17.+19.)*.6+n3(q*47.)*.4;
        vec3 k=mix(${lin(c[0])},${lin(c[1])},smoothstep(.5,.56,a)); k=mix(k,${lin(c[2])},smoothstep(.57,.61,b)); k=mix(k,${lin(c[3])},smoothstep(.64,.67,e));` : `vec3 k=vR.y>${(o.belt ?? 1.02).toFixed(2)}?${lin(a)}:${lin(b)};`}
        float dirt=n3(vR*6.)*.6+n3(vR*17.)*.4; k=mix(k,vec3(dot(k,vec3(.33))),.12); diffuseColor.rgb=k*(.22+1.55*d)*(.88+.24*n3(vR*260.)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.40,.29,.19)*(.5+d),clamp(smoothstep(.55,.0,vR.y)*.55*dirt*1.6+smoothstep(.62,.8,dirt)*.22,0.,.6)); }`).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal=bumpN(normal,n3(vR*vec3(9.,26.,9.)),.012); float wr; normal=weave(normal,vR,5.5,.55*smoothstep(3.5,.7,length(vViewPosition)),wr);'); }; m.customProgramCacheKey = () => kind + o.camo + a + b; return m; }); }
  const cloth = kind === 'cloth', boot = kind === 'boot', ck = !cloth && o.camoGear; return mk(kind + (cloth ? o.cloth ?? '' : '') + ck, () => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: cloth ? 0.95 : 0.8, color: cloth ? o.cloth ?? 0xffffff : 0xffffff, side: cloth ? THREE.DoubleSide : THREE.FrontSide });
    m.onBeforeCompile = (s) => { rest(s); s.uniforms.tW = { value: weave(cloth ? 'linen' : boot ? 'leather' : 'hessian') }; s.fragmentShader = s.fragmentShader.replace('vec3 bumpN(', 'uniform sampler2D tW; ' + WEAVE + '\nvec3 bumpN(').replace('#include <color_fragment>', `{ float w=${cloth ? 'n3(vR*vec3(900.,260.,900.))*.5+n3(vR*vec3(260.,900.,260.))*.5' : 'n3(vR*420.)'}, g=n3(vR*7.)*.5+n3(vR*19.)*.5; float nearK=smoothstep(4.,1.2,length(vViewPosition)); vec3 c=pow(vColor.rgb,vec3(2.2)); ${ck ? 'c*=mix(vec3(1.),vec3(.72,.76,.6),smoothstep(.5,.56,n3(vR*24.))); c*=mix(vec3(1.),vec3(.7,.6,.5),smoothstep(.6,.64,n3(vR*31.+5.)));' : ''}
        diffuseColor.rgb*=c*(.82+.36*g)*(1.-nearK*.22*(1.-w))*mix(1.,.72,smoothstep(.55,.0,vR.y)*g*1.3); ${boot ? 'diffuseColor.rgb=mix(vec3(.012,.01,.008),diffuseColor.rgb,smoothstep(.024,.028,vR.y)); float lace=step(.05,vR.z)*step(.07,vR.y); diffuseColor.rgb*=1.-lace*.45*smoothstep(.3,.6,sin(vR.y*420.+vR.z*200.)*.5+.5);' : ''} }`).replace('#include <normal_fragment_maps>', cloth ? 'normal=bumpN(normal,n3(vR*vec3(11.,5.,11.))*.7+n3(vR*vec3(28.,12.,28.))*.3,.035); float wr; normal=weave(normal,vR,4.2,.7*smoothstep(4.,.7,length(vViewPosition)),wr);' : `normal=bumpN(normal,n3(vR*260.),.0012); float wr; normal=weave(normal,vR,${boot ? '4.' : '7.'},.8*smoothstep(4.,.7,length(vViewPosition))*(1.-gLens),wr);`).replace('#include <roughnessmap_fragment>', 'float gLens=step(vColor.r+vColor.g+vColor.b,.19); float roughnessFactor=mix(roughness,.08,gLens);'); };
    m.customProgramCacheKey = () => kind + ck; return m; });
}
