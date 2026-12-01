/**
 * Contract for AI pattern arrangement: what the browser sends (a compact, numeric description
 * of the pattern) and the structured answer Claude returns (a placement per piece).
 */

import { z } from 'zod';
import type { PatternPiece, SewingRelationship } from '../types';
import type { PlacementMap } from '../cloth/placement';

// ───────────── request ─────────────

export const ArrangeRequestSchema = z.object({
  garmentCategory: z.string().max(60),
  body: z.object({ gender: z.enum(['female', 'male']), heightCm: z.number() }),
  pieces: z
    .array(
      z.object({
        id: z.string().max(80),
        name: z.string().max(120),
        category: z.string().max(40),
        pieceKey: z.string().max(40).optional(),
        mirroredInDraft: z.boolean(),
        widthMm: z.number(),
        heightMm: z.number(),
        /** Simplified seam-line outline, mm, pattern space (x right, y down from the top). */
        outline: z.array(z.tuple([z.number(), z.number()])).max(40),
        edges: z
          .array(
            z.object({
              id: z.string().max(80),
              name: z.string().max(120),
              type: z.string().max(30),
              lengthMm: z.number(),
              from: z.tuple([z.number(), z.number()]),
              to: z.tuple([z.number(), z.number()]),
            })
          )
          .max(40),
      })
    )
    .min(1)
    .max(30),
  seams: z
    .array(
      z.object({
        name: z.string().max(120),
        a: z.object({ pieceId: z.string(), edgeId: z.string() }),
        b: z.object({ pieceId: z.string(), edgeId: z.string() }),
      })
    )
    .max(80),
});
export type ArrangeRequest = z.infer<typeof ArrangeRequestSchema>;

// ───────────── response (structured output) ─────────────

export const ArrangementSchema = z.object({
  summary: z.string().describe('Two or three sentences for the designer: what the garment is and how it is arranged.'),
  placements: z.array(
    z.object({
      pieceId: z.string(),
      anchor: z.enum(['torso', 'arm-left', 'arm-right', 'skip']),
      angleDeg: z.number().describe('Torso: 0 front, 90 body-left, 180 back, -90 body-right. Arm: wrap rotation, 0 = centre on top.'),
      offsetMm: z.number().describe('Torso: raise (+) / lower (-) the top of the piece. Arm: slide along the arm, + towards the hand.'),
      clearanceMm: z.number().describe('Gap between body surface and the placed piece, typically 15-45.'),
      mirror: z.enum(['yes', 'no', 'auto']).describe("Torso: 'yes' for a back panel drawn as seen from behind. Arm: 'auto' unless sure."),
      reason: z.string().describe('One short sentence.'),
    })
  ),
  display: z.object({
    pose: z.enum(['relaxed', 'a-pose', 'runway']),
    reason: z.string(),
  }),
});
export type Arrangement = z.infer<typeof ArrangementSchema>;

/** Converts Claude's answer into the placement map the drape uses (values clamped to sane ranges). */
export function arrangementToPlacements(a: Arrangement, knownIds: Set<string>): PlacementMap {
  const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Number.isFinite(v) ? v : 0));
  const out: PlacementMap = {};
  for (const p of a.placements) {
    if (!knownIds.has(p.pieceId)) continue;
    const isArm = p.anchor === 'arm-left' || p.anchor === 'arm-right';
    out[p.pieceId] = {
      anchor: p.anchor,
      angleDeg: clamp(((((p.angleDeg + 180) % 360) + 360) % 360) - 180, -180, 180),
      offsetMm: clamp(p.offsetMm, -250, 250),
      clearanceMm: clamp(p.clearanceMm, isArm ? 10 : 15, 80),
      mirror: p.mirror === 'auto' ? (isArm ? undefined : false) : p.mirror === 'yes',
    };
  }
  return out;
}

// ───────────── summary builder (browser) ─────────────

/** Ramer–Douglas–Peucker simplification, then a hard cap. */
function simplify(pts: [number, number][], tol: number, cap: number): [number, number][] {
  if (pts.length <= 3) return pts;
  const rdp = (a: number, b: number, keep: boolean[]) => {
    let best = -1;
    let bestD = tol;
    const [ax, ay] = pts[a];
    const [bx, by] = pts[b];
    const len = Math.hypot(bx - ax, by - ay) || 1;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs((bx - ax) * (ay - pts[i][1]) - (ax - pts[i][0]) * (by - ay)) / len;
      if (d > bestD) {
        bestD = d;
        best = i;
      }
    }
    if (best >= 0) {
      keep[best] = true;
      rdp(a, best, keep);
      rdp(best, b, keep);
    }
  };
  const keep = pts.map((_, i) => i === 0 || i === pts.length - 1);
  rdp(0, pts.length - 1, keep);
  let out = pts.filter((_, i) => keep[i]);
  while (out.length > cap) out = out.filter((_, i) => i % 2 === 0 || i === out.length - 1);
  return out;
}

const r = (v: number) => Math.round(v);

export function buildArrangeRequest(
  garmentCategory: string,
  body: { gender: 'female' | 'male'; heightCm: number },
  pieces: PatternPiece[],
  relationships: SewingRelationship[]
): ArrangeRequest {
  return {
    garmentCategory,
    body,
    pieces: pieces.map((p) => {
      const xs = p.seamLine.map((q) => q.x);
      const ys = p.seamLine.map((q) => q.y);
      return {
        id: p.id,
        name: p.name,
        category: p.category,
        pieceKey: p.pieceKey,
        mirroredInDraft: !!p.isMirrored,
        widthMm: r(Math.max(...xs) - Math.min(...xs)),
        heightMm: r(Math.max(...ys) - Math.min(...ys)),
        outline: simplify(p.seamLine.map((q) => [r(q.x), r(q.y)] as [number, number]), 4, 40),
        edges: p.boundary.slice(0, 40).map((e) => ({
          id: e.id,
          name: e.name,
          type: e.edgeType,
          lengthMm: r(e.arcLength),
          from: [r(e.startPoint.x), r(e.startPoint.y)] as [number, number],
          to: [r(e.endPoint.x), r(e.endPoint.y)] as [number, number],
        })),
      };
    }),
    seams: relationships.slice(0, 80).map((s) => ({
      name: s.name,
      a: { pieceId: s.edgeA.pieceId, edgeId: s.edgeA.edgeId },
      b: { pieceId: s.edgeB.pieceId, edgeId: s.edgeB.edgeId },
    })),
  };
}
