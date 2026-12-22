// Every pose is a flat list of numbers, so any two can be blended. Hands and feet are targets; IK does the joints.
import { smooth, lerp, clamp } from '../util.js';

const KEYS = [
  'hipX', 'hipY', 'hipZ', 'hipRX', 'hipRY', 'hipRZ', 'spRX', 'spRY', 'spRZ', 'chRX', 'chRY', 'chRZ', 'hdRX', 'hdRY', 'hdRZ',
  'LhX', 'LhY', 'LhZ', 'LhRX', 'LhRY', 'LhRZ', 'LeX', 'LeY', 'LeZ', 'RhX', 'RhY', 'RhZ', 'RhRX', 'RhRY', 'RhRZ', 'ReX', 'ReY', 'ReZ',
  'LfX', 'LfY', 'LfZ', 'LfRX', 'LfRY', 'RfX', 'RfY', 'RfZ', 'RfRX', 'RfRY',
  'lift', 'flip', 'turn', 'ear', 'lid', 'lidTilt', 'gazeX', 'gazeY', 'tailX', 'tailY',
];
export const K = Object.fromEntries(KEYS.map((k, i) => [k, i]));
export const POSE_SIZE = KEYS.length;
const { sin, cos, PI, abs, max, min, floor } = Math, TAU = PI * 2;

/** Hands: metres from the shoulder in chest space (x = outward). Elbow: direction it points. Feet: model space. */
const hand = (p, s, x, y, z, rx = 0, ry = 0, rz = 0) => { p[K[s + 'hX']] = x; p[K[s + 'hY']] = y; p[K[s + 'hZ']] = z; p[K[s + 'hRX']] = rx; p[K[s + 'hRY']] = ry; p[K[s + 'hRZ']] = rz; };
const elbow = (p, s, x, y, z) => { p[K[s + 'eX']] = x; p[K[s + 'eY']] = y; p[K[s + 'eZ']] = z; };
const foot = (p, s, x, y, z, rx = 0, ry = 0.16) => { p[K[s + 'fX']] = x; p[K[s + 'fY']] = y; p[K[s + 'fZ']] = z; p[K[s + 'fRX']] = rx; p[K[s + 'fRY']] = ry; };
const set = (p, o) => { for (const k in o) p[K[k]] = o[k]; };

function rest(p, t) {
  p.fill(0);
  const b = sin(t * 1.9);
  hand(p, 'L', 0.075, -0.235 + b * 0.004, 0.045); hand(p, 'R', 0.075, -0.235 + b * 0.004, 0.045);
  elbow(p, 'L', 0.75, -0.1, -0.8); elbow(p, 'R', 0.75, -0.1, -0.8);
  foot(p, 'L', 0.082, 0.09, 0.0); foot(p, 'R', 0.082, 0.09, 0.0);
  set(p, { hipY: -0.012 + b * 0.003, chRX: -0.02 + b * 0.02, lid: 0.12, lidTilt: 0.16, tailX: sin(t * 1.3) * 0.2 });
}

export function idle(p, t) {
  rest(p, t);
  const look = sin(t * 0.43) + sin(t * 0.29 + 1), sway = sin(t * 0.7);
  set(p, { hipX: sway * 0.012, hipRZ: -sway * 0.035, chRZ: sway * 0.045, hdRY: look * 0.24, hdRX: sin(t * 0.37) * 0.07, gazeX: look * 0.3, ear: sin(t * 0.9) * 0.08 });
}

/** One gait covers walk to sprint. speed in m/s, ph in cycles. */
export const cadence = (v) => (v < 0.2 ? 1 : lerp(1.35, 3.1, smooth(0.4, 5, v)) + smooth(5, 9, v) * 1.0);
export function gait(p, t, v, ph, slope) {
  rest(p, t);
  const run = smooth(1.8, 4.2, v), dash = smooth(5.2, 8, v), duty = lerp(0.62, 0.34, run);
  const reach = min(0.235, (v * duty) / cadence(v) / 2);
  for (const [s, o] of [['L', 0], ['R', 0.5]]) {
    const u = (((ph + o) % 1) + 1) % 1; let y, z, rx;
    if (u < duty) { const k = u / duty; z = lerp(reach, -reach, k); y = 0.09 + smooth(0.6, 1, k) * 0.045 * (0.4 + run); rx = lerp(-0.25, 0, smooth(0, 0.2, k)) + smooth(0.6, 1, k) * (0.5 + run * 0.35); }
    else { const k = (u - duty) / (1 - duty), e = smooth(0, 1, k); z = lerp(-reach, reach, e) - sin(k * PI) * 0.05 * run; y = lerp(0.09 + 0.045 * (0.4 + run), 0.09, e) + sin(k * PI) * lerp(0.05, 0.17, run); rx = lerp(0.5 + run * 0.7, -0.25, smooth(0.1, 0.95, k)); }
    foot(p, s, lerp(0.07, 0.05, run), y, z + 0.01 + dash * 0.03, rx, 0.06);
  }
  const a = TAU * ph, sw = cos(a), bob = cos(a * 2 - (run ? 0.6 : 0));
  set(p, {
    hipY: -0.03 - run * 0.02 - bob * lerp(0.012, 0.026, run), hipX: sin(a) * 0.01 * (1 - run), hipRY: sw * lerp(0.1, 0.2, run), hipRZ: sin(a) * 0.05, hipRX: 0.05 + run * 0.13 + dash * 0.14,
    spRX: run * 0.08 + dash * 0.08, spRY: -sw * 0.12, chRY: -sw * lerp(0.12, 0.25, run), chRX: run * 0.05 + slope * 0.2, hdRX: -run * 0.16 - dash * 0.2, hdRY: sw * 0.08, lid: 0.12 + run * 0.08, lidTilt: 0.16 + run * 0.16, ear: -run * 0.35 - dash * 0.3, tailX: sw * 0.3, tailY: run * 0.3,
  });
  for (const [s, o] of [['L', -1], ['R', 1]]) {
    const q = sw * o; // arms oppose legs
    const wx = 0.06, wy = -0.235 + abs(q) * 0.02, wz = 0.03 + q * 0.12;
    const jx = 0.035 - max(q, 0) * 0.03, jy = -0.15 + max(q, 0) * 0.11, jz = 0.08 + q * 0.13;
    hand(p, s, lerp(lerp(wx, jx, run), 0.12, dash), lerp(lerp(wy, jy, run), -0.02 + q * 0.015, dash), lerp(lerp(wz, jz, run), -0.245, dash), 0, 0, -dash * 0.3);
    elbow(p, s, lerp(0.75, 0.5, run), lerp(-0.1, -0.35, run), -0.8);
  }
}

export function air(p, t, vy) {
  rest(p, t);
  const up = clamp(vy / 5, -1, 1);
  foot(p, 'L', 0.07, 0.17 + up * 0.03, 0.07, 0.35); foot(p, 'R', 0.075, 0.13, -0.08, 0.75);
  hand(p, 'L', 0.2, 0.05 - up * 0.1, 0.06, 0, 0, 0.4); hand(p, 'R', 0.2, 0.05 - up * 0.1, 0.02, 0, 0, 0.4);
  set(p, { hipRX: 0.08, chRX: -0.08, hdRX: -up * 0.2, lid: 0, ear: up * 0.4 });
}

// ---------------------------------------------------------------- the five selectable moves
function wiggle(p, t) {
  rest(p, t);
  const a = t * TAU * 1.55, s = sin(a), c = cos(a * 2);
  set(p, {
    hipX: s * 0.055, hipY: -0.075 + c * 0.012, hipRZ: -s * 0.2, hipRY: cos(a) * 0.4, spRZ: s * 0.2, spRY: -cos(a) * 0.28, chRZ: s * 0.14, chRY: -cos(a) * 0.3,
    hdRZ: -s * 0.16, hdRY: cos(a) * 0.12, hdRX: 0.04 + c * 0.04, lid: 0.3, lidTilt: -0.05, tailX: -sin(a - 0.7) * 0.95, ear: sin(a * 2) * 0.2,
  });
  foot(p, 'L', 0.1, 0.09, 0.01, 0, 0.35); foot(p, 'R', 0.1, 0.09, 0.01, 0, 0.35);
  hand(p, 'L', 0.13, -0.05 + s * 0.05, 0.15, 0, 0, 0.5 + cos(a) * 0.3); hand(p, 'R', 0.13, -0.05 - s * 0.05, 0.15, 0, 0, 0.5 - cos(a) * 0.3);
  elbow(p, 'L', 0.8, -0.6, -0.4); elbow(p, 'R', 0.8, -0.6, -0.4);
}

function dance(p, t) {
  rest(p, t);
  const beat = t * 2, bar = floor(beat / 4) % 4, b = beat % 4, k = beat % 1, hit = sin(k * PI), n = floor(b), d = n % 2 ? -1 : 1, e = smooth(0, 0.45, k), side = lerp(-d, d, e);
  set(p, { hipY: -0.045 - hit * 0.035, hdRX: hit * 0.14 - 0.04, lid: 0.25, lidTilt: 0.2, ear: hit * 0.25, tailX: side * 0.7 });
  if (bar === 0 || bar === 2) { // step-touch, pointing up on the beat
    set(p, { hipX: side * 0.075, hipRZ: -side * 0.13, chRZ: side * 0.2, chRY: side * 0.3, hipRY: -side * 0.18, hdRY: side * 0.35, hdRZ: side * 0.08 });
    const lf = n % 2 ? 0 : 1; // travelling foot lifts
    foot(p, 'L', 0.13, 0.09 + (lf ? hit * 0.05 : (side < 0 ? 0.03 : 0)), 0.02, !lf ? 0.45 * e : 0.45 * (1 - e), 0.4);
    foot(p, 'R', 0.13, 0.09 + (lf ? 0 : hit * 0.05), 0.02, lf ? 0.45 * e : 0.45 * (1 - e), 0.4);
    const L = smooth(-1, 1, side), Rr = 1 - L;
    hand(p, 'L', lerp(0.1, 0.215, L), lerp(-0.13, 0.18, L), lerp(0.14, 0.02, L)); hand(p, 'R', lerp(0.1, 0.215, Rr), lerp(-0.13, 0.18, Rr), lerp(0.14, 0.02, Rr));
    elbow(p, 'L', 1, -0.3, -0.3); elbow(p, 'R', 1, -0.3, -0.3);
  } else if (bar === 1) { // rolling fists with heel digs
    const a = beat * TAU, dig = d > 0;
    set(p, { hipRY: side * 0.3, chRY: -side * 0.2, hipX: -side * 0.03, hipY: -0.07 - hit * 0.03, chRX: 0.1 });
    foot(p, 'L', 0.1, 0.09 + (dig ? sin(k * PI) * 0.04 : 0), dig ? e * 0.12 : (1 - e) * 0.12, dig ? -0.55 * e : -0.55 * (1 - e), 0.3); foot(p, 'R', 0.1, 0.09 + (dig ? 0 : sin(k * PI) * 0.04), dig ? (1 - e) * 0.12 : e * 0.12, dig ? -0.55 * (1 - e) : -0.55 * e, 0.3);
    hand(p, 'L', -0.01, -0.03 + sin(a) * 0.055, 0.2 + cos(a) * 0.045, 0, 0, 0.9); hand(p, 'R', -0.01, -0.03 - sin(a) * 0.055, 0.2 - cos(a) * 0.045, 0, 0, 0.9);
    elbow(p, 'L', 1, 0, -0.2); elbow(p, 'R', 1, 0, -0.2);
  } else { // arms out, spin, land it
    const s = smooth(0.4, 2.7, b), pop = smooth(2.7, 3.1, b);
    set(p, { turn: s * TAU, lift: sin(smooth(0.4, 2.7, b) * PI) * 0.05, hipY: -0.05 - pop * hit * 0.06, chRX: -0.05 - pop * 0.12, hdRX: -pop * 0.15 });
    foot(p, 'L', 0.05 + pop * 0.08, 0.09, 0, sin(s * PI) * 0.5, 0.3); foot(p, 'R', 0.05 + pop * 0.08, 0.09 + sin(s * PI) * 0.14, sin(s * PI) * 0.03, sin(s * PI) * 0.6, 0.3);
    const w = sin(s * PI); hand(p, 'L', lerp(0.1, 0.02, w) + pop * 0.1, lerp(-0.12, -0.05, w) + pop * 0.32, lerp(0.12, 0.17, w) - pop * 0.08, 0, 0, w); hand(p, 'R', lerp(0.1, 0.02, w) + pop * 0.1, lerp(-0.12, -0.05, w) + pop * 0.32, lerp(0.12, 0.17, w) - pop * 0.08, 0, 0, w);
    elbow(p, 'L', 1, -0.2, -0.3); elbow(p, 'R', 1, -0.2, -0.3);
  }
}

function wave(p, t) {
  rest(p, t);
  const a = t * TAU * 1.5, s = sin(a), hop = max(0, sin(t * TAU * 0.75)) ** 4;
  set(p, { hipX: 0.028, hipRZ: -0.08, chRZ: 0.13, chRY: 0.08, hdRZ: -0.13 + s * 0.03, hdRX: -0.08, hipY: -0.02 - hop * 0.012, lid: 0, lidTilt: -0.12, ear: 0.15 + s * 0.05, tailX: s * 0.5 });
  hand(p, 'R', 0.165 + s * 0.055, 0.205, 0.075, 0, 0.0, -s * 0.45); elbow(p, 'R', 1, -0.5, 0.1);
  hand(p, 'L', 0.055, -0.185, 0.045, 0.2, 0, 1.0); elbow(p, 'L', 1, 0, -0.5);
  foot(p, 'L', 0.075, 0.09, 0, 0, 0.15); foot(p, 'R', 0.105, 0.09, 0.03, 0, 0.45);
}

function hero(p, t) {
  rest(p, t);
  const tap = max(0, sin(t * TAU * 1.3)), b = sin(t * 1.6);
  set(p, { hipX: -0.035, hipY: -0.018, hipRZ: 0.1, hipRY: -0.25, spRZ: -0.08, chRZ: -0.08, chRY: 0.1, chRX: -0.13 + b * 0.02, hdRY: 0.22, hdRX: -0.1, hdRZ: 0.05, lid: 0.42, lidTilt: 0.3, gazeX: 0.1, tailX: 0.4, tailY: 0.3 });
  foot(p, 'R', 0.075, 0.09, -0.02, 0, 0.25); foot(p, 'L', 0.125, 0.09 + tap * 0.004, 0.075, -tap * 0.38, 0.5);
  hand(p, 'R', 0.045, -0.18, 0.04, 0.2, 0, 1.05); elbow(p, 'R', 1, 0.05, -0.55);          // fist on hip
  hand(p, 'L', 0.155, 0.075 + b * 0.004, 0.165, 0, -0.5, 0.1); elbow(p, 'L', 0.6, -1, -0.1); // hand raised, thumb out
}

const FLIP = 2.1;
function flip(p, t) {
  rest(p, t);
  const u = (t % FLIP) / FLIP, crouch = smooth(0, 0.2, u) * (1 - smooth(0.2, 0.28, u)), fly = clamp((u - 0.25) / 0.38), land = smooth(0.62, 0.66, u) * (1 - smooth(0.68, 0.84, u)), cheer = smooth(0.76, 0.86, u) * (1 - smooth(0.94, 1, u));
  const tuck = sin(fly * PI) ** 0.7, spin = -TAU * smooth(0.06, 0.97, fly);
  set(p, { lift: 4 * fly * (1 - fly) * 1.0, flip: spin, hipY: -0.012 - crouch * 0.13 - land * 0.12, hipRX: crouch * 0.4 + land * 0.35, spRX: tuck * 0.45, chRX: tuck * 0.35 - cheer * 0.15, hdRX: tuck * 0.35 - crouch * 0.3 - land * 0.25 - cheer * 0.15, lid: tuck * 0.3, lidTilt: 0.2, ear: -tuck * 0.4 + cheer * 0.2, tailY: tuck * 0.5 });
  const fy = 0.09 + tuck * 0.24, fz = tuck * 0.12;
  foot(p, 'L', 0.09, fy, fz, tuck * 0.4, 0.2); foot(p, 'R', 0.09, fy, fz, tuck * 0.4, 0.2);
  const back = crouch, up = smooth(0.2, 0.28, u) * (1 - smooth(0.3, 0.38, u));
  const hx = 0.08 + up * 0.03 + land * 0.12 + cheer * 0.13, hy = -0.22 + up * 0.46 + tuck * (1 - up) * 0.02 + land * 0.1 + cheer * 0.4, hz = 0.045 - back * 0.2 + tuck * 0.15 + land * 0.05;
  hand(p, 'L', hx, hy, hz, 0, 0, land * 0.6); hand(p, 'R', hx, hy, hz, 0, 0, land * 0.6);
  elbow(p, 'L', 1, -0.3, -0.5); elbow(p, 'R', 1, -0.3, -0.5);
}

// ---------------------------------------------------------------- fighting. t runs from 0 to the action's length.
// The staff runs along the hand's thumb axis; raising hand rx tips it forward, in line with the forearm.
const swing = (dir, len) => (p, t) => { // dir 1: right to left, -1: the backhand
  rest(p, t);
  const u = t / len, wind = smooth(0, 0.28, u) * (1 - smooth(0.3, 0.52, u)), go = smooth(0.28, 0.55, u), end = smooth(0.72, 1, u), a = (go * 2 - 1) * dir * (1 - end * 0.7);
  const across = lerp(0.19, -0.13, (a + 1) / 2);
  hand(p, 'R', across, 0.03 + wind * 0.07, 0.1 + 0.15 * sin(go * PI) + go * 0.06 * (1 - end), 1.15, 0, 0); elbow(p, 'R', 1, -0.7, -0.3);
  hand(p, 'L', lerp(-0.1, 0.13, (a + 1) / 2), -0.03, 0.17, 0.4, 0, 0.6); elbow(p, 'L', 1, -0.7, -0.3);
  set(p, { hipY: -0.07, hipZ: go * 0.05, hipRX: 0.14, hipRY: a * 0.45, chRY: a * 0.75, chRZ: -a * 0.1, hdRY: -a * 0.95, lid: 0.38, lidTilt: 0.42, ear: -0.35 });
  foot(p, dir > 0 ? 'R' : 'L', 0.1, 0.09, lerp(-0.12, 0.13, go), 0, 0.2); foot(p, dir > 0 ? 'L' : 'R', 0.1, 0.1, lerp(0.08, -0.13, go), 0.45 * go, 0.3);
};
const slam = (p, t) => {
  rest(p, t);
  const u = t / 0.62, up = smooth(0, 0.34, u) * (1 - smooth(0.38, 0.54, u)), hit = smooth(0.38, 0.54, u) * (1 - smooth(0.8, 1, u));
  hand(p, 'R', 0.02 + up * 0.06, -0.08 + up * 0.34 - hit * 0.06, 0.13 - up * 0.12 + hit * 0.13, 0.5 - up * 0.7 + hit * 0.95); hand(p, 'L', -0.05 + up * 0.1, -0.1 + up * 0.32 - hit * 0.06, 0.12 - up * 0.1 + hit * 0.13, 0.4);
  elbow(p, 'R', 1, -0.5, -0.2); elbow(p, 'L', 1, -0.5, -0.2);
  set(p, { lift: up * 0.17, hipY: -0.03 - hit * 0.13, hipRX: -up * 0.18 + hit * 0.48, chRX: -up * 0.3 + hit * 0.42, hdRX: up * 0.2 - hit * 0.5, lid: 0.42, lidTilt: 0.48, ear: -0.4 });
  foot(p, 'L', 0.11, 0.09 + up * 0.1, 0.12, up * 0.3); foot(p, 'R', 0.11, 0.09 + up * 0.13, -0.13, 0.25 + up * 0.4);
};
const roll = (p, t) => { ball(p, t); const u = clamp(t / 0.44); p[K.flip] = smooth(0, 1, u) * TAU; p[K.lift] = -0.1 * sin(u * PI); };
const cast = (p, t) => {
  rest(p, t);
  const u = t / 0.5, up = smooth(0, 0.35, u) * (1 - smooth(0.45, 0.6, u)), out = smooth(0.42, 0.6, u) * (1 - smooth(0.85, 1, u));
  hand(p, 'L', 0.06 + up * 0.08, -0.05 + up * 0.25 + out * 0.08, 0.12 + out * 0.17, -out * 1.2); elbow(p, 'L', 1, -0.5, -0.2); hand(p, 'R', 0.17, -0.1, -0.03, 0.5); elbow(p, 'R', 1, -0.3, -0.5);
  set(p, { hipY: -0.05, chRX: -up * 0.2 + out * 0.2, chRY: -out * 0.45 + up * 0.25, hdRY: out * 0.4 - up * 0.2, lid: 0.3, lidTilt: 0.4, ear: up * 0.3 });
  foot(p, 'L', 0.1, 0.09, 0.12); foot(p, 'R', 0.1, 0.1, -0.12, 0.3);
};
/** Staff across the body. Layered over walking, so you can hold your guard and still move. */
export function guard(p, k) {
  const to = { RhX: 0.03, RhY: 0.05, RhZ: 0.2, RhRX: 0.1, RhRY: 0, RhRZ: -0.95, ReX: 0.9, ReY: -0.8, ReZ: -0.2, LhX: -0.02, LhY: 0.0, LhZ: 0.2, LhRX: 0, LhRY: 0, LhRZ: 0.9, LeX: 0.9, LeY: -0.8, LeZ: -0.2, chRX: 0.12, lid: 0.4, lidTilt: 0.45, ear: -0.35 };
  for (const n in to) p[K[n]] = lerp(p[K[n]], to[n], k); p[K.hipY] -= 0.035 * k;
}
const spinKick = (p, t) => {
  rest(p, t);
  const u = t / 0.46, e = smooth(0, 0.85, u), out = sin(clamp(u / 0.9) * PI);
  set(p, { turn: -e * TAU, lift: out * 0.16, hipRZ: out * 0.35, chRZ: -out * 0.2, lid: 0.35, lidTilt: 0.4, ear: -out * 0.4 });
  foot(p, 'L', lerp(0.09, 0.36, out), lerp(0.09, 0.4, out), 0.06, 0, 0.5); foot(p, 'R', 0.05, 0.09, 0, out * 0.4);
  hand(p, 'L', 0.2, 0.0, -0.08); hand(p, 'R', 0.2, 0.05, 0.02);
};
const ball = (p, t) => {
  rest(p, t);
  set(p, { flip: t * TAU * 3.2, hipRX: 0.4, spRX: 0.5, chRX: 0.45, hdRX: 0.5, lid: 0.4, lidTilt: 0.4, ear: -0.7, tailY: 0.6 });
  foot(p, 'L', 0.08, 0.36, 0.17, 0.5); foot(p, 'R', 0.08, 0.36, 0.17, 0.5); hand(p, 'L', 0, -0.12, 0.17, 0, 0, 0.9); hand(p, 'R', 0, -0.12, 0.17, 0, 0, 0.9);
};
const hurt = (p, t) => {
  rest(p, t);
  const k = 1 - smooth(0.2, 0.5, t);
  set(p, { hipY: -0.05, hipRX: -0.3 * k, chRX: -0.3 * k, hdRX: 0.35 * k, hdRZ: 0.2 * k, lid: 0.75, lidTilt: -0.3, ear: -0.7 * k });
  hand(p, 'L', 0.19, 0.03, 0.12); hand(p, 'R', 0.19, 0.03, 0.12); foot(p, 'L', 0.1, 0.09, 0.09); foot(p, 'R', 0.1, 0.09, -0.12, 0.3);
};
const faint = (p, t) => {
  rest(p, 0);
  const k = smooth(0.1, 0.75, t), b = sin(min(1, max(0, t - 0.75) / 0.25) * PI) * 0.05;
  set(p, { flip: -1.5 * k, lift: -0.36 * k + b, hdRX: 0.15 * k, lid: 0.12 + 0.88 * k, ear: -0.5 * k });
  hand(p, 'L', 0.2, -0.05 * k, 0.02); hand(p, 'R', 0.2, 0.08 * k, 0.02); foot(p, 'L', 0.12, 0.1, 0.02 + k * 0.05); foot(p, 'R', 0.1, 0.12, 0.05);
};
/** Moves the game triggers itself. len in seconds; Infinity holds until cleared. */
export const ACTIONS = {
slash: { fn: swing(1, 0.42), len: 0.42 }, back: { fn: swing(-1, 0.4), len: 0.4 }, kick: { fn: spinKick, len: 0.46 }, slam: { fn: slam, len: 0.62 },
  roll: { fn: roll, len: 0.44 }, cast: { fn: cast, len: 0.5 },
  ball: { fn: ball, len: Infinity }, hurt: { fn: hurt, len: 0.5 }, faint: { fn: faint, len: Infinity },
};

export const MOVES = [
  { name: 'Wiggle', fn: wiggle }, { name: 'Dance', fn: dance }, { name: 'Wave', fn: wave }, { name: 'Hero pose', fn: hero }, { name: 'Backflip', fn: flip },
];
