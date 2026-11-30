/**
 * Progressive physics drape for a 3D view: the quick (geometric) garment is shown at once, the
 * pattern is sewn and draped in a background worker, and the simulated garment replaces the
 * quick one when it is ready. Results are cached, so revisiting a view (or changing only the
 * fabric colour) swaps the draped garment in immediately.
 */

import * as THREE from 'three';
import type { BodyMeasurementProfile, FabricMaterial, PatternPiece, SewingRelationship } from '../types';
import { createBodyModel, disposeObject, type ArmPose, type BodyModel, type FittedGarment } from '../avatar3d';
import { DrapeSupersededError, requestDrape, START_ABDUCTION, type DrapeResult } from './drapeJob';
import { POSE_FRAMES, POSE_START } from './drapeBake';
import { POSE_ABDUCTION, deformTemplateMesh, type TemplateFit } from '../mannequin/templateBody';
import { loadMannequinMesh } from '../mannequin/meshAsset';
import { createDrapedTee } from './drapedGarment';
import type { PlacementMap } from './placement';
import type { DrapePhase } from './drapeBake';

export type DrapeStatus =
  | { state: 'running'; progress: number; phase: DrapePhase }
  | { state: 'ready'; seconds: number; cached: boolean }
  | { state: 'failed'; message: string }
  | { state: 'off' };

export interface PhysicsDrapeOptions {
  root: THREE.Group;
  /** The quick garment currently in `root`; removed and disposed when the drape is ready. */
  placeholder: FittedGarment;
  body: BodyModel;
  profile: BodyMeasurementProfile;
  pose: ArmPose;
  pieces: PatternPiece[];
  relationships: SewingRelationship[] | undefined;
  placements?: PlacementMap;
  fabric: FabricMaterial;
  /** Replay the dressing (sew, drop, lower the arms) when a drape is freshly computed. Default true. */
  replay?: boolean;
  /** Cloth mesh edge length (mm); coarser = faster preview. Default 20. */
  spacingMm?: number;
  /** Current view mode, read when the drape arrives. */
  viewMode: () => 'fabric' | 'ease' | 'wireframe';
  onGarment: (garment: FittedGarment) => void;
  /** The finished simulation (e.g. to keep as the last good drape). */
  onResult?: (result: DrapeResult) => void;
  onStatus: (status: DrapeStatus) => void;
}

/**
 * Stand-in while a custom pattern drapes: nothing to show yet (the geometric quick fit only
 * knows the drafted T-shirt, so it would misrepresent a designer's own pattern).
 */
export function emptyGarment(): FittedGarment {
  const group = new THREE.Group();
  group.name = 'garment_pending';
  return { group, report: { chestEaseCm: 0, waistEaseCm: 0, hemEaseCm: 0, minGapCm: 0 }, setViewMode: () => {} };
}

/** Starts (or reuses) the drape. Returns a cleanup that stops updates to this view. */
export function swapInPhysicsDrape(o: PhysicsDrapeOptions): () => void {
  if (!o.relationships?.length || !o.body.fit) {
    o.onStatus({ state: 'off' });
    return () => {};
  }
  let active = true;
  let sawProgress = false;
  const job = requestDrape(
    { profile: o.profile, gender: o.body.gender, pose: o.pose, pieces: o.pieces, relationships: o.relationships, placements: o.placements, spacingMm: o.spacingMm },
    (p) => {
      if (!active) return;
      sawProgress = true;
      o.onStatus({ state: 'running', progress: p.frame / p.totalFrames, phase: p.phase });
    }
  );
  if (!sawProgress) o.onStatus({ state: 'running', progress: 0, phase: 'sewing' });
  let stopReplay: (() => void) | null = null;
  job.promise
    .then(async (result) => {
      if (!active) return;
      const draped = createDrapedTee(result, o.fabric, { viewMode: o.viewMode() });
      o.root.remove(o.placeholder.group);
      disposeObject(o.placeholder.group);
      o.root.add(draped.group);
      o.onGarment(draped);
      o.onResult?.(result);
      const ready = () => active && o.onStatus({ state: 'ready', seconds: result.stats.ms / 1000, cached: !sawProgress });
      if (!sawProgress || o.replay === false) {
        ready();
        return;
      }
      // Fresh drape: replay the dressing, posing the mannequin's arms to match each frame
      const poseArms = await mannequinPoser(o);
      if (!active) return;
      stopReplay = draped.replay(poseArms ?? undefined, ready);
    })
    .catch((err: unknown) => {
      if (!active || err instanceof DrapeSupersededError) return;
      o.onStatus({ state: 'failed', message: err instanceof Error ? err.message : String(err) });
    });
  return () => {
    active = false;
    stopReplay?.();
    job.detach();
  };
}

/** Arm angle (degrees) at a simulation frame of the bake: A-pose while sewing, then lowered. */
function abductionAt(frame: number, pose: ArmPose) {
  const end = POSE_ABDUCTION[pose];
  const t = Math.min(1, Math.max(0, (frame - POSE_START) / POSE_FRAMES));
  return START_ABDUCTION + (end - START_ABDUCTION) * t;
}

/** Returns a per-frame callback that re-poses the visible mannequin, or null if there is none. */
async function mannequinPoser(o: PhysicsDrapeOptions): Promise<((simFrame: number) => void) | null> {
  const mesh = o.root.getObjectByName('body_mannequin') as THREE.Mesh | undefined;
  if (!mesh || !o.body.fit) return null;
  const asset = await loadMannequinMesh(o.body.gender);
  const pos = mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
  const finalPositions = Float32Array.from(pos.array as Float32Array);
  const fits = new Map<number, TemplateFit>();
  let lastKey = NaN;
  return (simFrame) => {
    const arr = pos.array as Float32Array;
    if (simFrame >= 1_000_000) {
      arr.set(finalPositions); // replay finished: back to the display pose exactly
    } else {
      const key = Math.round(abductionAt(simFrame, o.pose) * 2) / 2; // half-degree steps
      if (key === lastKey) return;
      lastKey = key;
      let fit = fits.get(key);
      if (!fit) {
        fit = createBodyModel(o.profile, { gender: o.body.gender, pose: o.pose, abductionDeg: key }).fit!;
        fits.set(key, fit);
      }
      arr.set(deformTemplateMesh(fit, asset.positions, asset.weightsLeft, asset.weightsRight));
    }
    pos.needsUpdate = true;
    mesh.geometry.computeVertexNormals();
    mesh.geometry.computeBoundingSphere();
  };
}
