import * as THREE from 'three';
import { SIZE, N, WATER, POND, heights, heightTex, maskTex, glslMapUv } from './layout.js';
import { patch, tex, shared, glslNoise } from '../util.js';
import grassUrl from '../assets/ground_grass.webp';
import dirtUrl from '../assets/ground_dirt.webp';
import dirtNUrl from '../assets/ground_dirt_n.webp';
import leavesUrl from '../assets/ground_leaves.webp';
import leavesNUrl from '../assets/ground_leaves_n.webp';
import waterNUrl from '../assets/water_n.webp';

export function makeGround() {
  const g = new THREE.PlaneGeometry(SIZE, SIZE, N, N).rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, heights[i]);
  g.computeVertexNormals();
  g.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from({ length: p.count * 2 }, (_, i) => p.array[(i >> 1) * 3 + (i & 1) * 2] / 3), 2));

  const m = new THREE.MeshStandardMaterial({
    map: tex(dirtUrl, { srgb: true }), normalMap: tex(dirtNUrl), normalScale: new THREE.Vector2(1.2, 1.2), roughness: 1,
  });
  // Requested up front, so the loader waits for them.
  const grassTex = tex(grassUrl, { srgb: true }), leafTex = tex(leavesUrl, { srgb: true }), leafN = tex(leavesNUrl);
  patch(m, 'ground', (s) => {
    Object.assign(s.uniforms, shared, { tGrass: { value: grassTex }, tLeaf: { value: leafTex }, tLeafN: { value: leafN }, tMask: { value: maskTex } });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vW; uniform sampler2D tGrass, tMask, tLeaf, tLeafN; vec4 gMask; float gLitter; uniform float uEvil, uTime; ${glslNoise} ${glslMapUv}`)
      .replace('#include <map_fragment>', /* glsl */`
        gMask = texture2D(tMask, mapUv(vW.xz));
        float big = fbm(vW.xz*.12), mid = fbm(vW.xz*.9+7.);
        // two scales of each photo texture, so tiling never shows
        vec3 dirt = mix(texture2D(map, vMapUv).rgb, texture2D(map, vMapUv.yx*.23+.3).rgb, .45) * 1.55;
        vec3 grs = mix(texture2D(tGrass, vMapUv*1.1).rgb, texture2D(tGrass, vMapUv.yx*.27).rgb, .45);
        grs *= mix(vec3(1.3,1.7,.85), vec3(1.6,1.7,.85), big);
        vec3 litter = mix(texture2D(tLeaf, vMapUv*1.3).rgb, texture2D(tLeaf, vMapUv.yx*.41).rgb, .3) * mix(vec3(1.7,1.6,1.4), vec3(2.7,2.2,1.5), mid);
        float hgt = dot(texture2D(map, vMapUv).rgb, vec3(.6));
        gLitter = smoothstep(.25,.75, gMask.b + (hgt-.12)*1.2);
        vec3 c = mix(grs, litter, gLitter); gLitter *= 1.-smoothstep(.3,.7, gMask.r);
        c = mix(c, dirt*vec3(1.12,1.,.82), smoothstep(.3,.7, gMask.r + (mid-.45)*.5));
        c *= mix(1., .42, gMask.a);
        c *= .78 + .5*mid;
        c = mix(c, dot(c,vec3(.45))*vec3(.92,.66,.6), uEvil*.85);
        diffuseColor.rgb *= c;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(1., .38, gMask.a);')
      .replace('#include <emissivemap_fragment>', /* glsl */`#include <emissivemap_fragment>
        if (uEvil > 0.) { // embers glowing up through cracks
          vec2 q = vW.xz*.55 + fbm(vW.xz*.8)*1.3; float v = abs(n2(q)-.5) + abs(n2(q*2.3+9.)-.5)*.35;
          float crack = smoothstep(.05,.0,v) * smoothstep(.42,.6,fbm(vW.xz*.09+3.)) * (1.-gMask.a);
          totalEmissiveRadiance += vec3(2.6,.42,.06)*crack*uEvil*(.65+.35*sin(uTime*1.7+vW.x)); }`)
      .replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replaceAll('texture2D( normalMap, vNormalMapUv )', 'mix(texture2D(normalMap, vNormalMapUv), texture2D(tLeafN, vNormalMapUv*1.3), gLitter)'));
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.receiveShadow = true;
  return mesh;
}

export function makePond() {
  const g = new THREE.CircleGeometry(POND.r * 1.75, 64).rotateX(-Math.PI / 2);
  const m = new THREE.MeshStandardMaterial({ color: 0x12291f, roughness: 0.05, metalness: 0.0, envMapIntensity: 0.85, transparent: true, depthWrite: false });
  const ripples = tex(waterNUrl);
  patch(m, 'pond', (s) => {
    Object.assign(s.uniforms, shared, { tH: { value: heightTex }, tN: { value: ripples } });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vW; uniform sampler2D tH, tN; uniform float uTime, uEvil; uniform vec3 uPlayer; ${glslNoise} ${glslMapUv}`)
      .replace('#include <normal_fragment_maps>', /* glsl */`
        vec2 w1 = texture2D(tN, vW.xz*.11+uTime*vec2(.012,.008)).xy*2.-1.;
        vec2 w2 = texture2D(tN, vW.zx*.27-uTime*vec2(.017,.011)).xy*2.-1.;
        vec2 w = (w1+w2)*.075;
        vec2 dp = vW.xz-uPlayer.xz; float dl = length(dp);
        if (uPlayer.y-.9 < ${WATER.toFixed(2)}+.1) w += normalize(dp+1e-4)*sin(dl*14.-uTime*9.)*.12*smoothstep(2.6,.2,dl);
        normal = normalize((viewMatrix*vec4(w.x,1.,w.y,0.)).xyz);`)
      .replace('#include <opaque_fragment>', /* glsl */`
        float dep = ${WATER.toFixed(2)} - texture2D(tH, mapUv(vW.xz)).r;
        if (dep < 0.) discard;
        float fr = pow(1.-max(dot(normal, normalize(vViewPosition)),0.), 4.);
        float foam = smoothstep(.12,.0,dep + .05*n2(vW.xz*6.+uTime*.4));
        outgoingLight += foam*.16; outgoingLight = mix(outgoingLight, outgoingLight*vec3(1.5,.3,.28)+vec3(.05,0.,.005), uEvil);
        diffuseColor.a = clamp(smoothstep(0.,1.1,dep)*.74 + fr*.5 + foam*.2, 0., .97);
        #include <opaque_fragment>`);
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.position.set(POND.x, WATER, POND.z);
  mesh.receiveShadow = true;
  return mesh;
}
