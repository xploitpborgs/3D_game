import * as THREE from 'three';

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** Frame-rate independent damping factor. */
export const damp = (rate, dt) => 1 - Math.exp(-rate * dt);

export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const hash2 = (x, y) => {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
export function noise2(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y);
  let fx = x - ix, fy = y - iy;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  return lerp(lerp(hash2(ix, iy), hash2(ix + 1, iy), fx), lerp(hash2(ix, iy + 1), hash2(ix + 1, iy + 1), fx), fy);
}
export function fbm2(x, y, oct = 4) {
  let a = 0.5, s = 0, n = 0;
  for (let i = 0; i < oct; i++) { s += a * noise2(x, y); n += a; x = x * 2.03 + 17.1; y = y * 2.03 + 9.7; a *= 0.5; }
  return s / n;
}

/** Uniforms shared by every custom material. */
export const shared = {
  uTime: { value: 0 },
  uEvil: { value: 0 }, // 0 = living forest, 1 = the witch's domain
  uPlayer: { value: new THREE.Vector3() },
  uSunDir: { value: new THREE.Vector3(0.55, 0.62, 0.42).normalize() },
};

export const glslNoise = /* glsl */`
float h31(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float n3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
 return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
 return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*n2(p); p=p*2.03+17.1; a*=.5; } return s; }
`;

/** Chain a shader edit onto a material without clobbering earlier ones. */
export function patch(material, key, fn) {
  const prev = material.onBeforeCompile, prevKey = material.customProgramCacheKey?.() ?? '';
  material.onBeforeCompile = (s, r) => { prev?.call(material, s, r); fn(s); };
  material.customProgramCacheKey = () => `${prevKey}|${key}`;
  return material;
}

/**
 * Scenery options:
 *  wind  - sway strength; needs `flex` expression (0..1) in GLSL
 *  fade  - dither away whatever stands between the camera and the hero so they never get hidden
 *  glow  - light leaking through leaves when looking toward the sun
 */
export function scenery(material, { wind = 0, flex = '1.0', fade = true, glow = 0 } = {}) {
  return patch(material, `scenery${wind}${flex}${fade}${glow}`, (s) => {
    Object.assign(s.uniforms, shared);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime; varying vec3 vWPos;')
      .replace('#include <project_vertex>', /* glsl */`
        vec4 wp = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          wp = instanceMatrix * wp;
        #endif
        wp = modelMatrix * wp;
        ${wind ? `{ float fl = ${flex}; float ph = dot(wp.xz, vec2(.31,.23));
          wp.x += fl * ${wind.toFixed(3)} * (sin(uTime*1.1+ph) + .4*sin(uTime*3.7+ph*4.+wp.y*2.));
          wp.z += fl * ${wind.toFixed(3)} * (.7*cos(uTime*.9+ph*1.3) + .3*sin(uTime*4.3+ph*5.+wp.y*3.)); }` : ''}
        vWPos = wp.xyz;
        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWPos; uniform vec3 uPlayer; uniform vec3 uSunDir;`);
    if (fade) s.fragmentShader = s.fragmentShader.replace('#include <clipping_planes_fragment>', /* glsl */`#include <clipping_planes_fragment>
      { vec3 ax = uPlayer - cameraPosition; float L = length(ax); ax /= L;
        float t = dot(vWPos - cameraPosition, ax);
        if (t < L - .5) {
          float d = length(vWPos - cameraPosition - ax*max(t,0.));
          float keep = smoothstep(.55, 1.5, d);
          float ign = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056,.00583715))));
          if (keep < ign) discard;
        } }`);
    if (glow) s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uEvil; ${glslNoise}`)
      .replace('#include <alphatest_fragment>', /* glsl */`
        if (uEvil > 0. && n3(vWPos*2.1) < uEvil*.46) discard; // half-dead canopy
        diffuseColor.rgb = mix(diffuseColor.rgb, dot(diffuseColor.rgb, vec3(.4,.5,.1))*vec3(1.75,.42,.2), uEvil*.88);
        #include <alphatest_fragment>`);
    if (glow) s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', /* glsl */`#include <lights_fragment_end>
      { vec3 V = normalize(cameraPosition - vWPos);
        float back = pow(max(dot(-V, uSunDir), 0.), 3.);
        reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.,.95,.55) * (${glow.toFixed(2)} * (.18 + back)); }`);
  });
}

const loader = new THREE.TextureLoader();
export function tex(url, { srgb = false, repeat = true, aniso = 8 } = {}) {
  const t = loader.load(url);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = aniso;
  return t;
}
