// Feet that stay where they are put. A planted foot is held on its spot in the world while the body moves over it;
// when someone turns or stops on the spot, the feet take small steps to catch up instead of swivelling on the ground.
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export class Feet {
  constructor() { this.f = { L: null, R: null }; this.x = this.z = 0; }
  reset() { this.f.L = this.f.R = null; }
  /** ft: wanted foot position in body space (changed in place). Returns how far to turn the foot. */
  hold(s, ft, low, root, yaw, dt, moving) {
    const c = Math.cos(yaw), n = Math.sin(yaw), wx = root.x + ft.x * c + ft.z * n, wz = root.z - ft.x * n + ft.z * c; let f = this.f[s]; const other = this.f[s === 'L' ? 'R' : 'L'];
    if (!f || dt <= 0 || Math.hypot(root.x - f.rx, root.z - f.rz) > 0.6) { this.f[s] = { wx, wz, yaw, rx: root.x, rz: root.z, ex: 0, ez: 0, ey: 0, step: -1 }; return 0; }
    const dx = wx - f.wx, dz = wz - f.wz, dy = wrap(yaw - f.yaw); f.wx = wx; f.wz = wz; f.yaw = yaw; f.rx = root.x; f.rz = root.z; let lift = 0;
    if (f.step >= 0) { f.step += dt / 0.2; const k = Math.exp(-17 * dt); f.ex *= k; f.ez *= k; f.ey *= k; lift = Math.sin(Math.min(1, f.step) * Math.PI) * 0.05; if (f.step >= 1) f.step = -1; }
    else if (moving ? low && Math.hypot(dx, dz) < 2.2 * dt : true) { f.ex -= dx; f.ez -= dz; f.ey -= dy; const e = Math.hypot(f.ex, f.ez), max = moving ? 0.13 : 0.34; if (e > max) { f.ex *= max / e; f.ez *= max / e; } f.ey = clamp(f.ey, -0.75, 0.75); if (!moving && (e > 0.09 || Math.abs(f.ey) > 0.5) && !(other?.step >= 0)) f.step = 0; }
    else { const k = Math.exp(-16 * dt); f.ex *= k; f.ez *= k; f.ey *= k; }
    ft.x += f.ex * c - f.ez * n; ft.z += f.ex * n + f.ez * c; ft.y += lift; return f.ey;
  }
}
