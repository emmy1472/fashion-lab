/// <reference lib="webworker" />
/**
 * Runs the sew-and-drape simulation off the main thread. The page sends the cloth mesh and the
 * body collision field once; the worker streams back vertex positions each simulated frame.
 */

import { XpbdCloth, type BodyField, type ClothInput } from './xpbd';
import { drapeStep } from './fromPattern';

export type DrapeRequest =
  | { type: 'start'; input: ClothInput; field: BodyField; substeps: number }
  | { type: 'pause' }
  | { type: 'resume' }
  | { type: 'bench'; frames: number };

export type DrapePhase = 'sewing' | 'draping' | 'settled';

export type DrapeMessage =
  | { type: 'frame'; positions: Float32Array; frame: number; phase: DrapePhase; ms: number; seamGap: number; maxSpeed: number }
  | { type: 'bench'; avgMs: number; p95Ms: number; frames: number; vertices: number; substeps: number };

const SEW_FRAMES = 60;
const MAX_FRAMES = 900;

const ctx = self as unknown as DedicatedWorkerGlobalScope;
let cloth: XpbdCloth | null = null;
let field: BodyField | null = null;
let input: ClothInput | null = null;
let substeps = 10;
let frame = 0;
let calm = 0;
let running = false;
let timer: ReturnType<typeof setTimeout> | null = null;

function tick() {
  timer = null;
  if (!running || !cloth || !field) return;
  const t0 = performance.now();
  drapeStep(cloth, frame, field, SEW_FRAMES);
  const ms = performance.now() - t0;
  const speed = cloth.maxSpeed();
  calm = frame > SEW_FRAMES && speed < 0.05 ? calm + 1 : 0;
  const settled = calm >= 30 || frame >= MAX_FRAMES;
  const phase: DrapePhase = settled ? 'settled' : frame < SEW_FRAMES ? 'sewing' : 'draping';
  const positions = cloth.positions32();
  const msg: DrapeMessage = { type: 'frame', positions, frame, phase, ms, seamGap: cloth.maxSeamGap(), maxSpeed: speed };
  ctx.postMessage(msg, [positions.buffer]);
  frame++;
  if (settled) {
    running = false;
    return;
  }
  // pace to real time (one simulated frame = 1/60 s) when the CPU is fast enough
  timer = setTimeout(tick, Math.max(0, 1000 / 60 - ms));
}

ctx.onmessage = (e: MessageEvent<DrapeRequest>) => {
  const req = e.data;
  if (req.type === 'start') {
    if (timer) clearTimeout(timer);
    input = req.input;
    field = req.field;
    substeps = req.substeps;
    cloth = new XpbdCloth(input, { substeps });
    frame = 0;
    calm = 0;
    running = true;
    tick();
  } else if (req.type === 'pause') {
    running = false;
    if (timer) clearTimeout(timer);
    timer = null;
  } else if (req.type === 'resume') {
    if (!running && cloth && calm < 30) {
      running = true;
      tick();
    }
  } else if (req.type === 'bench' && input && field) {
    // A fresh cloth, run flat out: the speed of this device, not the paced live view
    const c = new XpbdCloth(input, { substeps });
    const times: number[] = [];
    for (let f = 0; f < req.frames; f++) {
      const t0 = performance.now();
      drapeStep(c, f, field, SEW_FRAMES);
      times.push(performance.now() - t0);
    }
    const sorted = [...times].sort((a, b) => a - b);
    const msg: DrapeMessage = {
      type: 'bench',
      avgMs: times.reduce((s, t) => s + t, 0) / times.length,
      p95Ms: sorted[Math.floor(sorted.length * 0.95)],
      frames: req.frames,
      vertices: c.count,
      substeps,
    };
    ctx.postMessage(msg);
  }
};
