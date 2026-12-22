// Smoke, fire, dust, sparks, tracers and flashes.
import * as THREE from 'three';
import { shared, glslNoise } from '../../src/util.js';
import { heightAt } from './world/terrain.js';

const N = 420;
export function makeFx(scene, flash) {
  const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv);
  const A = new Float32Array(N * 4), B = new Float32Array(N * 4), ca = new THREE.InstancedBufferAttribute(A, 4), cb = new THREE.InstancedBufferAttribute(B, 4); ca.setUsage(THREE.DynamicDrawUsage); cb.setUsage(THREE.DynamicDrawUsage); g.setAttribute('a', ca); g.setAttribute('b', cb); // a: xyz size, b: kind life seed alpha
  const u = { uTime: shared.uTime, uLight: { value: new THREE.Color(1, 1, 1) }, ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog) };
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: true, uniforms: u, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `attribute vec4 a,b; varying vec2 vU; varying vec4 vB; #include <fog_pars_vertex>
      void main(){ vU=uv; vB=b; vec4 mvPosition=viewMatrix*vec4(a.xyz,1.); float r=b.z*6.28+(b.x<.5||b.x>1.5&&b.x<2.5?b.y*.7:0.); vec2 p=position.xy; if(b.x>.5&&b.x<1.5) r=0.; p=mat2(cos(r),sin(r),-sin(r),cos(r))*p; mvPosition.xy+=p*a.w; gl_Position=projectionMatrix*mvPosition; vFogDepth=-mvPosition.z; }`.replace('#include', '\n#include').replace('#include <fog_pars_vertex>', '#include <fog_pars_vertex>\n'),
    fragmentShader: `varying vec2 vU; varying vec4 vB; uniform float uTime; uniform vec3 uLight; ${glslNoise}\n#include <fog_pars_fragment>\n
      void main(){ vec2 p=vU*2.-1.; float d=length(p), k=vB.x, L=vB.y; vec3 c; float a;
        if(k<.5){ float n=fbm(vU*3.+vB.z*40.+uTime*.12); a=smoothstep(1.,.15,d+n*.75-.3)*vB.w; c=mix(vec3(.035,.03,.028),vec3(.16,.14,.13),n*L)*(uLight+.25)*1.3; c+=vec3(1.,.28,.05)*pow(1.-L,9.)*1.6*n; }
        else if(k<1.5){ float n=fbm(vec2(p.x*1.6+vB.z*30.,p.y*1.3-uTime*2.4)); float h=vU.y; float s=smoothstep(.0,.55,(1.-abs(p.x)*(1.1+h))*(1.15-h)+n*1.1-.78); a=s*vB.w*(1.-L*.6); c=mix(vec3(2.6,.45,.05),vec3(4.,2.3,.7),smoothstep(.45,1.,s*(1.2-h))); gl_FragColor=vec4(c*a,a*.35); return; }
        else if(k<2.5){ float n=fbm(vU*2.5+vB.z*50.); a=smoothstep(1.,.1,d+n*.6-.2)*vB.w*(1.-L)*(1.-L); c=vec3(.62,.47,.32)*uLight; }
        else if(k<3.5){ a=smoothstep(1.,0.,d)*vB.w*(1.-L); c=vec3(4.,1.9,.5); gl_FragColor=vec4(c*a,0.); return; }
        else { float s=smoothstep(1.,0.,d)*(.6+.4*cos(atan(p.y,p.x)*5.+vB.z*9.)); a=s*vB.w; c=vec3(7.,4.2,1.7); gl_FragColor=vec4(c*a*a,0.); return; }
        #ifdef USE_FOG
        float f=1.-exp(-fogDensity*fogDensity*vFogDepth*vFogDepth); c=mix(c,fogColor,f); 
        #endif
        gl_FragColor=vec4(c*a,a); }` });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 5; scene.add(mesh);
  const P = []; const add = (kind, x, y, z, size, life, o = {}) => { if (P.length < N) P.push({ kind, x, y, z, size, life, t: 0, s: Math.random(), vx: 0, vy: 0, vz: 0, grow: 0, a: 1, g: 0, ...o }); };
  const lines = [], lg = new THREE.CylinderGeometry(0.012, 0.012, 1, 5).rotateX(Math.PI / 2), lm = new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 3, 1.2), transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending }), to = new THREE.Vector3();
  const pool = Array.from({ length: 14 }, () => { const m = new THREE.Mesh(lg, lm); m.visible = false; scene.add(m); return m; });
  const sources = []; let flashT = 0;
  const cam = new THREE.Vector3(), R = Math.random;
  return {
    light: u.uLight.value, sources, clear() { sources.length = 0; P.length = 0; },
    source(kind, x, y, z, size = 1) { const s = { kind, x, y, z, size, acc: R(), on: true }; sources.push(s); return s; },
    muzzle(p, dir) { add(4, p.x + dir.x * 0.06, p.y, p.z + dir.z * 0.06, 0.34 + R() * 0.2, 0.045); add(0, p.x, p.y, p.z, 0.12, 0.6, { a: 0.12, grow: 0.8, vy: 0.4 }); flash.position.copy(p); flash.intensity = 26; flashT = 0.05; },
    tracer(a, b) { const m = pool.find((q) => !q.visible); if (!m) return; const d = a.distanceTo(b); if (d < 3) return; m.visible = true; lines.push({ m, a: a.clone(), dir: b.clone().sub(a).normalize(), d, t: 0.5 }); },
    impact(p, metal) { if (metal) for (let i = 0; i < 5; i++) add(3, p.x, p.y, p.z, 0.035, 0.25 + R() * 0.2, { vx: (R() - 0.5) * 5, vy: R() * 3, vz: (R() - 0.5) * 5, g: 9 }); for (let i = 0; i < 4; i++) add(2, p.x, p.y, p.z, 0.16, 0.7 + R() * 0.5, { vx: (R() - 0.5) * 1.2, vy: 0.5 + R() * 1.3, vz: (R() - 0.5) * 1.2, grow: 0.9, a: 0.55, g: 0.6 }); },
    dust(x, y, z, k = 1) { for (let i = 0; i < 3 * k; i++) add(2, x + (R() - 0.5) * 0.3, y + 0.08, z + (R() - 0.5) * 0.3, 0.2 * k, 0.8 + R() * 0.5, { vx: (R() - 0.5) * 0.9, vy: 0.3 + R() * 0.3, vz: (R() - 0.5) * 0.9, grow: 0.7, a: 0.28 }); },
    boom(x, y, z) { for (let i = 0; i < 16; i++) add(1, x + (R() - 0.5) * 3, y + R() * 2, z + (R() - 0.5) * 3, 2 + R() * 2, 0.6 + R() * 0.7, { vy: 3 + R() * 3, grow: 2 }); for (let i = 0; i < 20; i++) add(0, x + (R() - 0.5) * 4, y + 1 + R() * 3, z + (R() - 0.5) * 4, 2, 3 + R() * 2, { vy: 2 + R() * 3, grow: 1.4, a: 0.9 }); for (let i = 0; i < 40; i++) add(3, x, y + 1, z, 0.08, 1 + R(), { vx: (R() - 0.5) * 14, vy: 3 + R() * 9, vz: (R() - 0.5) * 14, g: 9 }); },
    update(dt, camera) {
      cam.copy(camera.position); flashT -= dt; if (flashT <= 0) flash.intensity *= 0.4;
      for (const s of sources) { if (!s.on) continue; const d = Math.hypot(s.x - cam.x, s.z - cam.z); if (d > 170) continue; s.acc += dt * (s.kind === 'smoke' ? 4.5 : 11) * (d > 60 ? 0.5 : 1); while (s.acc > 1) { s.acc--; if (s.kind === 'smoke') add(0, s.x + (R() - 0.5) * s.size, s.y, s.z + (R() - 0.5) * s.size, s.size * 1.1, 5 + R() * 2.5, { vx: 0.7, vy: 1.7 + R() * 0.5, vz: 0.25, grow: s.size * 0.75, a: 0.6 }); else { add(1, s.x + (R() - 0.5) * s.size * 0.9, s.y + s.size * 0.35, s.z + (R() - 0.5) * s.size * 0.9, s.size * (0.8 + R() * 0.6), 0.55 + R() * 0.4, { vy: 0.7 }); if (R() < 0.25) add(3, s.x, s.y + 0.4, s.z, 0.03, 1.2, { vx: (R() - 0.5), vy: 1.6 + R() * 1.5, vz: (R() - 0.5) }); } } }
      let n = 0; for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; p.t += dt; if (p.t > p.life) { P[i] = P[P.length - 1]; P.pop(); continue; } p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.kind === 3 && p.g && p.y < heightAt(p.x, p.z)) p.vy = Math.abs(p.vy) * 0.3; }
      for (const p of P) p.d = (p.x - cam.x) ** 2 + (p.y - cam.y) ** 2 + (p.z - cam.z) ** 2; P.sort((a, b) => b.d - a.d);
      for (const p of P) { const L = p.t / p.life, i = n++ * 4; A[i] = p.x; A[i + 1] = p.y; A[i + 2] = p.z; A[i + 3] = p.size + p.grow * p.t; B[i] = p.kind; B[i + 1] = L; B[i + 2] = p.s; B[i + 3] = p.a * (p.kind === 0 ? Math.min(1, L * 6) * (1 - L) : 1); }
      g.instanceCount = n; ca.needsUpdate = cb.needsUpdate = true;
      for (let i = lines.length - 1; i >= 0; i--) { const l = lines[i]; l.t += dt * 230; const len = Math.min(3.5, l.d - l.t); if (len <= 0) { l.m.visible = false; lines.splice(i, 1); continue; } l.m.position.copy(l.a).addScaledVector(l.dir, l.t + len / 2); l.m.scale.set(1, 1, len); l.m.lookAt(to.copy(l.a).addScaledVector(l.dir, l.d + 5)); }
    },
  };
}
