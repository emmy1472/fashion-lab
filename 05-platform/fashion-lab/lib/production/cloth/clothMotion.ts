/**
 * Idle cloth motion for a draped garment: a light breeze, computed in the vertex shader.
 *
 * Every vertex carries `aFree` (0 where the fabric rests on the body — shoulders, chest — up to
 * 1 where it hangs free: hem, sleeve openings, loose back) and `aDir` (the direction it may
 * swing, the surface normal). The displacement is a few millimetres of layered, slowly gusting
 * waves, so the garment reads as fabric in still studio air rather than a frozen shell.
 */

import * as THREE from 'three';

export interface ClothMotion {
  uniforms: { uTime: { value: number }; uAmp: { value: number } };
  /** Adds the breeze to a material (call for every material the garment uses). */
  apply(mat: THREE.Material): void;
  /** Breeze strength, metres (fades smoothly to the new value). */
  setAmplitude(amp: number): void;
  /** Advances time; call once per rendered frame (e.g. from a mesh's onBeforeRender). */
  tick(): void;
}

const VERTEX_DECL = /* glsl */ `
attribute float aFree;
attribute vec3 aDir;
uniform float uTime;
uniform float uAmp;
`;

const VERTEX_DISPLACE = /* glsl */ `
#include <begin_vertex>
{
  vec3 p = position;
  float gust = 0.65 + 0.35 * sin(uTime * 0.37) * sin(uTime * 0.23 + 1.3);
  float wave =
      0.55 * sin(uTime * 1.6 + p.y * 9.0 + p.x * 4.0)
    + 0.30 * sin(uTime * 2.7 + p.y * 21.0 - p.z * 8.0)
    + 0.15 * sin(uTime * 4.1 + p.x * 17.0 + p.y * 13.0);
  float d = uAmp * aFree * gust * wave;
  transformed += aDir * d;
  // the breeze also carries the fabric a little sideways, lagging lower down
  transformed.x += uAmp * 0.45 * aFree * gust * sin(uTime * 1.1 + p.y * 5.0);
}
`;

export function createClothMotion(amp = 0.0035): ClothMotion {
  const uniforms = { uTime: { value: 0 }, uAmp: { value: amp } };
  let target = amp;
  let last = performance.now();
  return {
    uniforms,
    apply(mat) {
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.uTime = uniforms.uTime;
        shader.uniforms.uAmp = uniforms.uAmp;
        shader.vertexShader = VERTEX_DECL + shader.vertexShader.replace('#include <begin_vertex>', VERTEX_DISPLACE);
      };
      mat.customProgramCacheKey = () => 'cloth-motion-v1';
      mat.needsUpdate = true;
    },
    setAmplitude(a) {
      target = a;
    },
    tick() {
      const now = performance.now();
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      uniforms.uTime.value += dt;
      uniforms.uAmp.value += (target - uniforms.uAmp.value) * Math.min(1, dt * 2);
    },
  };
}

/** Sets the motion attributes on a geometry. */
export function setMotionAttributes(geo: THREE.BufferGeometry, free: Float32Array, dir: Float32Array) {
  geo.setAttribute('aFree', new THREE.BufferAttribute(free, 1));
  geo.setAttribute('aDir', new THREE.BufferAttribute(dir, 3));
}
