// Episode two's places: the burial ground behind the mosque, and the brick kilns south of town.
import * as THREE from 'three';
import { heightAt, P } from './terrain.js';
import { put, frame, box, block, cyl, adobe, capture } from './kit.js';
import { solid } from '../physics.js';
import { rng } from '../../../src/util.js';
import * as T from './things.js';
import { item } from './items.js';
import { MUD, WOOD, IRON, PAINT, CLOTH, STEEL, LAMP, ROCK, BRICKS, BURNT, SOIL, CONC } from './things.js';
import { lamps, movable, smokes2 } from './places.js';

const PI = Math.PI, R = rng(2012), pick = (a) => a[Math.floor(R() * a.length)], BRICK = [0x9c6650, 0x90604c, 0xa8745c, 0x885a48];

function graves(scene) {
  const cx = -8, cz = -54, C = 0xbca37a, w = (a, b, c, d, h) => T.wall(cx + a, cz + b, cx + c, cz + d, h, 0.42, C); w(-12, 9, -2, 9, 0.95); w(2, 9, 12, 9, 0.8); w(-12, -9, 12, -9, 1.05); w(-12, 9, -12, -9, 0.9); w(12, 9, 12, 2, 0.85); w(12, -2, 12, -9, 0.7);
  const stone = (x, z, h, c, ry = 0) => { put(ROCK, adobe(0.44 + R() * 0.12, h + 0.2, 0.13, { lump: 0.05, wear: 0.2, seed: x * 3 + z }), x, heightAt(x, z) - 0.2, z, { ry: ry + (R() - 0.5) * 0.25, rx: (R() - 0.5) * 0.14, rz: (R() - 0.5) * 0.1, color: c }); };
  const heap = (a, h, b, k) => { const g = new THREE.SphereGeometry(1, 26, 12, 0, 6.3, 0, PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), n = 1 + 0.12 * Math.sin(X * 7 + k) * Math.sin(Z * 6 + k * 2) + 0.06 * Math.sin(X * 17 + Z * 13 + k); p.setXYZ(i, X * a * n, (Y ** 1.7) * h * n, Z * b * n); } g.computeVertexNormals(); return g; };
  const mound = (x, z, c, k = 1) => put(SOIL, heap(0.55, 0.3 * k, 1.15, x + z), x, heightAt(x, z) - 0.03, z, { color: c, low: 0.75, lowH: 0.2 });
  for (let i = 0; i < 9; i++) { const x = cx - 10.4 + (i % 5) * 1.9 + R() * 0.4, z = cz - 6.6 + Math.floor(i / 5) * 2.9; mound(x, z, 0xb79a70, 0.6); stone(x, z - 1.1, 0.4 + R() * 0.2, 0xa8977a); } // the old dead
  { const f = frame(cx + 9.6, cz - 6.4, 0.4); f.put(WOOD, cyl(0.2, 0.13, 2.1, 8), 0, 0, 0, { rz: 0.1, color: 0x5d4a36 }); for (const [a, b, l, y] of [[0.6, 0.7, 1.7, 1.7], [2.4, 0.9, 1.5, 1.9], [4.1, 0.65, 1.9, 1.75], [5.3, 1.1, 1.1, 1.3], [1.5, 0.35, 1.4, 2]]) f.put(WOOD, cyl(0.075, 0.02, l, 6).rotateZ(b), -0.18, y, 0, { ry: a, color: 0x66523c }); f.solid(0, 0, 0.5, 0.5, 0, 2); }
  const nine = { x: cx + 3.6, z: cz + 0.6 }, fresh = capture(() => {
    for (let i = 0; i < 15; i++) {
      const x = cx - 5.2 + (i % 5) * 2.93, z = cz - 3 + Math.floor(i / 5) * 3.6; if (i === 8) { continue; } mound(x, z, 0x9b7b52); stone(x, z - 1.2, 0.62, 0xd2c6aa);
      if (i % 2 === 0) { const h = 1.9 + R() * 0.7, y = heightAt(x, z); put(WOOD, cyl(0.025, 0.02, h, 5), x + 0.42, y, z - 1.15, { rz: (R() - 0.5) * 0.12, color: 0x5a4632 }); const g = new THREE.PlaneGeometry(0.8, 0.34, 6, 2), q = g.attributes.position; for (let k = 0; k < q.count; k++) { const u = (q.getX(k) + 0.4) / 0.8; q.setY(k, q.getY(k) * (1 - u * 0.8)); q.setZ(k, Math.sin(u * 5 + i) * 0.08 * u); } g.computeVertexNormals(); put(CLOTH, g, x + 0.83, y + h - 0.25, z - 1.15, { color: pick([0x2f7a4a, 0x2f7a4a, 0xb03a2a, 0xe0d6c0]) }); }
    }
    const x = cx - 5.2 + 3 * 2.93, z = cz + 0.6, y = heightAt(x, z); nine.x = x; nine.z = z; stone(x, z - 1.35, 0.66, 0xd2c6aa); // number nine: open
    { const g = new THREE.CircleGeometry(1, 30), q = g.attributes.position; for (let i = 1; i < q.count; i++) { const a = i * 0.2094, r = 1 + 0.09 * Math.sin(a * 5) + 0.05 * Math.sin(a * 11); q.setXY(i, Math.sign(q.getX(i)) * Math.abs(q.getX(i)) ** 0.6 * 0.5 * r, Math.sign(q.getY(i)) * Math.abs(q.getY(i)) ** 0.6 * 1.05 * r); } put(SOIL, g.rotateX(-PI / 2), x, y + 0.03, z, { color: 0x2e2116 }); } for (const [a, b, s] of [[0.85, 0.2, 1], [0.8, -0.6, 0.8], [-0.8, 0.5, 0.75], [0.2, 1.35, 0.7]]) put(SOIL, heap(0.62 * s, 0.34 * s, 0.75 * s, a * 9), x + a * 1.12, y - 0.03, z + b, { color: 0x8e6f49, ry: a });
    { const g = new THREE.PlaneGeometry(0.86, 1.6, 34, 54).rotateX(-PI / 2), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const X = q.getX(i), Z = q.getZ(i), e = Math.min(1, (0.43 - Math.abs(X)) * 5, (0.8 - Math.abs(Z)) * 5), w = 0.03 * Math.sin(X * 19 + Math.sin(Z * 7) * 2) + 0.018 * Math.sin(Z * 27 + X * 11); q.setXYZ(i, X * (1 + 0.07 * Math.sin(Z * 9)), 0.045 + (w + 0.035) * (0.35 + 0.9 * (1 - e)), Z * (1 + 0.05 * Math.sin(X * 12))); } g.computeVertexNormals(); put(CLOTH, g, x, y + 0.03, z, { color: 0xd9d0ba, ry: 0.05 }); } for (let i = 0; i < 17; i++) put(CONC, block(0.21, 0.075, 0.105, 0.008), x + (i % 3 - 1) * 0.17 + (R() - 0.5) * 0.03, y + 0.085 + Math.floor(i / 12) * 0.078, z - 0.4 + (Math.floor(i / 3) % 4) * 0.2 + (R() - 0.5) * 0.05, { ry: (i > 11 ? 0.4 : 0) + PI / 2 + (R() - 0.5) * 0.5, color: pick(BRICK) });
    const s = { x: cx + 9.4, z: cz + 2.6 }, sy = heightAt(s.x, s.z); put(WOOD, cyl(0.02, 0.02, 1.15, 7).rotateZ(PI / 2 - 0.05), s.x + 0.5, sy + 0.05, s.z, { ry: 0.5, color: 0x3f74a8 }); put(STEEL, block(0.24, 0.03, 0.3, 0.01), s.x + 0.62, sy + 0.05, s.z - 0.08, { ry: 0.5, color: 0x6d675c }); P.g_shovel = { x: s.x + 0.2, z: s.z, wide: 0.8 };
    for (let i = 0; i < 26; i++) for (const [o, b] of [[0, 1], [0.55, 0.78]]) { const t = i / 26, px = x - 0.6 - t * 5.4 + (i % 2 ? 0.1 : -0.1) + o * 0.2, pz = z + 1.6 + t * 6.2 + o; put(CLOTH, box(0.09 * b + 0.02, 0.012, 0.24 * b), px, heightAt(px, pz) + 0.004, pz, { ry: -0.75 + (i % 2 ? 0.1 : -0.1), color: 0x7d6140 }); } P.g_tracks = { x: x - 2.2, z: z + 3.8, wide: 1 };
  });
  scene.add(fresh); movable.graves = fresh; fresh.visible = false; P.graves = { x: cx, z: cz }; P.g_nine = { ...nine, wide: 1.1 }; P.digger = { x: cx + 0.7, z: cz + 2.5 };
}

const stack = (x, z, yaw, L, h, d = 0.55) => { // unfired bricks set out to dry, good to hide behind
  const f = frame(x, z, yaw), n = Math.round(h / 0.15); for (let j = 0; j < n; j++) { const c = new THREE.Color(pick(BRICK)).multiplyScalar(0.85 + R() * 0.25), k = L * (1 - (j > n - 3 ? R() * 0.12 : 0)); f.put(PAINT, box(k, 0.13, d - (j % 2) * 0.05), (R() - 0.5) * 0.04, j * 0.15, 0, { color: c }); f.put(PAINT, box(k - 0.03, 0.022, d - 0.07), 0, j * 0.15 + 0.13, 0, { color: 0x4d3326 }); }
  for (let i = 0; i < L * 3; i++) f.put(PAINT, box(0.02, h - 0.1, d + 0.004), -L / 2 + 0.17 + i * 0.33, 0.02, 0, { color: 0x5a3a2a }); f.solid(0, 0, L, d, 0, h);
};
function kilns(scene) {
  const cx = 16, cz = 80, oy = heightAt(cx, cz), wl = (x, z, a, b, h = 3.3, y0 = -0.4) => { put(BRICKS, adobe(a, h + (y0 < 0 ? 0.4 : 0), b, { lean: 0, lump: 0.03, wear: 0, seed: x + z }), x, oy + y0, z, { color: 0xa08372, low: 0.6, lowH: 1.2 }); solid(x, z, a / 2, b / 2, oy + y0, h + (y0 < 0 ? 0.4 : 0)); };
  wl(12.6, 76, 4.6, 0.5); wl(19.4, 76, 4.6, 0.5); wl(16, 76, 2.4, 0.5, 0.8, 2.5); wl(16, 84, 11.4, 0.5); wl(10.5, 80, 0.5, 8); wl(21.5, 80, 0.5, 8);
  put(BRICKS, block(12, 0.35, 9), cx, oy + 3.3, cz, { color: 0x947565 }); solid(cx, cz, 6, 4.5, oy + 3.3, 0.4, 0, {}); for (let i = -5; i <= 5; i++) put(WOOD, cyl(0.08, 0.08, 8.4, 7).translate(0, -4.2, 0).rotateX(PI / 2), cx + i, oy + 3.2, cz, { color: 0x3b2a1e }); // soot-black beams
  for (const [a, b, c, d] of [[cx, 84.2, 12, 0.5], [cx, 75.75, 12, 0.5], [10.25, cz, 0.5, 9], [21.75, cz, 0.5, 9]]) { put(BRICKS, adobe(c, 0.55, d, { lean: 0, seed: a }), a, oy + 3.6, b, { color: 0x947565 }); }
  // the furnace mouth
  const arch = new THREE.Shape(); arch.moveTo(-0.75, 0); arch.lineTo(-0.75, 0.75); arch.quadraticCurveTo(-0.7, 1.45, 0, 1.55); arch.quadraticCurveTo(0.7, 1.45, 0.75, 0.75); arch.lineTo(0.75, 0); const am = new THREE.Mesh(new THREE.ShapeGeometry(arch, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 0.72, 0.12) })); am.position.set(19.3, oy + 0.12, 83.7); am.rotation.y = PI; scene.add(am);
  for (let i = 0; i < 11; i++) { const a = PI * i / 10; put(PAINT, block(0.26, 0.2, 0.34, 0.02), 19.3 + Math.cos(a) * 0.9, oy + 0.72 + Math.sin(a) * 0.95 - 0.1, 83.6, { rz: a - PI / 2, color: pick(BRICK) }); } for (const s of [-1, 1]) for (let j = 0; j < 4; j++) put(PAINT, block(0.26, 0.19, 0.34, 0.02), 19.3 + s * 0.9, oy + j * 0.2, 83.6, { color: pick(BRICK) });
  lamps.push([19.3, oy + 1.0, 82.6, 0xff6a20, 26, 13]); put(LAMP, new THREE.SphereGeometry(0.1, 10, 8), 13.4, oy + 1.02, 82.7); lamps.push([13.4, oy + 1.25, 82.4, 0xffb45c, 13, 10]); T.crate(13.4, 82.8, 0.75, 0.2, oy, 0x7a5636);
  stack(11.6, 80.6, PI / 2, 3.6, 1.7, 0.8); stack(20.6, 79, PI / 2, 2.6, 1.3, 0.8); put(CLOTH, box(1.7, 0.04, 0.8), 15.6, oy + 0.01, 83, { color: 0x4f6f78 }); put(CLOTH, box(0.5, 0.12, 0.35), 15.0, oy + 0.03, 83, { color: 0xc8b898 }); put(PAINT, cyl(0.09, 0.12, 0.2, 12), 16.8, oy, 83.3, { color: 0x8a5a3a });
  // the chimney, visible from all over town
  put(BRICKS, cyl(1.7, 1.05, 16, 22), 25.6, oy - 0.4, 82.5, { color: 0xa38270, low: 0.6, lowH: 3 }); for (const h of [3, 8, 13]) put(PAINT, cyl(1.72 - h * 0.041, 1.7 - h * 0.041, 0.35, 22), 25.6, oy + h, 82.5, { color: 0x7e4331 }); put(PAINT, cyl(1.2, 1.2, 0.5, 22), 25.6, oy + 15.3, 82.5, { color: 0x5b3226 }); solid(25.6, 82.5, 1.5, 1.5, oy - 0.4, 16); smokes2.push([25.6, oy + 16.6, 82.5, 1.3]);
  // two beehive kilns gone cold
  for (const [x, z, r] of [[31, 73, 3], [3.4, 78.5, 2.7]]) { const f = frame(x, z, x > 9 ? -PI / 2 : PI / 2); f.put(BRICKS, cyl(r + 0.1, r, 1.6, 26), 0, -0.3, 0, { color: 0xa38270, low: 0.6, lowH: 1 }); f.put(BRICKS, new THREE.SphereGeometry(r, 26, 10, 0, 6.3, 0, PI / 2).scale(1, 0.85, 1), 0, 1.25, 0, { color: 0xa08170 }); f.put(PAINT, new THREE.ShapeGeometry(arch, 8).scale(0.9, 1, 1), 0, 0.02, r + 0.1, { color: 0x120a08 }); f.put(PAINT, cyl(0.5, 0.45, 0.5, 14), 0, 1.2 + r * 0.82, 0, { color: 0x5b3226 }); for (const a of [0, PI / 4]) f.solid(0, 0, r * 1.72, r * 1.72, 0, 3.4, { ry: a }); }
  for (const [x, z, a, l, h] of [[9, 66, 0, 5, 1.2], [18.5, 65, 0.05, 5, 1.15], [26.5, 66.5, -0.1, 4, 1.2], [13.4, 70.5, 0, 4.4, 1.05], [22.6, 71.5, 0.08, 4.2, 1.1], [4.5, 71.4, PI / 2, 4, 1.2], [29.5, 63.5, PI / 2, 3.4, 1.15], [14.5, 60.4, 0.04, 4.6, 1.1]]) stack(x, z, a, l, h);
  for (let i = 0; i < 46; i++) { const x = 4 + R() * 28, z = 59 + R() * 16; if (Math.abs(x - 16) < 1.6) continue; put(PAINT, block(0.21, 0.08, 0.105, 0.01), x, heightAt(x, z), z, { ry: R() * 6, color: pick(BRICK) }); }
  T.pickup(35.6, 67, 2.7, { color: 0x6d6a5a }); T.barrel(12.2, 74.8); T.barrel(11.4, 74.9); for (const [x, z] of [[8, 60], [24, 60.4]]) { put(WOOD, cyl(0.05, 0.05, 3.4, 6), x, heightAt(x, z), z, { color: 0x4d3722 }); put(LAMP, new THREE.SphereGeometry(0.11, 10, 8), x, heightAt(x, z) + 3.45, z); lamps.push([x, heightAt(x, z) + 3.3, z, 0xffc070, 30, 18]); }
  put(PAINT, new THREE.TorusGeometry(0.34, 0.09, 6, 16, 4.2), 16, oy + 2.95, 75.7, { rz: 0.4, color: 0xe0c89a }); // the crescent, over the door
  Object.assign(P, { kiln: { x: cx, z: cz }, ko: oy, idris: { x: 16.4, z: 82.2 }, k_door: { x: 16, z: 77.1 }, k_radio: { x: 19.6, z: 51 }, yusuf2: { x: 13.6, z: 50.5 }, k_pit: { x: 16, z: 68 } });
}
/** Qasem's office after the fire. */
function ashes(scene) { const oy = P.oy, g = capture(() => { for (let i = 0; i < 9; i++) put(BURNT, cyl(0.07, 0.06, 2 + R() * 2.4, 6).rotateZ(PI / 2), 86.5 + R() * 7, oy + 0.1 + R() * 0.35, 75 + R() * 6, { ry: R() * 6, rz: (R() - 0.5) * 0.5 }); for (let i = 0; i < 40; i++) put(BURNT, block(0.1 + R() * 0.4, 0.04 + R() * 0.1, 0.1 + R() * 0.3, 0.01), 85.5 + R() * 9, oy + 0.01, 74.6 + R() * 7, { ry: R() * 6 }); }); scene.add(g); g.visible = false; movable.ash = g; }
export function buildPlaces2(scene) { graves(scene); kilns(scene); ashes(scene); Object.assign(P, { n_door: { x: 4.5, z: 5.35 }, blue: { x: -26, z: 24.2, y: 1 }, tea: { x: 1.9, z: -3.3 }, ashes: { x: 91.4, z: 78, wide: 1.2 } }); }
