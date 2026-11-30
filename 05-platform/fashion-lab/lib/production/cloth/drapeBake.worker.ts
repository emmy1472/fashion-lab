/// <reference lib="webworker" />
/** Runs runDrapeBake (see drapeBake.ts) off the main thread. */

import { MAX_DRAPE_FRAMES, runDrapeBake, type DrapeBakeRequest, type DrapePhase } from './drapeBake';

export type { DrapeBakeRequest } from './drapeBake';

export type DrapeBakeMessage =
  | { type: 'progress'; frame: number; totalFrames: number; phase: DrapePhase }
  | { type: 'done'; positions: Float32Array; keyframes: { frames: Int16Array; data: Float32Array }; frames: number; ms: number; maxSpeed: number; seamGap: number }
  | { type: 'error'; message: string };

const ctx = self as unknown as DedicatedWorkerGlobalScope;

ctx.onmessage = (e: MessageEvent<DrapeBakeRequest>) => {
  if (e.data.type !== 'bake') return;
  try {
    const r = runDrapeBake(e.data, (frame, phase) => {
      const msg: DrapeBakeMessage = { type: 'progress', frame, totalFrames: MAX_DRAPE_FRAMES, phase };
      ctx.postMessage(msg);
    });
    const msg: DrapeBakeMessage = { type: 'done', ...r };
    ctx.postMessage(msg, [r.positions.buffer, r.keyframes.data.buffer, r.keyframes.frames.buffer]);
  } catch (err) {
    const msg: DrapeBakeMessage = { type: 'error', message: err instanceof Error ? err.message : String(err) };
    ctx.postMessage(msg);
  }
};
