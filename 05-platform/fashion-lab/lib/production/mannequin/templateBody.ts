/**
 * Measurement-fitted body built from a baked, sculpted mannequin template (MakeHuman CC0).
 *
 * One deformation — height scale, girth fitting per height, arm pose — is applied both to the
 * template's measurement tables (giving the BodyModel that garments and cloth are built around)
 * and to the template's render mesh (giving the mannequin you see). Because both go through the
 * same function, the visible mannequin and the body the garment is fitted to cannot disagree.
 */

import * as THREE from 'three';
import type { BodyMeasurementProfile } from '../types';
import type { ArmPose, BodyGender, BodyModel } from '../avatar3d';
import { MANNEQUIN_TEMPLATES } from './templates';
import type { MannequinTemplate, Vec3Tuple } from './types';

/** Arm abduction (degrees from vertical) for each pose. */
export const POSE_ABDUCTION: Record<ArmPose, number> = { relaxed: 9, 'a-pose': 24, runway: 13 };
/** Soles stand on the base plate. */
export const FOOT_LIFT = 0.014;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

function decodeBase64(s: string): Uint8Array {
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

interface DecodedTable {
  radius: Float32Array; // metres
  centerZ: Float32Array; // metres
}
const decoded = new Map<string, DecodedTable>();
function tableOf(t: MannequinTemplate): DecodedTable {
  let d = decoded.get(t.gender);
  if (!d) {
    const r = decodeBase64(t.table.radius);
    const c = decodeBase64(t.table.centerZ);
    const rv = new DataView(r.buffer);
    const cv = new DataView(c.buffer);
    const radius = new Float32Array(r.length / 2);
    for (let i = 0; i < radius.length; i++) radius[i] = rv.getUint16(i * 2, true) / 1e5;
    const centerZ = new Float32Array(c.length / 2);
    for (let i = 0; i < centerZ.length; i++) centerZ[i] = cv.getInt16(i * 2, true) / 1e5;
    d = { radius, centerZ };
    decoded.set(t.gender, d);
  }
  return d;
}

/** Piecewise curve through keys with smooth (zero-slope) transitions. */
function keyed(keys: [number, number][]): (x: number) => number {
  const k = [...keys].sort((a, b) => a[0] - b[0]);
  return (x) => {
    if (x <= k[0][0]) return k[0][1];
    for (let i = 0; i < k.length - 1; i++) {
      if (x <= k[i + 1][0]) return k[i][1] + (k[i + 1][1] - k[i][1]) * smoothstep(k[i][0], k[i + 1][0], x);
    }
    return k[k.length - 1][1];
  };
}

function abductionOf(J: Record<string, Vec3Tuple>, side: 1 | -1) {
  const sh = J[side > 0 ? 'l-shoulder' : 'r-shoulder'];
  const el = J[side > 0 ? 'l-elbow' : 'r-elbow'];
  return Math.atan2(Math.abs(el[0] - sh[0]), sh[1] - el[1]);
}

/** Everything needed to deform template-space points into the fitted, posed body. */
export interface TemplateFit {
  template: MannequinTemplate;
  /** Uniform scale (height). */
  s: number;
  /** Radial girth factor at template height y. */
  k(y: number): number;
  /** Extra sideways factor at template height y (fits the shoulder width). */
  kx(y: number): number;
  /** Row centre (front-back) of the template torso at template height y. */
  cz(y: number): number;
  /** Rigid shift of each arm (follows its shoulder when the chest is scaled), template space. */
  armShift: Record<'1' | '-1', Vec3Tuple>;
  /** Rotation that brings each arm from the template pose to the target pose (radians). */
  armDelta: Record<'1' | '-1', number>;
  hipK: number;
}

export function templateFor(gender: BodyGender): MannequinTemplate {
  return MANNEQUIN_TEMPLATES[gender];
}

export function fitTemplate(template: MannequinTemplate, profile: BodyMeasurementProfile, pose: ArmPose, abductionDeg?: number): TemplateFit {
  const cm = (v: number | undefined, fallback: number) => (v && v > 0 ? v : fallback) / 100;
  const t = template;
  const L = t.levels;
  const H = clamp(cm(profile.height, t.height * 100), 1.4, 2.1);
  const s = H / t.height;
  const f = (target: number | undefined, base: number) => clamp(cm(target, base * s * 100) / (base * s), 0.8, 1.4);
  const kc = f(profile.chestGirth, t.girths.chest);
  const kw = f(profile.waistGirth, t.girths.waist);
  const kh = f(profile.hipGirth, t.girths.hip);
  const k = keyed([
    [t.table.yMin, kh],
    [L.hip, kh],
    [L.waist, kw],
    [L.chest, kc],
    [L.armpit, kc],
    [L.shoulder, 1 + (kc - 1) * 0.5],
    [L.neckBase, 1],
  ]);
  // Shoulder width (acromion to acromion): the template's acromion sits ~1.2 cm outside the
  // shoulder joint centre. The shoulder girdle is scaled sideways to match; arms follow.
  const acromionHalf = t.joints['l-shoulder'][0] + 0.012;
  const kc0 = k(t.joints['l-shoulder'][1]);
  const ks = clamp(cm(profile.shoulderWidth, acromionHalf * 2 * s * kc0 * 100) / 2 / (acromionHalf * s * kc0), 0.75, 1.3);
  const kx = keyed([
    [L.chest, 1],
    [L.armpit, 1 + (ks - 1) * 0.6],
    [L.shoulder, ks],
    [L.neckBase, 1],
  ]);
  const tab = tableOf(t);
  const cz = (y: number) => {
    const fy = clamp(((y - t.table.yMin) / (t.table.yMax - t.table.yMin)) * (t.table.ySteps - 1), 0, t.table.ySteps - 1);
    const i0 = Math.min(t.table.ySteps - 2, Math.floor(fy));
    return tab.centerZ[i0] + (tab.centerZ[i0 + 1] - tab.centerZ[i0]) * (fy - i0);
  };
  const shift = (side: 1 | -1): Vec3Tuple => {
    const sh = t.joints[side > 0 ? 'l-shoulder' : 'r-shoulder'];
    const kk = k(sh[1]);
    return [sh[0] * (kk * kx(sh[1]) - 1), 0, (sh[2] - cz(sh[1])) * (kk - 1)];
  };
  const target = ((abductionDeg ?? POSE_ABDUCTION[pose]) * Math.PI) / 180;
  return {
    template: t,
    s,
    k,
    kx,
    cz,
    armShift: { '1': shift(1), '-1': shift(-1) },
    armDelta: { '1': abductionOf(t.joints, 1) - target, '-1': abductionOf(t.joints, -1) - target },
    hipK: kh,
  };
}

/**
 * Deforms one template-space point. wl / wr = the point's left / right arm weights (0..1).
 * Writes the result into `out` (world metres, soles at FOOT_LIFT).
 */
export function deformPoint(fit: TemplateFit, x: number, y: number, z: number, wl: number, wr: number, out: Vec3Tuple): Vec3Tuple {
  const t = fit.template;
  const L = t.levels;
  // 1. girth: torso scaled radially about its row centre; legs fade from the hip factor to 1 at the knee
  let kk: number;
  let c: number;
  if (y >= L.crotch) {
    kk = fit.k(Math.min(y, t.table.yMax));
    c = fit.cz(Math.min(y, t.table.yMax));
  } else {
    kk = 1 + (fit.hipK - 1) * smoothstep(t.joints['l-knee'][1], L.crotch, y);
    c = fit.cz(t.table.yMin);
  }
  let tx = x * kk * (y >= L.crotch ? fit.kx(Math.min(y, t.table.yMax)) : 1);
  let ty = y;
  let tz = c + (z - c) * kk;
  // arms move rigidly with their shoulder, then rotate about it into the pose
  for (const side of [1, -1] as const) {
    const w = side > 0 ? wl : wr;
    if (w <= 0) continue;
    const sh = fit.armShift[side > 0 ? '1' : '-1'];
    const ax = x + sh[0];
    const az = z + sh[2];
    tx = tx * (1 - w) + ax * w;
    tz = tz * (1 - w) + az * w;
    const J = t.joints[side > 0 ? 'l-shoulder' : 'r-shoulder'];
    const px = J[0] + sh[0];
    const py = J[1];
    const a = -side * fit.armDelta[side > 0 ? '1' : '-1'] * w;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const dx = tx - px;
    const dy = ty - py;
    tx = px + dx * ca - dy * sa;
    ty = py + dx * sa + dy * ca;
  }
  out[0] = tx * fit.s;
  out[1] = ty * fit.s + FOOT_LIFT;
  out[2] = tz * fit.s;
  return out;
}

/** Deforms the template render mesh (positions in template space) into the fitted body. */
export function deformTemplateMesh(fit: TemplateFit, positions: Float32Array, wl: Uint8Array, wr: Uint8Array): Float32Array {
  const out = new Float32Array(positions.length);
  const p: Vec3Tuple = [0, 0, 0];
  for (let v = 0; v < positions.length / 3; v++) {
    deformPoint(fit, positions[v * 3], positions[v * 3 + 1], positions[v * 3 + 2], wl[v] / 255, wr[v] / 255, p);
    out[v * 3] = p[0];
    out[v * 3 + 1] = p[1];
    out[v * 3 + 2] = p[2];
  }
  return out;
}

/** Profile lookup (linear between bin centres) at u ∈ [0, 1]. */
function profileAt(profile: number[], u: number) {
  const n = profile.length;
  const f = clamp(u * n - 0.5, 0, n - 1);
  const i = Math.min(n - 2, Math.floor(f));
  return profile[i] + (profile[i + 1] - profile[i]) * (f - i);
}

/** BodyModel of the fitted template. Same interface as the procedural body. */
export function createTemplateBodyModel(
  profile: BodyMeasurementProfile,
  { gender, pose = 'relaxed', abductionDeg }: { gender: BodyGender; pose?: ArmPose; abductionDeg?: number }
): BodyModel & { fit: TemplateFit } {
  const template = templateFor(gender);
  const fit = fitTemplate(template, profile, pose, abductionDeg);
  const { s } = fit;
  const t = template;
  const tab = tableOf(t);
  const T = t.table.thetaSteps;
  const toT = (y: number) => (y - FOOT_LIFT) / s; // world → template height
  const level = (y: number) => y * s + FOOT_LIFT;

  const radiusT = (theta: number, yT: number) => {
    const fy = clamp(((yT - t.table.yMin) / (t.table.yMax - t.table.yMin)) * (t.table.ySteps - 1), 0, t.table.ySteps - 1);
    let th = theta % (Math.PI * 2);
    if (th < 0) th += Math.PI * 2;
    const ft = (th / (Math.PI * 2)) * T;
    const y0 = Math.min(t.table.ySteps - 2, Math.floor(fy));
    const t0 = Math.floor(ft) % T;
    const t1 = (t0 + 1) % T;
    const wy = fy - y0;
    const wt = ft - Math.floor(ft);
    const R = tab.radius;
    return (R[y0 * T + t0] * (1 - wt) + R[y0 * T + t1] * wt) * (1 - wy) + (R[(y0 + 1) * T + t0] * (1 - wt) + R[(y0 + 1) * T + t1] * wt) * wy;
  };

  const torsoCenterZ = (y: number) => {
    const yT = clamp(toT(y), t.table.yMin, t.table.yMax);
    return fit.cz(yT) * s;
  };
  const torsoPoint = (theta: number, y: number): [number, number] => {
    const yT = clamp(toT(y), t.table.yMin, t.table.yMax);
    const r = radiusT(theta, yT) * fit.k(yT) * s;
    return [r * Math.sin(theta) * fit.kx(yT), fit.cz(yT) * s + r * Math.cos(theta)];
  };
  const torsoGirth = (y: number) => {
    let p = 0;
    let prev = torsoPoint(0, y);
    const N = 96;
    for (let i = 1; i <= N; i++) {
      const cur = torsoPoint((i / N) * Math.PI * 2, y);
      p += Math.hypot(cur[0] - prev[0], cur[1] - prev[1]);
      prev = cur;
    }
    return p;
  };

  const L = t.levels;
  const levels = {
    crotch: level(L.crotch),
    hip: level(L.hip),
    waist: level(L.waist),
    chest: level(L.chest),
    armpit: level(L.armpit),
    shoulder: level(L.shoulder),
    neckBase: level(L.neckBase),
    chin: level(L.chin),
    top: level(L.top),
  };

  const joint = (name: string, wl: number, wr: number) => {
    const j = t.joints[name];
    const o: Vec3Tuple = [0, 0, 0];
    deformPoint(fit, j[0], j[1], j[2], wl, wr, o);
    return new THREE.Vector3(o[0], o[1], o[2]);
  };

  const arm = (side: 1 | -1) => {
    const k = side > 0 ? 'l' : 'r';
    const w: [number, number] = side > 0 ? [1, 0] : [0, 1];
    const J = joint(`${k}-shoulder`, ...w);
    const E = joint(`${k}-elbow`, ...w);
    const W = joint(`${k}-hand`, ...w);
    const inside = J.clone().add(new THREE.Vector3(-side * 0.045 * s, 0.006, 0));
    const curve = new THREE.CatmullRomCurve3([inside, J, J.clone().lerp(E, 0.5), E, E.clone().lerp(W, 0.5), W]);
    const path = curve.getSpacedPoints(40);
    const length = curve.getLength();
    const shoulderS = inside.distanceTo(J) / length;
    const radius = (u: number) => profileAt(t.armProfile, clamp((u - shoulderS) / (1 - shoulderS), 0, 1)) * s;
    const outer = t.armOuterProfile ?? t.armProfile;
    const outerRadius = (u: number) => profileAt(outer, clamp((u - shoulderS) / (1 - shoulderS), 0, 1)) * s;
    return { path, radius, outerRadius, length, shoulderS };
  };

  const leg = (side: 1 | -1) => {
    const k = side > 0 ? 'l' : 'r';
    const top = joint(`${k}-upper-leg`, 0, 0);
    const knee = joint(`${k}-knee`, 0, 0);
    const ankle = joint(`${k}-ankle`, 0, 0);
    const curve = new THREE.CatmullRomCurve3([top, top.clone().lerp(knee, 0.5), knee, knee.clone().lerp(ankle, 0.5), ankle]);
    const path = curve.getSpacedPoints(40);
    const length = curve.getLength();
    const radius = (u: number) => profileAt(t.legProfile, u) * s;
    return { path, radius, length };
  };

  return {
    height: levels.top - FOOT_LIFT,
    gender,
    pose,
    levels,
    torsoPoint,
    torsoCenterZ,
    torsoGirth,
    arm,
    leg,
    chestGirth: torsoGirth(levels.chest),
    waistGirth: torsoGirth(levels.waist),
    hipGirth: torsoGirth(levels.hip),
    fit,
  };
}
