/**
 * Pattern editing operations on the shared PatternPiece format (pure functions).
 *
 * A piece's outline is its `seamLine` polyline (mm, closed); its `boundary` edges each run
 * between two corner vertices of that polyline. Curves are densely sampled polylines, so the
 * editor reshapes them by moving a point with a smooth falloff on its neighbours (proportional
 * editing) instead of exposing Bézier handles. After every edit the edge lengths and the cut
 * line (seam allowance) are recomputed, so cutting, DXF export and the drape stay consistent.
 */

import type { PatternEdge, PatternPiece, Point2D, SewingRelationship } from './types';

const dist = (a: Point2D, b: Point2D) => Math.hypot(a.x - b.x, a.y - b.y);
const same = (a: Point2D, b: Point2D) => Math.abs(a.x - b.x) < 1e-6 && Math.abs(a.y - b.y) < 1e-6;
const pt = (x: number, y: number): Point2D => ({ x, y });

/** Index range of an edge on the seam line: start vertex → end vertex (wrapping). */
export function edgeRange(piece: PatternPiece, edge: PatternEdge): { from: number; to: number } {
  const n = piece.seamLine.length;
  const find = (p: Point2D) => {
    let best = 0;
    let bd = Infinity;
    for (let i = 0; i < n; i++) {
      const d = dist(piece.seamLine[i], p);
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  };
  return { from: find(edge.startPoint), to: find(edge.endPoint) };
}

/** Vertex indices of an edge, start → end inclusive. */
export function edgeIndices(piece: PatternPiece, edge: PatternEdge): number[] {
  const n = piece.seamLine.length;
  const { from, to } = edgeRange(piece, edge);
  const out: number[] = [];
  for (let i = from; ; i = (i + 1) % n) {
    out.push(i);
    if (i === to || out.length > n) break;
  }
  return out;
}

export function edgePoints(piece: PatternPiece, edge: PatternEdge): Point2D[] {
  return edgeIndices(piece, edge).map((i) => piece.seamLine[i]);
}

const polyLength = (pts: Point2D[]) => pts.reduce((s, p, i) => (i ? s + dist(pts[i - 1], p) : 0), 0);

/** Outward offset of a closed polygon (miter joins, capped) — the cut line. */
export function offsetPolygon(pts: Point2D[], d: number): Point2D[] {
  const n = pts.length;
  if (n < 3) return pts.slice();
  // orientation: positive area = counter-clockwise in y-down screen space means clockwise visually
  let area = 0;
  for (let i = 0, j = n - 1; i < n; j = i++) area += (pts[j].x - pts[i].x) * (pts[j].y + pts[i].y);
  const sgn = area > 0 ? 1 : -1;
  const out: Point2D[] = [];
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const n1 = normal(p0, p1, sgn);
    const n2 = normal(p1, p2, sgn);
    let mx = n1.x + n2.x;
    let my = n1.y + n2.y;
    const ml = Math.hypot(mx, my) || 1;
    mx /= ml;
    my /= ml;
    const cos = mx * n1.x + my * n1.y;
    const k = Math.min(3, 1 / Math.max(0.2, cos)); // cap long miters at sharp corners
    out.push(pt(p1.x + mx * d * k, p1.y + my * d * k));
  }
  return out;
}
function normal(a: Point2D, b: Point2D, sgn: number) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const l = Math.hypot(dx, dy) || 1;
  return { x: (-dy / l) * sgn, y: (dx / l) * sgn };
}

/** Recomputes edge endpoints/lengths and the cut line after the seam line changed. */
export function refreshPiece(piece: PatternPiece, cornerIdx?: Map<string, [number, number]>): PatternPiece {
  const boundary = piece.boundary.map((e) => {
    const r = cornerIdx?.get(e.id);
    const startPoint = r ? piece.seamLine[r[0]] : e.startPoint;
    const endPoint = r ? piece.seamLine[r[1]] : e.endPoint;
    const withPts = { ...e, startPoint, endPoint, controlPoints: undefined };
    return { ...withPts, arcLength: polyLength(edgePoints(piece, withPts)) };
  });
  const updated = { ...piece, boundary };
  const sa = Math.max(0, ...piece.boundary.map((e) => e.seamAllowance ?? 10).slice(0, 1));
  return { ...updated, cutLine: offsetPolygon(piece.seamLine, sa || 10) };
}

/** Edge-corner index map, captured before the seam line is modified. */
function cornerMap(piece: PatternPiece) {
  const m = new Map<string, [number, number]>();
  for (const e of piece.boundary) {
    const r = edgeRange(piece, e);
    m.set(e.id, [r.from, r.to]);
  }
  return m;
}

const isCorner = (piece: PatternPiece, i: number) =>
  piece.boundary.some((e) => same(e.startPoint, piece.seamLine[i]) || same(e.endPoint, piece.seamLine[i]));

/**
 * Moves seam-line vertex `i` by (dx, dy). Corners move alone; points on a curve drag their
 * neighbours (up to the edge's corners) with a smooth falloff over `radiusMm`.
 */
export function moveVertex(piece: PatternPiece, i: number, dx: number, dy: number, radiusMm = 60): PatternPiece {
  const corners = cornerMap(piece);
  const n = piece.seamLine.length;
  const line = piece.seamLine.map((p) => ({ ...p }));
  line[i] = pt(line[i].x + dx, line[i].y + dy);
  if (!isCorner(piece, i) && radiusMm > 0) {
    for (const dir of [1, -1]) {
      let acc = 0;
      for (let k = 1; k < n; k++) {
        const j = (i + dir * k + n) % n;
        const prev = (i + dir * (k - 1) + n) % n;
        acc += dist(piece.seamLine[prev], piece.seamLine[j]);
        if (acc >= radiusMm || isCorner(piece, j)) break;
        const t = acc / radiusMm;
        const w = 1 - t * t * (3 - 2 * t);
        line[j] = pt(line[j].x + dx * w, line[j].y + dy * w);
      }
    }
  }
  return refreshPiece({ ...piece, seamLine: line }, corners);
}

/** Inserts a point on segment (i, i+1) of the seam line. */
export function insertVertex(piece: PatternPiece, i: number, p: Point2D): PatternPiece {
  const corners = cornerMap(piece);
  const line = piece.seamLine.slice();
  line.splice(i + 1, 0, p);
  // corner indices after i shift by one
  for (const [k, [a, b]] of corners) corners.set(k, [a > i ? a + 1 : a, b > i ? b + 1 : b]);
  return refreshPiece({ ...piece, seamLine: line }, corners);
}

/** Removes a (non-corner) point. Returns the piece unchanged if it is a corner or too few remain. */
export function deleteVertex(piece: PatternPiece, i: number): PatternPiece {
  if (isCorner(piece, i) || piece.seamLine.length <= 3) return piece;
  const corners = cornerMap(piece);
  const line = piece.seamLine.slice();
  line.splice(i, 1);
  for (const [k, [a, b]] of corners) corners.set(k, [a > i ? a - 1 : a, b > i ? b - 1 : b]);
  return refreshPiece({ ...piece, seamLine: line }, corners);
}

/** Turns a point into a corner, splitting the edge it lies on into two (so parts can be sewn). */
export function makeCorner(piece: PatternPiece, i: number): PatternPiece {
  if (isCorner(piece, i)) return piece;
  const e = piece.boundary.find((x) => edgeIndices(piece, x).includes(i));
  if (!e) return piece;
  const p = piece.seamLine[i];
  const a: PatternEdge = { ...e, id: `${e.id}_a`, name: `${e.name} (1)`, endPoint: p, notches: [] };
  const b: PatternEdge = { ...e, id: `${e.id}_b`, name: `${e.name} (2)`, startPoint: p, notches: [] };
  const k = piece.boundary.indexOf(e);
  const boundary = [...piece.boundary.slice(0, k), a, b, ...piece.boundary.slice(k + 1)];
  return refreshPiece({ ...piece, boundary });
}

export function translatePiece(piece: PatternPiece, dx: number, dy: number): PatternPiece {
  return { ...piece, position2D: pt(piece.position2D.x + dx, piece.position2D.y + dy) };
}

/** Mirror left-right about the piece's own centre (e.g. to make the opposite sleeve). */
export function mirrorPiece(piece: PatternPiece): PatternPiece {
  const xs = piece.seamLine.map((p) => p.x);
  const c = (Math.min(...xs) + Math.max(...xs)) / 2;
  const fx = (p: Point2D) => pt(2 * c - p.x, p.y);
  // mirroring flips winding: reverse the line and swap each edge's ends to keep orientation
  const seamLine = piece.seamLine.map(fx).reverse();
  const boundary = piece.boundary
    .map((e) => ({ ...e, startPoint: fx(e.endPoint), endPoint: fx(e.startPoint), controlPoints: undefined }))
    .reverse();
  return refreshPiece({ ...piece, seamLine, boundary, isMirrored: !piece.isMirrored });
}

let uid = 0;
export const newId = (prefix: string) => `${prefix}_${Date.now().toString(36)}${(uid++).toString(36)}`;

export function duplicatePiece(piece: PatternPiece): PatternPiece {
  const id = newId('piece');
  return {
    ...piece,
    id,
    name: `${piece.name} copy`,
    boundary: piece.boundary.map((e) => ({ ...e, id: `${e.id}_c${uid++}` })),
    position2D: pt(piece.position2D.x + 60, piece.position2D.y + 60),
  };
}

/** A new piece from a polygon (mm, piece-local); every side becomes its own edge. */
export function pieceFromPolygon(points: Point2D[], name: string, at: Point2D): PatternPiece {
  const minX = Math.min(...points.map((p) => p.x));
  const minY = Math.min(...points.map((p) => p.y));
  const line = points.map((p) => pt(p.x - minX, p.y - minY));
  const boundary: PatternEdge[] = line.map((p, i) => {
    const q = line[(i + 1) % line.length];
    return {
      id: newId('edge'),
      name: `Edge ${i + 1}`,
      edgeType: 'straight',
      startPoint: p,
      endPoint: q,
      arcLength: dist(p, q),
      seamAllowance: 10,
      notches: [],
    };
  });
  const piece: PatternPiece = {
    id: newId('piece'),
    name,
    pieceKey: 'custom',
    category: 'panel',
    boundary,
    seamLine: line,
    cutLine: [],
    grainline: { start: pt(0, 0), end: pt(0, 0), angle: 0 },
    cutCount: 1,
    isMirrored: false,
    position2D: at,
    rotation2D: 0,
    arrangement3D: { anchor: 'TORSO_FRONT', centerOffset: [0, 0, 0], cylinderRadius: 0, cylinderAngleSpan: 0, spin: 0 },
  };
  const ys = line.map((p) => p.y);
  const midX = (Math.min(...line.map((p) => p.x)) + Math.max(...line.map((p) => p.x))) / 2;
  piece.grainline = { start: pt(midX, Math.min(...ys) + 20), end: pt(midX, Math.max(...ys) - 20), angle: 0 };
  return refreshPiece(piece);
}

export function rectanglePiece(w: number, h: number, name: string, at: Point2D): PatternPiece {
  return pieceFromPolygon([pt(0, 0), pt(w, 0), pt(w, h), pt(0, h)], name, at);
}

// ───────────── seams ─────────────

export function sewEdges(
  rels: SewingRelationship[],
  pieces: PatternPiece[],
  a: { pieceId: string; edgeId: string },
  b: { pieceId: string; edgeId: string }
): SewingRelationship[] {
  if (a.pieceId === b.pieceId && a.edgeId === b.edgeId) return rels;
  const len = (r: { pieceId: string; edgeId: string }) =>
    pieces.find((p) => p.id === r.pieceId)?.boundary.find((e) => e.id === r.edgeId)?.arcLength ?? 0;
  // one seam per edge: re-sewing an edge replaces its previous seam
  const kept = rels.filter(
    (r) => !([r.edgeA, r.edgeB].some((x) => (x.pieceId === a.pieceId && x.edgeId === a.edgeId) || (x.pieceId === b.pieceId && x.edgeId === b.edgeId)))
  );
  const diff = Math.abs(len(a) - len(b));
  const pa = pieces.find((p) => p.id === a.pieceId);
  const pb = pieces.find((p) => p.id === b.pieceId);
  return [
    ...kept,
    {
      id: newId('seam'),
      name: `${pa?.name ?? 'Piece'} ↔ ${pb?.name ?? 'Piece'}`,
      edgeA: { ...a },
      edgeB: { ...b },
      seamType: 'plain',
      seamAllowance: 10,
      lengthDifference: diff,
      toleranceMm: 6,
      isValid: diff <= 6,
      warning: diff > 6 ? `Edges differ by ${diff.toFixed(0)} mm — ease or trim one side` : undefined,
    },
  ];
}

/** Drops seams whose pieces/edges no longer exist and refreshes their length checks. */
export function reconcileSeams(rels: SewingRelationship[], pieces: PatternPiece[]): SewingRelationship[] {
  const edge = (r: { pieceId: string; edgeId: string }) =>
    pieces.find((p) => p.id === r.pieceId)?.boundary.find((e) => e.id === r.edgeId);
  return rels
    .filter((r) => edge(r.edgeA) && edge(r.edgeB))
    .map((r) => {
      const diff = Math.abs(edge(r.edgeA)!.arcLength - edge(r.edgeB)!.arcLength);
      const tol = r.toleranceMm ?? 6;
      return { ...r, lengthDifference: diff, isValid: diff <= tol, warning: diff > tol ? `Edges differ by ${diff.toFixed(0)} mm` : undefined };
    });
}

/** Lays pieces out in rows on the table so none overlap. */
export function autoLayout(pieces: PatternPiece[], rowWidthMm = 1500, gapMm = 60): PatternPiece[] {
  let x = 0;
  let y = 0;
  let rowH = 0;
  return pieces.map((p) => {
    const xs = p.seamLine.map((q) => q.x);
    const ys = p.seamLine.map((q) => q.y);
    const w = Math.max(...xs) - Math.min(...xs);
    const h = Math.max(...ys) - Math.min(...ys);
    if (x > 0 && x + w > rowWidthMm) {
      x = 0;
      y += rowH + gapMm;
      rowH = 0;
    }
    const placed = { ...p, rotation2D: 0, position2D: pt(x - Math.min(...xs), y - Math.min(...ys)) };
    x += w + gapMm;
    rowH = Math.max(rowH, h);
    return placed;
  });
}

// ───────────── precise edits ─────────────

/** Moves vertex `i` to exact piece-local coordinates (mm). Moves that point alone. */
export function setVertexPosition(piece: PatternPiece, i: number, x: number, y: number): PatternPiece {
  const p = piece.seamLine[i];
  return moveVertex(piece, i, x - p.x, y - p.y, 0);
}

/**
 * Sets an edge to an exact length (mm), keeping its start corner fixed: the edge is scaled
 * about its start (straight edges stay straight, curves keep their shape) and the end corner
 * moves with it, so the next edge stretches to follow.
 */
export function setEdgeLength(piece: PatternPiece, edgeId: string, lengthMm: number): PatternPiece {
  const edge = piece.boundary.find((e) => e.id === edgeId);
  if (!edge || edge.arcLength < 1e-6 || lengthMm <= 0) return piece;
  const ix = edgeIndices(piece, edge);
  const k = lengthMm / edge.arcLength;
  const s0 = piece.seamLine[ix[0]];
  const corners = new Map<string, [number, number]>();
  for (const e of piece.boundary) {
    const r = edgeRange(piece, e);
    corners.set(e.id, [r.from, r.to]);
  }
  const line = piece.seamLine.map((p) => ({ ...p }));
  for (const i of ix.slice(1)) {
    const p = piece.seamLine[i];
    line[i] = pt(s0.x + (p.x - s0.x) * k, s0.y + (p.y - s0.y) * k);
  }
  return refreshPiece({ ...piece, seamLine: line }, corners);
}

// ───────────── linked pieces ─────────────

/** Copies an edited piece's shape onto its link-group twins (identical or mirrored). */
export function propagateToTwins(pieces: PatternPiece[], editedId: string): PatternPiece[] {
  const src = pieces.find((p) => p.id === editedId);
  if (!src?.linkGroup) return pieces;
  return pieces.map((p) => {
    if (p.id === src.id || p.linkGroup !== src.linkGroup) return p;
    const mirrored = !!p.linkMirror !== !!src.linkMirror;
    const shaped = mirrored ? mirrorPiece({ ...src, isMirrored: !p.isMirrored }) : src;
    // keep the twin's own identity: id, name, position, flags and (where the edge count still
    // matches) its edge ids, so its seams stay attached
    const sameCount = shaped.boundary.length === p.boundary.length;
    const boundary = shaped.boundary.map((e, k) => ({
      ...e,
      id: sameCount ? p.boundary[k].id : `${e.id}_${p.id.slice(-4)}`,
      name: sameCount ? p.boundary[k].name : e.name,
    }));
    return {
      ...shaped,
      id: p.id,
      name: p.name,
      pieceKey: p.pieceKey,
      category: p.category,
      isMirrored: p.isMirrored,
      linkGroup: p.linkGroup,
      linkMirror: p.linkMirror,
      position2D: p.position2D,
      rotation2D: p.rotation2D,
      arrangement3D: p.arrangement3D,
      boundary,
    };
  });
}

/** A mirrored copy that stays linked to the original (left/right twin). */
export function linkedMirrorCopy(piece: PatternPiece): { original: PatternPiece; twin: PatternPiece } {
  const group = piece.linkGroup ?? newId('link');
  const original = { ...piece, linkGroup: group };
  const copy = duplicatePiece(original);
  const twin = { ...mirrorPiece(copy), name: `${piece.name} (mirrored)`, linkGroup: group, linkMirror: !piece.linkMirror };
  return { original, twin };
}
