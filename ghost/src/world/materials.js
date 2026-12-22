// World-space materials: textures give the detail, vertex colour gives the paint. No UVs needed anywhere.
import * as THREE from 'three';
import { glslNoise, tex } from '../../../src/util.js';
import sand from '../assets/sand.webp'; import sandN from '../assets/sand_n.webp';
import gravel from '../assets/gravel.webp'; import gravelN from '../assets/gravel_n.webp';
import cracked from '../assets/cracked.webp'; import crackedN from '../assets/cracked_n.webp';
import mud from '../assets/mud.webp'; import mudN from '../assets/mud_n.webp';
import rock from '../assets/rock.webp'; import rockN from '../assets/rock_n.webp';
import iron from '../assets/iron.webp'; import ironN from '../assets/iron_n.webp';

const T = {}; const load = (k, a, n, avg) => { T[k] = { map: tex(a, { srgb: true }), n: tex(n), avg: new THREE.Color(avg) }; };
load('sand', sand, sandN, 0x9a7352); load('gravel', gravel, gravelN, 0x82735c); load('cracked', cracked, crackedN, 0xcfa981);
load('mud', mud, mudN, 0x725a3c); load('rock', rock, rockN, 0x614531); load('iron', iron, ironN, 0x787774);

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
/** kind: a texture set; scale: repeats per metre; bump; grime: how much dirt gathers near the ground and in streaks */
export function worldMat(kind, { scale = 0.35, bump = 1, grime = 0.5, roughness = 0.92, metalness = 0, double = false, amount = 1 } = {}) {
  const key = `w${kind}${scale}${bump}${grime}${roughness}${metalness}${double}${amount}`; if (cache[key]) return cache[key];
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness, metalness, side: double ? THREE.DoubleSide : THREE.FrontSide }), t = T[kind];
  m.onBeforeCompile = (s) => {
    vary(s); Object.assign(s.uniforms, { tA: { value: t.map }, tN: { value: t.n }, uAvg: { value: t.avg } });
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tA,tN; uniform vec3 uAvg;')
      .replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
      { vec3 n=normalize(vWN)*(gl_FrontFacing?1.:-1.), b=pow(abs(n),vec3(5.)); b/=b.x+b.y+b.z; vec3 q=vWP*${scale.toFixed(3)};
        vec3 c=texture2D(tA,q.zy).rgb*b.x+texture2D(tA,q.xz).rgb*b.y+texture2D(tA,q.xy).rgb*b.z;
        vec3 nx=texture2D(tN,q.zy).xyz*2.-1., ny=texture2D(tN,q.xz).xyz*2.-1., nz=texture2D(tN,q.xy).xyz*2.-1.;
        float k=${bump.toFixed(2)}; triN=normalize(n+k*(vec3(0.,nx.y,nx.x)*b.x+vec3(ny.x,0.,ny.y)*b.y+vec3(nz.x,nz.y,0.)*b.z));
        float big=n2(vWP.xz*.35+vWP.y*.2)*.6+n2(vWP.xz*1.7+vWP.yy*1.3)*.4;
        float streak=n2(vec2((vWP.x+vWP.z)*3.1,vWP.y*.35));
        diffuseColor.rgb*=mix(vec3(1.),c/uAvg,${amount.toFixed(2)})*(1.+${grime.toFixed(2)}*(big*.55+streak*.35*(1.-b.y)-.5)); }`)
      .replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(triN,0.)).xyz);');
  };
  m.customProgramCacheKey = () => key;
  return (cache[key] = m);
}
export function groundMat() {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.96 });
  m.onBeforeCompile = (s) => {
    vary(s); for (const k of ['sand', 'gravel', 'cracked', 'rock']) { s.uniforms[`a_${k}`] = { value: T[k].map }; s.uniforms[`n_${k}`] = { value: T[k].n }; }
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 mask; varying vec4 vM;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvM=mask;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vM; uniform sampler2D a_sand,a_gravel,a_cracked,a_rock,n_sand,n_gravel,n_cracked,n_rock;')
      .replace('#include <color_fragment>', /* glsl */`
      { vec2 p=vWP.xz; float far=smoothstep(12.,70.,length(vWP-cameraPosition)); vec3 n=normalize(vWN);
        float big=fbm(p*.045), mid=fbm(p*.31);
        #define SAMP(a,s) mix(texture2D(a,p*s).rgb,texture2D(a,p*s*.23+.37).rgb,.35+.4*far)
        vec3 c=SAMP(a_sand,.32), nn=texture2D(n_sand,p*.32).xyz*2.-1.;
        c*=mix(vec3(1.02,.98,.92),vec3(1.28,1.2,1.08),smoothstep(.3,.7,big));
        float crk=max(vM.g,smoothstep(.62,.72,big)*.7)*smoothstep(.25,.5,mid+vM.g*.4);
        c=mix(c,SAMP(a_cracked,.28)*vec3(.86,.84,.8),crk); nn=mix(nn,texture2D(n_cracked,p*.28).xyz*2.-1.,crk);
        float tr=clamp(vM.b*(.6+.5*mid),0.,1.); vec3 gr=SAMP(a_gravel,.4)*vec3(1.3,1.17,1.02);
        c=mix(c,gr,tr); vec3 ng=texture2D(n_gravel,p*.4).xyz*2.-1.; nn=mix(nn,ng,tr);
        float rd=vM.r; c=mix(c,mix(gr,texture2D(a_sand,p*.5).rgb*1.35,.55)*(.94+.2*mid),rd); nn=mix(nn,ng*.6+vec3(0.,0.,.4),rd);
        float oil=vM.a*smoothstep(.52,.68,fbm(p*.22+9.)); c*=1.-.62*oil; rghMul=1.-.35*oil;
        float st=smoothstep(.86,.66,n.y); vec2 s1=vWP.zy*.13, s2=vWP.xy*.13; vec3 rk=mix(texture2D(a_rock,s1).rgb,texture2D(a_rock,s2).rgb,smoothstep(.3,.7,abs(n.z)))*vec3(1.55,1.5,1.45);
        c=mix(c,rk,st); c*=.8+.4*mid;
        triN=normalize(n+vec3(nn.x,0.,nn.y)*(1.1-.5*far)); diffuseColor.rgb=c; }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor*=rghMul;')
      .replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(triN,0.)).xyz);');
  };
  return m;
}
export const plain = (o = {}) => { const k = 'p' + JSON.stringify(o); return (cache[k] ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, ...o })); };
