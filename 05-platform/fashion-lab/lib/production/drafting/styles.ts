/**
 * Modify-first design: starter styles, style sliders, swappable components and saved blocks,
 * all built on the measurement-driven T-shirt draft.
 */

import type { BodyMeasurementProfile, PatternPiece, SewingRelationship } from '../types';
import { draftTShirt, type TShirtDraftOptions } from './tshirt';

// ───────────── defaults (mirror the draft's own formulas) ─────────────

export function draftDefaults(profile: BodyMeasurementProfile) {
  const neckRadius = (profile.neckGirth * 10) / (2 * Math.PI);
  const neckWidthHalf = Math.max(75, neckRadius + 22);
  return {
    lengthDeltaMm: 0,
    sleeveLengthMm: 215,
    chestEaseMm: 70,
    neckWidthMm: Math.round(neckWidthHalf * 2),
    neckDropFrontMm: Math.round(Math.max(75, neckWidthHalf + 10)),
  };
}

// ───────────── sliders ─────────────

export type SliderKey = 'lengthDeltaMm' | 'sleeveLengthMm' | 'chestEaseMm' | 'neckDropFrontMm' | 'neckWidthMm';

export interface StyleSlider {
  key: SliderKey;
  label: string;
  min: number;
  max: number;
  step: number;
  /** Text shown next to the value (mm in, label out). */
  describe: (mm: number) => string;
}

const cmText = (mm: number) => `${(mm / 10).toFixed(1)} cm`;

export function styleSliders(profile: BodyMeasurementProfile): StyleSlider[] {
  // the neck opening must stay inside the shoulders
  const maxNeck = Math.max(180, profile.shoulderWidth * 10 - 80);
  return [
    { key: 'lengthDeltaMm', label: 'Body length', min: -180, max: 220, step: 5, describe: (v) => (v === 0 ? 'as drafted' : `${v > 0 ? '+' : '−'}${cmText(Math.abs(v))}`) },
    { key: 'sleeveLengthMm', label: 'Sleeve length', min: 80, max: 640, step: 5, describe: cmText },
    {
      key: 'chestEaseMm',
      label: 'Fit (chest ease)',
      min: 0,
      max: 260,
      step: 5,
      describe: (v) => `${cmText(v)} · ${v < 45 ? 'slim' : v <= 120 ? 'regular' : v <= 190 ? 'relaxed' : 'oversized'}`,
    },
    { key: 'neckDropFrontMm', label: 'Neckline depth', min: 75, max: 240, step: 5, describe: cmText },
    { key: 'neckWidthMm', label: 'Neckline width', min: 150, max: maxNeck, step: 5, describe: cmText },
  ];
}

// ───────────── starters ─────────────

export interface Starter {
  id: string;
  name: string;
  description: string;
  options: TShirtDraftOptions;
}

export const STARTERS: Starter[] = [
  { id: 'crew', name: 'Classic crew tee', description: 'Regular fit, short sleeves, crew neck', options: {} },
  { id: 'slim', name: 'Slim tee', description: 'Close fit, slightly shorter body', options: { chestEaseMm: 30, lengthDeltaMm: -20 } },
  { id: 'oversized', name: 'Oversized tee', description: 'Boxy, longer body and sleeves', options: { chestEaseMm: 210, lengthDeltaMm: 60, sleeveLengthMm: 280 } },
  { id: 'vneck', name: 'V-neck tee', description: 'Regular fit with a V neckline', options: { neckStyle: 'v', neckDropFrontMm: 170 } },
  { id: 'scoop', name: 'Scoop-neck tee', description: 'Wide, low round neckline', options: { neckDropFrontMm: 150, neckWidthMm: 250 } },
  { id: 'longsleeve', name: 'Long-sleeve tee', description: 'Full-length sleeves', options: { sleeveLengthMm: 600 } },
  { id: 'cropped', name: 'Cropped tee', description: 'Short, relaxed body', options: { lengthDeltaMm: -160, chestEaseMm: 130 } },
  { id: 'tank', name: 'Sleeveless top', description: 'No sleeves, scoop neck', options: { sleeves: false, neckDropFrontMm: 140, neckWidthMm: 230 } },
];

// ───────────── components ─────────────

export interface SleeveComponent {
  id: string;
  name: string;
  /** null = sleeveless */
  lengthMm: number | null;
}

export const SLEEVE_COMPONENTS: SleeveComponent[] = [
  { id: 'none', name: 'Sleeveless', lengthMm: null },
  { id: 'cap', name: 'Cap', lengthMm: 110 },
  { id: 'short', name: 'Short', lengthMm: 215 },
  { id: 'elbow', name: 'Elbow', lengthMm: 360 },
  { id: 'long', name: 'Long', lengthMm: 600 },
];

export interface NecklineComponent {
  id: string;
  name: string;
  options: Pick<TShirtDraftOptions, 'neckStyle' | 'neckDropFrontMm' | 'neckWidthMm'>;
}

export const NECKLINE_COMPONENTS: NecklineComponent[] = [
  { id: 'crew', name: 'Crew', options: { neckStyle: 'crew', neckDropFrontMm: undefined, neckWidthMm: undefined } },
  { id: 'scoop', name: 'Scoop', options: { neckStyle: 'crew', neckDropFrontMm: 150, neckWidthMm: 250 } },
  { id: 'v', name: 'V-neck', options: { neckStyle: 'v', neckDropFrontMm: 170, neckWidthMm: undefined } },
  { id: 'boat', name: 'Boat', options: { neckStyle: 'crew', neckDropFrontMm: 80, neckWidthMm: 290 } },
];

const isSleeve = (p: PatternPiece) => p.pieceKey === 'sleeve_l' || p.pieceKey === 'sleeve_r' || p.category === 'sleeve';

/** Which sleeve component a pattern currently has (by sleeve length), for highlighting. */
export function currentSleeveId(pieces: PatternPiece[], options: TShirtDraftOptions | undefined): string | null {
  if (!pieces.some(isSleeve)) return 'none';
  const len = options?.sleeveLengthMm ?? 215;
  let best: string | null = null;
  let bd = 25;
  for (const c of SLEEVE_COMPONENTS) {
    if (c.lengthMm !== null && Math.abs(c.lengthMm - len) < bd) {
      bd = Math.abs(c.lengthMm - len);
      best = c.id;
    }
  }
  return best;
}

/**
 * Swaps the sleeves of an edited (custom) pattern, keeping every other edit. New sleeves are
 * drafted for the body and sewn to the bodice armholes automatically (matched by edge id).
 * Returns how many seams were attached, so the caller can tell the designer when it found none.
 */
export function swapSleeves(
  pieces: PatternPiece[],
  rels: SewingRelationship[],
  profile: BodyMeasurementProfile,
  options: TShirtDraftOptions | undefined,
  lengthMm: number | null
): { pieces: PatternPiece[]; rels: SewingRelationship[]; attached: number } {
  const old = new Set(pieces.filter(isSleeve).map((p) => p.id));
  const keptPieces = pieces.filter((p) => !old.has(p.id));
  const keptRels = rels.filter((r) => !old.has(r.edgeA.pieceId) && !old.has(r.edgeB.pieceId));
  if (lengthMm === null) return { pieces: keptPieces, rels: keptRels, attached: 0 };

  const draft = draftTShirt(profile, { ...options, sleeves: true, sleeveLengthMm: lengthMm });
  const sleeves = draft.pieces.filter(isSleeve);
  const sleeveIds = new Set(sleeves.map((p) => p.id));
  // a seam is attached when its other side is an edge that still exists in this pattern
  const edgeExists = (pieceId: string, edgeId: string) =>
    sleeveIds.has(pieceId) || keptPieces.some((p) => p.id === pieceId && p.boundary.some((e) => e.id === edgeId));
  const newRels = draft.sewingRelationships.filter(
    (r) =>
      (sleeveIds.has(r.edgeA.pieceId) || sleeveIds.has(r.edgeB.pieceId)) &&
      edgeExists(r.edgeA.pieceId, r.edgeA.edgeId) &&
      edgeExists(r.edgeB.pieceId, r.edgeB.edgeId)
  );
  const attached = newRels.filter((r) => !(sleeveIds.has(r.edgeA.pieceId) && sleeveIds.has(r.edgeB.pieceId))).length;

  // place the new sleeves below the existing pieces, so the designer's layout is untouched
  let minX = 0;
  let maxY = 0;
  for (const p of keptPieces) {
    for (const q of p.seamLine) {
      minX = Math.min(minX, p.position2D.x + q.x);
      maxY = Math.max(maxY, p.position2D.y + q.y);
    }
  }
  let x = minX;
  const placed = sleeves.map((s) => {
    const xs = s.seamLine.map((q) => q.x);
    const ys = s.seamLine.map((q) => q.y);
    const w = Math.max(...xs) - Math.min(...xs);
    const at = { x: x - Math.min(...xs), y: maxY + 80 - Math.min(...ys) };
    x += w + 60;
    return { ...s, position2D: at };
  });
  return { pieces: [...keptPieces, ...placed], rels: [...keptRels, ...newRels], attached };
}

// ───────────── saved blocks (this browser) ─────────────

export interface SavedBlock {
  id: string;
  name: string;
  savedAt: string;
  pieces: PatternPiece[];
  rels: SewingRelationship[];
}

const BLOCKS_KEY = 'fashion-lab.blocks.v1';

export function loadBlocks(): SavedBlock[] {
  try {
    const raw = window.localStorage.getItem(BLOCKS_KEY);
    const list = raw ? (JSON.parse(raw) as SavedBlock[]) : [];
    return Array.isArray(list) ? list.filter((b) => b && Array.isArray(b.pieces)) : [];
  } catch {
    return [];
  }
}

export function saveBlock(name: string, pieces: PatternPiece[], rels: SewingRelationship[]): SavedBlock[] | null {
  const block: SavedBlock = { id: `block_${Date.now().toString(36)}`, name: name.trim() || 'Untitled block', savedAt: new Date().toISOString(), pieces, rels };
  const next = [block, ...loadBlocks()].slice(0, 40);
  try {
    window.localStorage.setItem(BLOCKS_KEY, JSON.stringify(next));
    return next;
  } catch {
    return null; // storage full or blocked
  }
}

export function deleteBlock(id: string): SavedBlock[] {
  const next = loadBlocks().filter((b) => b.id !== id);
  try {
    window.localStorage.setItem(BLOCKS_KEY, JSON.stringify(next));
  } catch {
    /* ignore */
  }
  return next;
}

/** What choosing a sleeve component does: re-draft (parametric) or swap in place (custom). */
export type SleeveChange =
  | { kind: 'style'; options: TShirtDraftOptions; label: string }
  | { kind: 'custom'; pieces: PatternPiece[]; rels: SewingRelationship[]; label: string; message: string | null };

export function sleeveChange(
  id: string,
  custom: boolean,
  pieces: PatternPiece[],
  rels: SewingRelationship[],
  profile: BodyMeasurementProfile,
  options: TShirtDraftOptions
): SleeveChange | null {
  const c = SLEEVE_COMPONENTS.find((s) => s.id === id);
  if (!c) return null;
  const label = `Sleeves: ${c.name}`;
  if (!custom) return { kind: 'style', options: { ...options, sleeves: c.lengthMm !== null, sleeveLengthMm: c.lengthMm ?? options.sleeveLengthMm }, label };
  const r = swapSleeves(pieces, rels, profile, options, c.lengthMm);
  const message =
    c.lengthMm === null
      ? null
      : r.attached === 0
        ? 'Sleeves added, but no armhole edges were found to sew them to — use Sew (S)'
        : `${c.name} sleeves sewn to ${r.attached} armhole edges — your other edits are kept`;
  return { kind: 'custom', pieces: r.pieces, rels: r.rels, label, message };
}
