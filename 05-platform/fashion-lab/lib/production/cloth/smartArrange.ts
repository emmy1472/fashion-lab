/**
 * Smart auto-arrange: places a garment's pattern pieces around the mannequin without any AI
 * service. Runs entirely in the browser.
 *
 * 1. Classify each piece from geometry and the seam graph (not its name):
 *    - a piece sewn to itself (an underarm / inseam closure) is a tube → sleeve
 *    - the large pieces sewn to each other at two or more seams are the body panels; the one
 *      with the deeper neckline is the front
 *    - narrow pieces sewn only to necklines (collars, bands) and pieces with no seams are left
 *      out, since the simulator cannot fold them yet
 *    - a sleeve goes on the arm whose armhole it is sewn to
 * 2. Optimise: coordinate descent on each piece's angle and height, minimising how far apart
 *    the sewn edges start. Re-placing reuses cached piece meshes (~25 ms per try).
 */

import type { PatternPiece, SewingRelationship } from '../types';
import { initialArrangement } from './classifyPattern';
import type { BodyModel } from '../avatar3d';
import { clothFromPattern } from './fromPattern';
import type { PiecePlacement, PlacementMap } from './placement';

export interface SmartArrangement {
  placements: PlacementMap;
  /** One plain sentence per piece: what it was recognised as, and why. */
  reasons: Record<string, string>;
  summary: string;
  /** Mean distance between seam edges before / after optimising (cm). */
  seamGapCm: { before: number; after: number };
}

/** Mean distance (m) between the paired vertices of every seam for an arrangement. */
function seamGap(pieces: PatternPiece[], rels: SewingRelationship[], body: BodyModel, placements: PlacementMap) {
  const pc = clothFromPattern(pieces, rels, body, { placements });
  const P = pc.input.positions;
  const S = pc.input.seams ?? new Uint32Array(0);
  if (!S.length) return 0;
  let sum = 0;
  for (let k = 0; k < S.length; k += 2) {
    const a = S[k] * 3;
    const b = S[k + 1] * 3;
    sum += Math.hypot(P[a] - P[b], P[a + 1] - P[b + 1], P[a + 2] - P[b + 2]);
  }
  return sum / (S.length / 2);
}

const yieldToBrowser = () => new Promise<void>((r) => setTimeout(r, 0));

export async function smartArrange(
  pieces: PatternPiece[],
  rels: SewingRelationship[],
  body: BodyModel,
  { onProgress, budgetMs = 8000 }: { onProgress?: (fraction: number) => void; budgetMs?: number } = {}
): Promise<SmartArrangement> {
  const { placements, reasons, role, sleeves } = initialArrangement(pieces, rels);

  // ── optimise: coordinate descent over angle and height, front panel fixed as the reference ──
  const movable = pieces.filter((p) => ['back', 'panel', 'sleeve'].includes(role.get(p.id)!)).map((p) => p.id);
  const t0 = performance.now();
  const before = seamGap(pieces, rels, body, placements);
  let best = before;
  const steps: { angle: number; offset: number }[] = [
    { angle: 16, offset: 32 },
    { angle: 8, offset: 16 },
    { angle: 4, offset: 8 },
    { angle: 2, offset: 4 },
  ];
  outer: for (let s = 0; s < steps.length; s++) {
    let improved = true;
    for (let pass = 0; improved && pass < 4; pass++) {
      improved = false;
      for (const id of movable) {
        for (const [key, delta] of [
          ['angleDeg', steps[s].angle], ['angleDeg', -steps[s].angle],
          ['offsetMm', steps[s].offset], ['offsetMm', -steps[s].offset],
        ] as [keyof Pick<PiecePlacement, 'angleDeg' | 'offsetMm'>, number][]) {
          if (performance.now() - t0 > budgetMs) break outer;
          const cand: PlacementMap = { ...placements, [id]: { ...placements[id], [key]: placements[id][key] + delta } };
          const c = cand[id];
          if (Math.abs(c.offsetMm) > 200 || (c.anchor === 'torso' && Math.abs(((c.angleDeg - placements[id].angleDeg + 540) % 360) - 180) > 60)) continue;
          const g = seamGap(pieces, rels, body, cand);
          if (g < best - 0.0002) {
            best = g;
            Object.assign(placements, cand);
            improved = true;
          }
          onProgress?.(Math.min(0.99, (s + pass / 4) / steps.length));
          await yieldToBrowser();
        }
      }
    }
  }
  onProgress?.(1);

  const panels = pieces.filter((p) => ['front', 'back', 'panel'].includes(role.get(p.id)!)).length;
  const skipped = pieces.filter((p) => role.get(p.id) === 'skip').length;
  const summary =
    `Found ${panels} body panel${panels === 1 ? '' : 's'} and ${sleeves} sleeve${sleeves === 1 ? '' : 's'}` +
    (skipped ? `; ${skipped} piece${skipped === 1 ? '' : 's'} left out` : '') +
    `. Seams now start ${((before - best) * 100).toFixed(1)} cm closer on average (${(best * 100).toFixed(1)} cm apart).`;
  return { placements, reasons, summary, seamGapCm: { before: before * 100, after: best * 100 } };
}
