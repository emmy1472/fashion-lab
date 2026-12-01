/**
 * Requests a physics drape of a pattern on a fitted body, runs it in a Web Worker, and caches the
 * result per (pattern, body, pose). Only one bake runs at a time: asking for a different drape
 * stops the previous one, so clicking through sizes never piles up work.
 */

import type { BodyMeasurementProfile, PatternPiece, SewingRelationship } from '../types';
import { createBodyModel, type ArmPose, type BodyGender, type BodyModel } from '../avatar3d';
import { POSE_ABDUCTION } from '../mannequin/templateBody';
import { armCapsules, buildBodyField } from './fromGarment';
import { clothFromPattern, type PatternCloth } from './fromPattern';
import { placementKey, type PlacementMap } from './placement';
import type { DrapeBakeMessage } from './drapeBake.worker';
import type { DrapeBakeRequest, DrapePhase } from './drapeBake';

export interface DrapeOptions {
  profile: BodyMeasurementProfile;
  gender: BodyGender;
  pose: ArmPose;
  pieces: PatternPiece[];
  relationships: SewingRelationship[];
  /** Arrangement of the pieces around the body (undefined = automatic). */
  placements?: PlacementMap;
  /** Mesh edge length (mm). */
  spacingMm?: number;
  substeps?: number;
}

export interface DrapeResult {
  cloth: PatternCloth;
  positions: Float32Array;
  /** Snapshots of the simulation for the dressing replay. */
  keyframes: { frames: Int16Array; data: Float32Array };
  /** The body in the display pose (what the drape settled on). */
  body: BodyModel;
  stats: { frames: number; ms: number; maxSpeed: number; seamGap: number };
}

export interface DrapeProgress {
  frame: number;
  totalFrames: number;
  phase: DrapePhase;
}

/** Everything a bake needs: the cloth mesh, the start-pose body, the arm-lowering schedule. */
export function prepareDrape(o: DrapeOptions): { cloth: PatternCloth; endBody: BodyModel; request: DrapeBakeRequest } {
  const startBody = createBodyModel(o.profile, { gender: o.gender, pose: 'a-pose', abductionDeg: START_ABDUCTION });
  const endAbduction = POSE_ABDUCTION[o.pose];
  const endBody = createBodyModel(o.profile, { gender: o.gender, pose: o.pose });
  const steps = 6;
  const capsuleSchedule = Array.from({ length: steps + 1 }, (_, i) =>
    armCapsules(
      createBodyModel(o.profile, {
        gender: o.gender,
        pose: o.pose,
        abductionDeg: START_ABDUCTION + ((endAbduction - START_ABDUCTION) * i) / steps,
      })
    )
  );
  const cloth = clothFromPattern(o.pieces, o.relationships, startBody, { spacingMm: o.spacingMm ?? 20, placements: o.placements });
  return {
    cloth,
    endBody,
    request: { type: 'bake', input: cloth.input, field: buildBodyField(startBody), capsuleSchedule, substeps: o.substeps ?? 12, thickness: 0.007 },
  };
}

export const START_ABDUCTION = 24; // the A-pose the panels are sewn in
const cache = new Map<string, Promise<DrapeResult>>();
let running: { key: string; worker: Worker; listeners: Set<(p: DrapeProgress) => void>; reject: (e: Error) => void } | null = null;

/** Thrown to views whose drape was replaced by a newer request. */
export class DrapeSupersededError extends Error {
  constructor() {
    super('Drape superseded by a newer request');
    this.name = 'DrapeSupersededError';
  }
}

function keyOf(o: DrapeOptions): string {
  const p = o.profile;
  return JSON.stringify([
    o.gender,
    o.pose,
    o.spacingMm ?? 20,
    o.substeps ?? 12,
    [p.height, p.chestGirth, p.waistGirth, p.hipGirth, p.shoulderWidth],
    o.pieces.map((x) => [x.id, x.seamLine.length, Math.round(x.seamLine.reduce((s, q) => s + q.x * 3 + q.y, 0))]),
    o.relationships.map((r) => r.id),
    placementKey(o.placements),
  ]);
}

/** Stops the running drape (if any). Views waiting on it get DrapeSupersededError. */
export function cancelRunningDrape(): boolean {
  if (!running) return false;
  running.worker.terminate();
  cache.delete(running.key);
  running.reject(new DrapeSupersededError());
  running = null;
  return true;
}

/**
 * Returns the cached drape or starts one. `onProgress` is called while it runs (not for cache hits).
 * Call the returned `detach` when the view no longer needs updates; the bake keeps running so its
 * result is cached for the next view that asks.
 */
export function requestDrape(o: DrapeOptions, onProgress?: (p: DrapeProgress) => void): { promise: Promise<DrapeResult>; detach: () => void } {
  const key = keyOf(o);
  const hit = cache.get(key);
  if (hit) {
    if (running?.key === key && onProgress) running.listeners.add(onProgress);
    return { promise: hit, detach: () => onProgress && running?.listeners.delete(onProgress) };
  }

  // a different drape was running: stop it (its result is no longer wanted)
  if (running) {
    running.worker.terminate();
    cache.delete(running.key);
    running.reject(new DrapeSupersededError());
    running = null;
  }

  const { cloth, endBody, request } = prepareDrape(o);

  const worker = new Worker(new URL('./drapeBake.worker.ts', import.meta.url), { type: 'module' });
  const listeners = new Set<(p: DrapeProgress) => void>();
  if (onProgress) listeners.add(onProgress);
  const job: { key: string; worker: Worker; listeners: typeof listeners; reject: (e: Error) => void } = { key, worker, listeners, reject: () => {} };
  running = job;

  const promise = new Promise<DrapeResult>((resolve, reject) => {
    job.reject = reject;
    worker.onmessage = (e: MessageEvent<DrapeBakeMessage>) => {
      const msg = e.data;
      if (msg.type === 'progress') {
        for (const l of listeners) l({ frame: msg.frame, totalFrames: msg.totalFrames, phase: msg.phase });
      } else if (msg.type === 'done') {
        worker.terminate();
        if (running === job) running = null;
        resolve({
          cloth,
          positions: msg.positions,
          keyframes: msg.keyframes,
          body: endBody,
          stats: { frames: msg.frames, ms: msg.ms, maxSpeed: msg.maxSpeed, seamGap: msg.seamGap },
        });
      } else {
        worker.terminate();
        if (running === job) running = null;
        cache.delete(key);
        reject(new Error(msg.message));
      }
    };
    worker.onerror = (e) => {
      worker.terminate();
      if (running === job) running = null;
      cache.delete(key);
      reject(new Error(e.message || 'Drape worker failed'));
    };
  });
  promise.catch(() => undefined); // callers handle it; avoid unhandled-rejection noise
  cache.set(key, promise);

  worker.postMessage(request);
  return { promise, detach: () => onProgress && listeners.delete(onProgress) };
}
