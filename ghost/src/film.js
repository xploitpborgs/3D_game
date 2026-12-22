// What a camera adds after the scene is drawn: soft contact shadow in creases and under things, and a blurred background in close-ups.
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const V = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
const COMMON = 'varying vec2 vUv; uniform sampler2D tDepth; uniform vec2 uPx; uniform vec3 uCam; const float N=.08, F=520.; float dist(float d){ return N*F/(F-d*(F-N)); } float Z(vec2 u){ return dist(texture2D(tDepth,u).x); }'; // uCam: tan(half fov) x and y
export class FilmPass extends Pass {
  constructor(taps = 10) {
    super(); this.taps = taps;
    this.u = { tDiffuse: { value: null }, tDepth: { value: null }, tAO: { value: null }, uPx: { value: new THREE.Vector2() }, uAPx: { value: new THREE.Vector2() }, uCam: { value: new THREE.Vector3(1, 1, 1) }, uDof: { value: 0 }, uFocusD: { value: 2 }, uHit: { value: 0 } };
    this.rt = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false, type: THREE.UnsignedByteType });
    this.ao = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: this.u, depthTest: false, depthWrite: false, vertexShader: V, fragmentShader: /* glsl */`${COMMON}
      vec3 pos(vec2 u){ float z=Z(u); return vec3((u*2.-1.)*uCam.xy*z,-z); }
      void main(){ vec3 p=pos(vUv); float z=-p.z; if(z>90.){ gl_FragColor=vec4(1.); return; }
        vec2 e=uPx; vec3 r=pos(vUv+vec2(e.x,0.))-p, l=p-pos(vUv-vec2(e.x,0.)), t=pos(vUv+vec2(0.,e.y))-p, b=p-pos(vUv-vec2(0.,e.y)); vec3 dx=abs(r.z)<abs(l.z)?r:l, dy=abs(t.z)<abs(b.z)?t:b; vec3 n=normalize(cross(dx,dy));
        vec2 c=floor(mod(gl_FragCoord.xy,4.)); float ph=(c.x+c.y*4.)/16.; ph=fract(ph*7.+.03)*6.2832; float occ=0.;
        for(int k=0;k<2;k++){ float R=k==0?.95:.22, s=0.; // one wide ring for rooms and vehicles, one tight ring for folds and feet
          for(int i=0;i<TAPS;i++){ float a=(float(i)+.5)/float(TAPS), g=ph+a*14.; vec2 o=vec2(cos(g),sin(g))*sqrt(a)*R/(z*uCam.xy)*.5; vec3 q=pos(vUv+o)-p; float d=length(q); s+=max(0.,dot(q/max(d,1e-4),n)-.12-.004*z)*smoothstep(R*1.6,R*.35,d); }
          occ+=s/float(TAPS)*(k==0?1.5:1.15); }
        gl_FragColor=vec4(vec3(clamp(1.-occ,0.,1.)),1.); }`, defines: { TAPS: taps } }));
    this.quad = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: this.u, depthTest: false, depthWrite: false, vertexShader: V, fragmentShader: /* glsl */`${COMMON}
      uniform sampler2D tDiffuse,tAO; uniform vec2 uAPx; uniform float uDof,uFocusD,uHit;
      float ao(float z){ float s=0.,w=0.; for(int i=-2;i<2;i++) for(int j=-2;j<2;j++){ vec2 u=vUv+(vec2(float(i),float(j))+.5)*uAPx; float k=1./(1e-3+abs(Z(u)-z)/z*12.+.06); s+=texture2D(tAO,u).r*k; w+=k; } return s/w; }
      void main(){ vec3 c=min(texture2D(tDiffuse,vUv).rgb,vec3(24.)); float z=Z(vUv);
        #ifdef AO
        float a=mix(ao(z),1.,smoothstep(45.,90.,z)); c*=mix(vec3(a*a),vec3(a),clamp(c*1.4,0.,1.)); // light surfaces bounce some light back
        #endif
        if(uDof>.01){ float co=clamp((z-uFocusD*1.25)/(uFocusD*2.2+1.),0.,1.)*uDof; if(co>.02){ vec3 s=c; float w=1.; for(int i=0;i<22;i++){ float k=(float(i)+.5)/22., g=float(i)*2.39996; vec2 o=vec2(cos(g),sin(g))*sqrt(k)*co*vec2(uPx.x/uPx.y,1.)*.0135; float zz=Z(vUv+o); if(zz>uFocusD*1.2){ s+=min(texture2D(tDiffuse,vUv+o).rgb,vec3(12.)); w+=1.; } } c=s/w; } }
        c*=1.+uHit*.9; gl_FragColor=vec4(c,1.); }`, defines: taps ? { AO: 1 } : {} }));
  }
  setSize(w, h) { this.u.uPx.value.set(1 / w, 1 / h); const a = Math.max(1, Math.ceil(w * 0.6)), b = Math.max(1, Math.ceil(h * 0.6)); this.rt.setSize(a, b); this.u.uAPx.value.set(1 / a, 1 / b); }
  lens(cam) { const t = Math.tan(cam.fov * Math.PI / 360); this.u.uCam.value.set(t * cam.aspect, t, 1); }
  render(renderer, write, read) {
    this.u.tDiffuse.value = read.texture; this.u.tDepth.value = read.depthTexture; if (this.taps) { renderer.setRenderTarget(this.rt); this.ao.render(renderer); this.u.tAO.value = this.rt.texture; }
    renderer.setRenderTarget(this.renderToScreen ? null : write); this.quad.render(renderer);
  }
  dispose() { this.rt.dispose(); for (const q of [this.ao, this.quad]) { q.material.dispose(); q.dispose(); } }
}
