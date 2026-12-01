/**
 * Turns a finished physics drape into a renderable garment: the simulated panels with fabric
 * material, consistent outward normals, smooth shading across sewn seams, and finishing — a
 * ribbed neckband plus rolled hem and cuffs along the pattern's edges.
 */

import * as THREE from 'three';
import type { FabricMaterial } from '../types';
import type { BodyModel, FittedGarment, FitReport } from '../avatar3d';
import { easeColor } from '../avatar3d';
import { createCalibratedFabricMaterial } from '../fabricTextureEngine';
import type { DrapeResult } from './drapeJob';
import { createClothMotion, setMotionAttributes, type ClothMotion } from './clothMotion';

export interface DrapedGarment extends FittedGarment {
  motion: ClothMotion;
  /**
   * Replays the simulation (panels sewn together, dropped, arms lowered) over a few seconds.
   * `onFrame` receives the simulation frame being shown (to pose the mannequin to match).
   * Returns a function that stops the replay and shows the final drape.
   */
  replay(onFrame?: (simFrame: number) => void, onDone?: () => void): () => void;
  /** Highlights one pattern piece on the garment (null clears). */
  highlightPiece(pieceId: string | null): void;
  /** Pattern piece under a raycast hit on the garment, if any. */
  pieceAt(hit: THREE.Intersection): string | null;
}

type ViewMode = 'fabric' | 'ease' | 'wireframe';

/** Distance from a point to the body surface (m), torso or arm, whichever is nearer. */
function gapToBody(body: BodyModel, x: number, y: number, z: number): number {
  let best = Infinity;
  const L = body.levels;
  if (y > L.crotch - 0.02 && y < L.chin) {
    const c = body.torsoCenterZ(y);
    let phi = Math.atan2(x, z - c);
    if (phi < 0) phi += Math.PI * 2;
    const [bx, bz] = body.torsoPoint(phi, y);
    best = Math.hypot(x, z - c) - Math.hypot(bx, bz - c);
  }
  for (const side of [1, -1] as const) {
    const arm = body.arm(side);
    const p = arm.path;
    for (let i = 0; i < p.length; i += 2) {
      const d = Math.hypot(x - p[i].x, y - p[i].y, z - p[i].z) - arm.radius(i / (p.length - 1));
      if (d < best) best = d;
    }
  }
  return best;
}

/** Joins open polylines end-to-end into one loop (nearest endpoints first). */
function joinLoop(polys: THREE.Vector3[][]): THREE.Vector3[] {
  const rest = polys.map((p) => p.slice());
  const loop = rest.shift() ?? [];
  while (rest.length) {
    const end = loop[loop.length - 1];
    let bi = 0;
    let rev = false;
    let bd = Infinity;
    rest.forEach((p, i) => {
      const d0 = p[0].distanceTo(end);
      const d1 = p[p.length - 1].distanceTo(end);
      if (d0 < bd) { bd = d0; bi = i; rev = false; }
      if (d1 < bd) { bd = d1; bi = i; rev = true; }
    });
    const next = rest.splice(bi, 1)[0];
    if (rev) next.reverse();
    loop.push(...next.slice(1));
  }
  // the ends of a ring meet at a welded seam; drop near-duplicates (a closed spline through two
  // almost coincident points kinks and twists the tube)
  while (loop.length > 3 && loop[0].distanceTo(loop[loop.length - 1]) < 0.012) loop.pop();
  const clean = [loop[0]];
  for (let i = 1; i < loop.length; i++) if (loop[i].distanceTo(clean[clean.length - 1]) > 0.004) clean.push(loop[i]);
  return clean;
}

export function createDrapedTee(result: DrapeResult, fabric: FabricMaterial, { viewMode = 'fabric' as ViewMode } = {}): DrapedGarment {
  const { cloth, positions, body } = result;
  const group = new THREE.Group();
  group.name = 'garment_tee_draped';
  const tri = Uint32Array.from(cloth.input.triangles);
  const P = positions;
  const vec = (i: number) => new THREE.Vector3(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);

  // ── consistent winding: each panel's triangles face away from the body ──
  for (const piece of cloth.pieces) {
    let out = 0;
    let inward = 0;
    for (let t = 0; t < tri.length; t += 3) {
      if (tri[t] < piece.start || tri[t] >= piece.start + piece.count) continue;
      const a = vec(tri[t]);
      const n = vec(tri[t + 1]).sub(a).cross(vec(tri[t + 2]).sub(a));
      const c = a.clone().add(vec(tri[t + 1])).add(vec(tri[t + 2])).multiplyScalar(1 / 3);
      // outward reference: away from the nearer of torso axis / arm path
      let ref = new THREE.Vector3(c.x, 0, c.z - body.torsoCenterZ(c.y));
      let bestD = gapToBody(body, c.x, c.y, c.z);
      for (const side of [1, -1] as const) {
        const path = body.arm(side).path;
        for (let i = 0; i < path.length; i += 4) {
          const d = c.distanceTo(path[i]);
          if (d < bestD + 0.05 && /sleeve/i.test(piece.name)) {
            ref = c.clone().sub(path[i]);
            bestD = d;
          }
        }
      }
      if (n.dot(ref) >= 0) out++;
      else inward++;
    }
    if (inward > out) {
      for (let t = 0; t < tri.length; t += 3) {
        if (tri[t] < piece.start || tri[t] >= piece.start + piece.count) continue;
        const k = tri[t + 1];
        tri[t + 1] = tri[t + 2];
        tri[t + 2] = k;
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(P), 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(cloth.uvs, 2));
  geo.setIndex(new THREE.BufferAttribute(tri, 1));
  geo.computeVertexNormals();

  // ── smooth shading across seams: sewn vertex pairs share one normal ──
  const N = geo.getAttribute('normal') as THREE.BufferAttribute;
  const seams = cloth.input.seams ?? new Uint32Array(0);
  for (let pass = 0; pass < 2; pass++) {
    for (let k = 0; k < seams.length; k += 2) {
      const a = seams[k];
      const b = seams[k + 1];
      const x = N.getX(a) + N.getX(b);
      const y = N.getY(a) + N.getY(b);
      const z = N.getZ(a) + N.getZ(b);
      const l = Math.hypot(x, y, z) || 1;
      N.setXYZ(a, x / l, y / l, z / l);
      N.setXYZ(b, x / l, y / l, z / l);
    }
  }
  N.needsUpdate = true;

  // ── ease colours (gap to the body) ──
  const colors = new Float32Array(P.length);
  const tmp = new THREE.Color();
  let minGap = Infinity;
  let hemY = Infinity;
  for (let v = 0; v < P.length / 3; v++) hemY = Math.min(hemY, P[v * 3 + 1]);
  const L = body.levels;
  // breeze freedom: fabric resting on the body stays put; the further it hangs, the more it moves
  const free = new Float32Array(P.length / 3);
  const smooth = (a: number, b: number, x: number) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  for (let v = 0; v < P.length / 3; v++) {
    const g = gapToBody(body, P[v * 3], P[v * 3 + 1], P[v * 3 + 2]);
    minGap = Math.min(minGap, g);
    easeColor(g, tmp).toArray(colors, v * 3);
    const hang = smooth(L.chest, hemY, P[v * 3 + 1]);
    free[v] = smooth(0.003, 0.03, g) * (0.45 + 0.55 * hang);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  setMotionAttributes(geo, free, Float32Array.from(N.array as Float32Array));
  const finalNormals = Float32Array.from(N.array as Float32Array);

  const meshes: THREE.Mesh[] = [];
  const tubes: THREE.Mesh[] = [];
  const motion = createClothMotion();
  const add = (g: THREE.BufferGeometry, name: string) => {
    const m = new THREE.Mesh(g);
    m.name = name;
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
    meshes.push(m);
    return m;
  };
  const clothMesh = add(geo, 'tee_draped');
  clothMesh.onBeforeRender = () => motion.tick();

  // ── finishing along pattern edges ──
  // each loop point remembers its cloth vertex, so the tube can inherit that vertex's motion
  type SrcPoint = THREE.Vector3 & { src?: number };
  const edgePolys = (pred: (e: DrapeResult['cloth']['edges'][number]) => boolean) =>
    cloth.edges.filter(pred).map((e) => e.verts.map((i) => Object.assign(vec(i), { src: i }) as SrcPoint));
  const tube = (pts: SrcPoint[], radius: number, name: string) => {
    if (pts.length < 4) return;
    const tg = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), Math.max(48, pts.length * 3), radius, 10, true);
    const tp = tg.getAttribute('position');
    const tFree = new Float32Array(tp.count);
    const tDir = new Float32Array(tp.count * 3);
    for (let k = 0; k < tp.count; k++) {
      let best = 0;
      let bd = Infinity;
      pts.forEach((q, qi) => {
        const d = (q.x - tp.getX(k)) ** 2 + (q.y - tp.getY(k)) ** 2 + (q.z - tp.getZ(k)) ** 2;
        if (d < bd) { bd = d; best = qi; }
      });
      const src = pts[best].src ?? 0;
      tFree[k] = free[src];
      tDir[k * 3] = finalNormals[src * 3];
      tDir[k * 3 + 1] = finalNormals[src * 3 + 1];
      tDir[k * 3 + 2] = finalNormals[src * 3 + 2];
    }
    setMotionAttributes(tg, tFree, tDir);
    tubes.push(add(tg, name));
  };
  const sleeveIds = new Set(cloth.pieces.filter((p) => /sleeve/i.test(p.name)).map((p) => p.id));
  tube(joinLoop(edgePolys((e) => e.edgeType === 'neckline' && !sleeveIds.has(e.pieceId))), 0.0075, 'tee_neckband');
  tube(joinLoop(edgePolys((e) => e.edgeType === 'hem' && !sleeveIds.has(e.pieceId))), 0.0035, 'tee_hem');
  for (const id of sleeveIds) {
    tube(joinLoop(edgePolys((e) => e.edgeType === 'hem' && e.pieceId === id)), 0.003, `tee_cuff_${id}`);
  }

  // ── fit report from the draped shape ──
  const girthAt = (y: number) => {
    const pts: [number, number][] = [];
    for (let v = 0; v < P.length / 3; v++) {
      if (Math.abs(P[v * 3 + 1] - y) < 0.012 && !cloth.pieces.some((p) => sleeveIds.has(p.id) && v >= p.start && v < p.start + p.count)) {
        pts.push([P[v * 3], P[v * 3 + 2]]);
      }
    }
    if (pts.length < 3) return 0;
    // convex hull perimeter (how a tape measure reads a garment)
    pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const cross = (o: number[], a: number[], b: number[]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const lower: [number, number][] = [];
    const upper: [number, number][] = [];
    for (const q of pts) { while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], q) <= 0) lower.pop(); lower.push(q); }
    for (let i = pts.length - 1; i >= 0; i--) { const q = pts[i]; while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], q) <= 0) upper.pop(); upper.push(q); }
    const hull = lower.slice(0, -1).concat(upper.slice(0, -1));
    return hull.reduce((s, q, i) => s + Math.hypot(q[0] - hull[(i + 1) % hull.length][0], q[1] - hull[(i + 1) % hull.length][1]), 0);
  };
  const report: FitReport = {
    chestEaseCm: Math.round((girthAt(L.chest) - body.chestGirth) * 1000) / 10,
    waistEaseCm: Math.round((girthAt(L.waist) - body.waistGirth) * 1000) / 10,
    hemEaseCm: Math.round((girthAt(hemY + 0.03) - body.torsoGirth(hemY + 0.03)) * 1000) / 10,
    minGapCm: Math.round(minGap * 1000) / 10,
  };

  const setViewMode = (mode: ViewMode) => {
    const mat = createCalibratedFabricMaterial(fabric, {
      uvScaleMeters: 1,
      wireframe: mode === 'wireframe',
      useStrainColors: mode === 'ease',
    });
    mat.side = THREE.DoubleSide;
    motion.apply(mat);
    for (const m of meshes) {
      const old = m.material as THREE.Material | undefined;
      m.material = mat;
      if (old && old !== mat && !meshes.some((o) => o !== m && o.material === old)) old.dispose();
    }
  };
  setViewMode(viewMode);

  // ── dressing replay ──
  const finalPositions = Float32Array.from(P);
  const replay = (onFrame?: (simFrame: number) => void, onDone?: () => void) => {
    const { frames, data } = result.keyframes;
    const n = finalPositions.length;
    const K = frames.length;
    if (K < 2) {
      onDone?.();
      return () => {};
    }
    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    const arr = pos.array as Float32Array;
    const secondsPerKey = 0.085; // ~5 s for the whole dressing
    let raf = 0;
    let stopped = false;
    const t0 = performance.now();
    for (const t of tubes) t.visible = false; // hem / cuff / neckband appear once the shirt is on
    motion.setAmplitude(0);
    const finish = () => {
      if (stopped) return;
      stopped = true;
      cancelAnimationFrame(raf);
      arr.set(finalPositions);
      pos.needsUpdate = true;
      (geo.getAttribute('normal') as THREE.BufferAttribute).array.set(finalNormals);
      geo.getAttribute('normal').needsUpdate = true;
      geo.computeBoundingSphere();
      for (const t of tubes) t.visible = true;
      motion.setAmplitude(0.0035);
      onFrame?.(frames[K - 1] + 1_000_000); // past the end: final pose
      onDone?.();
    };
    const step = () => {
      const u = (performance.now() - t0) / 1000 / secondsPerKey;
      if (u >= K - 1) {
        finish();
        return;
      }
      const i = Math.floor(u);
      const w = u - i;
      const a = i * n;
      const b = (i + 1) * n;
      for (let k = 0; k < n; k++) arr[k] = data[a + k] + (data[b + k] - data[a + k]) * w;
      pos.needsUpdate = true;
      geo.computeVertexNormals();
      onFrame?.(frames[i] + (frames[i + 1] - frames[i]) * w);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return finish;
  };

  // ── selection highlight: a translucent overlay over one piece's triangles ──
  // (shares the garment's vertex attributes, so it follows the breeze and the replay)
  const hlMaterial = new THREE.MeshBasicMaterial({
    color: 0x2563eb,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  motion.apply(hlMaterial);
  let hlMesh: THREE.Mesh | null = null;
  const highlightPiece = (pieceId: string | null) => {
    if (hlMesh) {
      group.remove(hlMesh);
      hlMesh.geometry.setIndex(null);
      hlMesh = null;
    }
    const piece = pieceId ? cloth.pieces.find((p) => p.id === pieceId) : null;
    if (!piece) return;
    const sub: number[] = [];
    for (let t = 0; t < tri.length; t += 3) {
      if (tri[t] >= piece.start && tri[t] < piece.start + piece.count) sub.push(tri[t], tri[t + 1], tri[t + 2]);
    }
    const hg = new THREE.BufferGeometry();
    for (const name of ['position', 'normal', 'aFree', 'aDir'] as const) {
      const a = geo.getAttribute(name);
      if (a) hg.setAttribute(name, a);
    }
    hg.setIndex(sub);
    hg.boundingSphere = geo.boundingSphere;
    hlMesh = new THREE.Mesh(hg, hlMaterial);
    hlMesh.name = 'tee_selection';
    hlMesh.renderOrder = 2;
    group.add(hlMesh);
  };
  const pieceAt = (hit: THREE.Intersection) => {
    if (hit.object !== clothMesh || !hit.face) return null;
    const v = hit.face.a;
    return cloth.pieces.find((p) => v >= p.start && v < p.start + p.count)?.id ?? null;
  };

  return { group, report, setViewMode, motion, replay, highlightPiece, pieceAt };
}
