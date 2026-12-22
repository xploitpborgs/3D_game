// Photographed skies (Poly Haven), the sun, and air. setTime(0) late afternoon, (0.5) sunset, (1) blue dusk with lamps lit.
import * as THREE from 'three';
import { shared, glslNoise, lerp, smooth } from '../../../src/util.js';

const C = (h) => new THREE.Color(h), mix = (a, b, c, t) => (t < 0.5 ? a.clone().lerp(b, t * 2) : b.clone().lerp(c, t * 2 - 1));
const KEY = { sun: [C(0xffe9cf), C(0xffc391), C(0x93a6e8)], fog: [new THREE.Color(0.80, 0.72, 0.60), new THREE.Color(0.86, 0.56, 0.38), new THREE.Color(0.085, 0.075, 0.125)], land: [C(0x8f7355), C(0x7a5238), C(0x1a1826)] };
const SKY = [['day', 0.337, 1], ['gold', 0.11, 0.8], ['dusk', 0.215, 0.2]]; // file, height of its sun, brightness
export function makeSky(scene, renderer) {
  const maps = SKY.map(([f]) => { const t = new THREE.TextureLoader().load(`assets/textures/sky/${f}.webp`); t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = THREE.RepeatWrapping; return t; });
  const u = { uTime: shared.uTime, tA: { value: maps[0] }, tB: { value: maps[1] }, uMix: { value: 0 }, uElA: { value: 0.3 }, uElB: { value: 0.3 }, uGain: { value: new THREE.Vector2(1, 1) }, uEl: { value: 0.4 }, uAz: { value: 0 }, uSun: { value: new THREE.Vector3() }, uHaze: { value: C(0) }, uLand: { value: C(0) }, uNight: { value: 0 }, uStorm: { value: 0 }, uDust: { value: C(0) } };
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: u,
    vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*viewMatrix*vec4(position*400.+cameraPosition,1.); gl_Position=p.xyww; }',
    fragmentShader: /* glsl */`varying vec3 vD; uniform vec3 uSun,uHaze,uLand,uDust; uniform sampler2D tA,tB; uniform vec2 uGain; uniform float uMix,uElA,uElB,uEl,uAz,uTime,uNight,uStorm; ${glslNoise}
      float ridge(float a,float f,float s){ float h=0.,m=1.; vec2 p=vec2(cos(a),sin(a))*f+s; for(int i=0;i<6;i++){ h+=m*(1.-abs(n2(p)*2.-1.)); p=p*2.1+3.7; m*=.48; } return h; }
      // the photograph is stretched a little so that its sun stands where the game's sun stands
      vec3 photo(sampler2D t,float az,float el,float own){ float e=el<uEl?el*own/uEl:own+(el-uEl)*(1.5708-own)/(1.5708-uEl); vec2 q=vec2(.5996+(az-uAz)/6.28318,1.-(1.5708-e)/3.14159*2048./1088.); vec3 x=pow(texture2D(t,q).rgb,vec3(2.2)); vec3 c=2.*x/max(vec3(.02),1.-x); return c/(1.+c*.40); }
      vec3 sky(float az,float el){ vec3 c=vec3(0.); if(uMix<.999) c+=photo(tA,az,el,uElA)*uGain.x*(1.-uMix); if(uMix>.001) c+=photo(tB,az,el,uElB)*uGain.y*uMix; return c; }
      void main(){ vec3 d=normalize(vD); float az=atan(d.z,d.x), el=asin(clamp(d.y,-1.,1.)), s=max(dot(d,uSun),0.); vec3 c=sky(az,max(el,.012));
        if(uNight>.3){ vec2 g=vec2(az*90.,d.y*110.), id=floor(g); float r=h21(id); vec2 o=fract(g)-.5; c+=vec3(.9,.95,1.)*step(.985,r)*smoothstep(.16,.0,length(o))*smoothstep(.12,.5,d.y)*(uNight-.3)*.9*(.7+.3*sin(uTime*2.+r*900.)); }
        c=mix(c,uHaze,smoothstep(.13,.0,d.y)*.55);
        for(int i=0;i<2;i++){ float f=i==0?3.1:4.7, o=i==0?11.:41., h=ridge(az,f,o)*(i==0?.060:.040)+(i==0?.016:.004), k=ridge(az+.012,f,o)*(i==0?.060:.040)+(i==0?.016:.004);
          float cut=smoothstep(h+.0012,h-.0012,d.y), slope=clamp((h-k)*46.*sign(sin(uAz-az)),-1.,1.), tex=ridge(az+d.y*.7,f*7.,d.y*30.)*.5; vec3 land=uLand*(.62+.38*slope+.34*(tex-.5)); c=mix(c,mix(land,uHaze,(i==0?.66:.44)+.3*smoothstep(h,0.,d.y)),cut); }
        c=mix(c,uHaze,smoothstep(.015,-.02,d.y));
        if(uStorm>.001){ float w=fbm(vec2(az*5.-uTime*.05,d.y*6.+uTime*.02))*.6+fbm(vec2(az*13.-uTime*.16,d.y*15.))*.4, top=mix(-.1,1.7,uStorm); c=mix(c,uDust*(.72+.55*w)*(1.-.25*d.y),smoothstep(top+.12,top-.25,d.y+(w-.5)*.35)*min(1.,uStorm*2.5)); } gl_FragColor=vec4(c,1.); }`,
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
    sun, night: 0, time: 0, storm: 0, ready: Promise.all(maps.map((t) => new Promise((ok) => { const f = () => (t.image?.complete && t.image.naturalWidth ? ok() : setTimeout(f, 30)); f(); }))),
    setTime(t, rebuild = true) {
      sky.time = t; const night = sky.night = smooth(0.62, 0.95, t), el = lerp(0.46, 0.1, smooth(0, 0.75, t)), a = lerp(2.55, 2.75, t); // west-ish
      u.uSun.value.set(Math.cos(a) * Math.cos(el), Math.sin(el - night * 0.16), Math.sin(a) * Math.cos(el)).normalize(); u.uEl.value = Math.max(0.08, el); u.uAz.value = a;
      if (night > 0.5) dir.set(0.42, 0.68, -0.6).normalize(); else dir.copy(u.uSun.value); // the moon takes over
      const i = t < 0.5 ? 0 : 1, A = SKY[i], B = SKY[i + 1]; u.tA.value = maps[i]; u.tB.value = maps[i + 1]; u.uElA.value = A[1]; u.uElB.value = B[1]; u.uGain.value.set(A[2], B[2]); u.uMix.value = smooth(0.1, 0.9, t < 0.5 ? t * 2 : t * 2 - 1); u.uNight.value = night;
      const k = (n) => mix(...KEY[n], t); scene.fog.color.copy(k('fog')); u.uLand.value.copy(k('land')); scene.fog.density = lerp(0.0044, 0.0058, t); const sm = sky.storm; if (sm > 0) { u.uDust.value.set(0xc9824a).lerp(C(0x2a1c18), night * 0.85); scene.fog.color.lerp(u.uDust.value, Math.min(1, sm * 1.4)); scene.fog.density = lerp(scene.fog.density, 0.05, sm * sm); } u.uStorm.value = sm; u.uHaze.value.copy(scene.fog.color);
      sun.color.copy(k('sun')); sun.intensity = (night > 0.5 ? 0.55 : lerp(5.6, 3.6, t * 2)) * (1 - 0.72 * sky.storm);
      ground.material.color.copy(u.uLand.value).multiplyScalar(0.9);
      if (rebuild) { env?.dispose(); env = pm.fromScene(envScene, 0.02, 0.1, 1000); scene.environment = env.texture; }
      scene.environmentIntensity = lerp(0.8, 1, t);
      q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir); qi.copy(q).invert();
    },
    follow(p) { // snap to shadow texels so edges don't crawl
      const t = 68 / sun.shadow.mapSize.x; snap.copy(p).applyQuaternion(qi); snap.x = Math.round(snap.x / t) * t; snap.y = Math.round(snap.y / t) * t; snap.applyQuaternion(q);
      sun.target.position.copy(snap); sun.position.copy(snap).addScaledVector(dir, 95);
    },
  };
  sky.ready.then(() => sky.setTime(sky.time)); sky.setTime(0); return sky;
}
