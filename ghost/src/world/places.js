// The district: convoy, checkpoint, town, depot, border wall and the fort on the Iranian side.
import * as THREE from 'three';
import { heightAt, maskAt, P, WALL_X, BREACH_Z, X0, X1, Z0, Z1 } from './terrain.js';
import { put, frame, box, block, cyl, adobe, flush, capture, R, pick } from './kit.js';
import { solid, solids, pushOut } from '../physics.js';
import * as T from './things.js';
import { item, size } from './items.js';
import { MUD, WOOD, IRON, CONC, PAINT, CLOTH, STEEL, RUBBER, LAMP, ROCK, BURNT, GLASS, HESSIAN, PLASTER, SHEET } from './things.js';

import { buildPlaces2 } from './places2.js';

const PI = Math.PI;
export const lamps = [];            // [x,y,z,colour,power,reach]
export const movable = {};          // things the story opens, hides or burns
export const smokes = [], smokes2 = []; // [x,y,z,size]; the second list is episode two's
const bulb = (x, y, z, c = 0xffc070, p = 26, r = 17) => { put(LAMP, new THREE.SphereGeometry(0.11, 10, 8), x, y, z); lamps.push([x, y - 0.15, z, c, p, r]); };

function convoy(scene) {
  const y = -0.985, at = frame(92, -76, y);
  let p = at.at(0.4, -9); T.mrap(p.x, p.z, y + 0.08);
  p = at.at(-0.8, 3); T.truck(p.x, p.z, y + 0.35, { kind: 'tank', burnt: true }); smokes.push([p.x, 2.6, p.z - 1, 1.6]);
  p = at.at(1.4, 15); T.truck(p.x, p.z, y - 0.5, { burnt: true }); smokes.push([p.x, 2.2, p.z, 1]);
  for (let i = 0; i < 16; i++) { const q = at.at((R() - 0.5) * 13, -4 + R() * 24); if (i % 3) put(BURNT, block(0.3 + R() * 0.8, 0.05, 0.2 + R() * 0.5), q.x, heightAt(q.x, q.z) + 0.02, q.z, { ry: R() * 6, rx: (R() - 0.5) * 0.5, color: 0x2a201a }); else put(RUBBER, new THREE.TorusGeometry(0.4, 0.15, 8, 18).rotateX(PI / 2), q.x, heightAt(q.x, q.z) + 0.13, q.z, { color: 0x161412 }); }
  for (const [a, b] of [[4.2, 10.5], [5.1, 11.4], [4.4, 12.2]]) { const q = at.at(a, b); T.crate(q.x, q.z, 0.75, 0.4 + R(), undefined, 0x69704a); }
  P.crates = at.at(3.4, 11.4); P.cratesMid = { ...at.at(4.6, 11.4), wide: 1.8 }; P.ortega = at.at(2.05, -8.6); P.ortegaYaw = y + PI / 2; P.yusuf = at.at(-3.4, 4.6); P.yusufYaw = y - PI / 2 + 0.35;
  P.manifest = at.at(4.3, 1.6); { const q = P.manifest; put(IRON, block(0.5, 0.2, 0.36), q.x, heightAt(q.x, q.z), q.z, { color: 0x4d5a3c, ry: 0.5 }); put(IRON, block(0.5, 0.03, 0.36), q.x - 0.1, heightAt(q.x, q.z) + 0.16, q.z - 0.24, { color: 0x4d5a3c, ry: 0.5, rx: -1.2 }); put(CLOTH, box(0.4, 0.05, 0.27), q.x, heightAt(q.x, q.z) + 0.17, q.z, { color: 0xeee6d0, ry: 0.55 }); }
}
function checkpoint(scene) {
  const y = -0.69, f = frame(P.checkpoint.x, P.checkpoint.z, y);
  for (const s of [-1, 1]) { const q = f.at(s * 5.2, 0); T.sandbags(q.x, q.z, y, 5, 5); const h = f.at(s * 8.3, 0.3); T.hesco(h.x, h.z, y, 3, 1.3); }
  f.put(CONC, block(0.5, 1.0, 0.5), 3.9, 0, 0, { color: 0xb5a88f }); f.put(CONC, block(0.5, 1.0, 0.5), -3.9, 0, 0, { color: 0xb5a88f });
  const pivot = f.at(3.9, 0), bar = capture(() => { for (let i = 0; i < 10; i++) put(PAINT, new THREE.CylinderGeometry(0.055, 0.055, 0.8, 9).rotateZ(PI / 2), -0.4 - i * 0.8, 0, 0, { color: i % 2 ? 0xd9d2c2 : 0xa8321f }); put(CONC, block(0.5, 0.4, 0.4), 0.6, -0.2, 0, { color: 0x77705f }); });
  bar.position.set(pivot.x, f.y + 1.05, pivot.z); bar.rotation.y = y; scene.add(bar); movable.barrier = { mesh: bar, solid: f.solid(0, 0, 7.6, 0.3, 0, 1.15) };
  const g = f.at(7.2, -5); T.pickup(g.x, g.z, y + 0.5, { color: 0x8c8064, gun: true }); const h = f.at(-7, -4.5); T.house(h.x, h.z, y + PI / 2, 3.4, 3, 2.4, { windows: false, steps: false, door: 0x5a4a34 });
  P.cp1 = f.at(0.9, -1.4); P.cp2 = f.at(-2.8, -2.6); P.cpYaw = y + PI; P.cpFront = f.at(0.9, 1.2);
  const s = f.at(-4.6, 0.9); T.sign(scene, s.x, f.y + 1.5, s.z, y, 1.5, 0.8, ['ایست', 'STOP'], { bg: '#9a2f1f' }); f.put(WOOD, cyl(0.05, 0.05, 1.5, 6), -4.6, 0, 0.84, { color: 0x5d452d });
}
function town(scene) {
  const H = T.house;
  // street fronts
  H(-33, -9, 0, 8, 7, 3.3, { dome: true }); H(-23, -9.2, 0, 8.4, 7, 3.4, { second: true, door: 0x6b4a2c }); H(0.4, -9, 0, 8.6, 7, 3.4, { door: 0x7a3a2a }); H(10.4, -9.2, 0, 8, 7.2, 3.2, { dome: true, door: 0x3f6d78 }); H(20.2, -9, 0, 8.4, 7, 3.5, { second: true });
  H(-32.4, 9, PI, 7, 7, 3.2, { door: 0x4f6b3f }); H(-14, 9, PI, 8, 7, 3.4, { second: true, door: 0x3f6d78 }); H(-4.3, 9, PI, 7.4, 7, 3.2, { dome: true, door: 0x6b4a2c });
  // back rows
  H(-26, 28, PI, 8, 6, 3.1, { door: 0x1f5fa8, color: 0xd6c09a }); H(-38, 22, PI / 2, 8, 7, 3.2, { dome: true }); H(-12, 25, 0, 9, 7, 3.2, {}); H(1, 27, 0.05, 8, 7, 3.0, { dome: true }); H(14, 27, 0, 8.6, 7, 3.4, {}); H(27, 25, -PI / 2, 8, 7, 3.1, { dome: true });
  H(-33, -22, 0, 8, 7, 3.1, {}); H(-20, -23, PI / 2, 8, 7.4, 3.2, { dome: true }); H(16, -22.5, 0.1, 8, 7, 3.2, {}); H(26, -20, -PI / 2, 7, 6.4, 3.1, { dome: true }); H(-46, -8, PI / 2, 7, 6.6, 3, { dome: true }); H(-47, 11, PI / 2, 7, 6, 2.9, {});
  T.wall(-37.5, -5.8, -42.5, -5.5); T.wall(-28.6, -12.8, -28.6, -18.4); T.wall(24.6, -5.7, 24.6, -16.3, 2.3); T.wall(-18, 15, -18, 21.4); T.wall(-9.8, 12.6, -9.8, 21.4, 2.1); T.wall(5.2, 23, 9.4, 23); T.wall(18.6, 23.4, 23.4, 21); T.wall(-34, 15.4, -30.4, 24.8, 2.0); T.wall(-20.4, 30, -16.6, 30);
  // the mosque
  const m = frame(-4, -25, 0); m.put(MUD, adobe(13, 5, 9, { seed: 3, lump: 0.03 }), 0, -0.4, 0, { color: 0xd8c8a6, low: 0.7 }); m.solid(0, 0, 13, 9, -0.4, 5.2); m.put(CONC, cyl(3, 2.9, 0.9, 28), 0, 4.5, 0, { color: 0x2f7f86 });
  m.put(PAINT, new THREE.LatheGeometry([[2.85, 0], [3.1, 0.7], [3.0, 1.6], [2.3, 2.7], [1.1, 3.5], [0.2, 4.0], [0.05, 4.5]].map(([a, b]) => new THREE.Vector2(a, b)), 32), 0, 5.3, 0, { color: 0x3aa0a0 }); m.put(STEEL, cyl(0.03, 0.02, 0.9, 6), 0, 9.7, 0, { color: 0xc9a24a });
  for (let i = -2; i <= 2; i++) { const arch = new THREE.Shape(); arch.moveTo(-0.85, 0); arch.lineTo(-0.85, 2.1); arch.quadraticCurveTo(-0.8, 2.9, 0, 3.4); arch.quadraticCurveTo(0.8, 2.9, 0.85, 2.1); arch.lineTo(0.85, 0); m.put(PAINT, new THREE.ExtrudeGeometry(arch, { depth: 0.1, bevelEnabled: false }), i * 2.4, 0.1, 4.45, { color: i ? 0x2f7f86 : 0x1d4f57 }); }
  m.put(MUD, cyl(1.05, 0.8, 11, 18), 8.4, -0.3, 2.6, { color: 0xd8c8a6, low: 0.75, lowH: 3 }); for (const h of [3.4, 7]) m.put(PAINT, cyl(1.02 - h * 0.022, 1.02 - h * 0.022, 0.5, 18), 8.4, h, 2.6, { color: 0x2f7f86 }); m.put(CONC, cyl(1.25, 1.25, 0.25, 18), 8.4, 10.6, 2.6, { color: 0xc7b48e }); m.put(MUD, cyl(0.55, 0.5, 1.6, 12), 8.4, 10.8, 2.6, { color: 0xd8c8a6 }); m.put(PAINT, new THREE.ConeGeometry(0.75, 1.3, 14), 8.4, 13, 2.6, { color: 0x3aa0a0 }); m.solid(8.4, 2.6, 1.9, 1.9, -0.4, 11);
  // the guesthouse, with stairs up to Nadia's roof
  const g = H(6, 10.6, PI, 10, 8, 3.4, { door: 0x2f5f5a, color: 0xc9ad82, doorX: 1.5 }), W = (x, z, w, d, h, y0 = 0) => { put(MUD, adobe(w, h, d, { lean: 0, seed: x }), x, y0, z, { color: 0xc9ad82 }); solid(x, z, w / 2, d / 2, y0, h); };
  put(MUD, block(9.5, 0.25, 7.5), 6, 3.36, 10.6, { color: 0xb89a70 }); W(6, 6.75, 10, 0.3, 0.8, 3.5); W(6, 14.45, 10, 0.3, 0.8, 3.5); W(1.15, 10.6, 0.3, 7.6, 0.8, 3.5); W(10.85, 9, 0.3, 4.4, 0.8, 3.5);
  for (let i = 0; i < 12; i++) { put(MUD, adobe(1.3, 0.3 * (i + 1), 0.52, { lump: 0.015, lean: 0, wear: 0.02 }), 11.72, 0, 6.6 + i * 0.5, { color: 0xb89a70 }); solid(11.72, 6.6 + i * 0.5, 0.65, 0.27, -0.2, 0.3 * (i + 1) + 0.2); } W(11.72, 13.2, 1.4, 0.9, 3.6);
  const rf = frame(4.2, 11, 0, 3.61); item('chair', 3.3, 11.5, 1.1, { y: 3.61 }); item('chair', 5.15, 11.5, -1.0, { y: 3.61 }); item('table_small', 4.2, 11.4, 0, { y: 3.61 }); item('tea', 4.2, 11.4, 0.2, { y: 4.14, s: 0.8 }); item('oil_lamp', 4.55, 11.45, 0, { y: 4.14, s: 0.7 }); item('jug', 1.8, 14, 1, { y: 3.61, s: 1.5 }); item('gas', 1.7, 13.4, 1, { y: 3.61 }); item('pcrate_a', 9.9, 13.9, 0.3, { y: 3.61 }); item('ladder', 10.4, 12.6, 0.4, { y: 3.61 });
  rf.put(CLOTH, box(2.6, 0.02, 1.8), 0, 0.0, 0.3, { color: 0x8c2f2a }); rf.put(CLOTH, box(2.2, 0.022, 1.4), 0, 0.002, 0.3, { color: 0x27375a }); rf.put(CLOTH, box(1.5, 0.024, 0.8), 0, 0.004, 0.3, { color: 0xa8492f });
  put(WOOD, cyl(0.04, 0.04, 2.2, 6), 2.2, 3.6, 13.6, { color: 0x4d3722 }); bulb(2.2, 5.75, 13.6, 0xffb45c, 14, 11); P.nadia = { x: 4.6, z: 9.7, y: 3.61 };
  // the police post
  H(25, 12, PI, 9, 7, 3.5, { door: 0x2c5a48, color: 0xcfc2a2, doorX: 1.8 }); T.sign(scene, 22.4, 2.9, 8.32, PI, 2.3, 0.75, ['پولیس', 'POLICE'], { bg: '#24533f' }); T.sandbags(29.4, 6.6, PI / 2, 4, 4); T.pickup(20.2, 5.2, PI / 2, { color: 0x35523f, gun: true }); P.rahim = { x: 25.4, z: 6.6 };
  // Voss
  T.suv(-9.6, -10.4, 0.18); P.voss = { x: -8.2, z: -6.6 }; T.wall(-18.4, -13.6, -4.2, -13.8, 2.1);
  // bazaar
  const stall = (x, z, yaw, kind) => {
    const f = frame(x, z, yaw); T.awning(f, 0, 0.1, 3, 2.2, 2.35); f.put(WOOD, block(2.6, 0.75, 0.8), 0, 0, 0.55, { color: 0x7a5a38, low: 0.7 }); f.solid(0, 0.55, 2.6, 0.8, 0, 0.78);
    const on = (n, lx, lz, y, o = {}) => { const q = f.at(lx, lz); item(n, q.x, q.z, yaw + (o.r ?? (R() - 0.5) * 0.5), { y: f.y + y, s: o.s ?? 1, rx: o.rx ?? 0 }); };
    const heap = (lx, lz, y, w, d, n, r, cols) => { for (let i = 0; i < n; i++) { const k = i < n * 0.6 ? 0 : i < n * 0.88 ? 1 : 2, u = (R() - 0.5) * (1 - k * 0.3), v = (R() - 0.5) * (1 - k * 0.3), q = r * (0.88 + R() * 0.24); f.put(PAINT, new THREE.SphereGeometry(q, 10, 7).scale(1, 0.92, 1), lx + u * w, y + q + k * r * 1.35, lz + v * d, { ry: R() * 6, color: pick(cols) }); } };
    on(pick(['pcrate_b', 'box', 'crate_a']), -0.95, 1.25, 0, { r: 0.1 }); on(pick(['pcrate_a', 'pcrate_b', 'box']), -0.4, 1.3, 0); on('stool_fold', 0.9, -0.5, 0);
    if (kind === 'fruit') { for (let i = 0; i < 4; i++) on(i % 2 ? 'pcrate_b' : 'pcrate_a', -0.95 + i * 0.63, 0.5, 0.75, { r: PI / 2 * (i % 2) }); heap(-0.95, 0.5, 0.86, 0.2, 0.36, 34, 0.042, [0xd07a22, 0xd98a2c, 0xc96f1c]); heap(-0.32, 0.5, 0.84, 0.36, 0.28, 34, 0.042, [0x9c2a1e, 0xa83a26, 0x8c2419]); heap(0.31, 0.5, 0.86, 0.2, 0.36, 40, 0.036, [0x74853a, 0x8a9440, 0x667833]); heap(0.94, 0.5, 0.84, 0.36, 0.28, 30, 0.045, [0xc9a93c, 0xd4b548]); heap(0.75, 1.4, 0, 0.9, 0.5, 9, 0.13, [0x56713a, 0x4a6632, 0x6c7f45]); }
    if (kind === 'cloth') { for (let i = 0; i < 26; i++) { const c = i % 6, l = Math.floor(i / 6); f.put(CLOTH, block(0.36, 0.05, 0.5, 0.02), -1.02 + c * 0.41, 0.75 + l * 0.052, 0.55, { ry: (R() - 0.5) * 0.1, color: pick([0x7d3026, 0x2d5a52, 0xa9803a, 0x34506e, 0xb8ad96, 0x5a3246, 0x6d6a5c]) }); } for (let i = 0; i < 4; i++) f.put(CLOTH, box(0.5, 1.15, 0.025), -1.0 + i * 0.66, 0.98, -0.75, { color: pick([0x7d3026, 0x2d5a52, 0x34506e, 0xa9803a]) }); }
    if (kind === 'fuel') { for (let i = 0; i < 6; i++) on('jerrycan', -1.05 + i * 0.4, 0.5, 0.75, { r: PI / 2 + (R() - 0.5) * 0.4 }); for (let i = 0; i < 4; i++) on(i % 2 ? 'gas' : 'jerrycan', 0.1 + i * 0.36, 1.3, 0); on('tyre', 1.42, 1.0, 0.3, { r: 1.2 }); }
    if (kind === 'sacks') { for (let i = 0; i < 5; i++) { f.put(HESSIAN, new THREE.LatheGeometry([[0, 0], [0.2, 0], [0.26, 0.08], [0.27, 0.24], [0.23, 0.38], [0.25, 0.43], [0.22, 0.42]].map(([a, b]) => new THREE.Vector2(a, b)), 16), 0.0 + i * 0.54 - 1.05, 0, 1.75, { ry: R() * 6, color: 0xb29a72 }); f.put(PAINT, new THREE.SphereGeometry(0.225, 16, 5, 0, 6.3, 0, 1.5).scale(1, 0.5, 1), -1.05 + i * 0.54, 0.36, 1.75, { color: pick([0x8f3f22, 0xb58234, 0x5e261a, 0xb9ad8c, 0x59613a]) }); } on('basket_a', -0.8, 0.5, 0.75); on('basket_b', -0.2, 0.5, 0.75); on('pot_brass', 0.4, 0.5, 0.75); on('vase_brass', 0.95, 0.55, 0.75, { s: 0.7 }); }
  };
  stall(-28.4, -4.4, 0, 'cloth'); stall(-1.6, -4.3, 0, 'fruit'); stall(3.0, -4.3, 0, 'sacks'); stall(14.6, -4.4, 0, 'fuel'); stall(-10.8, 4.6, PI, 'fruit'); stall(-17.4, 4.6, PI, 'cloth'); stall(-35.6, 4.5, PI, 'sacks');
  for (const [x, z, y, c] of [[-23.4, -5.62, 0, 0x8c2f2a], [-20.2, -5.62, 0, 0x27375a], [12.6, -5.52, 0, 0x7a3a2a]]) { const f = frame(x, z, y); f.put(CLOTH, box(1.35, 1.9, 0.03), 0, 0.75, 0, { color: c }); f.put(CLOTH, box(1.05, 1.6, 0.035), 0, 0.9, 0.004, { color: 0xd8b68a }); f.put(CLOTH, box(0.85, 1.4, 0.04), 0, 1.0, 0.007, { color: c }); f.put(CLOTH, new THREE.OctahedronGeometry(0.34).scale(0.8, 1.3, 0.12), 0, 1.7, 0.02, { color: 0xd19a3a }); }
  T.sign(scene, 6.6, 2.85, 6.45, PI, 2.6, 0.62, ['مهمانخانه', 'GUEST HOUSE'], { bg: '#6a3f63' }); T.sign(scene, 1.6, 2.9, -5.36, 0, 2.2, 0.6, ['چایخانه'], { bg: '#9a5a22' });
  for (const [x, z] of [[-5.2, -5], [18.6, -4.6], [-20.6, 4.9], [15, 6], [16, 7.1], [-25, 21.8], [13.6, 21]]) T.crate(x, z, 0.6 + R() * 0.3); for (const [x, z] of [[17.2, -4.9], [-29.6, 5.4], [16.6, 5.4], [-15, 20.6]]) T.barrel(x, z);
  for (const [n, x, z, y, o] of [['car_covered', 30.6, -6.6, 1.5], ['handtruck', 12.0, -4.7, 2.4], ['table_low', -31.6, 4.7, 0.1], ['chair', -32.8, 4.5, 0.9], ['stool', 2.0, -5.1, 0], ['table_round', 4.6, -4.95 + 9.6, 0.4, { s: 0.7 }], ['trash', 7.4, -4.9, 1], ['cement', 32.4, 9.0, 0.3], ['cement', 32.5, 9.05, 0.6, { y: 0.2 }], ['cement', 32.9, 8.6, 1.4], ['ladder', 14.4, 6.3, PI], ['barrier_a', 34.4, 3.9, 0.15], ['barrier_a', 34.7, 5.9, -0.1], ['barrier_b', 39.6, -5.3, 1.3], ['tyre', -22.6, 5.2, 0.4, { y: 0.09, rx: PI / 2 }], ['tyre', -22.5, 5.15, 1.4, { y: 0.26, rx: PI / 2 }], ['box', 13.2, -5, 0.4], ['box', 13.7, -4.8, 1.2], ['box', 13.4, -4.95, 0.7, { y: 0.35 }], ['pcrate_a', 16.2, 5.6, 0.2], ['pcrate_b', 16.2, 5.6, 0.3, { y: 0.27 }], ['bench', -8.2, 4.9, PI], ['trunk', -40, 16, 0.4], ['trash', -21.4, -4.9, 2], ['hand', 0, 0, 0]]) if (n !== 'hand') { const p = { ...(o ?? {}) }; if (p.y !== undefined) p.y += heightAt(x, z); item(n, x, z, y, p); if (n === 'car_covered') solid(x, z, 2.2, 0.95, heightAt(x, z), 1.4); else if (n.startsWith('barrier')) solid(x, z, 0.8, 0.35, heightAt(x, z), 0.9, y); }
  for (const [x, z, y, n] of [[-23, -5.68, 0, 'shutter_a'], [20.2, -5.48, 0, 'shutter_a'], [-14, 5.48, PI, 'shutter_a'], [10.6, -5.58, 0, 'shutter_b']]) item(n, x - 2.4, z, y, { y: heightAt(x, z) + (n === 'shutter_a' ? 0.45 : 0.6) });
  T.pickup(-26.5, 3.3, PI / 2 + 0.05, { color: 0x9c3d2c }); T.truck(-52, 4.5, -PI / 2 + 0.25, { color: 0x2f7a6c });
  const ps = [[38, -4.8], [15.5, -4.9], [-6.2, 5.2], [-24.9, 5.3], [-44, -3.6]].map(([x, z]) => T.pole(x, z, 6.4, PI / 2)); for (let i = 1; i < ps.length; i++) T.wires(ps[i - 1], ps[i]);
  for (const [x, z, h] of [[-21.5, 19, 6.4], [-19.6, 26.5, 5.2], [31, 16, 6.8], [-41, -13, 5.8], [9.8, 21, 5.6], [-8, -17, 6.2], [33, -9.5, 6]]) T.palm(x, z, h);
  for (const [x, y, z] of [[15.5, 3.4, -4.7], [-6.2, 3.3, 5], [-24.9, 3.3, 5.1], [-26, 2.6, 24.7], [26.4, 2.7, 8]]) bulb(x, y, z);
}
function depot(scene) {
  const C = 0xb3a58a, w = (a, b, c, d, h = 2.9) => T.wall(a, b, c, d, h, 0.3, C, CONC); w(52, 46, 68.8, 46); w(75.2, 46, 100, 46); w(52, 46, 52, 88); w(52, 88, 100, 88); w(100, 46, 100, 58.4); w(100, 61.6, 100, 88);
  for (const x of [68.6, 75.4]) { put(CONC, block(0.8, 3.7, 0.8), x, 0.2, 46, { color: 0x9d917a, low: 0.7 }); solid(x, 46, 0.4, 0.4, 0, 3.9); } put(IRON, box(7.6, 0.4, 0.12), 72, 3.75, 46, { color: 0x3a5a62 }); T.sign(scene, 72, 4.35, 45.95, PI, 4.6, 0.9, ['ذخیره تیل حاجی قاسم', 'H. QASEM FUEL'], { bg: '#8c3a22' });
  const y = heightAt(72, 46), gate = capture(() => { put(IRON, box(6.2, 2.7, 0.08), 0, 0.12, 0, { color: 0x55767c }); for (let i = -3; i <= 3; i++) put(IRON, box(0.08, 2.75, 0.14), i, 0.1, 0, { color: 0x3a5057 }); for (const h of [0.2, 1.4, 2.7]) put(IRON, box(6.2, 0.09, 0.15), 0, h, 0, { color: 0x3a5057 }); });
  gate.position.set(72, y, 46); scene.add(gate); movable.gate = { mesh: gate, solid: solid(72, 46, 3.1, 0.15, y, 2.9) };
  for (const [a, b, c, d] of [[52, 46, 68.8, 46], [75.2, 46, 100, 46], [100, 61.8, 100, 88]]) { const L = Math.hypot(c - a, d - b), n = Math.round(L * 2.2); for (let i = 0; i < n; i++) put(STEEL, new THREE.TorusGeometry(0.24, 0.011, 4, 10), a + (c - a) * i / n, heightAt(a, b) + 3.05, b + (d - b) * i / n, { ry: R() * 3, color: 0x6e675a }); }
  for (let i = 0; i < 9; i++) T.rockAt(100 + (R() - 0.5) * 2.6, 58.6 + R() * 2.8, 0.16 + R() * 0.16, false);
  const tank = (x, z, r, h, c) => { const f = frame(x, z, R() * 3); f.put(CONC, cyl(r + 0.35, r + 0.35, 0.35, 32), 0, -0.1, 0, { color: C }); f.put(IRON, cyl(r, r, h, 36), 0, 0.2, 0, { color: c, low: 0.6, lowH: 1.4 }); f.put(IRON, new THREE.ConeGeometry(r, 0.6, 36), 0, h + 0.5, 0, { color: c }); for (const k of [0.25, 0.5, 0.75]) f.put(IRON, new THREE.TorusGeometry(r + 0.01, 0.035, 5, 40).rotateX(PI / 2), 0, 0.2 + h * k, 0, { color: c }); for (let i = 0; i < h * 3; i++) f.put(STEEL, box(0.45, 0.03, 0.03), 0, 0.4 + i / 3, r + 0.14, { color: 0x4a443a }); for (const s of [-0.23, 0.23]) f.put(STEEL, box(0.04, h + 0.8, 0.04), s, 0.2, r + 0.14, { color: 0x4a443a }); f.solid(0, 0, r * 1.72, r * 1.72, 0, h); f.solid(0, 0, r * 1.72, r * 1.72, 0, h, { ry: PI / 4 }); };
  tank(58.5, 81, 3.6, 5.6, 0xbdb29a); tank(67.6, 81.6, 3.6, 5.6, 0xa89c84); tank(58.5, 70.5, 3.2, 4.8, 0x9c6b4c);
  const pipe = (a, b, c, d, h) => { const L = Math.hypot(c - a, d - b); put(IRON, new THREE.CylinderGeometry(0.11, 0.11, L, 10).rotateX(PI / 2), (a + c) / 2, heightAt(a, b) + h, (b + d) / 2, { ry: Math.atan2(c - a, d - b), color: 0x7a6a52 }); }; pipe(58.5, 76.5, 80, 76.5, 0.45); pipe(63, 70.5, 63, 81, 0.5); pipe(80, 76.5, 80, 70, 0.45); solid(69, 76.5, 11, 0.13, 0.3, 0.6, 0, { see: true });
  T.truck(82.4, 62, 0.12, { kind: 'tank', color: 0x2f6f8a }); T.truck(63.2, 60, PI / 2 - 0.2, { kind: 'tank', color: 0x8a3b28 }); T.truck(91, 53, PI / 2, { color: 0xb5702c });
  T.sign(scene, 81.13, 2.15, 60.4, 0.12 - PI / 2, 0.9, 0.5, ['719'], { bg: '#d8d0bc', fg: '#1d1a16' });
  for (const [x, z, a, n, h] of [[72, 66.5, 0, 3, 1.35], [90, 68.4, 0, 3, 1.35], [56.6, 58, PI / 2, 3, 1.35], [95.6, 63, PI / 2, 2, 1.35], [75, 81.6, PI / 2, 3, 1.35]]) T.hesco(x, z, a, n, h);
  for (const [x, z, a] of [[67.4, 51.6, 0.1], [77, 51.4, -0.15], [80.6, 70.4, 0.4]]) T.sandbags(x, z, a, 5, 5);
  for (const [x, z] of [[84.6, 71], [85.3, 71.6], [84.5, 72.2], [70.4, 72.4], [71.1, 72.9], [54.2, 50], [54.9, 50.6], [97.6, 72], [97.8, 73], [78.6, 85.6], [79.4, 86], [80.1, 85.4], [65.6, 67.6]]) T.barrel(x, z); for (const [x, z, s] of [[94.6, 57.6, 1], [93.4, 57.5, 0.8], [87.4, 57.6, 0.9], [69.6, 57.8, 0.9], [76.8, 74, 1], [77.9, 74.3, 0.8], [61.8, 65.4, 1]]) T.crate(x, z, s);
  T.barrel(89, 71.2, 0x6d6a4a, undefined, true); for (const [n, x, z, y] of [['jerrycan', 70.9, 57.9, 0.4], ['jerrycan', 71.3, 58.1, 1.4], ['ammo', 76.1, 73.5, 0.3], ['handtruck', 85.9, 70.6, 2.2], ['gas', 83.9, 71.4, 0], ['gas', 83.6, 71.8, 0], ['trash', 98.8, 80, 1], ['fusebox', 99.7, 70, -PI / 2], ['spade', 53, 55, 0.2], ['crate_mil', 63.4, 65.2, 0.4], ['crate_mil', 63.1, 66.1, 0.2], ['cement', 60.2, 57.2, 0.1], ['cement', 60.3, 57.2, 0.4]]) item(n, x, z, y);
  // watchtower
  const t = frame(55.4, 49.6, 0); for (const a of [-1, 1]) for (const b of [-1, 1]) t.put(WOOD, cyl(0.1, 0.09, 6.4, 7), a, 0, b, { color: 0x6b4a2c }); t.put(WOOD, block(2.6, 0.14, 2.6), 0, 3.8, 0, { color: 0x6b4a2c }); for (const [a, b, c, d] of [[0, 1.2, 2.6, 0.06], [0, -1.2, 2.6, 0.06], [1.2, 0, 0.06, 2.6], [-1.2, 0, 0.06, 2.6]]) t.put(IRON, box(c, 0.95, d), a, 3.9, b, { color: 0x7a6a52 }); t.put(IRON, box(3, 0.07, 3), 0, 6.4, 0, { rx: 0.08, color: 0x7a6a52 }); t.solid(0, 0, 2.1, 2.1, 0, 4);
  // the office: a real room, door on its west side
  const oy = heightAt(90, 78), wl = (x, z, a, b, h = 3.1, y0 = -0.4) => { put(MUD, adobe(a, h + (y0 < 0 ? 0.4 : 0), b, { lean: 0, lump: 0.02, wear: 0, seed: x }), x, oy + y0, z, { color: 0xc2a67e, low: 0.7 }); solid(x, z, a / 2, b / 2, oy + y0, h + (y0 < 0 ? 0.4 : 0)); };
  wl(90, 74, 10.3, 0.3); wl(90, 82, 10.3, 0.3); wl(95, 78, 0.3, 8); wl(85, 75.35, 0.3, 2.7); wl(85, 80.65, 0.3, 2.7); wl(85, 78, 0.3, 2.6, 0.75, 2.35);
  const roof = capture(() => { put(MUD, block(10.8, 0.3, 8.8), 0, 0, 0, { color: 0xb3946a }); for (let i = -4.5; i < 5; i += 0.9) put(WOOD, cyl(0.07, 0.07, 9.1, 7).translate(0, -4.55, 0).rotateX(PI / 2), i, -0.08, 0, { color: 0x5d4026 }); }); roof.position.set(90, oy + 3.1, 78); scene.add(roof); solid(90, 78, 5.4, 4.4, oy + 3.1, 0.4, 0, {}); movable.roof = roof;
  put(CLOTH, box(3.4, 0.02, 2.4), 90, oy + 0.03, 78, { color: 0x7c2a26 }); put(CLOTH, box(2.9, 0.022, 1.9), 90, oy + 0.032, 78, { color: 0x2b3a58 }); put(CLOTH, box(2.2, 0.024, 1.2), 90, oy + 0.034, 78, { color: 0xa8492f });
  item('desk', 92.2, 78, PI / 2, { y: oy, s: [1.05, 1.04, 1] }); item('laptop', 92.3, 77.3, -PI / 2, { y: oy + 0.82, s: 0.75 }); item('tea', 92.1, 78.95, 0.5, { y: oy + 0.82, s: 0.55 }); item('tv', 86.2, 74.6, 0.5, { y: oy + 0.8 }); item('table_small', 86.2, 74.6, 0, { y: oy, s: [1, 1.5, 1] }); item('chair', 87.2, 81, 2.6, { y: oy }); item('shelves', 88.4, 74.4, 0, { y: oy, s: 1.3 }); item('box', 87.6, 74.6, 0.3, { y: oy }); item('oil_lamp', 86.6, 74.7, 0, { y: oy + 0.8, s: 0.8 }); solid(92.2, 78, 0.5, 1.1, oy, 0.82);
  put(IRON, block(0.5, 1.5, 0.6), 94.5, oy, 75, { color: 0x5b6a58 }); put(IRON, block(0.5, 1.5, 0.6), 94.5, oy, 75.7, { color: 0x5b6a58 }); solid(94.5, 75.35, 0.3, 0.7, oy, 1.5); for (let i = 0; i < 9; i++) put(CLOTH, box(0.24, 0.04 + R() * 0.1, 0.32), 91.9 + R() * 0.6, oy + 0.82, 77.2 + R() * 1.7, { ry: R(), color: 0xe4dac0 });
  put(IRON, cyl(0.06, 0.06, 3.1, 8), 94.6, oy, 81.2, { color: 0x6b5c48 }); P.mirwais = { x: 94.0, z: 80.9 }; P.ledger = { x: 92.2, z: 78.5 }; P.qasem = { x: 93.4, z: 77.6 }; P.duel = { x: 88.6, z: 78 }; P.officeDoor = { x: 84, z: 78 }; P.oy = oy;
  const led = capture(() => { put(CLOTH, block(0.3, 0.12, 0.42), 0, 0, 0, { color: 0x1f5a3a }); put(CLOTH, box(0.27, 0.09, 0.4), 0.02, 0.015, 0, { color: 0xe8dec6 }); }); led.position.set(92.05, oy + 0.82, 78.5); led.rotation.y = 0.3; scene.add(led); movable.ledger = led;
  bulb(90, oy + 2.75, 78, 0xffb45c, 18, 12); bulb(72, 3.4, 47, 0xffd9a0, 30, 19); bulb(80, 4.6, 66, 0xffe2b4, 46, 26); put(STEEL, cyl(0.06, 0.05, 4.6, 7), 80, heightAt(80, 66), 66.1, { color: 0x4a443a });
}
function border(scene) {
  for (let z = Z0 - 30; z < Z1 + 30; z += 1.55) {
    const gap = Math.abs(z - BREACH_Z); if (gap < 2.6) continue; const x = WALL_X + (R() - 0.5) * 0.06, y = heightAt(x, z), tilt = gap < 4.4 ? (z < BREACH_Z ? 0.12 : -0.16) : 0;
    put(CONC, block(0.32, 3.9, 1.5, 0.05), x, y - 0.3, z, { color: pick([0xb3aa98, 0xa89f8d, 0xbab19d]), low: 0.62, lowH: 1.4, rx: tilt }); put(CONC, block(1.2, 0.5, 1.5, 0.06), x, y - 0.25, z, { color: 0xa39a88 }); solid(x, z, 0.22, 0.79, y - 0.4, 4);
    if (R() < 0.8) put(STEEL, new THREE.TorusGeometry(0.3, 0.012, 4, 12), x, y + 3.8, z, { ry: R() * 3, color: 0x6e675a });
  }
  for (let i = 0; i < 12; i++) put(CONC, adobe(0.4 + R() * 0.8, 0.25 + R() * 0.3, 0.5 + R() * 0.6, { lump: 0.09 }), WALL_X + (R() - 0.5) * 4.6, heightAt(WALL_X, 14) - 0.12, BREACH_Z + (R() < 0.5 ? -1 : 1) * (2 + R()), { ry: R() * 6, rz: (R() - 0.5) * 0.6, color: 0xa89f8d });
  T.sign(scene, WALL_X + 0.7, 2.2, BREACH_Z - 4.8, PI / 2, 1.9, 1.0, ['خطر مرگ', 'BORDER · IRAN'], { bg: '#a4311f' });
  // Kamrani's fort: a ruined caravanserai
  const c = 0xc2a176, W = (a, b, d, e, h) => T.wall(a, b, d, e, h, 0.7, c); W(-108, 0, -108, 6, 3.4); W(-108, 13, -108, 20, 2.8); W(-108, -1, -133, -1, 3.8); W(-133, -1, -133, 20, 3.3); W(-133, 20, -120, 20, 2.4); W(-114, 20, -108, 20, 1.5);
  for (const [x, z, h] of [[-108, -1, 5.4], [-133, -1, 6.4], [-133, 20, 4], [-108, 20, 3.2]]) { const f = frame(x, z, 0); f.put(MUD, adobe(3.4, h + 0.5, 3.4, { lean: 0.16, wear: 0.5, lump: 0.08, seed: x + z }), 0, -0.5, 0, { color: c, low: 0.62, lowH: 1.3 }); f.solid(0, 0, 3.3, 3.3, 0, h); }
  for (let i = 0; i < 5; i++) { const x = -112.5 - i * 4.2, f = frame(x, 1.4, 0), s = new THREE.Shape(); s.moveTo(-2.1, 0); s.lineTo(-2.1, 3.5); s.lineTo(2.1, 3.5); s.lineTo(2.1, 0); s.lineTo(1.4, 0); s.lineTo(1.4, 1.7); s.quadraticCurveTo(1.35, 2.5, 0, 3.0); s.quadraticCurveTo(-1.35, 2.5, -1.4, 1.7); s.lineTo(-1.4, 0); f.put(MUD, new THREE.ExtrudeGeometry(s, { depth: 0.5, bevelEnabled: false, curveSegments: 10 }), 0, -0.1, 2, { color: c, low: 0.8 }); f.solid(-1.75, 2.25, 0.7, 0.5, 0, 3.4); f.solid(1.75, 2.25, 0.7, 0.5, 0, 3.4); }
  T.pickup(-127, 12, 0.7, { color: 0x4d5a3c }); T.crate(-117.6, 13.2, 0.9); T.crate(-118.8, 13.5, 0.7); T.barrel(-112, 17.4); T.barrel(-112.8, 17.7);
  { const f = frame(-119.4, 9.6, 0); for (let i = 0; i < 9; i++) f.put(ROCK, adobe(0.24, 0.2, 0.2, { lump: 0.05 }), Math.cos(i * 0.7) * 0.5, 0, Math.sin(i * 0.7) * 0.5, { ry: i, color: 0x8a7258 }); for (let i = 0; i < 4; i++) f.put(WOOD, cyl(0.05, 0.04, 0.75, 6), Math.cos(i * 1.6) * 0.3, 0.02, Math.sin(i * 1.6) * 0.3, { ry: -i * 1.6, rz: 0.9, color: 0x2a1c12 }); lamps.push([-119.4, heightAt(-119.4, 9.6) + 0.8, 9.6, 0xff8a3c, 26, 16]); P.fire = { x: -119.4, z: 9.6 }; }
  P.kamrani = { x: -121, z: 8.4 };
}
function wilds(scene) {
  const free = (x, z, r) => { const p = { x, y: heightAt(x, z), z }; pushOut(p, r); return Math.hypot(p.x - x, p.z - z) < 0.02 && maskAt(x, z, 0) < 0.15; }, inPlace = (x, z) => (Math.abs(x) < 50 && Math.abs(z) < 33) || (x > 50 && x < 102 && z > 44 && z < 90) || (x < -106 && x > -135 && z > -3 && z < 22) || (Math.abs(x + 8) < 15 && Math.abs(z + 54) < 12) || (x > -2 && x < 40 && z > 54 && z < 90);
  for (let i = 0; i < 230; i++) { const x = X0 - 30 + R() * (X1 - X0 + 60), z = Z0 - 30 + R() * (Z1 - Z0 + 60), s = 0.25 + R() ** 3 * 2.2; if (inPlace(x, z) || !free(x, z, s + 1) || Math.hypot(x - 92, z + 76) < 18 || Math.hypot(x - 47, z + 36) < 10) continue; T.rockAt(x, z, s); if (s > 0.9) for (let k = 0; k < 4; k++) T.rockAt(x + (R() - 0.5) * s * 4, z + (R() - 0.5) * s * 4, 0.14 + R() * 0.3, false); }
  for (const [x, z, s] of [[104, -66, 1.7], [82, -82, 1.5], [76, -73, 1.2], [58, -30, 1.6], [36, -42, 1.7], [30, -36, 1.3], [104, 56, 1.4], [106, 64, 1.1], [62, 38, 1.2]]) T.rockAt(x, z, s, true);
  for (const [x, z] of [[-70, -4], [-66, 26], [-74, 34], [60, 26], [40, 34], [-55, -30], [112, 76]]) T.palm(x, z, 5 + R() * 2);
  // Red-painted stones mark the mined ground all around the district.
  const n = Math.floor((X1 - X0) * 2 / 9); for (let i = 0; i < n; i++) for (const z of [Z0 + 5, Z1 - 5]) { const x = X0 + 5 + ((i * 9) % (X1 - X0 - 10)); put(ROCK, adobe(0.4, 0.3, 0.35, { lump: 0.08 }), x, heightAt(x, z) - 0.05, z, { ry: i, color: 0xb03424 }); } for (let z = Z0 + 5; z < Z1; z += 9) for (const x of [X0 + 5, X1 - 5]) put(ROCK, adobe(0.4, 0.3, 0.35, { lump: 0.08 }), x, heightAt(x, z) - 0.05, z, { ry: z, color: 0xb03424 });
  // dry scrub
  const list = []; for (let i = 0; i < 3600; i++) { const x = X0 - 15 + R() * (X1 - X0 + 30), z = Z0 - 15 + R() * (Z1 - Z0 + 30); if (R() < maskAt(x, z, 2) * 0.93 || !free(x, z, 0.25)) continue; list.push([x, z]); }
  for (const [x, z] of list) { const q = R(), n = q < 0.34 ? 'tuft_a' : q < 0.58 ? 'tuft_b' : q < 0.72 ? 'scrub_c' : q < 0.85 ? 'scrub_b' : q < 0.93 ? 'scrub_a' : pick(['bush_a', 'bush_b', 'bush_c']), k = n[0] === 't' ? 1.1 + R() * 1.1 : n[0] === 's' ? 0.9 + R() * 0.9 : 0.45 + R() * 0.45; if (n === 'tuft_a' || n === 'tuft_b') for (let i = 0; i < 3; i++) { const a = R() * 6, r = 0.1 + R() * 0.35; item(n, x + Math.cos(a) * r, z + Math.sin(a) * r, R() * 6, { s: k * (0.7 + R() * 0.5) }); } else item(n, x, z, R() * 6, { s: k }); if (R() < 0.05) item(pick(['twig_a', 'twig_b']), x + 0.6, z, R() * 6); }
}
export function buildPlaces(scene) { convoy(scene); checkpoint(scene); town(scene); depot(scene); border(scene); wilds(scene); buildPlaces2(scene); flush(scene); }
