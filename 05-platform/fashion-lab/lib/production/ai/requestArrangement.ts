import type { PatternPiece, SewingRelationship } from '../types';
import type { BodyGender } from '../avatar3d';
import type { ArmPose } from '../avatar3d';
import { arrangementToPlacements, buildArrangeRequest, type Arrangement } from './arrangeContract';
import type { PlacementMap } from '../cloth/placement';

/** Asks the server's AI route to arrange the pattern on the mannequin. */
export async function requestAiArrangement(o: {
  garmentCategory: string;
  gender: BodyGender;
  heightCm: number;
  pieces: PatternPiece[];
  relationships: SewingRelationship[];
  signal?: AbortSignal;
}): Promise<{ placements: PlacementMap; summary: string; pose: ArmPose; arrangement: Arrangement }> {
  const res = await fetch('/api/ai/arrange', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(buildArrangeRequest(o.garmentCategory, { gender: o.gender, heightCm: o.heightCm }, o.pieces, o.relationships)),
    signal: o.signal,
  });
  const json = (await res.json().catch(() => ({}))) as { arrangement?: Arrangement; error?: string };
  if (!res.ok || !json.arrangement) throw new Error(json.error || `AI arrangement failed (${res.status}).`);
  const a = json.arrangement;
  return {
    placements: arrangementToPlacements(a, new Set(o.pieces.map((p) => p.id))),
    summary: a.summary,
    pose: a.display.pose,
    arrangement: a,
  };
}
