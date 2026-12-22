import * as THREE from 'three';
import { shared, glslNoise } from '../util.js';

export const FOG = new THREE.Color(0xa9bfae);

export function makeSky(scene, renderer) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { ...shared, uFog: { value: FOG } },
    vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*viewMatrix*vec4(position*400.+cameraPosition,1.); gl_Position=p.xyww; }',
    fragmentShader: `varying vec3 vD; uniform vec3 uSunDir,uFog; uniform float uTime; ${glslNoise}
      void main(){ vec3 d=normalize(vD); float y=max(d.y,0.); float s=max(dot(d,uSunDir),0.);
        vec3 c=mix(vec3(.50,.66,.80),vec3(.13,.30,.62),pow(y,.55));
        vec2 q=d.xz/(d.y+.12)*1.1+uTime*.004; float cl=fbm(q+fbm(q*2.1)*.6);
        cl=smoothstep(.44,.78,cl)*smoothstep(.02,.25,d.y);
        c=mix(c,mix(vec3(.72,.77,.82),vec3(1.25,1.16,1.),.35+.65*pow(s,2.)),cl*.85);
        c+=vec3(1.,.78,.45)*(pow(s,8.)*.22+pow(s,90.)*.5)+vec3(1.,.9,.7)*smoothstep(.9994,.9998,s)*14.*(1.-cl);
        c=mix(uFog,c,smoothstep(-.02,.3,d.y));
        c=mix(c,vec3(.10,.13,.06),smoothstep(.0,-.25,d.y));
        gl_FragColor=vec4(c,1.); }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), mat);
  sky.frustumCulled = false;
  sky.renderOrder = -10;

  // Image-based light: the same sky, captured once.
  const envScene = new THREE.Scene();
  envScene.add(sky);
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(envScene, 0.02, 0.1, 1000).texture;
  scene.environmentIntensity = 0.85;
  scene.add(sky);
  scene.fog = new THREE.FogExp2(FOG, 0.0105);

  const sun = new THREE.DirectionalLight(0xffe3b8, 4.0);
  sun.castShadow = true;
  const c = sun.shadow.camera;
  c.left = c.bottom = -26; c.right = c.top = 26; c.near = 1; c.far = 130;
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.035;
  scene.add(sun, sun.target);

  const step = new THREE.Vector3();
  return {
    sun, fog: FOG,
    /** Keep the shadow map centred on the hero, snapped to texels so shadows don't shimmer. */
    follow(p) {
      const t = 52 / sun.shadow.mapSize.x * 8;
      step.set(Math.round(p.x / t) * t, Math.round(p.y / t) * t, Math.round(p.z / t) * t);
      sun.target.position.copy(step);
      sun.position.copy(step).addScaledVector(shared.uSunDir.value, 70);
    },
  };
}
