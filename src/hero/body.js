// The hero's look: an original spiky forest runner. Faces +Z, feet at y=0, about 1.3 m tall.
import * as THREE from 'three';
import { cone, lastT, ell, smin, polygonise, paint } from './sdf.js';
import { patch, glslNoise, smooth, rng } from '../util.js';

const C = (h) => new THREE.Color(h);
export const COL = {
  fur: C(0x1756c8), deep: C(0x0b2a78), tip: C(0xffa62b), cream: C(0xf2d3a4), inner: C(0xe09a80),
  boot: C(0x7a3a1c), bootDark: C(0x3d1d10), sole: C(0x1d1b1a), rubber: C(0xe6dccb), lace: C(0xf0b43c),
  glove: C(0xd9cbb2), cuff: C(0x8a4a24), scarf: C(0xc8281e), metal: C(0xb89a5a),
};

// ---- skeleton rest positions (model space; every bone rests unrotated)
const side = (n, p) => ({ [`${n}L`]: p, [`${n}R`]: [-p[0], p[1], p[2]] });
export const JOINTS = {
  hips: [0, 0.47, 0], spine: [0, 0.55, 0], chest: [0, 0.645, 0], head: [0, 0.785, 0.005],
  ...side('arm', [0.098, 0.705, 0]), ...side('fore', [0.198, 0.605, 0]), ...side('hand', [0.298, 0.505, 0]),
  ...side('leg', [0.062, 0.47, 0]), ...side('shin', [0.068, 0.275, 0.012]), ...side('foot', [0.072, 0.09, 0]),
  tail: [0, 0.475, -0.09], ...side('ear', [0.105, 1.125, -0.005]),
};
export const PARENT = { spine: 'hips', chest: 'spine', head: 'chest', tail: 'hips' };
for (const s of 'LR') Object.assign(PARENT, { [`arm${s}`]: 'chest', [`fore${s}`]: `arm${s}`, [`hand${s}`]: `fore${s}`, [`leg${s}`]: 'hips', [`shin${s}`]: `leg${s}`, [`foot${s}`]: `shin${s}`, [`ear${s}`]: 'head' });

// ---- quills: [base, middle, tip, base radius]
const Q = [
  [[0, 1.10, -0.05], [0, 1.225, -0.24], [0, 1.215, -0.45], 0.082],
  [[0, 0.99, -0.10], [0, 1.02, -0.33], [0, 0.955, -0.54], 0.088],
  [[0, 0.87, -0.09], [0, 0.84, -0.27], [0, 0.735, -0.41], 0.07],
  [[0.10, 1.07, -0.06], [0.195, 1.12, -0.23], [0.255, 1.075, -0.42], 0.076],
  [[-0.10, 1.07, -0.06], [-0.195, 1.12, -0.23], [-0.255, 1.075, -0.42], 0.076],
  [[0.11, 0.94, -0.07], [0.205, 0.915, -0.23], [0.25, 0.815, -0.385], 0.072],
  [[-0.11, 0.94, -0.07], [-0.205, 0.915, -0.23], [-0.25, 0.815, -0.385], 0.072],
];
const TUFT = [
  [[0, 1.16, 0.07], [0.012, 1.245, 0.095], [0.045, 1.285, 0.06], 0.036],
  [[0.03, 1.165, 0.03], [0.055, 1.25, 0.03], [0.09, 1.275, -0.02], 0.032],
  [[-0.03, 1.165, 0.04], [-0.045, 1.25, 0.045], [-0.06, 1.295, -0.005], 0.034],
];
const BACK = [[[0, 0.72, -0.05], [0, 0.73, -0.16], [0, 0.67, -0.245], 0.05], [[0, 0.6, -0.06], [0, 0.6, -0.165], [0, 0.54, -0.235], 0.045]];
Q.forEach((q, i) => { JOINTS[`quill${i}`] = q[0]; PARENT[`quill${i}`] = 'head'; });
export const BONES = Object.keys(JOINTS);
export const QUILLS = Q.length;

let qt = 0;
function quill(p, [a, m, t, r]) {
  const d1 = cone(p, a, m, r, r * 0.66), t1 = lastT(), d2 = cone(p, m, t, r * 0.66, 0.007), t2 = lastT();
  qt = d1 < d2 ? t1 * 0.5 : 0.5 + t2 * 0.5;
  return smin(d1, d2, 0.012);
}
const EYE = [0.07, 1.03, 0.128], EYE_R = [0.056, 0.073, 0.056];

function headSdf(p) {
  let d = ell(p, [0, 1.0, 0], [0.2, 0.188, 0.185]);
  const m = [Math.abs(p[0]), p[1], p[2]];
  d = smin(d, ell(m, [0.115, 0.925, 0.065], [0.085, 0.065, 0.085]), 0.05);          // cheeks
  d = smin(d, ell(p, [0, 0.93, 0.165], [0.092, 0.056, 0.072]), 0.045);              // muzzle
  d = smin(d, ell(p, [0, 0.968, 0.205], [0.032, 0.026, 0.04]), 0.03);               // bridge under the nose
  d = smin(d, ell(m, [0.07, 1.098, 0.142], [0.056, 0.02, 0.035]), 0.035);           // brow ridge
  d = -smin(-d, ell(m, EYE, [0.053, 0.069, 0.055]), 0.012);                         // sockets
  // ears: a cupped leaf shape
  const e = Math.max(smin(cone(m, [0.108, 1.115, 0], [0.165, 1.255, -0.015], 0.05, 0.012), 1, 0.01), -cone(m, [0.113, 1.135, 0.055], [0.163, 1.235, 0.025], 0.036, 0.008));
  return smin(d, e, 0.018);
}
const tailSdf = (p) => Math.min(cone(p, [0, 0.475, -0.08], [0, 0.49, -0.17], 0.036, 0.03), cone(p, [0, 0.49, -0.17], [0, 0.555, -0.225], 0.03, 0.007));

function bodySdf(p) {
  const m = [Math.abs(p[0]), p[1], p[2]];
  let d = smin(ell(p, [0, 0.67, -0.002], [0.103, 0.1, 0.09]), ell(p, [0, 0.545, 0.008], [0.112, 0.118, 0.108]), 0.07);
  d = smin(d, cone(p, [0, 0.73, 0], [0, 0.82, 0], 0.05, 0.055), 0.04);
  d = smin(d, cone(m, JOINTS.armL, JOINTS.foreL, 0.037, 0.03), 0.03);
  d = smin(d, cone(m, JOINTS.foreL, JOINTS.handL, 0.03, 0.03), 0.01);
  d = smin(d, cone(m, JOINTS.legL, JOINTS.shinL, 0.05, 0.037), 0.03);
  d = smin(d, cone(m, JOINTS.shinL, JOINTS.footL, 0.037, 0.034), 0.01);
  d = smin(d, tailSdf(p), 0.03);
  for (const b of BACK) d = smin(d, quill(p, b), 0.022);
  if (p[1] > 0.66) {
    d = smin(d, headSdf(p), 0.02);
    for (const q of Q) d = smin(d, quill(p, q), 0.02);
    for (const q of TUFT) d = smin(d, quill(p, q), 0.014);
  }
  return d;
}

/** Skinned fur body: geometry carries colour, fur length and bone weights. */
export function buildBody() {
  const g = polygonise(bodySdf, [-0.36, 0.05, -0.58], [0.36, 1.33, 0.27], 0.0114);
  const pos = g.attributes.position, n = pos.count, r = rng(4);
  const fur = new Float32Array(n), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
  const seg = [
    ['hips', [0, 0.45, 0], [0, 0.5, 0], 0.1], ['spine', [0, 0.55, 0], [0, 0.61, 0], 0.1], ['chest', [0, 0.65, 0], [0, 0.74, 0], 0.09],
    ['tail', JOINTS.tail, [0, 0.55, -0.22], 0.03],
  ];
  for (const s of 'LR') {
    const k = (x) => JOINTS[x + s];
    seg.push([`arm${s}`, k('arm'), k('fore'), 0.03], [`fore${s}`, k('fore'), k('hand'), 0.03], [`leg${s}`, k('leg'), k('shin'), 0.045], [`shin${s}`, k('shin'), k('foot'), 0.035]);
  }
  const col = new THREE.Color(), out = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const p = [pos.getX(i), pos.getY(i), pos.getZ(i)], m = [Math.abs(p[0]), p[1], p[2]];
    const isHead = p[1] > 0.78 && headSdf(p) < 0.03;
    let qi = -1, qd = 1e9, t = 0;
    Q.forEach((q, k) => { const d = quill(p, q); if (d < qd) { qd = d; qi = k; t = qt; } });
    const onQuill = qd < 0.012 && p[1] > 0.7;
    let bt = 0; for (const b of BACK) if (quill(p, b) < 0.01) bt = qt;
    let ft = 0; for (const b of TUFT) if (quill(p, b) < 0.008) ft = qt;

    // --- skin weights
    let w = [];
    if (onQuill || isHead || (p[1] > 0.83 && Math.hypot(p[0], p[2]) < 0.3)) {
      const k = onQuill ? smooth(0.12, 0.62, t) : 0; w = [['head', 1 - k]];
      if (k > 0) w.push([`quill${qi}`, k]);
      const ear = smooth(1.13, 1.17, p[1]) * smooth(0.085, 0.115, m[0]) * (onQuill ? 0 : 1);
      if (ear > 0 && p[2] > -0.08) w = [['head', 1 - ear], [p[0] > 0 ? 'earL' : 'earR', ear]];
    } else {
      for (const [b, a, c, rad] of seg) { const d = Math.max(0, cone(p, a, c, rad, rad)); w.push([b, 1 / (d + 0.006) ** 4]); }
      const nk = smooth(0.745, 0.83, p[1]) * (m[0] < 0.09 ? 1 : 0), sum = w.reduce((s, x) => s + x[1], 0);
      w = w.map(([b, x]) => [b, (x / sum) * (1 - nk)]); w.push(['head', nk]);
    }
    w.sort((a, b) => b[1] - a[1]); w = w.slice(0, 4);
    const tot = w.reduce((s, x) => s + x[1], 0);
    w.forEach(([b, x], k) => { si[i * 4 + k] = BONES.indexOf(b); sw[i * 4 + k] = x / tot; });

    // --- markings and fur length
    const nz = g.attributes.normal.getZ(i), jit = (r() - 0.5) * 0.012;
    col.copy(COL.fur).lerp(COL.deep, smooth(0.55, 0.0, (g.attributes.normal.getY(i) + 1) / 2) * 0.55);
    let len = 0.017;
    if (onQuill) { col.lerp(COL.deep, smooth(0.35, 0.72, t) * 0.75).lerp(COL.tip, smooth(0.8, 0.86, t + jit)); len = 0.02 * (1 - 0.75 * t); }
    if (bt) { col.lerp(COL.tip, smooth(0.78, 0.86, bt + jit)); len = 0.014 * (1 - 0.6 * bt); }
    if (ft) { col.lerp(COL.tip, smooth(0.7, 0.85, ft + jit) * 0.9); len = 0.008; }
    if (isHead && !onQuill) {
      const muzzle = Math.min(ell(m, [0, 0.925, 0.15], [0.112, 0.068, 0.12]), ell(m, [0.095, 0.915, 0.115], [0.072, 0.05, 0.08]));
      const mask = ell(m, [EYE[0], EYE[1] - 0.012, EYE[2] + 0.02], [0.07, 0.086, 0.08]);
      const cream = Math.max(smooth(0.008, -0.006, muzzle + jit * 0.5), smooth(0.006, -0.004, mask) * 0.96);
      if (p[2] > 0.02) col.lerp(COL.cream, cream);
      len = p[2] > 0.02 ? 0.012 * (1 - cream) + 0.004 : 0.017;
      const eye = ell(m, EYE, EYE_R); len *= smooth(0.0, 0.018, eye);
      if (Math.hypot(p[0], p[1] - 0.975, p[2] - 0.24) < 0.034) len = 0;
      if (p[1] > 1.125 && m[0] > 0.085) { len = 0.007; if (nz > 0.25 && cone(m, [0.113, 1.135, 0.03], [0.163, 1.235, 0.01], 0.038, 0.009) < 0.004) { col.copy(COL.inner); len = 0.003; } }
    }
    if (p[1] < 0.8 && p[1] > 0.44 && m[0] < 0.1) {
      const belly = ell(p, [0, 0.595, 0.1], [0.082, 0.128, 0.075]);
      const b = smooth(0.006, -0.004, belly + jit * 0.6); col.lerp(COL.cream, b); len = Math.max(len, 0.017 * b + len * (1 - b));
    }
    if (m[0] > 0.12 && p[1] < 0.7) len = 0.011;                       // arms
    if (p[1] < 0.42) len = 0.012;                                     // legs
    if (tailSdf(p) < 0.004 && p[2] < -0.12) { len = 0.02; col.lerp(COL.tip, smooth(0.515, 0.535, p[1] + jit)); }
    col.multiplyScalar(0.9 + r() * 0.2);
    fur[i] = len; col.toArray(out, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(out, 3));
  g.setAttribute('fur', new THREE.BufferAttribute(fur, 1));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  return g;
}

/** Fur is drawn as stacked shells; each layer keeps only the strands tall enough to reach it. */
export function furMaterial(h) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, envMapIntensity: 0.9 });
  return patch(m, 'fur', (s) => {
    s.uniforms.uH = { value: h };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float fur; uniform float uH; varying vec3 vR; varying float vF;')
      .replace('#include <begin_vertex>', /* glsl */`vR = position; vF = fur;
        vec3 comb = vec3(position.x*.6, -.55, -.9); comb -= normal*dot(comb, normal);
        vec3 transformed = position + (normal*uH + comb*uH*uH*.9)*fur;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform float uH; varying vec3 vR; varying float vF; ${glslNoise}`)
      .replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
        float clump = n3(vR*95.);
        if (uH > 0.) {
          if (vF < .0015) discard;
          vec3 q = vR*600.; float strand = h31(floor(q)); vec3 f = fract(q)-.5;
          float reach = strand*.65 + clump*.55;
          if (uH > reach || dot(f,f) > .42*(1.-uH*.75)) discard;
        }
        float covered = smoothstep(.0015,.006,vF);
        diffuseColor.rgb *= mix(.9, mix(.46, 1.2, pow(uH,.8)), covered) * (.72+.5*clump);
        diffuseColor.rgb *= .9+.25*n3(vR*22.);`)
      .replace('#include <normal_fragment_maps>', /* glsl */`
        normal = normalize(normal + (vec3(n3(vR*210.),n3(vR*210.+31.),n3(vR*210.+57.))-.5)*.75);`)
      .replace('#include <opaque_fragment>', /* glsl */`
        float rim = pow(1.-max(dot(normal, normalize(vViewPosition)),0.), 3.);
        outgoingLight += diffuseColor.rgb*rim*.55*covered;
        #include <opaque_fragment>`);
  });
}

/** Worn leather / canvas / rubber: grain, creases and scuffs in object space, so it sticks to the surface. */
export function roughMaterial({ grain = 170, bump = 0.6, wear = 0.5, weave = false, ...o }) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, ...o });
  return patch(m, `rough${grain}${bump}${wear}${weave}`, (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vR;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvR=position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', /* glsl */`#include <common>\nvarying vec3 vR; ${glslNoise}
        float hgt(vec3 p){ ${weave ? 'return .5+.25*(sin(p.x*520.)*sin(p.y*520.)+sin(p.z*520.))+n3(p*60.)*.6;'
    : `float c=n3(p*${grain.toFixed(1)}); float r=1.-abs(n3(p*${(grain * 0.33).toFixed(1)})*2.-1.); return c*.55+r*r*.7+n3(p*${(grain * 2.6).toFixed(1)})*.25;`} }`)
      .replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
        float hh = hgt(vR), blot = n3(vR*26.)*.6+n3(vR*61.)*.4;
        diffuseColor.rgb *= .62 + .5*hh; diffuseColor.rgb *= mix(1., .55+.9*blot, ${wear.toFixed(2)});
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*.4+vec3(.045,.032,.018), smoothstep(.6,.85,blot)*${wear.toFixed(2)});`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(roughness + (.5-hh)*.35, .2, 1.);')
      .replace('#include <normal_fragment_maps>', /* glsl */`
        { float e=.0011; vec3 gr=vec3(hgt(vR+vec3(e,0,0)),hgt(vR+vec3(0,e,0)),hgt(vR+vec3(0,0,e)))-hh;
          normal = normalize(normal - gr*${bump.toFixed(2)}); }`);
  });
}

/** Left boot, origin at the ankle joint. */
export function bootGeometry() {
  const upper = (p) => {
    let d = smin(ell(p, [0.004, -0.04, 0.118], [0.062, 0.049, 0.078]), ell(p, [0, -0.038, 0.03], [0.05, 0.046, 0.09]), 0.05);
    d = smin(d, ell(p, [0, -0.036, -0.03], [0.052, 0.052, 0.056]), 0.03);
    d = smin(d, cone(p, [0, -0.02, -0.008], [0, 0.055, -0.004], 0.049, 0.053), 0.03);
    return d;
  };
  const soleD = (p) => {
    const w = 0.053 + 0.014 * smooth(-0.03, 0.12, p[2]) - 0.008 * smooth(0.02, -0.02, Math.abs(p[2] - 0.035));
    const a = Math.hypot(p[0] / w, Math.max(0, Math.abs(p[2] - 0.055) - 0.085) / 0.06) - 1;
    const tread = 0.004 * (Math.sin(p[2] * 230) > 0.2 ? 1 : 0) * (p[1] < -0.078 ? 1 : 0);
    return Math.max(a * 0.055, Math.abs(p[1] + 0.074) - 0.0155) - 0.004 + tread;
  };
  const cuff = (p) => { const r = Math.hypot(p[0], p[2] + 0.004) - 0.054, y = p[1] - 0.056; return Math.hypot(r, y * 0.8) - 0.0155 - 0.002 * Math.sin(Math.atan2(p[2], p[0]) * 14); };
  const laces = (p) => { let d = 1; for (let i = 0; i < 4; i++) { const y = 0.03 - i * 0.017, z = 0.05 + i * 0.019; d = Math.min(d, cone(p, [-0.024, y, z - 0.004], [0.024, y, z - 0.004], 0.005, 0.005), Math.hypot(Math.abs(p[0]) - 0.027, p[1] - y, p[2] - z + 0.006) - 0.0066); } return d; };
  const strap = (p) => Math.max(upper(p) - 0.0065, Math.abs(p[2] + p[1] * 0.35 - 0.078) - 0.0135, -(p[1] + 0.075));
  const toe = (p) => Math.max(upper(p) - 0.004, 0.142 - p[2] - 0.12 * p[0] * p[0] / 0.06);
  const all = (p) => Math.min(smin(upper(p), soleD(p), 0.004), cuff(p), laces(p), strap(p), toe(p));
  return paint(polygonise(all, [-0.09, -0.1, -0.11], [0.09, 0.085, 0.215], 0.0042), (p) => {
    const D = [[upper(p), COL.boot], [soleD(p), p[1] < -0.076 ? COL.sole : COL.rubber], [cuff(p), COL.cream], [laces(p), COL.lace], [strap(p) - 0.0004, COL.bootDark], [toe(p) - 0.0004, COL.bootDark]];
    return D.reduce((a, b) => (b[0] < a[0] ? b : a))[1];
  });
}

/** Left glove, origin at the wrist: fingers point -Y, palm faces -X, thumb toward +Z. */
export function gloveGeometry() {
  const F = [[0.028, 0.004, 0.128], [0.0, 0.008, 0.138], [-0.027, 0.003, 0.124]];
  const hand = (p) => {
    let d = ell(p, [0, -0.052, 0], [0.028, 0.043, 0.043]);
    for (const [z, x, l] of F) {
      const a = cone(p, [x, -0.07, z], [x - 0.005, -0.1, z * 1.12], 0.0165, 0.0165), b = cone(p, [x - 0.005, -0.1, z * 1.12], [x - 0.024, -l, z * 1.08], 0.0165, 0.0145);
      d = smin(d, Math.min(a, b), 0.008);
    }
    return smin(d, Math.min(cone(p, [-0.004, -0.038, 0.032], [-0.014, -0.062, 0.062], 0.017, 0.0165), cone(p, [-0.014, -0.062, 0.062], [-0.026, -0.087, 0.066], 0.0165, 0.014)), 0.01);
  };
  const cuff = (p) => { const r = Math.hypot(p[0], p[2]), w = 0.037 + 0.18 * Math.max(0, p[1] + 0.018); return Math.max(Math.abs(r - w) - 0.0055, Math.abs(p[1] + 0.002) - 0.022) - 0.002; };
  const pad = (p) => Math.max(hand(p) - 0.003, Math.hypot(p[1] + 0.048, p[2]) - 0.021, -p[0]);
  const all = (p) => Math.min(hand(p), cuff(p), pad(p));
  return paint(polygonise(all, [-0.06, -0.16, -0.062], [0.06, 0.03, 0.09], 0.0036), (p) => {
    const h = hand(p); if (cuff(p) < h) return COL.cuff; return pad(p) < h - 0.001 ? COL.cuff : COL.glove;
  });
}

/** Wrapped scarf collar in chest space (origin at the chest joint). */
export function collarGeometry() {
  const y0 = 0.128, f = (p) => {
    const a = Math.atan2(p[0], p[2]), r = Math.hypot(p[0], p[2] - 0.004), fold = 0.004 * Math.sin(a * 5 + p[1] * 90) + 0.003 * Math.sin(a * 11 - p[1] * 60);
    const ring = (y, R, w) => Math.hypot((r - R) * 1.0, (p[1] - y - 0.014 * Math.cos(a) * -1) * 0.8) - w + fold;
    return smin(smin(ring(y0 - 0.018, 0.078, 0.027), ring(y0 + 0.014, 0.072, 0.024), 0.008), ell(p, [0.035, y0 - 0.02, -0.092], [0.03, 0.026, 0.026]) + fold, 0.01);
  };
  return paint(polygonise(f, [-0.13, 0.05, -0.14], [0.13, 0.19, 0.13], 0.0055), () => COL.scarf);
}

function eyeTexture() {
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S;
  const x = c.getContext('2d'), r = rng(9), m = S / 2, R = S * 0.235;
  let g = x.createRadialGradient(m, m, R, m, m, m); g.addColorStop(0, '#fbfaf5'); g.addColorStop(0.7, '#efeae0'); g.addColorStop(1, '#c9b9ac');
  x.fillStyle = g; x.fillRect(0, 0, S, S);
  g = x.createRadialGradient(m, m, R * 0.2, m, m, R); g.addColorStop(0, '#e8ff8a'); g.addColorStop(0.45, '#4fc25a'); g.addColorStop(0.85, '#0f6b3d'); g.addColorStop(1, '#06301f');
  x.fillStyle = g; x.beginPath(); x.arc(m, m, R, 0, 7); x.fill();
  for (let i = 0; i < 190; i++) { const a = r() * 6.283, r0 = R * (0.45 + r() * 0.15), r1 = R * (0.7 + r() * 0.27); x.strokeStyle = r() < 0.5 ? 'rgba(235,255,160,.28)' : 'rgba(4,50,28,.32)'; x.lineWidth = 1 + r() * 2; x.beginPath(); x.moveTo(m + Math.cos(a) * r0, m + Math.sin(a) * r0); x.lineTo(m + Math.cos(a + 0.05) * r1, m + Math.sin(a + 0.05) * r1); x.stroke(); }
  x.fillStyle = '#050607'; x.beginPath(); x.ellipse(m, m, R * 0.47, R * 0.53, 0, 0, 7); x.fill();
  x.fillStyle = 'rgba(255,255,255,.95)'; x.beginPath(); x.ellipse(m - R * 0.34, m - R * 0.4, R * 0.2, R * 0.24, -0.5, 0, 7); x.fill();
  x.fillStyle = 'rgba(255,255,255,.45)'; x.beginPath(); x.arc(m + R * 0.36, m + R * 0.42, R * 0.1, 0, 7); x.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

/** Eyes, lids, nose and mouth, in head-bone space. Returns the face group plus handles for expression. */
export function buildFace() {
  const g = new THREE.Group(), O = JOINTS.head, rel = (p) => [p[0] - O[0], p[1] - O[1], p[2] - O[2]];
  const ball = new THREE.SphereGeometry(1, 40, 28), p = ball.attributes.position;
  for (let i = 0; i < p.count; i++) ball.attributes.uv.setXY(i, p.getX(i) * 0.5 + 0.5, p.getY(i) * 0.5 + 0.5);
  const base = eyeTexture(), eyes = [], lids = [];
  const lidGeo = paint(new THREE.SphereGeometry(1.05, 32, 12, 0, 6.2832, 0, 1.5), () => COL.fur.clone().multiplyScalar(0.8));
  const lidMat = roughMaterial({ grain: 60, bump: 0.35, wear: 0.15, side: THREE.DoubleSide });
  for (const s of [1, -1]) {
    const pivot = new THREE.Group(); pivot.position.set(...rel([EYE[0] * s, EYE[1], EYE[2]])); pivot.rotation.y = 0.2 * s; pivot.scale.set(...EYE_R);
    const map = base.clone(); map.needsUpdate = true;
    const eye = new THREE.Mesh(ball, new THREE.MeshPhysicalMaterial({ map, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 0.8 }));
    const lid = new THREE.Mesh(lidGeo, lidMat); lid.rotation.order = 'ZXY';
    pivot.add(eye, lid); g.add(pivot); eyes.push({ map, s }); lids.push({ lid, s });
  }
  const nose = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 20), new THREE.MeshPhysicalMaterial({ color: 0x120d10, roughness: 0.42, clearcoat: 0.7, clearcoatRoughness: 0.35 }));
  nose.scale.set(0.029, 0.021, 0.022); nose.position.set(...rel([0, 0.98, 0.246])); g.add(nose);

  // Smile: walk in from the front until we touch the muzzle.
  const smile = [];
  for (let i = 0; i <= 20; i++) {
    const u = i / 10 - 1, x = u * 0.072 + 0.006, y = 0.904 + 0.026 * u * u + 0.008 * u; let z = 0.3;
    for (let k = 0; k < 60; k++) { const d = headSdf([x, y, z]); if (d < 0.0008) break; z -= d * 0.8; }
    smile.push(new THREE.Vector3(...rel([x, y, z + 0.0035])));
  }
  const mouth = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(smile), 40, 0.0042, 8), new THREE.MeshStandardMaterial({ color: 0x3a1512, roughness: 0.8 }));
  g.add(mouth);
  g.traverse((m) => { m.castShadow = m.receiveShadow = m.isMesh; });
  return { group: g, eyes, lids };
}

