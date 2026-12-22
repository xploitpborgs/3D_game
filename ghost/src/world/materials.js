// World-space materials: textures give the detail, vertex colour gives the paint. No UVs needed anywhere.
import * as THREE from 'three';
import { glslNoise, tex } from '../../../src/util.js';
const T = {}; const load = (k, avg) => { const f = `assets/textures/world/${k}`; T[k] = { map: tex(`${f}.webp`, { srgb: true }), n: tex(`${f}_n.webp`), avg: new THREE.Color(avg) }; };
// name and average colour. In the _n files red and green are the slope and blue is the roughness. Made by tools/assets/surfaces.py.
for (const [k, a] of Object.entries({ sand: 0x93704e, dirt: 0xb68c64, gravel: 0x94826c, cracked: 0xd1a175, plaster: 0x90836f, worn: 0x766e5e, peel: 0x966c5c, ruin: 0x958474, conc: 0x8c856f, wood: 0x6c6459, planks: 0x50443b, flake: 0x4e453b, rust: 0xac9267, metal: 0x3f4c33, corr: 0x6c7676, linen: 0x91abcd, hessian: 0x907a5b, brick: 0x8f6752, palm: 0x9e9284, rock: 0x614531 })) load(k, a);

const vary = (s) => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN;')
    .replace('#include <project_vertex>', /* glsl */`#include <project_vertex>
    { vec4 wp=vec4(transformed,1.); vec3 wn=objectNormal;
    #ifdef USE_INSTANCING
      wp=instanceMatrix*wp; wn=mat3(instanceMatrix)*wn;
    #endif
    vWP=(modelMatrix*wp).xyz; vWN=normalize(mat3(modelMatrix)*wn); }`);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP; varying vec3 vWN; ${glslNoise}
    vec3 triN; float rghMul=1.;`);
};
const cache = {};
/** kind: a texture set; own: how much of the photograph's own colour to keep instead of the paint colour; scale: repeats per metre; bump; grime: how much dirt gathers near the ground and in streaks */
export function worldMat(kind, { scale = 0.35, bump = 1, grime = 0.5, roughness = 0.92, metalness = 0, double = false, amount = 1, own = 0 } = {}) {
  const key = `w${kind}${scale}${bump}${grime}${roughness}${metalness}${double}${amount}${own}`; if (cache[key]) return cache[key];
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness, metalness, side: double ? THREE.DoubleSide : THREE.FrontSide }), t = T[kind];
  m.onBeforeCompile = (s) => {
    vary(s); Object.assign(s.uniforms, { tA: { value: t.map }, tN: { value: t.n }, uAvg: { value: t.avg } });
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tA,tN; uniform vec3 uAvg;')
      .replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
      { vec3 n=normalize(vWN)*(gl_FrontFacing?1.:-1.), b=pow(abs(n),vec3(5.)); b/=b.x+b.y+b.z; vec3 q=vWP*${scale.toFixed(3)};
        vec3 c=texture2D(tA,q.zy).rgb*b.x+texture2D(tA,q.xz).rgb*b.y+texture2D(tA,q.xy).rgb*b.z;
        vec3 nx=texture2D(tN,q.zy).xyz*2.-1., ny=texture2D(tN,q.xz).xyz*2.-1., nz=texture2D(tN,q.xy).xyz*2.-1.;
        float k=${bump.toFixed(2)}; triN=normalize(n+k*(vec3(0.,nx.y,nx.x)*b.x+vec3(ny.x,0.,ny.y)*b.y+vec3(nz.x,nz.y,0.)*b.z));
        rghMul=.45+.7*(texture2D(tN,q.zy).b*b.x+texture2D(tN,q.xz).b*b.y+texture2D(tN,q.xy).b*b.z);
        float big=n2(vWP.xz*.35+vWP.y*.2)*.6+n2(vWP.xz*1.7+vWP.yy*1.3)*.4;
        float streak=n2(vec2((vWP.x+vWP.z)*3.1,vWP.y*.35));
        diffuseColor.rgb=mix(diffuseColor.rgb*mix(vec3(1.),c/uAvg,${amount.toFixed(2)}),c*(dot(diffuseColor.rgb,vec3(.333))/.24),${own.toFixed(2)})*(1.+${grime.toFixed(2)}*(big*.55+streak*.35*(1.-b.y)-.5)); }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor*rghMul,.05,1.);')
      .replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(triN,0.)).xyz);');
  };
  m.customProgramCacheKey = () => key;
  return (cache[key] = m);
}
export function groundMat() {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.96 });
  m.onBeforeCompile = (s) => {
    vary(s); for (const k of ['sand', 'gravel', 'dirt', 'rock']) { s.uniforms[`a_${k}`] = { value: T[k].map }; s.uniforms[`n_${k}`] = { value: T[k].n }; }
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 mask; varying vec4 vM;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvM=mask;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vM; uniform sampler2D a_sand,a_gravel,a_dirt,a_rock,n_sand,n_gravel,n_dirt,n_rock;')
      .replace('#include <color_fragment>', /* glsl */`
      { vec2 p=vWP.xz; float far=smoothstep(12.,70.,length(vWP-cameraPosition)); vec3 n=normalize(vWN);
        float big=fbm(p*.045), mid=fbm(p*.31);
        #define SAMP(a,s) mix(texture2D(a,p*s).rgb,texture2D(a,p*s*.23+.37).rgb,.35+.4*far)
        vec3 c=SAMP(a_sand,.42), nn=texture2D(n_sand,p*.42).xyz; float rg=nn.z; nn=nn*2.-1.; vec2 pd=p*.55, pg=p*.38;
        c*=mix(vec3(1.12,1.08,1.02),vec3(1.42,1.36,1.24),smoothstep(.3,.7,big));
        float crk=max(vM.g,smoothstep(.55,.72,big)*.8)*smoothstep(.25,.5,mid+vM.g*.4); vec3 nd=texture2D(n_dirt,pd).xyz;
        c=mix(c,SAMP(a_dirt,.55)*vec3(.92,.94,.94),crk); nn=mix(nn,nd*2.-1.,crk); rg=mix(rg,nd.z,crk);
        vec3 gr=SAMP(a_gravel,.38)*vec3(1.22,1.14,1.04), ng=texture2D(n_gravel,pg).xyz; float gh=dot(gr,vec3(.33)), tr=smoothstep(.35,.75,clamp(vM.b*(.6+.5*mid),0.,1.)+smoothstep(.55,.68,fbm(p*.13+5.))*.55+(gh-.25)*.5);
        c=mix(c,gr,tr); nn=mix(nn,ng*2.-1.,tr); rg=mix(rg,ng.z,tr);
        float rd=vM.r, wear=smoothstep(.35,.65,fbm(p*.5+3.)); vec3 packed=SAMP(a_dirt,.42)*mix(vec3(.80,.80,.80),vec3(.98,.97,.94),wear); c=mix(c,mix(packed,gr*.95,smoothstep(.62,.80,mid+gh*.5)),rd); nn=mix(nn,(texture2D(n_dirt,p*.42).xyz*2.-1.)*.9,rd*.8);
        float rut=rd*smoothstep(.09,.0,abs(abs(p.y+sin(p.x*.05)*.8+(n2(p*.4)-.5)*.5)-.85))*(.35+.4*n2(p*vec2(.3,2.))); c*=1.-rut*.35; // tyre tracks along the street
        float oil=vM.a*smoothstep(.52,.68,fbm(p*.22+9.)); c*=1.-.62*oil; rghMul=(.55+.55*rg)*(1.-.35*oil);
        float st=smoothstep(.86,.66,n.y); vec2 s1=vWP.zy*.13, s2=vWP.xy*.13; vec3 rk=mix(texture2D(a_rock,s1).rgb,texture2D(a_rock,s2).rgb,smoothstep(.3,.7,abs(n.z)))*vec3(1.75,1.72,1.66);
        c=mix(c,rk,st); c*=.86+.28*mid;
        triN=normalize(n+vec3(nn.x,0.,nn.y)*(1.1-.5*far)); diffuseColor.rgb=c; }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor*=rghMul;')
      .replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(triN,0.)).xyz);');
  };
  return m;
}
export const plain = (o = {}) => { const k = 'p' + JSON.stringify(o); return (cache[k] ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, ...o })); };
