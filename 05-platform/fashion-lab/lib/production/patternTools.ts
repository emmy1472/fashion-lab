/**
 * Production pattern tools (pure functions): walking a seam, notch placement and transfer,
 * and darts.
 *
 * Walking: two sewn edges are compared by arc length from their start (one may run the other
 * way). Notches are stored on each edge as fractions of its length (PatternEdge.notches).
 */

import type { PatternEdge, PatternPiece, Point2D, SewingRelationship } from './types';
import { edgePoints, edgeRange, newId, refreshPiece } from './patternEdit';

const dist = (a: Point2D, b: Point2D) => Math.hypot(a.x - b.x, a.y - b.y);

/** Point and unit tangent at arc distance `s` (mm) from the edge's start. */
export function pointAlong(piece: PatternPiece, edge: PatternEdge, s: number): { p: Point2D; t: Point2D } {
  const pts = edgePoints(piece, edge);
  let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    const d = dist(pts[i - 1], pts[i]);
    if (acc + d >= s || i === pts.length - 1) {
      const k = d > 1e-9 ? Math.min(1, Math.max(0, (s - acc) / d)) : 0;
      const t = d > 1e-9 ? { x: (pts[i].x - pts[i - 1].x) / d, y: (pts[i].y - pts[i - 1].y) / d } : { x: 1, y: 0 };
      return { p: { x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * k, y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * k }, t };
    }
    acc += d;
  }
  return { p: pts[0], t: { x: 1, y: 0 } };
}

/** Default walking direction of a seam: edge B runs backwards when exactly one side is flagged reversed. */
export const seamReversed = (rel: SewingRelationship) => !!rel.edgeA.reverse !== !!rel.edgeB.reverse;

export interface WalkState {
  a: { piece: PatternPiece; edge: PatternEdge; s: number; p: Point2D; t: Point2D };
  b: { piece: PatternPiece; edge: PatternEdge; s: number; p: Point2D; t: Point2D };
  /** how far edge B is longer (+) or shorter (−) than A, mm */
  diffMm: number;
}

/** Positions on both sides of a seam after walking `s` mm along edge A. */
export function walkSeam(pieces: PatternPiece[], rel: SewingRelationship, s: number, flip = false): WalkState | null {
  const pa = pieces.find((p) => p.id === rel.edgeA.pieceId);
  const pb = pieces.find((p) => p.id === rel.edgeB.pieceId);
  const ea = pa?.boundary.find((e) => e.id === rel.edgeA.edgeId);
  const eb = pb?.boundary.find((e) => e.id === rel.edgeB.edgeId);
  if (!pa || !pb || !ea || !eb) return null;
  const sa = Math.max(0, Math.min(ea.arcLength, s));
  const reversed = seamReversed(rel) !== flip;
  const sbRaw = Math.min(eb.arcLength, sa);
  const sb = reversed ? eb.arcLength - sbRaw : sbRaw;
  return {
    a: { piece: pa, edge: ea, s: sa, ...pointAlong(pa, ea, sa) },
    b: { piece: pb, edge: eb, s: sb, ...pointAlong(pb, eb, sb) },
    diffMm: eb.arcLength - ea.arcLength,
  };
}

const setNotches = (pieces: PatternPiece[], pieceId: string, edgeId: string, f: (n: number[], e: PatternEdge) => number[]) =>
  pieces.map((p) =>
    p.id !== pieceId ? p : { ...p, boundary: p.boundary.map((e) => (e.id === edgeId ? { ...e, notches: f(e.notches ?? [], e).sort((x, y) => x - y) } : e)) }
  );

const near = (list: number[], v: number) => list.some((x) => Math.abs(x - v) < 0.005);

/** Adds a matching notch to both sides of a seam at the walked position. */
export function addNotchPair(pieces: PatternPiece[], rel: SewingRelationship, s: number, flip = false): PatternPiece[] {
  const w = walkSeam(pieces, rel, s, flip);
  if (!w) return pieces;
  const fa = w.a.edge.arcLength > 0 ? w.a.s / w.a.edge.arcLength : 0;
  const fb = w.b.edge.arcLength > 0 ? w.b.s / w.b.edge.arcLength : 0;
  let out = setNotches(pieces, w.a.piece.id, w.a.edge.id, (n) => (near(n, fa) ? n : [...n, fa]));
  out = setNotches(out, w.b.piece.id, w.b.edge.id, (n) => (near(n, fb) ? n : [...n, fb]));
  return out;
}

/** Removes the notches nearest the walked position on both sides (within 1 cm). */
export function removeNotchPair(pieces: PatternPiece[], rel: SewingRelationship, s: number, flip = false): PatternPiece[] {
  const w = walkSeam(pieces, rel, s, flip);
  if (!w) return pieces;
  const drop = (n: number[], e: PatternEdge, at: number) => n.filter((x) => Math.abs(x * e.arcLength - at) > 10);
  let out = setNotches(pieces, w.a.piece.id, w.a.edge.id, (n, e) => drop(n, e, w.a.s));
  out = setNotches(out, w.b.piece.id, w.b.edge.id, (n, e) => drop(n, e, w.b.s));
  return out;
}

/**
 * Notch transfer: copies the notches of one side onto the other at the same walked distance
 * (replacing the other side's notches), so both pieces match when sewn.
 */
export function transferNotches(pieces: PatternPiece[], rel: SewingRelationship, from: 'a' | 'b', flip = false): PatternPiece[] {
  const w0 = walkSeam(pieces, rel, 0, flip);
  if (!w0) return pieces;
  const src = from === 'a' ? w0.a.edge : w0.b.edge;
  const reversed = seamReversed(rel) !== flip;
  // distances along A of the source notches
  const alongA = (src.notches ?? []).map((f) => {
    const s = f * src.arcLength;
    if (from === 'a') return s;
    return reversed ? w0.b.edge.arcLength - s : s;
  });
  const target = from === 'a' ? w0.b : w0.a;
  const fracs = alongA
    .map((sa) => {
      const w = walkSeam(pieces, rel, sa, flip)!;
      const t = from === 'a' ? w.b : w.a;
      return t.edge.arcLength > 0 ? t.s / t.edge.arcLength : 0;
    })
    .filter((f) => f > 0.001 && f < 0.999);
  return setNotches(pieces, target.piece.id, target.edge.id, () => fracs);
}

// ───────────── darts ─────────────

function insideDir(piece: PatternPiece, p: Point2D, t: Point2D): Point2D {
  // left-hand normal, flipped if it points outside the outline
  const n = { x: -t.y, y: t.x };
  const probe = { x: p.x + n.x * 2, y: p.y + n.y * 2 };
  return pointInPolygon(probe, piece.seamLine) ? n : { x: -n.x, y: -n.y };
}

function pointInPolygon(p: Point2D, poly: Point2D[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i];
    const b = poly[j];
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y || 1e-12) + a.x) inside = !inside;
  }
  return inside;
}

export interface DartResult {
  piece: PatternPiece;
  /** the self-seam that closes the dart (sew leg 1 to leg 2) */
  seam: SewingRelationship;
}

/**
 * Cuts a dart into an edge: centred `atMm` from the edge's start, `widthMm` wide at the edge and
 * `lengthMm` deep (towards the inside of the piece). The edge is split around it, the two legs
 * become their own edges, and a seam joining the legs is returned so the dart is sewn closed in
 * the drape. Returns null if the dart does not fit on the edge.
 */
export function addDart(piece: PatternPiece, edgeId: string, atMm: number, widthMm: number, lengthMm: number): DartResult | null {
  const edge = piece.boundary.find((e) => e.id === edgeId);
  if (!edge || widthMm <= 0 || lengthMm <= 0) return null;
  const s0 = atMm - widthMm / 2;
  const s1 = atMm + widthMm / 2;
  if (s0 < 5 || s1 > edge.arcLength - 5) return null;

  const n = piece.seamLine.length;
  const { from, to } = edgeRange(piece, edge);
  // walk the edge, keeping points before s0 and after s1
  const idx: number[] = [];
  for (let i = from; ; i = (i + 1) % n) {
    idx.push(i);
    if (i === to || idx.length > n) break;
  }
  const L = pointAlong(piece, edge, s0);
  const R = pointAlong(piece, edge, s1);
  const C = pointAlong(piece, edge, atMm);
  const inward = insideDir(piece, C.p, C.t);
  const apex = { x: C.p.x + inward.x * lengthMm, y: C.p.y + inward.y * lengthMm };
  if (!pointInPolygon(apex, piece.seamLine)) return null;

  // edge points (by arc distance) before and after the dart opening
  let acc = 0;
  const before: number[] = [];
  const after: number[] = [];
  for (let k = 0; k < idx.length; k++) {
    if (k > 0) acc += dist(piece.seamLine[idx[k - 1]], piece.seamLine[idx[k]]);
    if (acc < s0 - 0.5) before.push(idx[k]);
    else if (acc > s1 + 0.5) after.push(idx[k]);
  }
  // rebuild the seam line starting at the edge's start vertex
  const edgeSet = new Set(idx);
  const rest: number[] = [];
  for (let i = (to + 1) % n; !edgeSet.has(i); i = (i + 1) % n) rest.push(i);
  const line: Point2D[] = [
    ...before.map((i) => piece.seamLine[i]),
    L.p,
    apex,
    R.p,
    ...after.map((i) => piece.seamLine[i]),
    ...rest.map((i) => piece.seamLine[i]),
  ];
  const iL = before.length;
  const iA = iL + 1;
  const iR = iL + 2;
  const iEnd = iR + after.length; // index of the edge's old end vertex
  // corner indices of every edge in the new line
  const oldIndex = (i: number) => {
    const pos = [...before, -1, -2, -3, ...after, ...rest].indexOf(i);
    return pos;
  };
  const corners = new Map<string, [number, number]>();
  for (const e of piece.boundary) {
    if (e.id === edge.id) continue;
    const r = edgeRange(piece, e);
    corners.set(e.id, [oldIndex(r.from), oldIndex(r.to)]);
  }
  const id = newId('dart');
  const partA: PatternEdge = { ...edge, id: `${edge.id}_1`, name: `${edge.name} (1)`, notches: [] };
  const leg1: PatternEdge = { ...edge, id: `${id}_l1`, name: 'Dart leg 1', edgeType: 'straight', notches: [], seamAllowance: edge.seamAllowance };
  const leg2: PatternEdge = { ...edge, id: `${id}_l2`, name: 'Dart leg 2', edgeType: 'straight', notches: [], seamAllowance: edge.seamAllowance };
  const partB: PatternEdge = { ...edge, id: `${edge.id}_2`, name: `${edge.name} (2)`, notches: [] };
  corners.set(partA.id, [0, iL]);
  corners.set(leg1.id, [iL, iA]);
  corners.set(leg2.id, [iA, iR]);
  corners.set(partB.id, [iR, iEnd]);
  const k = piece.boundary.indexOf(edge);
  const boundary = [...piece.boundary.slice(0, k), partA, leg1, leg2, partB, ...piece.boundary.slice(k + 1)];
  const next = refreshPiece({ ...piece, seamLine: line, boundary }, corners);
  const seam: SewingRelationship = {
    id: newId('seam'),
    name: `${piece.name} dart`,
    edgeA: { pieceId: piece.id, edgeId: leg1.id },
    edgeB: { pieceId: piece.id, edgeId: leg2.id, reverse: true },
    seamType: 'plain',
    seamAllowance: edge.seamAllowance ?? 10,
    lengthDifference: 0,
    toleranceMm: 3,
    isValid: true,
  };
  return { piece: next, seam };
}
