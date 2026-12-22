// What the witch brings with her: braziers, war banners, stake walls and horned totems. Hidden in the living forest.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, patch, scenery, shared, glslNoise, lerp } from '../util.js';
import { heightAt, edge, collide, colliders, WATER, STONES, ELDER, CAMP } from './layout.js';
import { timber, flameMat, flameGeo } from './props.js';
import { scatter } from './plants.js';

function sigil() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 512; const x = c.getContext('2d'), r = rng(8);
  x.fillStyle = '#4a0d14'; x.fillRect(0, 0, 256, 512); for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '150,40,40'},${r() * 0.12})`; x.fillRect(r() * 256, r() * 512, 2 + r() * 50, 1 + r() * 3); }
  x.strokeStyle = x.fillStyle = '#d8b98a'; x.lineWidth = 9; x.lineCap = 'round';
  x.beginPath(); x.ellipse(128, 200, 70, 36, 0, 0, 7); x.stroke(); x.beginPath(); x.ellipse(128, 200, 13, 34, 0, 0, 7); x.fill();
  for (const s of [-1, 1]) { x.beginPath(); x.moveTo(128 + s * 26, 160); x.quadraticCurveTo(128 + s * 90, 130, 128 + s * 74, 62); x.stroke(); x.beginPath(); x.moveTo(128 + s * 30, 246); x.lineTo(128 + s * 44, 320); x.stroke(); }
  x.beginPath(); x.moveTo(128, 250); x.lineTo(128, 350); x.stroke(); x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.moveTo(0, 512); for (let i = 0; i <= 8; i++) x.lineTo(i * 32, 512 - (i % 2 ? 90 : 12) - r() * 30); x.lineTo(256, 512); x.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

export function makeWar(scene, wood) {
  const group = new THREE.Group(), R = rng(66), solid = [], taken = [];
  const block = (x, z, r, h) => { const c = { x, z, r, h, off: true }; colliders.push(c); solid.push(c); };
  const spot = (lo, hi, gap, rad) => { for (let i = 0; i < 900; i++) { const a = R() * 6.28, d = lerp(lo, hi, Math.sqrt(R())), p = { x: Math.cos(a) * d, z: Math.sin(a) * d }; if (d > edge(p.x, p.z) - 3) continue; p.y = heightAt(p.x, p.z); if (p.y < WATER + 0.2 || taken.some((t) => Math.hypot(t.x - p.x, t.z - p.z) < gap) || [STONES, ELDER, CAMP].some((l) => Math.hypot(l.x - p.x, l.z - p.z) < 4)) continue; const q = { ...p }; collide(q, rad); if (Math.hypot(q.x - p.x, q.z - p.z) > 1e-3) continue; taken.push(p); return p; } return null; };
  const iron = scenery(new THREE.MeshStandardMaterial({ color: 0x2c2a2d, roughness: 0.65, metalness: 0.6 }));
  const legs = [0, 2.1, 4.2].map((a) => new THREE.CylinderGeometry(0.03, 0.035, 1.05, 6).rotateX(0.22).translate(0, 0.5, -0.12).rotateY(a)), bowl = new THREE.LatheGeometry([[0.05, 0.92], [0.25, 0.98], [0.34, 1.14], [0.31, 1.15], [0.2, 1.03], [0, 1.0]].map((p) => new THREE.Vector2(...p)), 16);
  const brazier = mergeGeometries([...legs, bowl]), pans = [];
  for (let i = 0; i < 14; i++) { const p = i < 5 ? (() => { const a = i * 1.257 + 0.5, q = { x: Math.cos(a) * 7.5, z: Math.sin(a) * 7.5 }; collide(q, 0.5); taken.push(q); return q; })() : spot(12, 56, 9, 0.6); if (!p) continue; pans.push({ x: p.x, z: p.z, s: 1, ry: R() * 6 }); block(p.x, p.z, 0.33, 1.3); const f = new THREE.Mesh(flameGeo, flameMat); f.position.set(p.x, heightAt(p.x, p.z) + 1.0, p.z); group.add(f); }
  group.add(scatter(brazier, iron, pans));

  const cloth = patch(scenery(new THREE.MeshStandardMaterial({ map: sigil(), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 1 })), 'banner', (s) => {
    s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position; { float k = 1.-uv.y; float p = uTime*3.1+position.y*3.+instanceMatrix[3].x; transformed.z += k*(.16*sin(p)+.07*sin(p*2.3+position.x*6.))+k*.12; transformed.x += k*.05*sin(p*.8); }`);
  });
  const flags = []; for (let i = 0; i < 9; i++) { const p = spot(10, 55, 11, 0.4); if (p) { flags.push({ ...p, s: 1, ry: R() * 6.28 }); block(p.x, p.z, 0.12, 3); } }
  group.add(scatter(mergeGeometries([timber(3.5, 0.05, 8, 0.01).translate(0, 1.6, 0), timber(1.15, 0.032, 7, 0).rotateZ(Math.PI / 2).translate(0, 3.1, 0.05)]), wood, flags), scatter(new THREE.PlaneGeometry(0.95, 1.9, 8, 14).translate(0, 2.12, 0.1), cloth, flags));

  const stakes = []; for (let i = 0; i < 5; i++) { const s = timber(1.9, 0.055, 7, 0.01); const p = s.attributes.position; for (let k = 0; k < p.count; k++) if (p.getY(k) > 0.6) { const t = 1 - (p.getY(k) - 0.6) / 0.36; p.setX(k, p.getX(k) * Math.max(0.05, t)); p.setZ(k, p.getZ(k) * Math.max(0.05, t)); } stakes.push(s.rotateX(i % 2 ? 0.75 : -0.75).translate((i - 2) * 0.4, 0.5, 0)); } stakes.push(timber(2.1, 0.06, 7, 0.01).rotateZ(Math.PI / 2).translate(0, 0.55, 0));
  const walls = []; for (let i = 0; i < 11; i++) { const p = spot(9, 54, 8, 1.1); if (p) { const ry = R() * 6.28; walls.push({ ...p, s: 1, ry }); for (const t of [-0.75, 0, 0.75]) block(p.x + Math.cos(ry) * t, p.z - Math.sin(ry) * t, 0.42, 1.3); } }
  group.add(scatter(mergeGeometries(stakes), wood, walls));

  // ragged smoke columns on the horizon
  const smoke = new THREE.InstancedMesh(new THREE.PlaneGeometry(9, 34).translate(0, 17, 0), new THREE.ShaderMaterial({
    uniforms: shared, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'varying vec2 u; varying float k; void main(){ u=uv; vec4 w=instanceMatrix*vec4(0.,0.,0.,1.); k=w.x; vec3 r=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0])); w.xyz+=r*(position.x*(.35+uv.y)+uv.y*uv.y*7.)+vec3(0.,position.y,0.); gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `varying vec2 u; varying float k; uniform float uTime; ${glslNoise} void main(){ float n=fbm(vec2(u.x*3.+k,u.y*5.-uTime*.22)); float a=smoothstep(.0,.45,.5-abs(u.x-.5))*smoothstep(.3,.75,n)*smoothstep(1.,.45,u.y)*.75; gl_FragColor=vec4(mix(vec3(.35,.09,.02),vec3(.035,.022,.03),smoothstep(.0,.3,u.y)),a); }`,
  }), 6), o = new THREE.Object3D(); for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.4, r = 74 + (i % 3) * 7; o.position.set(Math.cos(a) * r, heightAt(Math.cos(a) * r, Math.sin(a) * r), Math.sin(a) * r); o.updateMatrix(); smoke.setMatrixAt(i, o.matrix); } smoke.frustumCulled = false; group.add(smoke);
  scene.add(group);
  const show = (on) => { group.visible = on; shared.uEvil.value = on ? 1 : 0; for (const c of solid) c.off = !on; };
  show(false); return { show };
}
