/**
 * Pattern → simulation mesh, the way CLO / Marvelous / Style3D do it:
 *   1. triangulate each flat 2D pattern piece (seam line, mm) into a cloth panel
 *   2. place the panels around the body on cylinders (torso panels around the torso,
 *      sleeves around the arms) — outside the body, nothing sewn yet
 *   3. pair the vertices of every sewing relationship; the solver then closes the seams
 *      gradually (XpbdCloth.setSeamProgress) and lets gravity drape the result.
 *
 * Both edges of a seam are resampled with the same number of segments, so seam vertices pair
 * one-to-one. Seam direction is chosen geometrically (whichever pairing is closer in 3D), which
 * makes the builder independent of the draft's `reverse` flags and of piece mirroring.
 */

import * as THREE from 'three';
import type { PatternPiece, Point2D, SewingRelationship } from '../types';
import type { BodyModel } from '../avatar3d';
import type { BodyField, ClothInput, XpbdCloth } from './xpbd';
import { defaultPlacements, type PiecePlacement, type PlacementMap } from './placement';
import { initialArrangement } from './classifyPattern';

export interface PatternClothOptions {
  /** Target edge length of the cloth mesh, mm (smaller = more vertices). */
  spacingMm?: number;
  /** Gap between the body and the placed panels before sewing, m. */
  clearance?: number;
  /** Piece categories to include when no placements are given (collars need folding: skipped). */
  categories?: string[];
  /** Where each piece starts around the body. Pieces missing from the map use the defaults. */
  placements?: PlacementMap;
}

export interface PatternCloth {
  input: ClothInput;
  /** Flat pattern coordinates (m) per vertex — the natural UVs of the garment. */
  uvs: Float32Array;
  /** Vertex range of each simulated piece. */
  pieces: { id: string; name: string; start: number; count: number }[];
  /** The placements actually used (defaults filled in). */
  placements: PlacementMap;
  /** Number of sewn vertex pairs per seam (for reporting). */
  seams: { id: string; name: string; pairs: number }[];
  /** Every pattern edge as global vertex indices (start → end), with its edge type. */
  edges: { pieceId: string; edgeId: string; edgeType: string; verts: number[] }[];
}

/* ------------------------------------------------------------------ 2D helpers */

type Vec2 = [number, number];

function polylineLength(pts: Vec2[]) {
  let L = 0;
  for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return L;
}

/** n+1 points spaced evenly along a polyline (first and last included). */
function resample(pts: Vec2[], n: number): Vec2[] {
  const total = polylineLength(pts);
  const out: Vec2[] = [pts[0]];
  let seg = 1;
  let segStart = 0;
  for (let k = 1; k < n; k++) {
    const target = (total * k) / n;
    while (seg < pts.length - 1) {
      const len = Math.hypot(pts[seg][0] - pts[seg - 1][0], pts[seg][1] - pts[seg - 1][1]);
      if (segStart + len >= target) break;
      segStart += len;
      seg++;
    }
    const a = pts[seg - 1];
    const b = pts[seg];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const t = Math.min(1, Math.max(0, (target - segStart) / len));
    out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  }
  out.push(pts[pts.length - 1]);
  return out;
}

function pointInPolygon(x: number, y: number, poly: Vec2[]) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function distToPolygon(x: number, y: number, poly: Vec2[]) {
  let best = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, ay] = poly[j];
    const [bx, by] = poly[i];
    const dx = bx - ax;
    const dy = by - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    best = Math.min(best, Math.hypot(x - ax - dx * t, y - ay - dy * t));
  }
  return best;
}

/** Bowyer–Watson Delaunay triangulation. Returns CCW triangles as index triples. */
function delaunay(pts: Vec2[]): number[] {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [x, y] of pts) {
    minX = Math.min(minX, x); minY = Math.min(minY, y);
    maxX = Math.max(maxX, x); maxY = Math.max(maxY, y);
  }
  const d = Math.max(maxX - minX, maxY - minY) * 20;
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const P: Vec2[] = [...pts, [cx - d, cy - d], [cx + d, cy - d], [cx, cy + d]];
  const n = pts.length;
  type Tri = { a: number; b: number; c: number; x: number; y: number; r2: number };
  const circum = (a: number, b: number, c: number): Tri => {
    const [ax, ay] = P[a];
    const [bx, by] = P[b];
    const [qx, qy] = P[c];
    const D = 2 * (ax * (by - qy) + bx * (qy - ay) + qx * (ay - by));
    const a2 = ax * ax + ay * ay;
    const b2 = bx * bx + by * by;
    const c2 = qx * qx + qy * qy;
    const ux = (a2 * (by - qy) + b2 * (qy - ay) + c2 * (ay - by)) / D;
    const uy = (a2 * (qx - bx) + b2 * (ax - qx) + c2 * (bx - ax)) / D;
    return { a, b, c, x: ux, y: uy, r2: (ax - ux) ** 2 + (ay - uy) ** 2 };
  };
  let tris: Tri[] = [circum(n, n + 1, n + 2)];
  for (let i = 0; i < n; i++) {
    const [px, py] = P[i];
    const edges = new Map<string, [number, number]>();
    const keep: Tri[] = [];
    for (const t of tris) {
      if ((px - t.x) ** 2 + (py - t.y) ** 2 < t.r2) {
        for (const [u, v] of [[t.a, t.b], [t.b, t.c], [t.c, t.a]] as [number, number][]) {
          const key = u < v ? `${u},${v}` : `${v},${u}`;
          if (edges.has(key)) edges.delete(key);
          else edges.set(key, [u, v]);
        }
      } else keep.push(t);
    }
    for (const [u, v] of edges.values()) keep.push(circum(u, v, i));
    tris = keep;
  }
  const out: number[] = [];
  for (const t of tris) {
    if (t.a >= n || t.b >= n || t.c >= n) continue;
    const [ax, ay] = P[t.a];
    const [bx, by] = P[t.b];
    const [qx, qy] = P[t.c];
    const cross = (bx - ax) * (qy - ay) - (by - ay) * (qx - ax);
    if (cross > 0) out.push(t.a, t.b, t.c);
    else out.push(t.a, t.c, t.b);
  }
  return out;
}

/* ------------------------------------------------------------------ piece meshing */

interface PieceMesh {
  piece: PatternPiece;
  points: Vec2[]; // mm, mirrored if the piece is mirrored
  triangles: number[];
  /** Boundary vertex indices for each edge, start → end (inclusive). */
  edgeVerts: Map<string, number[]>;
}

const meshCache = new WeakMap<PatternPiece, Map<string, PieceMesh>>();

/** Triangulates a piece once per (spacing, seam resampling); placement changes reuse it. */
function meshPieceCached(piece: PatternPiece, spacing: number, edgeSegments: Map<string, number>): PieceMesh {
  const segKey = piece.boundary.map((e) => edgeSegments.get(piece.id + ':' + e.id) ?? '-').join(',');
  const key = spacing + '|' + segKey;
  let byKey = meshCache.get(piece);
  if (!byKey) {
    byKey = new Map();
    meshCache.set(piece, byKey);
  }
  let m = byKey.get(key);
  if (!m) {
    m = meshPiece(piece, spacing, edgeSegments);
    byKey.set(key, m);
  }
  return m;
}

function meshPiece(piece: PatternPiece, spacing: number, edgeSegments: Map<string, number>): PieceMesh {
  const sx = piece.isMirrored ? -1 : 1;
  const loop: Vec2[] = piece.seamLine.map((p) => [p.x * sx, p.y]);
  const indexOf = (p: Point2D) => {
    let best = 0;
    let bestD = Infinity;
    loop.forEach(([x, y], i) => {
      const d = (x - p.x * sx) ** 2 + (y - p.y) ** 2;
      if (d < bestD) { bestD = d; best = i; }
    });
    return best;
  };

  // Boundary, edge by edge
  const points: Vec2[] = [];
  const edgeRanges: { id: string; from: number; n: number }[] = [];
  for (const edge of piece.boundary) {
    const i0 = indexOf(edge.startPoint);
    const i1 = indexOf(edge.endPoint);
    const poly: Vec2[] = [];
    for (let i = i0; ; i = (i + 1) % loop.length) {
      poly.push(loop[i]);
      if (i === i1) break;
    }
    const n = edgeSegments.get(`${piece.id}:${edge.id}`) ?? Math.max(1, Math.round(polylineLength(poly) / spacing));
    const sampled = resample(poly, n);
    edgeRanges.push({ id: edge.id, from: points.length, n });
    points.push(...sampled.slice(0, -1)); // the end point is the next edge's start
  }
  const boundaryCount = points.length;
  const boundary = points.slice();
  const edgeVerts = new Map<string, number[]>();
  for (const { id, from, n } of edgeRanges) {
    const ids: number[] = [];
    for (let k = 0; k <= n; k++) ids.push((from + k) % boundaryCount);
    edgeVerts.set(id, ids);
  }

  // Interior: triangular lattice, kept away from the boundary so no slivers form
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [x, y] of boundary) {
    minX = Math.min(minX, x); minY = Math.min(minY, y);
    maxX = Math.max(maxX, x); maxY = Math.max(maxY, y);
  }
  const rowH = (spacing * Math.sqrt(3)) / 2;
  for (let row = 0, y = minY + rowH / 2; y < maxY; row++, y += rowH) {
    for (let x = minX + (row % 2 ? spacing / 2 : 0); x < maxX; x += spacing) {
      if (pointInPolygon(x, y, boundary) && distToPolygon(x, y, boundary) > spacing * 0.6) points.push([x, y]);
    }
  }

  // Delaunay, keep triangles inside the outline
  const all = delaunay(points);
  const triangles: number[] = [];
  for (let t = 0; t < all.length; t += 3) {
    const [a, b, c] = [all[t], all[t + 1], all[t + 2]];
    const mx = (points[a][0] + points[b][0] + points[c][0]) / 3;
    const my = (points[a][1] + points[b][1] + points[c][1]) / 3;
    if (pointInPolygon(mx, my, boundary)) triangles.push(a, b, c);
  }
  return { piece, points, triangles, edgeVerts };
}

/* ------------------------------------------------------------------ 3D placement */

/** Maps flat pattern (u, v) in mm to a 3D point on a cylinder around the body part. */
type Placer = (u: number, v: number, flip: number) => THREE.Vector3;

function torsoPlacer(body: BodyModel, clearance: number, angleDeg: number, mirror: boolean, offsetMm: number): Placer {
  const L = body.levels;
  // Elliptic cylinder enclosing the torso from crotch to armpit
  let a = 0;
  let b = 0;
  for (let y = L.crotch; y <= L.armpit; y += 0.02) {
    for (let k = 0; k < 64; k++) {
      const [x, z] = body.torsoPoint((k / 64) * Math.PI * 2, y);
      a = Math.max(a, Math.abs(x));
      b = Math.max(b, Math.abs(z - body.torsoCenterZ(y)));
    }
  }
  a += clearance;
  b += clearance;
  // arc-length table along the ellipse from the front centre (φ = 0) round to the back (φ = π)
  const N = 400;
  const arc = new Float64Array(N + 1);
  for (let i = 1; i <= N; i++) {
    const p0 = ((i - 1) / N) * Math.PI;
    const p1 = (i / N) * Math.PI;
    arc[i] = arc[i - 1] + Math.hypot(a * (Math.sin(p1) - Math.sin(p0)), b * (Math.cos(p1) - Math.cos(p0)));
  }
  const phiAt = (s: number) => {
    const target = Math.min(arc[N], Math.abs(s));
    let lo = 0;
    let hi = N;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (arc[mid] < target) lo = mid;
      else hi = mid;
    }
    const t = (target - arc[lo]) / (arc[hi] - arc[lo] || 1);
    return Math.sign(s) * ((lo + t) / N) * Math.PI;
  };
  const top = L.neckBase + 0.01 + offsetMm / 1000; // pattern v = 0 is the high point shoulder
  const centre = (angleDeg * Math.PI) / 180;
  return (u, v) => {
    const phi = phiAt(u / 1000);
    // a back panel is drawn as seen from behind: mirror it so its +x lands on the front's +x side
    const ang = centre + (mirror ? -phi : phi);
    const y = top - v / 1000;
    // follow the body's posture: each height is wrapped around that row's centre
    const c = body.torsoCenterZ(Math.min(L.armpit, Math.max(L.crotch, y)));
    return new THREE.Vector3(a * Math.sin(ang), y, c + b * Math.cos(ang));
  };
}

function sleevePlacer(body: BodyModel, side: 1 | -1, widthMm: number, clearance: number, angleDeg: number, offsetMm: number): Placer {
  const arm = body.arm(side);
  const path = arm.path;
  const cum = [0];
  for (let i = 1; i < path.length; i++) cum.push(cum[i - 1] + path[i].distanceTo(path[i - 1]));
  const at = (d: number) => {
    if (d <= 0) {
      const t0 = path[1].clone().sub(path[0]).normalize();
      return { c: path[0].clone().addScaledVector(t0, d), t: t0 };
    }
    let i = 1;
    while (i < path.length - 1 && cum[i] < d) i++;
    const f = Math.min(1, (d - cum[i - 1]) / (cum[i] - cum[i - 1] || 1));
    const t = path[i].clone().sub(path[i - 1]).normalize();
    return { c: path[i - 1].clone().lerp(path[i], f), t };
  };
  const R = Math.max(widthMm / 1000 / (2 * Math.PI), arm.radius(0) + clearance);
  const up = new THREE.Vector3(0, 1, 0);
  const startOffset = -0.03 + offsetMm / 1000; // the cap crown starts just above the arm's shoulder joint
  const turn = (angleDeg * Math.PI) / 180;
  return (u, v, flip) => {
    const { c, t } = at(startOffset + v / 1000);
    const n = up.clone().addScaledVector(t, -up.dot(t)).normalize(); // top of the arm
    const bvec = new THREE.Vector3().crossVectors(t, n);
    const phi = (u / 1000 / R) * flip + turn;
    return c.addScaledVector(n, R * Math.cos(phi)).addScaledVector(bvec, R * Math.sin(phi));
  };
}

/* ------------------------------------------------------------------ builder */

/**
 * Which arm a sleeve belongs to: the side of the front-bodice armhole it is sewn to (the side
 * that armhole edge sits on in the flat front pattern, which wraps +x onto the body's left).
 */
export function armSideResolver(pieces: PatternPiece[], relationships: SewingRelationship[]) {
  const front = pieces.find((p) => p.pieceKey === 'front' || /front/i.test(p.name));
  return (piece: PatternPiece): 1 | -1 => {
    const rel = relationships.find(
      (r) =>
        (r.edgeA.pieceId === piece.id && r.edgeB.pieceId === front?.id) ||
        (r.edgeB.pieceId === piece.id && r.edgeA.pieceId === front?.id)
    );
    const edgeId = rel ? (rel.edgeA.pieceId === front?.id ? rel.edgeA.edgeId : rel.edgeB.edgeId) : null;
    const edge = edgeId ? front?.boundary.find((e) => e.id === edgeId) : undefined;
    if (!edge) return piece.pieceKey?.endsWith('_r') ? 1 : -1;
    const mx = (edge.startPoint.x + edge.endPoint.x) / 2;
    return mx >= 0 ? 1 : -1;
  };
}

export function clothFromPattern(
  pieces: PatternPiece[],
  relationships: SewingRelationship[],
  body: BodyModel,
  options: PatternClothOptions = {},
): PatternCloth {
  const spacing = options.spacingMm ?? 20;
  const categories = options.categories ?? ['bodice', 'sleeve'];
  const armSide = armSideResolver(pieces, relationships);
  // Drafted garments: placements from the draft's labels. Anything else (designer-drawn or
  // edited pieces): worked out from geometry and seams.
  const labelled = pieces.every((p) => p.pieceKey !== 'custom' && ['bodice', 'sleeve', 'collar', 'cuff', 'pocket', 'waistband'].includes(p.category));
  const defaults = labelled
    ? defaultPlacements(pieces.filter((p) => categories.includes(p.category)), relationships, armSide)
    : initialArrangement(pieces, relationships).placements;
  const placements: PlacementMap = {};
  for (const p of pieces) {
    const pl = options.placements?.[p.id] ?? defaults[p.id];
    if (pl) placements[p.id] = pl;
  }
  const used = pieces.filter((p) => placements[p.id] && placements[p.id].anchor !== 'skip');
  const usedIds = new Set(used.map((p) => p.id));
  const sewn = relationships.filter((r) => usedIds.has(r.edgeA.pieceId) && usedIds.has(r.edgeB.pieceId));

  // Both sides of a seam get the same segment count
  const edgeLen = (pieceId: string, edgeId: string) =>
    pieces.find((p) => p.id === pieceId)?.boundary.find((e) => e.id === edgeId)?.arcLength ?? 0;
  const edgeSegments = new Map<string, number>();
  for (const r of sewn) {
    const n = Math.max(1, Math.round(Math.max(edgeLen(r.edgeA.pieceId, r.edgeA.edgeId), edgeLen(r.edgeB.pieceId, r.edgeB.edgeId)) / spacing));
    edgeSegments.set(`${r.edgeA.pieceId}:${r.edgeA.edgeId}`, n);
    edgeSegments.set(`${r.edgeB.pieceId}:${r.edgeB.edgeId}`, n);
  }

  // Place each piece. Sleeves: whichever wrap direction puts their caps closest to the armholes.
  const meshes = used.map((p) => meshPieceCached(p, spacing, edgeSegments));
  const positions: number[] = [];
  const uvs: number[] = [];
  const triangles: number[] = [];
  const pieceInfo: PatternCloth['pieces'] = [];
  const offsets = new Map<string, number>();

  const placed = new Map<string, THREE.Vector3[]>();
  const autoWrap: PieceMesh[] = [];
  for (const m of meshes) {
    const pl: PiecePlacement = placements[m.piece.id];
    const clear = pl.clearanceMm / 1000;
    if (pl.anchor === 'arm-left' || pl.anchor === 'arm-right') {
      let minX = Infinity, maxX = -Infinity;
      for (const [x] of m.points) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); }
      const place = sleevePlacer(body, pl.anchor === 'arm-left' ? 1 : -1, maxX - minX, clear, pl.angleDeg, pl.offsetMm);
      if (pl.mirror === undefined) {
        // wrap direction not specified: try both, keep the one whose seams start closer
        placed.set(m.piece.id + ':+', m.points.map(([u, v]) => place(u, v, 1)));
        placed.set(m.piece.id + ':-', m.points.map(([u, v]) => place(u, v, -1)));
        autoWrap.push(m);
      } else {
        placed.set(m.piece.id, m.points.map(([u, v]) => place(u, v, pl.mirror ? -1 : 1)));
      }
    } else {
      const place = torsoPlacer(body, clear, pl.angleDeg, !!pl.mirror, pl.offsetMm);
      placed.set(m.piece.id, m.points.map(([u, v]) => place(u, v, 1)));
    }
  }
  const seamCost = (m: PieceMesh, pts: THREE.Vector3[]) => {
    let cost = 0;
    for (const r of sewn) {
      const mine = r.edgeA.pieceId === m.piece.id ? r.edgeA : r.edgeB.pieceId === m.piece.id ? r.edgeB : null;
      const other = mine === r.edgeA ? r.edgeB : r.edgeA;
      if (!mine || other.pieceId === m.piece.id) continue;
      const om = meshes.find((x) => x.piece.id === other.pieceId);
      const opts = placed.get(other.pieceId);
      const a = m.edgeVerts.get(mine.edgeId);
      const b = om?.edgeVerts.get(other.edgeId);
      if (!opts || !a || !b) continue;
      const fwd = a.reduce((s, ia, k) => s + pts[ia].distanceTo(opts[b[k]]), 0);
      const rev = a.reduce((s, ia, k) => s + pts[ia].distanceTo(opts[b[b.length - 1 - k]]), 0);
      cost += Math.min(fwd, rev);
    }
    return cost;
  };
  for (const m of autoWrap) {
    const plus = placed.get(m.piece.id + ':+')!;
    const minus = placed.get(m.piece.id + ':-')!;
    placed.set(m.piece.id, seamCost(m, plus) <= seamCost(m, minus) ? plus : minus);
  }

  for (const m of meshes) {
    const start = positions.length / 3;
    offsets.set(m.piece.id, start);
    for (const p of placed.get(m.piece.id)!) positions.push(p.x, p.y, p.z);
    for (const [u, v] of m.points) uvs.push(u / 1000, -v / 1000);
    for (const i of m.triangles) triangles.push(start + i);
    pieceInfo.push({ id: m.piece.id, name: m.piece.name, start, count: m.points.length });
  }

  const edges: PatternCloth['edges'] = [];
  for (const m of meshes) {
    const off = offsets.get(m.piece.id)!;
    for (const e of m.piece.boundary) {
      const v = m.edgeVerts.get(e.id);
      if (v) edges.push({ pieceId: m.piece.id, edgeId: e.id, edgeType: e.edgeType, verts: v.map((i) => i + off) });
    }
  }

  // Seams: pair the resampled edge vertices, picking the closer of the two directions
  const seamPairs: number[] = [];
  const seamReport: PatternCloth['seams'] = [];
  const P = (i: number) => new THREE.Vector3(positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]);
  for (const r of sewn) {
    const ma = meshes.find((m) => m.piece.id === r.edgeA.pieceId)!;
    const mb = meshes.find((m) => m.piece.id === r.edgeB.pieceId)!;
    const a = ma.edgeVerts.get(r.edgeA.edgeId)?.map((i) => i + offsets.get(ma.piece.id)!);
    const b = mb.edgeVerts.get(r.edgeB.edgeId)?.map((i) => i + offsets.get(mb.piece.id)!);
    if (!a || !b || a.length !== b.length) continue;
    const fwd = a.reduce((s, ia, k) => s + P(ia).distanceTo(P(b[k])), 0);
    const rev = a.reduce((s, ia, k) => s + P(ia).distanceTo(P(b[b.length - 1 - k])), 0);
    const bb = fwd <= rev ? b : [...b].reverse();
    let pairs = 0;
    for (let k = 0; k < a.length; k++) {
      if (a[k] === bb[k]) continue;
      seamPairs.push(a[k], bb[k]);
      pairs++;
    }
    seamReport.push({ id: r.id, name: r.name, pairs });
  }

  return {
    input: {
      positions: Float32Array.from(positions),
      triangles: Uint32Array.from(triangles),
      seams: Uint32Array.from(seamPairs),
      seamRest: new Float32Array(seamPairs.length / 2), // sewn shut
    },
    uvs: Float32Array.from(uvs),
    pieces: pieceInfo,
    placements,
    seams: seamReport,
    edges,
  };
}

/**
 * The sewing schedule used by the drape: seams close over `sewFrames` with gravity off (so the
 * panels don't sag while being pulled in), then gravity is switched on to let the shirt hang.
 * Call once per rendered frame with an increasing frame number.
 */
export function drapeStep(cloth: XpbdCloth, frame: number, field: BodyField, sewFrames = 60, gravity = -9.81) {
  if (frame === 0) cloth.setSeamProgress(0);
  cloth.setSeamProgress(Math.min(1, frame / (sewFrames * 0.75)));
  // weld at the end of sewing; 3 cm tolerance catches the underarm, where four seams meet and
  // close last — an unwelded pair there fights its welded neighbours and makes the cloth buzz
  if (frame === sewFrames) cloth.weldClosedSeams(0.03);
  cloth.params.gravity = frame < sewFrames ? 0 : gravity;
  cloth.step(1 / 60, field);
}
