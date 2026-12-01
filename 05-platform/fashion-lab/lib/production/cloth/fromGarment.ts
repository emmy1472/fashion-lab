/**
 * Bridges the fitted garment / body model to the XPBD solver:
 *  - samples the body into a BodyField collision proxy
 *  - welds the garment's panel meshes into one cloth mesh and sews the sleeves to the body
 */

import * as THREE from 'three';
import type { BodyModel, FittedGarment } from '../avatar3d';
import type { BodyField, ClothInput } from './xpbd';

export function buildBodyField(body: BodyModel, thetaSteps = 128, ySteps = 220): BodyField {
  const L = body.levels;
  const yMin = L.crotch - 0.02;
  const yMax = L.chin;
  // The table is looked up by the *polar* angle of a point, but torsoPoint is parameterised by a
  // superellipse angle — the two differ where the section is wider than deep. So sample each
  // contour densely, convert to polar (angle, radius), and resample onto uniform polar bins.
  const radius = new Float32Array(thetaSteps * ySteps);
  const centerZ = new Float32Array(ySteps);
  const DENSE = 512;
  const TWO_PI = Math.PI * 2;
  const angles = new Float64Array(DENSE);
  const radii = new Float64Array(DENSE);
  for (let iy = 0; iy < ySteps; iy++) {
    const y = yMin + ((yMax - yMin) * iy) / (ySteps - 1);
    const c = body.torsoCenterZ(y);
    centerZ[iy] = c;
    for (let k = 0; k < DENSE; k++) {
      const [x, z] = body.torsoPoint((k / DENSE) * TWO_PI, y);
      let a = Math.atan2(x, z - c);
      if (a < 0) a += TWO_PI;
      angles[k] = a;
      radii[k] = Math.hypot(x, z - c);
    }
    // contour angles increase monotonically with the parameter (star-shaped section); walk both
    for (let it = 0, k = 0; it < thetaSteps; it++) {
      const target = (it / thetaSteps) * TWO_PI;
      while (k < DENSE - 1 && angles[k + 1] < target && angles[k + 1] >= angles[k]) k++;
      const k1 = (k + 1) % DENSE;
      const a0 = angles[k];
      let a1 = angles[k1];
      if (a1 < a0) a1 += TWO_PI;
      let t = a1 - a0 > 1e-9 ? (target - a0) / (a1 - a0) : 0;
      if (t < 0 || t > 1) t = Math.min(1, Math.max(0, t));
      radius[iy * thetaSteps + it] = radii[k] + (radii[k1] - radii[k]) * t;
    }
  }
  return { thetaSteps, ySteps, yMin, yMax, radius, centerZ, capsules: armCapsules(body) };
}

const ARM_MARGIN = 0.008;

/** Arm collision as a chain of tapered capsules (8 floats each: a, b, ra, rb). Depends on the pose only. */
export function armCapsules(body: BodyModel): Float32Array {
  const caps: number[] = [];
  for (const side of [1, -1] as const) {
    const arm = body.arm(side);
    const r = arm.outerRadius ?? arm.radius;
    const step = 3;
    for (let i = 0; i + step < arm.path.length; i += step) {
      const a = arm.path[i];
      const b = arm.path[i + step];
      const ta = i / (arm.path.length - 1);
      const tb = (i + step) / (arm.path.length - 1);
      // + margin: the elbow bulges up to ~1 cm past the measured envelope between samples
      caps.push(a.x, a.y, a.z, b.x, b.y, b.z, r(ta) + ARM_MARGIN, r(tb) + ARM_MARGIN);
    }
  }
  return Float32Array.from(caps);
}

export interface GarmentCloth {
  input: ClothInput;
  /** Texture coordinates per welded vertex. */
  uvs: Float32Array;
  /** Simulated meshes in the garment group (their geometries are replaced by the cloth). */
  sourceNames: string[];
}

function torsoCenter(field: BodyField, y: number): number {
  if (!field.centerZ) return 0;
  const fy = Math.min(field.ySteps - 1.0001, Math.max(0, ((y - field.yMin) / (field.yMax - field.yMin)) * (field.ySteps - 1)));
  const y0 = Math.floor(fy);
  return field.centerZ[y0] + (field.centerZ[y0 + 1] - field.centerZ[y0]) * (fy - y0);
}

/** Torso radius from the body field (bilinear), for setup-time inside/outside tests. */
function torsoRadius(field: BodyField, x: number, y: number, z0: number): number {
  if (y <= field.yMin || y >= field.yMax) return 0;
  const z = z0 - torsoCenter(field, y);
  let th = Math.atan2(x, z);
  if (th < 0) th += Math.PI * 2;
  const fy = ((y - field.yMin) / (field.yMax - field.yMin)) * (field.ySteps - 1);
  const ft = (th / (Math.PI * 2)) * field.thetaSteps;
  const y0 = Math.min(field.ySteps - 2, Math.floor(fy));
  const t0 = Math.floor(ft) % field.thetaSteps;
  const t1 = (t0 + 1) % field.thetaSteps;
  const wy = fy - y0;
  const wt = ft - Math.floor(ft);
  const r = field.radius;
  const T = field.thetaSteps;
  return (
    (r[y0 * T + t0] * (1 - wt) + r[y0 * T + t1] * wt) * (1 - wy) +
    (r[(y0 + 1) * T + t0] * (1 - wt) + r[(y0 + 1) * T + t1] * wt) * wy
  );
}

/**
 * Welds tee_body + both sleeves into a single cloth mesh. Sleeve vertices that lie inside the
 * torso are removed (a set-in sleeve starts at the armhole, not inside the body) and the
 * sleeve's new top edge is sewn to the nearest bodice vertices.
 */
export function clothInputFromGarment(garment: FittedGarment, field?: BodyField): GarmentCloth {
  const names = ['tee_body', 'tee_sleeve_1', 'tee_sleeve_-1'];
  const raw: number[] = [];
  const rawUv: number[] = [];
  const rawTris: number[] = [];
  const weldMap = new Map<string, number>();
  let bodyVertexCount = 0;

  for (const name of names) {
    const mesh = garment.group.getObjectByName(name) as THREE.Mesh | undefined;
    if (!mesh) continue;
    const g = mesh.geometry;
    const pa = g.getAttribute('position');
    const ua = g.getAttribute('uv');
    const index = g.getIndex();
    const local: number[] = new Array(pa.count);
    for (let i = 0; i < pa.count; i++) {
      const x = pa.getX(i);
      const y = pa.getY(i);
      const z = pa.getZ(i);
      const key = `${name}:${Math.round(x * 1e5)},${Math.round(y * 1e5)},${Math.round(z * 1e5)}`;
      let id = weldMap.get(key);
      if (id === undefined) {
        id = raw.length / 3;
        raw.push(x, y, z);
        rawUv.push(ua ? ua.getX(i) : 0, ua ? ua.getY(i) : 0);
        weldMap.set(key, id);
      }
      local[i] = id;
    }
    if (name === 'tee_body') bodyVertexCount = raw.length / 3;
    if (!index) continue;
    for (let t = 0; t < index.count; t += 3) {
      const a = local[index.getX(t)];
      const b = local[index.getX(t + 1)];
      const c = local[index.getX(t + 2)];
      if (a !== b && b !== c && a !== c) rawTris.push(a, b, c);
    }
  }

  // Drop sleeve vertices inside the torso
  const count = raw.length / 3;
  const dropped = new Uint8Array(count);
  if (field) {
    for (let v = bodyVertexCount; v < count; v++) {
      const x = raw[v * 3];
      const y = raw[v * 3 + 1];
      const z = raw[v * 3 + 2];
      if (Math.hypot(x, z - torsoCenter(field, y)) < torsoRadius(field, x, y, z) + 0.004) dropped[v] = 1;
    }
  }
  const remap = new Int32Array(count).fill(-1);
  const positions: number[] = [];
  const uvs: number[] = [];
  for (let v = 0; v < count; v++) {
    if (dropped[v]) continue;
    remap[v] = positions.length / 3;
    positions.push(raw[v * 3], raw[v * 3 + 1], raw[v * 3 + 2]);
    uvs.push(rawUv[v * 2], rawUv[v * 2 + 1]);
  }
  const triangles: number[] = [];
  const edgeVerts = new Set<number>(); // kept sleeve vertices that lost a neighbour = new top edge
  for (let t = 0; t < rawTris.length; t += 3) {
    const a = rawTris[t];
    const b = rawTris[t + 1];
    const c = rawTris[t + 2];
    if (dropped[a] || dropped[b] || dropped[c]) {
      for (const v of [a, b, c]) if (!dropped[v] && v >= bodyVertexCount) edgeVerts.add(remap[v]);
      continue;
    }
    triangles.push(remap[a], remap[b], remap[c]);
  }

  // Sew the sleeve top edge to the nearest bodice vertices (brute force; setup only)
  const seams: number[] = [];
  const seamRest: number[] = [];
  for (const s of edgeVerts) {
    let best = -1;
    let bestD = Infinity;
    const sx = positions[s * 3];
    const sy = positions[s * 3 + 1];
    const sz = positions[s * 3 + 2];
    for (let b = 0; b < bodyVertexCount; b++) {
      const d = (positions[b * 3] - sx) ** 2 + (positions[b * 3 + 1] - sy) ** 2 + (positions[b * 3 + 2] - sz) ** 2;
      if (d < bestD) {
        bestD = d;
        best = b;
      }
    }
    if (best >= 0) {
      seams.push(s, best);
      seamRest.push(Math.sqrt(bestD));
    }
  }

  return {
    input: {
      positions: Float32Array.from(positions),
      triangles: Uint32Array.from(triangles),
      seams: Uint32Array.from(seams),
      seamRest: Float32Array.from(seamRest),
    },
    uvs: Float32Array.from(uvs),
    sourceNames: names,
  };
}
