/**
 * Offline-quality drape:
 *   1. sew the pattern panels shut (gravity off) around the body in A-pose
 *   2. let the shirt hang under gravity
 *   3. lower the arms to the display pose while the cloth keeps simulating (CLO-style pose
 *      morph), so the fabric folds around the arms instead of starting inside them
 *   4. settle, then return the final vertex positions
 */

import { XpbdCloth, type BodyField, type ClothInput } from './xpbd';
import { drapeStep } from './fromPattern';

export interface DrapeBakeRequest {
  type: 'bake';
  input: ClothInput;
  /** Collision body in the starting (A-) pose. */
  field: BodyField;
  /** Arm capsules from the starting pose (index 0) to the display pose (last). */
  capsuleSchedule: Float32Array[];
  substeps: number;
  /** Cloth-to-body clearance (m); leaves room for a layer worn underneath. */
  thickness?: number;
}

export type DrapePhase = 'sewing' | 'draping' | 'posing' | 'settling';

export interface DrapeBakeResult {
  positions: Float32Array;
  /** Snapshots for replaying the drape: frame numbers and positions (frames × vertices × 3). */
  keyframes: { frames: Int16Array; data: Float32Array };
  frames: number;
  ms: number;
  maxSpeed: number;
  seamGap: number;
}

export const SEW_FRAMES = 60;
export const POSE_START = 120;
export const POSE_FRAMES = 90;
const KEYFRAME_EVERY = 5;
const KEYFRAME_UNTIL = POSE_START + POSE_FRAMES + 60; // the replay ends once the arms are down and settled
const MIN_FRAMES = POSE_START + POSE_FRAMES + 40;
export const MAX_DRAPE_FRAMES = 480;

export function runDrapeBake(req: DrapeBakeRequest, onProgress?: (frame: number, phase: DrapePhase) => void): DrapeBakeResult {
  const t0 = performance.now();
  const field: BodyField = { ...req.field, capsules: Float32Array.from(req.capsuleSchedule[0]) };
  const cloth = new XpbdCloth(req.input, { substeps: req.substeps, ...(req.thickness ? { thickness: req.thickness } : {}) });
  const schedule = req.capsuleSchedule;
  const baseDamping = cloth.params.damping;
  let calm = 0;
  let frame = 0;
  const keyFrames: number[] = [];
  const keyData: Float32Array[] = [];
  for (; frame < MAX_DRAPE_FRAMES; frame++) {
    // lower the arms: interpolate between consecutive capsule poses
    if (frame >= POSE_START && frame <= POSE_START + POSE_FRAMES && schedule.length > 1) {
      const u = ((frame - POSE_START) / POSE_FRAMES) * (schedule.length - 1);
      const i = Math.min(schedule.length - 2, Math.floor(u));
      const w = u - i;
      const a = schedule[i];
      const b = schedule[i + 1];
      for (let k = 0; k < field.capsules.length; k++) field.capsules[k] = a[k] + (b[k] - a[k]) * w;
      cloth.bodyMoved(field);
    }
    // once the arms are down, ramp up damping so the drape comes to rest (a bake, not a live sim)
    const settleT = Math.min(1, Math.max(0, (frame - (POSE_START + POSE_FRAMES + 10)) / 60));
    cloth.params.damping = baseDamping + (12 - baseDamping) * settleT;
    drapeStep(cloth, frame, field, SEW_FRAMES);
    if (frame >= MIN_FRAMES) {
      // Settled when the typical point is still. ~10% of points keep a steady sub-millimetre
      // buzz (tiny constraint conflicts) that never decays and is invisible in the result.
      calm = cloth.speedQuantile(0.5) < 0.01 ? calm + 1 : 0;
      if (calm >= 15) break;
    }
    if (frame % KEYFRAME_EVERY === 0 && frame <= KEYFRAME_UNTIL) {
      keyFrames.push(frame);
      keyData.push(cloth.positions32());
    }
    if (onProgress && frame % 15 === 0) {
      onProgress(frame, frame < SEW_FRAMES ? 'sewing' : frame < POSE_START ? 'draping' : frame <= POSE_START + POSE_FRAMES ? 'posing' : 'settling');
    }
  }
  const n = req.input.positions.length;
  const data = new Float32Array(keyData.length * n);
  keyData.forEach((k, i) => data.set(k, i * n));
  return {
    positions: cloth.positions32(),
    keyframes: { frames: Int16Array.from(keyFrames), data },
    frames: frame,
    ms: performance.now() - t0,
    maxSpeed: cloth.maxSpeed(),
    seamGap: cloth.maxSeamGap(),
  };
}
