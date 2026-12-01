/**
 * Checks a pattern before it is draped. Errors would make the drape fail or come out wrong,
 * so they block it; warnings are shown but the drape still runs.
 */

import type { PatternPiece, SewingRelationship } from './types';

export interface PatternIssue {
  id: string;
  severity: 'error' | 'warning';
  message: string;
  pieceId?: string;
  edgeId?: string;
}

const area = (pts: { x: number; y: number }[]) => {
  let a = 0;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) a += (pts[j].x + pts[i].x) * (pts[j].y - pts[i].y);
  return Math.abs(a) / 2;
};

/** Do two segments cross (excluding shared endpoints)? */
function crosses(a: { x: number; y: number }, b: { x: number; y: number }, c: { x: number; y: number }, d: { x: number; y: number }) {
  const o = (p: typeof a, q: typeof a, r: typeof a) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  const d1 = o(c, d, a), d2 = o(c, d, b), d3 = o(a, b, c), d4 = o(a, b, d);
  return ((d1 > 1e-9 && d2 < -1e-9) || (d1 < -1e-9 && d2 > 1e-9)) && ((d3 > 1e-9 && d4 < -1e-9) || (d3 < -1e-9 && d4 > 1e-9));
}

function selfIntersects(pts: { x: number; y: number }[]) {
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n];
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue; // neighbours through the closing segment
      if (crosses(a, b, pts[j], pts[(j + 1) % n])) return true;
    }
  }
  return false;
}

export function validatePattern(pieces: PatternPiece[], rels: SewingRelationship[]): PatternIssue[] {
  const issues: PatternIssue[] = [];
  const byId = new Map(pieces.map((p) => [p.id, p]));

  for (const p of pieces) {
    if (p.seamLine.length >= 4 && selfIntersects(p.seamLine)) {
      issues.push({ id: `cross-${p.id}`, severity: 'error', message: `${p.name}: the outline crosses itself — drag the points apart`, pieceId: p.id });
      continue;
    }
    if (p.seamLine.length < 3 || area(p.seamLine) < 100) {
      issues.push({ id: `shape-${p.id}`, severity: 'error', message: `${p.name}: the outline is not a closed shape`, pieceId: p.id });
      continue;
    }
    for (const e of p.boundary) {
      if (e.arcLength < 2) {
        issues.push({ id: `short-${p.id}-${e.id}`, severity: 'warning', message: `${p.name}: edge “${e.name}” has no length`, pieceId: p.id, edgeId: e.id });
      }
    }
  }

  for (const r of rels) {
    const a = byId.get(r.edgeA.pieceId)?.boundary.find((e) => e.id === r.edgeA.edgeId);
    const b = byId.get(r.edgeB.pieceId)?.boundary.find((e) => e.id === r.edgeB.edgeId);
    if (!a || !b) {
      issues.push({ id: `dangling-${r.id}`, severity: 'error', message: `Seam “${r.name}” joins an edge that no longer exists — unpick it` });
      continue;
    }
    const diff = Math.abs(a.arcLength - b.arcLength);
    const tol = r.toleranceMm ?? 6;
    // Rib bands (neckbands, cuffs, waistbands) are cut shorter on purpose and stretched on:
    // the band side up to ~30% shorter is intended, not a mismatch.
    const pa = byId.get(r.edgeA.pieceId)!;
    const pb = byId.get(r.edgeB.pieceId)!;
    const isBand = (p: PatternPiece) => p.category === 'collar' || p.category === 'cuff' || p.category === 'waistband';
    const shorterPiece = a.arcLength < b.arcLength ? pa : pb;
    const longer = Math.max(a.arcLength, b.arcLength);
    if (pa.id !== pb.id && isBand(shorterPiece) && diff <= longer * 0.3) continue;
    if (diff > tol) {
      issues.push({
        id: `len-${r.id}`,
        severity: 'warning',
        message: `Seam “${r.name}”: edges differ by ${(diff / 10).toFixed(1)} cm (${a.arcLength > b.arcLength ? 'first' : 'second'} side longer)`,
        pieceId: r.edgeA.pieceId,
        edgeId: r.edgeA.edgeId,
      });
    }
  }

  if (pieces.length > 1) {
    if (!rels.length) {
      issues.push({ id: 'no-seams', severity: 'warning', message: 'Nothing is sewn yet — use Sew (S) to join the pieces' });
    } else {
      for (const p of pieces) {
        const sewn = rels.some((r) => (r.edgeA.pieceId === p.id || r.edgeB.pieceId === p.id) && r.edgeA.pieceId !== r.edgeB.pieceId);
        if (!sewn) issues.push({ id: `unsewn-${p.id}`, severity: 'warning', message: `${p.name} is not sewn to anything — it will be left out of the drape`, pieceId: p.id });
      }
    }
  }
  return issues;
}
