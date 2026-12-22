// The graphic-novel look. Repaints the finished frame: flat brushed colour, stepped light, black shadows, ink outlines.
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { glslNoise } from '../../src/util.js';

export class ComicPass extends Pass {
  constructor(brush = 3) {
    super();
    this.u = { tDiffuse: { value: null }, tDepth: { value: null }, uPx: { value: new THREE.Vector2() }, uK: { value: 1 }, uNight: { value: 0 }, uHit: { value: 0 }, uNear: { value: 0.08 }, uFar: { value: 520 } };
    this.quad = new FullScreenQuad(new THREE.ShaderMaterial({
      uniforms: this.u, defines: { BRUSH: brush }, depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: /* glsl */`varying vec2 vUv; uniform sampler2D tDiffuse,tDepth; uniform vec2 uPx; uniform float uK,uNight,uHit,uNear,uFar; ${glslNoise}
        vec3 tap(vec2 o){ return min(texture2D(tDiffuse,vUv+o*uPx*uK).rgb,vec3(5.)); }
        float z(vec2 o){ return texture2D(tDepth,vUv+o*uPx).x; }
        float dist(float d){ return uNear*uFar/(uFar-d*(uFar-uNear)); }
        float lum(vec3 c){ return dot(c,vec3(.3,.59,.11)); }
        // brush: of four neighbouring patches keep the flattest, which leaves clean shapes with hard edges
        vec3 paint(){ vec3 best=vec3(0.); float low=1e9; const int B=BRUSH; float n=float((B+1)*(B+1));
          for(int q=0;q<4;q++){ vec2 s=vec2(q==0||q==2?1.:-1.,q<2?1.:-1.); vec3 m=vec3(0.),v=vec3(0.);
            for(int i=0;i<=B;i++) for(int j=0;j<=B;j++){ vec3 c=tap(vec2(float(i),float(j))*s); m+=c; v+=c*c; }
            m/=n; v=abs(v/n-m*m); float k=(v.r+v.g+v.b)/(lum(m)*lum(m)+.004); if(k<low){ low=k; best=m; } } return best; }
        // raw depth is flat across any flat surface, so its bend finds outlines and folds without false lines on the ground
        float line(float w,float d,float c){ float h=1.-c, a=abs(z(vec2(w,0.))+z(vec2(-w,0.))-2.*c), b=abs(z(vec2(0.,w))+z(vec2(0.,-w))-2.*c), e=max(a,b)/h;
          float edge=smoothstep(.035,.09,e), fold=smoothstep(.0045,.011,e/max(.35,sqrt(d*.3)))*smoothstep(16.,5.,d)*.75; return max(edge,fold); }
        void main(){
          vec3 c=paint(); float raw=z(vec2(0.)), d=dist(raw); vec2 px=gl_FragCoord.xy/uK;
          float l=lum(c), v=pow(l/(l+.55),.72), wob=(n2(px*.09)-.5)*.05;            // v: how light it looks
          float N=5., s=v*N+wob, f=floor(s), g=(f+smoothstep(.36,.64,fract(s)))/N;   // stepped light
          float t=pow(max(mix(v,g+.02,.78),.0),1./.72); float nl=.55*t/max(.02,1.-t); c*=nl/max(l,1e-4);
          float n=lum(c); c=max(vec3(0.),mix(vec3(n),c,1.12));                        // bolder colour
          // shadows: ink, with brush hatching where they begin
          vec2 r=mat2(.8,.6,-.6,.8)*px; float hatch=smoothstep(.36,.5,abs(fract(r.y*.13+n2(px*.02)*.9)-.5)+(n2(vec2(r.x*.03,r.y*.6))-.5)*.35);
          float dark=smoothstep(.235,.10,v)*step(raw,.99999), mid=smoothstep(.36,.25,v)*(1.-dark)*step(raw,.99999)*smoothstep(26.,9.,d);
          vec3 ink=mix(vec3(.010,.004,.020),vec3(.004,.004,.020),uNight);
          c=mix(c,ink+c*.22,dark*.8); c=mix(c,ink+c*.3,mid*hatch*.62);
          float w=clamp(uK*mix(1.75,1.,smoothstep(3.,40.,d))*(.8+.5*n2(px*.035)),1.,4.), e=line(w,d,raw)*mix(1.,.35,smoothstep(45.,150.,d));
          vec2 p=vec2(w*1.2,0.); float cl=abs(lum(tap(p.xy))-lum(tap(-p.xy)))+abs(lum(tap(p.yx))-lum(tap(-p.yx))); // drawn detail: eyes, windows, straps
          e=max(e,smoothstep(.55,1.1,cl/(l+.10))*.55*smoothstep(24.,6.,d)*step(raw,.99999));
          c=mix(c,ink,clamp(e,0.,1.)*.96);
          if(uHit>.01){ float b=smoothstep(.31,.35,v)*(1.-e); c=mix(c,mix(vec3(.02,.0,.02),vec3(3.4,.35,.12),b),step(.5,uHit)); } // one drawn frame when a blow lands
          gl_FragColor=vec4(c,1.); }`,
    }));
  }
  setSize(w, h) { this.u.uPx.value.set(1 / w, 1 / h); this.u.uK.value = Math.max(0.8, h / 800); }
  render(renderer, write, read) { this.u.tDiffuse.value = read.texture; this.u.tDepth.value = read.depthTexture; renderer.setRenderTarget(this.renderToScreen ? null : write); this.quad.render(renderer); }
  dispose() { this.quad.material.dispose(); this.quad.dispose(); }
}
