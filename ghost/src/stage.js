// Renderer, light, lens. Everything between the scene and the screen.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { FilmPass } from './film.js';
import { makeSky } from './world/sky.js';
import { terrainGeometry, heightAt } from './world/terrain.js';
import { groundMat } from './world/materials.js';
import { LAMP } from './world/things.js';
import { propsInto } from './world/props.js';
import { itemsInto } from './world/items.js';
import { buildPlaces, lamps } from './world/places.js';
import { buildNav } from './physics.js';
import { shared, glslNoise } from '../../src/util.js';

const LENS = {
  uniforms: { tDiffuse: { value: null }, uTime: shared.uTime, uHurt: { value: 0 }, uFocus: { value: 0 }, uFade: { value: 1 }, uWarm: { value: 1 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',
  fragmentShader: `varying vec2 vUv; uniform sampler2D tDiffuse; uniform float uTime,uHurt,uFocus,uFade,uWarm; ${glslNoise}
    vec3 aces(vec3 x){ x*=.80; return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
    void main(){ vec2 d=vUv-.5; float r=dot(d,d); vec2 ca=d*r*(.0025+.03*uHurt); vec3 c=vec3(texture2D(tDiffuse,vUv-ca).r,texture2D(tDiffuse,vUv).g,texture2D(tDiffuse,vUv+ca).b);
      c=aces(c); float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,mix(.94,.42,uHurt)); c=mix(c,c*c*(3.-2.*c),.22); // muted colour, a little contrast
      c*=mix(vec3(.97,.99,1.05),vec3(1.02,1.,.97),smoothstep(.02,.5,l)); // shadows a touch cool, light a touch warm
      c*=1.-r*(.38+.9*uFocus); c=mix(c,vec3(.25,.012,.008),smoothstep(.12,.6,r)*uHurt*.85);
      c=pow(c,vec3(1./2.2)); c+=(h21(gl_FragCoord.xy+fract(uTime)*91.)-.5)*.022; gl_FragColor=vec4(c*uFade,1.); }`,
};
export function makeStage(canvas, quality = 'high') {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.NoToneMapping;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(55, 1, 0.08, 520), sky = makeSky(scene, renderer);
  const ground = new THREE.Mesh(terrainGeometry(), groundMat()); ground.receiveShadow = true; scene.add(ground); buildPlaces(scene); propsInto(scene); itemsInto(scene); buildNav();
  const pool = Array.from({ length: 6 }, () => { const l = new THREE.PointLight(0xffffff, 0, 16, 1.8); scene.add(l); return l; }), flash = new THREE.PointLight(0xffb060, 0, 14, 1.6); scene.add(flash); const key = new THREE.PointLight(0xfff0de, 0, 7, 1.5); scene.add(key); const rim = new THREE.PointLight(0xbfd0ff, 0, 6, 1.4); scene.add(rim); // key: the soft light on a face during a conversation
  let composer = null, film = null, bloom, lens = null, q = quality, base = 1;
  const target = () => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: q === 'low' ? 0 : 4, depthTexture: new THREE.DepthTexture(4, 4, THREE.FloatType) });
  const st = {
    renderer, scene, camera, sky, ground, flash, key, rim, get lens() { return lens.uniforms; }, get film() { return film.u; }, quality: q, extra: [],
    setQuality(n) {
      q = st.quality = n; base = { low: 0.65, medium: 0.9, high: 1.25 }[n]; const m = { low: 1024, medium: 2048, high: 3072 }[n]; sky.sun.shadow.mapSize.set(m, m); sky.sun.shadow.map?.dispose(); sky.sun.shadow.map = null;
      const keep = lens?.uniforms; composer?.dispose(); composer = new EffectComposer(renderer, target()); composer.addPass(new RenderPass(scene, camera)); film = new FilmPass({ low: 0, medium: 7, high: 11 }[n]); composer.addPass(film); bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.09, 0.6, 1.5); if (n !== 'low') composer.addPass(bloom); lens = new ShaderPass(LENS); lens.uniforms.uTime = shared.uTime; if (keep) for (const k of ['uHurt', 'uFocus', 'uFade', 'uWarm']) lens.uniforms[k].value = keep[k].value; composer.addPass(lens); st.resize();
    },
    resize() { const w = innerWidth, h = innerHeight, r = Math.min(devicePixelRatio || 1, 2) * Math.min(1, base) * (base > 1 && devicePixelRatio <= 1 ? 1 : 1) * (st.sharp ?? 1); renderer.setPixelRatio(r); renderer.setSize(w, h, false); composer.setPixelRatio(r); composer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); },
    setTime(t, rebuild) { sky.setTime(t, rebuild); LAMP.emissiveIntensity = 0.25 + sky.night * 5; lens.uniforms.uWarm.value = 1 - sky.night; },
    lights(p) { // the few lamps nearest the player really cast light
      const n = sky.night, list = [...lamps, ...st.extra].map((l) => ({ l, d: (l[0] - p.x) ** 2 + (l[2] - p.z) ** 2 })).sort((a, b) => a.d - b.d); let i = 0;
      for (const L of pool) { const e = list[i++]; if (!e || e.d > 1600) { L.intensity = 0; continue; } const [x, y, z, c, pw, r, always] = e.l, k = always || (x > 11 && x < 21 && z > 82 && z < 83) ? 1 : x > 84 && x < 96 && z > 73 && z < 83 ? 0.55 + 0.45 * n : n; L.position.set(x, y, z); L.color.setHex(c); L.distance = r; L.intensity = pw * k * (1 - Math.max(0, (e.d - 1200) / 400)) * (c === 0xff8a3c || always ? 0.85 + 0.15 * Math.sin(shared.uTime.value * 13 + x) * Math.sin(shared.uTime.value * 7.3) : 1); }
    },
    /** Film lighting for a face: warm from the camera side, a colour edge from behind. */
    faceLight(from, face, k = 1, back = 1) { const d = new THREE.Vector3().subVectors(face, from).setY(0).normalize(), n = sky.night; key.position.copy(from).addScaledVector(d, 0.15).add(new THREE.Vector3(-d.z * 0.8, 0.45, d.x * 0.8)); key.intensity = (3.2 + (1 - n) * 3) * k; rim.position.copy(face).addScaledVector(d, 0.95).add(new THREE.Vector3(d.z * 0.75, 0.55, -d.x * 0.75)); rim.color.setHex(n > 0.5 ? 0x8fb0ff : 0xffd4b0); rim.intensity = (4 + n * 5) * k * back; },
    faceOff() { key.intensity = rim.intensity = 0; },
    focus: 0, blur: 0, // distance to the face in shot; everything well behind it goes soft
    render(dt) { if (st.focus) film.u.uFocusD.value = st.focus; st.blur += ((st.focus ? 1 : 0) - st.blur) * Math.min(1, dt * 6); film.u.uDof.value = st.blur; st.focus = 0; film.lens(camera); composer.render(dt); },
    compile() { return renderer.compileAsync?.(scene, camera); },
  };
  st.setQuality(q); st.setTime(0); return st;
}
