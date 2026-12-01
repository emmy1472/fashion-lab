/**
 * Where each flat pattern piece starts around the mannequin before it is sewn (CLO / Marvelous
 * call these arrangement points). The drape is sewn from these positions, so a good arrangement
 * — right body area, facing the right way, roughly at the right height — is what lets the seams
 * pull the garment together cleanly.
 */

import type { PatternPiece, SewingRelationship } from '../types';

export type PlacementAnchor = 'torso' | 'arm-left' | 'arm-right' | 'skip';

export interface PiecePlacement {
  anchor: PlacementAnchor;
  /**
   * Torso: angle around the body of the piece's centre line (0 = front, 90 = body's left,
   * 180 = back, -90 = body's right). Arm: rotation of the wrap around the arm (0 = the piece's
   * centre on top of the arm).
   */
  angleDeg: number;
  /** Torso: raise (+) / lower (−) the piece's top. Arm: slide along the arm (+ towards the hand). */
  offsetMm: number;
  /** Gap between body and the placed piece before sewing. */
  clearanceMm: number;
  /**
   * Torso: wrap the piece the other way round (true for a back panel, whose pattern is drawn
   * as seen from behind). Arm: wrap direction; leave undefined to pick automatically.
   */
  mirror?: boolean;
}

export type PlacementMap = Record<string, PiecePlacement>;

export const ANCHOR_LABELS: Record<PlacementAnchor, string> = {
  torso: 'Torso',
  'arm-left': "Arm (body's left)",
  'arm-right': "Arm (body's right)",
  skip: 'Not placed',
};

const isBack = (p: PatternPiece) => p.pieceKey === 'back' || /\bback\b/i.test(p.name);

/**
 * Sensible placements from the draft's labels: bodice front / back on the torso, sleeves on
 * the arm whose armhole they are sewn to, everything else (collars, bands) left out.
 * `armSideOf` resolves which arm a sleeve belongs to (from the seams); see clothFromPattern.
 */
export function defaultPlacements(
  pieces: PatternPiece[],
  _relationships: SewingRelationship[],
  armSideOf: (piece: PatternPiece) => 1 | -1
): PlacementMap {
  const out: PlacementMap = {};
  for (const p of pieces) {
    if (p.category === 'bodice') {
      out[p.id] = { anchor: 'torso', angleDeg: isBack(p) ? 180 : 0, offsetMm: 0, clearanceMm: 35, mirror: isBack(p) };
    } else if (p.category === 'sleeve') {
      out[p.id] = { anchor: armSideOf(p) > 0 ? 'arm-left' : 'arm-right', angleDeg: 0, offsetMm: 0, clearanceMm: 21 };
    } else {
      out[p.id] = { anchor: 'skip', angleDeg: 0, offsetMm: 0, clearanceMm: 35 };
    }
  }
  return out;
}

/** Automatic placement for every piece (same rules the drape uses when none are set). */
export function automaticPlacements(
  pieces: PatternPiece[],
  relationships: SewingRelationship[],
  armSideOf: (piece: PatternPiece) => 1 | -1
): PlacementMap {
  return defaultPlacements(pieces, relationships, armSideOf);
}

/** Stable string for caching drapes per arrangement. */
export function placementKey(placements: PlacementMap | undefined): string {
  if (!placements) return 'default';
  return Object.keys(placements)
    .sort()
    .map((k) => {
      const p = placements[k];
      return `${k}:${p.anchor}:${Math.round(p.angleDeg)}:${Math.round(p.offsetMm)}:${Math.round(p.clearanceMm)}:${p.mirror ?? 'a'}`;
    })
    .join('|');
}
