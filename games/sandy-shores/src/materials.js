import * as THREE from 'three';

export const SUN_DIR = new THREE.Vector3(-0.5, 0.72, -0.3).normalize();
export const COL = {
  horizon: new THREE.Color(0xcdeaf6),
  mid: new THREE.Color(0x6fbdf2),
  zenith: new THREE.Color(0x1f76d6),
  sun: new THREE.Color(0xfff2d0),
};

export const GLSL_NOISE = /* glsl */ `
float sHash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float sNoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(sHash(i), sHash(i+vec2(1.0,0.0)), f.x), mix(sHash(i+vec2(0.0,1.0)), sHash(i+vec2(1.0,1.0)), f.x), f.y); }
`;

// Shared by the sculptable plot and the surrounding beach.
export function makeSandMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.96, metalness: 0 });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
attribute float pack;
varying float vPack; varying vec3 vWPos; varying vec3 vWNrm;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vPack = pack;
vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
vWNrm = normalize(mat3(modelMatrix) * normal);`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
varying float vPack; varying vec3 vWPos; varying vec3 vWNrm;
${GLSL_NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
float sDist = length(vViewPosition);
float sNear = smoothstep(48.0, 8.0, sDist);
float sSea = smoothstep(0.62, 0.1, vWPos.y);
float sDamp = clamp(max(vPack * 0.62, sSea), 0.0, 1.0);
vec3 sCol = mix(vec3(0.905, 0.765, 0.535), vec3(0.72, 0.565, 0.355), sDamp);
vec2 sP = vWPos.xz + vWPos.y * vec2(0.37, 0.61);
float sGrain = sNoise(sP * 70.0) * 0.6 + sHash(floor(sP * 240.0)) * 0.4;
float sBroad = sNoise(vWPos.xz * 0.55) * 0.6 + sNoise(vWPos.xz * 2.3) * 0.4;
sCol *= 0.9 + 0.16 * sBroad;
sCol *= 1.0 + (sGrain - 0.5) * 0.3 * sNear;
float sSteep = clamp(1.0 - vWNrm.y, 0.0, 1.0);
sCol *= 1.0 - 0.055 * sSteep * (0.5 + 0.5 * sin(vWPos.y * 46.0 + sBroad * 5.0));
float sSpark = step(0.9972, sHash(floor(sP * 150.0))) * sNear * (1.0 - sDamp * 0.7);
diffuseColor.rgb = sCol;`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = mix(roughness, 0.32, sSea * 0.9);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
vec2 sG = floor(sP * 110.0);
normal = normalize(normal + (vec3(sHash(sG), sHash(sG + 7.3), sHash(sG + 13.7)) - 0.5) * 0.3 * sNear);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
totalEmissiveRadiance += vec3(1.0, 0.95, 0.8) * sSpark * 0.55;`);
  };
  return m;
}

export function std(color, opts = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0, ...opts });
}
