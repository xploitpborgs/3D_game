// Vehicles, houses, stalls and clutter.
import * as THREE from 'three';
import { put, frame, box, block, cyl, profile, adobe, capture, R, pick } from './kit.js';
import { worldMat, plain } from './materials.js';
import { heightAt } from './terrain.js';
import { vehicle } from './props.js';

export const MUD = worldMat('mud', { scale: 0.45, bump: 1.1, grime: 0.62 }), PAINT = worldMat('mud', { scale: 0.8, bump: 0.18, grime: 0.5, roughness: 0.55, amount: 0.35 });
export const WOOD = worldMat('iron', { scale: 0.9, bump: 0.5, grime: 0.7, roughness: 0.85, amount: 0.8 }), IRON = worldMat('iron', { scale: 0.55, bump: 0.9, grime: 0.6, roughness: 0.6, metalness: 0.35 });
export const ROCK = worldMat('rock', { scale: 0.3, bump: 1.3, grime: 0.4 }), CLOTH = worldMat('mud', { scale: 1.4, bump: 0.25, grime: 0.35, amount: 0.3, double: true });
export const CONC = worldMat('gravel', { scale: 0.5, bump: 0.35, grime: 0.55, amount: 0.45 }), BURNT = worldMat('iron', { scale: 0.7, bump: 1.2, grime: 0.9, roughness: 0.98, amount: 0.9 });
export const GLASS = plain({ roughness: 0.12, metalness: 0.6 }), RUBBER = plain({ roughness: 0.95 }), STEEL = plain({ roughness: 0.45, metalness: 0.7 }), LAMP = new THREE.MeshStandardMaterial({ color: 0x3a342a, emissive: 0xffc878, emissiveIntensity: 0 });
const DARK = 0x14110e; // window and doorway black

/** Goods lorry or tanker. kind: 'cargo' | 'tank' */
export function truck(x, z, yaw, { kind = 'cargo', color = 0x3d6f86, burnt = false } = {}) { const f = frame(x, z, yaw); vehicle(kind === 'tank' ? 'tanker' : 'lorry', x, z, yaw, { color, burnt, lamp: LAMP, wheelbase: 2.9, track: 1 }); f.solid(0, -1.5, 2.45, 5.5, 0, kind === 'tank' ? 3.2 : burnt ? 2.6 : 2.9); f.solid(0, 2.05, 2.35, 1.6, 0, 2.95); f.solid(0, 3.5, 2.3, 1.5, 0, 1.95); return f; }
export function pickup(x, z, yaw, { color = 0xc7c0b0, gun = false } = {}) {
  const f = frame(x, z, yaw); vehicle('pickup', x, z, yaw, { color, lamp: LAMP });
  if (gun) { f.put(STEEL, cyl(0.05, 0.07, 1.25), 0, 0.72, -1.75, { color: 0x24211e }); f.put(STEEL, block(0.5, 0.03, 0.5), 0, 0.72, -1.75, { color: 0x24211e }); f.put(STEEL, box(0.14, 0.2, 0.75), 0, 1.98, -1.65, { color: 0x24211e }); f.put(STEEL, cyl(0.03, 0.022, 1.15, 10), 0, 2.09, -1.32, { rx: Math.PI / 2, color: 0x1b1917 }); f.put(STEEL, cyl(0.04, 0.04, 0.14, 10), 0, 2.09, -0.2, { rx: Math.PI / 2, color: 0x1b1917 }); f.put(STEEL, box(0.2, 0.2, 0.26), 0.2, 1.93, -1.6, { color: 0x3f4430 }); for (const s of [-1, 1]) f.put(STEEL, box(0.025, 0.16, 0.025), s * 0.07, 2.0, -2.08, { color: 0x1b1917 }); f.put(STEEL, box(0.62, 0.4, 0.02), 0, 1.95, -1.28, { color: 0x4a4b38 }); }
  f.solid(0, 0, 1.8, 5.3, 0, 1.15); f.solid(0, 0.02, 1.65, 2.0, 0, 1.8); return f;
}
export function suv(x, z, yaw, color = 0xe8e6df) { const f = frame(x, z, yaw); vehicle('suv', x, z, yaw, { color, lamp: LAMP }); f.solid(0, 0, 1.95, 5.0, 0, 1.25); f.solid(0, -0.65, 1.8, 3.5, 0, 1.95); return f; }
/** US armoured truck. */
export function mrap(x, z, yaw, burnt = false) { const f = frame(x, z, yaw); vehicle('mrap', x, z, yaw, { color: 0xb39c72, burnt, lamp: LAMP, wheelbase: 2.1, track: 1 }); f.solid(0, 0, 2.5, 6.5, 0, 2.0); f.solid(0, -0.8, 2.3, 4.6, 0, 2.8); return f; }
const CLAY = [0xb9946a, 0xad8a62, 0xc4a27a, 0xa98660, 0xbfa07c, 0xcbb08c];
/** A flat-roofed or domed mud-brick house. Door faces local +z. */
export function house(x, z, yaw, w, d, h, { dome = false, color = pick(CLAY), door = 0x3f6d78, doorX = 0, windows = true, seed = R() * 99, second = false, steps = false } = {}) {
  const f = frame(x, z, yaw); f.put(MUD, adobe(w, h + 0.4, d, { seed }), 0, -0.4, 0, { color, low: 0.62, lowH: 1.1 });
  if (dome) { const r = Math.min(w, d) * 0.46, n = Math.max(1, Math.round(w / d)); for (let i = 0; i < n; i++) { const g = new THREE.SphereGeometry(r * 0.96, 20, 9, 0, Math.PI * 2, 0, Math.PI / 2); g.scale(1, 0.72, 1); f.put(MUD, g, (i - (n - 1) / 2) * (w / n), h - 0.15, 0, { color }); f.put(MUD, cyl(0.2, 0.17, 0.3, 8), (i - (n - 1) / 2) * (w / n), h - 0.2 + r * 0.69, 0, { color: 0x6a5138 }); } }
  else {
    for (const [a, b, lw, ld] of [[0, d / 2 - 0.12, w, 0.24], [0, -d / 2 + 0.12, w, 0.24], [w / 2 - 0.12, 0, 0.24, d], [-w / 2 + 0.12, 0, 0.24, d]]) f.put(MUD, adobe(lw, 0.42, ld, { seed: seed + a, lean: 0, wear: 0.14 }), a * 0.985, h - 0.04, b * 0.985, { color });
    for (let i = -w / 2 + 0.7; i < w / 2 - 0.4; i += 0.95) f.put(WOOD, new THREE.CylinderGeometry(0.065, 0.07, 0.5, 7).rotateX(Math.PI / 2), i, h - 0.32, d / 2 + 0.1, { color: 0x6b4a2c });
    if (R() < 0.5) { f.put(IRON, new THREE.SphereGeometry(0.42, 12, 5, 0, 6.3, 0, 0.9).rotateX(1.9), w * 0.3, h + 0.75, -d * 0.2, { color: 0xa39c90 }); f.put(STEEL, cyl(0.03, 0.03, 0.7, 6), w * 0.3, h, -d * 0.2, { color: 0x554f47 }); }
    if (R() < 0.4) f.put(PAINT, cyl(0.45, 0.45, 0.85, 14), -w * 0.28, h, -d * 0.18, { color: 0x3e6c8c });
  }
  if (second) { f.put(MUD, adobe(w * 0.55, 2.6, d * 0.7, { seed: seed + 5 }), -w * 0.18, h - 0.05, -d * 0.1, { color }); f.put(WOOD, box(0.7, 0.8, 0.08), -w * 0.18, h + 1.0, -d * 0.1 + d * 0.35, { color: 0x2b211a }); f.solid(-w * 0.18, -d * 0.1, w * 0.55, d * 0.7, h, 2.6); }
  // door: deep frame, planks, iron studs
  f.put(MUD, block(1.5, 2.35, 0.2, 0.05), doorX, -0.03, d / 2 + 0.02, { color: new THREE.Color(color).multiplyScalar(0.85) }); f.put(WOOD, box(1.08, 2.05, 0.08), doorX, 0, d / 2 + 0.1, { color: door, low: 0.7 });
  for (let i = -2; i <= 2; i++) f.put(WOOD, box(0.02, 2.0, 0.02), doorX + i * 0.21, 0.02, d / 2 + 0.145, { color: 0x1d1712 }); f.put(STEEL, new THREE.TorusGeometry(0.05, 0.012, 5, 10), doorX + 0.12, 1.05, d / 2 + 0.16, { color: 0x3a342c }); f.put(MUD, block(1.6, 0.14, 0.6, 0.04), doorX, -0.02, d / 2 + 0.3, { color: 0x9c8460 });
  if (windows) {
    const win = (lx, lz, ry) => { f.put(WOOD, block(0.95, 1.0, 0.14), lx, 1.15, lz, { ry, color: door }); f.put(GLASS, box(0.74, 0.8, 0.16), lx, 1.25, lz, { ry, color: 0x17191b }); const s = Math.sin(ry), c = Math.cos(ry); for (const k of [-0.2, 0, 0.2]) f.put(STEEL, box(0.025, 0.8, 0.025), lx + k * c + 0.09 * s, 1.25, lz - k * s + 0.09 * c, { ry, color: 0x2a2520 }); f.put(MUD, block(1.15, 0.1, 0.24, 0.03), lx, 1.06, lz, { ry, color }); };
    for (let i = -w / 2 + 1.2; i < w / 2 - 0.8; i += 2.1) if (Math.abs(i - doorX) > 1.35) win(i, d / 2 + 0.02, 0);
    if (d > 4) { win(w / 2 + 0.02, R() - 0.5, Math.PI / 2); win(-w / 2 - 0.02, R() - 0.5, -Math.PI / 2); }
  }
  f.solid(0, 0, w, d, -0.5, h + 0.7 + (dome ? 1 : 0)); return f;
}
/** Mud wall from a to b. */
export function wall(ax, az, bx, bz, h = 2.2, t = 0.38, color = pick(CLAY), mat = MUD) {
  const L = Math.hypot(bx - ax, bz - az), yaw = Math.atan2(-(bz - az), bx - ax), n = Math.max(1, Math.round(L / 7));
  for (let i = 0; i < n; i++) { const q = (i + 0.5) / n, f = frame(ax + (bx - ax) * q, az + (bz - az) * q, yaw); f.put(mat, adobe(L / n + 0.06, h + 0.5, t, { seed: ax + i * 3, wear: 0.16 }), 0, -0.5, 0, { color, low: 0.62, lowH: 1 }); f.solid(0, 0, L / n + 0.06, t, -0.6, h + 0.55); }
}
const FABRIC = [0xa33a2a, 0x2f7a6c, 0xd19a3a, 0x3a5f8c, 0xc9b48c, 0x7d3a55];
export function awning(f, x, z, w, d, h, color = pick(FABRIC)) {
  const g = new THREE.PlaneGeometry(w, d, 10, 8).rotateX(-Math.PI / 2), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const u = p.getX(i) / w * 2, v = p.getZ(i) / d * 2; p.setY(i, -0.3 * (1 - u * u) * (1 - v * v) - v * 0.22 + 0.03 * Math.sin(u * 9 + v * 5)); } g.computeVertexNormals();
  const c = new Float32Array(p.count * 3), a = new THREE.Color(color), b = new THREE.Color(0xe2d5b8); for (let i = 0; i < p.count; i++) (Math.floor((p.getX(i) / w + 0.5) * 9.99) % 2 ? a : b).toArray(c, i * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  f.put(CLOTH, g, x, h, z); for (const s of [-1, 1]) { f.put(WOOD, cyl(0.045, 0.035, h - 0.2, 7), x + s * w / 2, 0, z + d / 2, { color: 0x6b4a2c }); f.solid(x + s * w / 2, z + d / 2, 0.1, 0.1, 0, h, { see: true }); }
}
export function crate(x, z, s = 0.8, yaw = R() * 3, y = heightAt(x, z), color = 0x9b7448) {
  const f = frame(x, z, yaw, y); f.put(WOOD, block(s, s * 0.8, s), 0, 0, 0, { color, low: 0.7 }); for (const k of [-1, 1]) { f.put(WOOD, box(s * 1.04, 0.07, 0.05), 0, s * 0.62, k * s * 0.5, { color: 0x6f5030 }); f.put(WOOD, box(s * 1.04, 0.07, 0.05), 0, s * 0.1, k * s * 0.5, { color: 0x6f5030 }); } f.solid(0, 0, s, s, 0, s * 0.8);
}
export function barrel(x, z, color = pick([0x3f6b7d, 0x8a3b28, 0x6d6a4a]), y = heightAt(x, z), lying = false) {
  const f = frame(x, z, R() * 6, y); if (lying) { f.put(IRON, cyl(0.29, 0.29, 0.88, 16).translate(0, -0.44, 0).rotateX(Math.PI / 2), 0, 0.28, 0, { color }); f.solid(0, 0, 0.6, 0.9, 0, 0.55); return; }
  f.put(IRON, cyl(0.29, 0.29, 0.88, 16), 0, 0, 0, { color, low: 0.65 }); for (const k of [0.29, 0.58]) f.put(IRON, new THREE.TorusGeometry(0.295, 0.018, 5, 18).rotateX(Math.PI / 2), 0, k, 0, { color }); f.solid(0, 0, 0.54, 0.54, 0, 0.9);
}
export function sandbags(x, z, yaw, n = 5, rows = 4) {
  const f = frame(x, z, yaw), g = new THREE.CapsuleGeometry(0.15, 0.32, 3, 8).rotateZ(Math.PI / 2).scale(1, 0.72, 1.05);
  for (let j = 0; j < rows; j++) for (let i = 0; i < n - (j % 2); i++) f.put(CLOTH, g, (i - (n - 1) / 2 + (j % 2) * 0.5) * 0.56, 0.1 + j * 0.2, (R() - 0.5) * 0.04, { ry: (R() - 0.5) * 0.15, color: pick([0xa8916a, 0x9d875f, 0xb39c74]) }); f.solid(0, 0, n * 0.56, 0.42, 0, rows * 0.2);
}
export function hesco(x, z, yaw, n = 3, h = 1.4) {
  const f = frame(x, z, yaw); for (let i = 0; i < n; i++) { const lx = (i - (n - 1) / 2) * 1.12; f.put(MUD, adobe(1.08, h, 1.08, { lump: 0.07, wear: 0.05, seed: x + i }), lx, 0, 0, { color: 0xa79470, low: 0.7 }); for (let k = 0; k <= 4; k++) for (const s of [-1, 1]) { f.put(STEEL, box(0.018, h, 0.018), lx - 0.55 + k * 0.275, 0, s * 0.57, { color: 0x6e675a }); f.put(STEEL, box(1.1, 0.018, 0.018), lx, k * h / 4, s * 0.57, { color: 0x6e675a }); } f.put(ROCK, adobe(0.95, 0.12, 0.95, { lump: 0.1 }), lx, h - 0.06, 0, { color: 0xb8a27c }); }
  f.solid(0, 0, n * 1.12, 1.12, 0, h);
}
const rockGeo = [0, 1, 2, 3].map((k) => { const g = new THREE.IcosahedronGeometry(1, 3), p = g.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = Math.sin(v.x * 3.1 + k * 2) * Math.cos(v.z * 2.7 + k) * 0.16 + Math.sin(v.y * 5 + v.x * 4 + k * 3) * 0.07; let r = 0.88 + n; for (const [a, b, c] of [[0.6, 0.5, 0.62], [-0.7, 0.3, 0.64], [0.1, 0.8, -0.59], [-0.3, 0.75, 0.59]]) { const d = v.x * a + v.y * b + v.z * c; if (d * r > 0.66) r = 0.66 / d; } p.setXYZ(i, v.x * r, v.y * r * 0.72, v.z * r); } g.computeVertexNormals(); return g; });
export function rockAt(x, z, s, hard = s > 0.55) { const f = frame(x, z, R() * 6); f.put(ROCK, rockGeo[Math.floor(R() * 4)].clone().scale(s * (0.8 + R() * 0.5), s * (0.8 + R() * 0.4), s), 0, s * 0.18, 0, { color: pick([0xb89c78, 0xa88c6c, 0xc4aa88]) }); if (hard) f.solid(0, 0, s * 1.5, s * 1.5, -0.3, s * 0.78 + 0.3); }

export function palm(x, z, h = 6) {
  const f = frame(x, z, R() * 6), lean = 0.08; for (let i = 0; i < 9; i++) f.put(WOOD, cyl(0.19 - i * 0.006, 0.15 - i * 0.004, h / 9 + 0.05, 9), Math.sin(i / 9 * 1.5) * lean * h, i * h / 9, 0, { color: i % 2 ? 0x7c6143 : 0x8f7150 });
  const tx = Math.sin(1.5) * lean * h; for (let k = 0; k < 20; k++) { const a = k * 2.4, dr = 0.2 + (k / 20) * 1.15, g = new THREE.PlaneGeometry(0.62, 2.7, 6, 9).rotateX(-Math.PI / 2).translate(0, 0, 1.35), p = g.attributes.position; const n = p.count; for (let i = 0; i < n; i++) { const q = p.getZ(i) / 2.7, u = p.getX(i); p.setXYZ(i, u * Math.sin(Math.min(1, q * 1.15 + 0.12) * Math.PI) * 1.05, -q * q * dr * 1.9 + q * 1.0 * (1.1 - dr * 0.8) - Math.abs(u) * 0.75, p.getZ(i) * (1 - q * dr * 0.2)); } g.computeVertexNormals(); f.put(LEAF, g, tx, h, 0, { ry: a, color: k > 14 ? 0x8a7a45 : pick([0x5d6b34, 0x6a7538, 0x556230]) }); }
  f.solid(0, 0, 0.36, 0.36, 0, h);
}
export const LEAF = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide });
export function pole(x, z, h = 6.5, yaw = 0) { const f = frame(x, z, yaw); f.put(WOOD, cyl(0.11, 0.08, h, 8), 0, 0, 0, { color: 0x6f5438 }); f.put(WOOD, box(1.5, 0.09, 0.09), 0, h - 0.7, 0, { color: 0x5d452d }); for (const s of [-0.65, 0, 0.65]) f.put(PAINT, cyl(0.04, 0.03, 0.14, 7), s, h - 0.6, 0, { color: 0xd8d2c4 }); f.solid(0, 0, 0.24, 0.24, 0, h); return [-0.65, 0, 0.65].map((s) => { const q = f.at(s, 0); return new THREE.Vector3(q.x, f.y + h - 0.46, q.z); }); }
export function wires(a, b) { a.forEach((p, i) => { const q = b[i], m = p.clone().lerp(q, 0.5); m.y -= p.distanceTo(q) * 0.045; const g = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(p, m, q), 14, 0.012, 3); put(RUBBER, g, 0, 0, 0, { color: 0x14110f }); }); }
/** Painted sign: canvas text on a board. */
export function sign(scene, x, y, z, yaw, w, h, lines, { bg = '#3f6d5c', fg = '#f1ead6' } = {}) {
  const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * h / w); const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); g.strokeStyle = fg; g.lineWidth = 6; g.strokeRect(12, 12, c.width - 24, c.height - 24);
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; lines.forEach((t, i) => { const s = c.height / (lines.length + 0.7) * 0.72; g.font = `700 ${s}px "Segoe UI",Tahoma,"Noto Naskh Arabic",Arial,sans-serif`; g.fillText(t, c.width / 2, c.height * (i + 0.85) / (lines.length + 0.7), c.width - 50); });
  g.globalAlpha = 0.25; g.fillStyle = '#5c452c'; for (let i = 0; i < 200; i++) g.fillRect(Math.random() * 512, Math.random() * c.height, Math.random() * 5, Math.random() * 14);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const b = new THREE.MeshStandardMaterial({ color: 0x4a4034, roughness: 0.9 }), m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.05), [b, b, b, b, new THREE.MeshStandardMaterial({ map: t, roughness: 0.75 }), b]); m.position.set(x, y, z); m.rotation.y = yaw; m.castShadow = m.receiveShadow = true; scene.add(m); return m;
}
export { capture, frame, box, block, cyl, put };
