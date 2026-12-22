// Sun, sky and air. setTime(0) late afternoon, (0.5) last gold, (1) blue dusk with lamps lit.
import * as THREE from 'three';
import { shared, glslNoise, lerp, smooth } from '../../../src/util.js';

const C = (h) => new THREE.Color(h), mix = (a, b, c, t) => (t < 0.5 ? a.clone().lerp(b, t * 2) : b.clone().lerp(c, t * 2 - 1));
const KEY = {
  zen: [C(0x3f7fb4), C(0x4a3f96), C(0x0d0a38)], hor: [C(0xe6d2b0), C(0xf09a78), C(0x8a3f86)], glow: [C(0xffd49a), C(0xff7a50), C(0xe0407a)],
  sun: [C(0xffe6c0), C(0xffb27a), C(0x7f8cf0)], fog: [C(0xd8c0b0), C(0xc88a94), C(0x3c2560)],
};
export function makeSky(scene, renderer) {
  const u = { uTime: shared.uTime, uSun: { value: new THREE.Vector3() }, uZen: { value: C(0) }, uHor: { value: C(0) }, uGlow: { value: C(0) }, uNight: { value: 0 } };
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: u,
    vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*viewMatrix*vec4(position*400.+cameraPosition,1.); gl_Position=p.xyww; }',
    fragmentShader: /* glsl */`varying vec3 vD; uniform vec3 uSun,uZen,uHor,uGlow; uniform float uTime,uNight; ${glslNoise}
      float ridge(float a,float f,float s){ float h=0.,m=1.; vec2 p=vec2(cos(a),sin(a))*f+s; for(int i=0;i<5;i++){ h+=m*(1.-abs(n2(p)*2.-1.)); p=p*2.1+3.7; m*=.48; } return h; }
      void main(){ vec3 d=normalize(vD); float y=max(d.y,0.), s=max(dot(d,uSun),0.);
        vec3 c=mix(uHor,uZen,pow(smoothstep(0.,.75,y),.62));
        float az=pow(max(dot(normalize(d.xz),normalize(uSun.xz)),0.),3.);
        c+=uGlow*(pow(s,6.)*.38+pow(s,60.)*.5+az*exp(-y*7.)*.55)*(1.-.25*uNight);
        vec2 q=d.xz/(d.y+.16); float cl=fbm(q*vec2(.7,2.1)+uTime*.003+fbm(q*1.3)*.8);
        cl=smoothstep(.5,.85,cl)*smoothstep(.03,.3,d.y); c=mix(c,mix(uHor,uGlow,.55*az+.15)*1.12,cl*.6);
        c+=vec3(1.,.92,.75)*smoothstep(.99955,.9998,s)*12.*(1.-uNight)*(1.-cl);
        if(uNight>.3){ vec2 g=vec2(atan(d.z,d.x)*90.,d.y*110.), id=floor(g); float r=h21(id); vec2 o=fract(g)-.5; c+=vec3(.9,.95,1.)*step(.985,r)*smoothstep(.22,.0,length(o))*smoothstep(.08,.4,d.y)*(uNight-.3)*1.6*(.6+.4*sin(uTime*2.+r*900.)); }
        float a=atan(d.z,d.x), r1=ridge(a,3.1,11.)*.062+.018, r2=ridge(a,4.7,41.)*.04+.004;
        vec3 far=mix(uHor,uZen*.55+uHor*.2,.42), nr=mix(uHor,uZen*.35+uHor*.14,.66);
        c=mix(c,far+uGlow*az*.1,smoothstep(r1+.0016,r1-.0016,d.y)); c=mix(c,nr,smoothstep(r2+.0016,r2-.0016,d.y));
        c=mix(c,uHor,smoothstep(.02,-.02,d.y)); gl_FragColor=vec4(c,1.); }`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), mat); dome.frustumCulled = false; dome.renderOrder = -10;
  const envScene = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer), dome2 = dome.clone(); envScene.add(dome2);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(300, 24).rotateX(-Math.PI / 2).translate(0, -30, 0), new THREE.MeshBasicMaterial({ color: 0x8a6a48 })); envScene.add(ground);
  scene.add(dome); scene.fog = new THREE.FogExp2(0xffffff, 0.0052);
  const sun = new THREE.DirectionalLight(0xffffff, 4); sun.castShadow = true;
  const c = sun.shadow.camera; c.left = c.bottom = -34; c.right = c.top = 34; c.near = 1; c.far = 190; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target);
  let env = null; const dir = new THREE.Vector3(), snap = new THREE.Vector3(), q = new THREE.Quaternion(), qi = new THREE.Quaternion();
  const sky = {
    sun, night: 0, time: 0,
    setTime(t, rebuild = true) {
      sky.time = t; const night = sky.night = smooth(0.62, 0.95, t), el = lerp(0.46, 0.1, smooth(0, 0.75, t)), a = lerp(2.55, 2.75, t); // west-ish
      u.uSun.value.set(Math.cos(a) * Math.cos(el), Math.sin(el - night * 0.16), Math.sin(a) * Math.cos(el)).normalize();
      if (night > 0.5) dir.set(0.42, 0.68, -0.6).normalize(); else dir.copy(u.uSun.value); // the moon takes over
      const k = (n) => mix(...KEY[n], t); u.uZen.value.copy(k('zen')); u.uHor.value.copy(k('hor')); u.uGlow.value.copy(k('glow')); u.uNight.value = night;
      scene.fog.color.copy(k('fog')); scene.fog.density = lerp(0.0048, 0.0062, t);
      sun.color.copy(k('sun')); sun.intensity = night > 0.5 ? 1.15 : lerp(4.6, 3.3, t * 2);
      ground.material.color.set(0x8a6a48).lerp(C(0x141a2c), night);
      if (rebuild) { env?.dispose(); env = pm.fromScene(envScene, 0.03, 0.1, 1000); scene.environment = env.texture; }
      scene.environmentIntensity = lerp(0.62, 0.95, t);
      q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir); qi.copy(q).invert();
    },
    follow(p) { // snap to shadow texels so edges don't crawl
      const t = 68 / sun.shadow.mapSize.x; snap.copy(p).applyQuaternion(qi); snap.x = Math.round(snap.x / t) * t; snap.y = Math.round(snap.y / t) * t; snap.applyQuaternion(q);
      sun.target.position.copy(snap); sun.position.copy(snap).addScaledVector(dir, 95);
    },
  };
  sky.setTime(0); return sky;
}
