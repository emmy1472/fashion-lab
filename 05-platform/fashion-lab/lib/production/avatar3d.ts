/**
 * Measurement-driven 3D mannequin and fitted garment.
 *
 * Everything is in metres with the floor at y = 0, so the body, the garment and the
 * camera all share one coordinate system. The garment is built *around* the same body
 * model it is shown on, which is what guarantees it sits on the shoulders, never
 * floats off the front and never clips through.
 */

import * as THREE from 'three';
import type { BodyMeasurementProfile, FabricMaterial, PatternPiece } from './types';
import { createCalibratedFabricMaterial } from './fabricTextureEngine';
import { createTemplateBodyModel, deformTemplateMesh, type TemplateFit } from './mannequin/templateBody';
import { loadMannequinMesh } from './mannequin/meshAsset';

export type MannequinStyle = 'boutique' | 'dress-form';
export type MannequinFinish = 'gloss-white' | 'matte-grey' | 'matte-black' | 'linen';
export type ArmPose = 'relaxed' | 'a-pose' | 'runway';
export type BodyGender = 'male' | 'female';

// ───────────────────────────── small maths helpers ─────────────────────────────

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smoothstep = (e0: number, e1: number, x: number) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};

/** Monotone cubic (Fritsch–Carlson) interpolation: smooth, and never overshoots the keys. */
function monotone(xs: number[], ys: number[]): (x: number) => number {
  const n = xs.length;
  const d: number[] = [];
  const m: number[] = new Array(n).fill(0);
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  m[0] = d[0];
  m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) {
      m[i] = 0;
      m[i + 1] = 0;
      continue;
    }
    const a = m[i] / d[i];
    const b = m[i + 1] / d[i];
    const s = a * a + b * b;
    if (s > 9) {
      const t = 3 / Math.sqrt(s);
      m[i] = t * a * d[i];
      m[i + 1] = t * b * d[i];
    }
  }
  return (x: number) => {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0;
    while (x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i];
    const t = (x - xs[i]) / h;
    const t2 = t * t;
    const t3 = t2 * t;
    return (
      (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1]
    );
  };
}

/** Perimeter of a superellipse with half-axes a, b and exponent n (numeric). */
function superellipsePerimeter(a: number, b: number, n: number): number {
  let p = 0;
  let prev = superellipse(0, a, b, n);
  const N = 128;
  for (let i = 1; i <= N; i++) {
    const cur = superellipse((i / N) * Math.PI * 2, a, b, n);
    p += Math.hypot(cur[0] - prev[0], cur[1] - prev[1]);
    prev = cur;
  }
  return p;
}

/** Half-axes of a cross-section whose perimeter equals the measured girth exactly. */
function sectionFromGirth(girth: number, ratio: number, n: number): { a: number; b: number } {
  const a = girth / superellipsePerimeter(1, ratio, n);
  return { a, b: a * ratio };
}

/** Point on a superellipse. θ = 0 faces front (+z), θ = π/2 faces the body's left (+x). */
function superellipse(theta: number, a: number, b: number, n: number): [number, number] {
  const s = Math.sin(theta);
  const c = Math.cos(theta);
  const e = 2 / n;
  return [a * Math.sign(s) * Math.pow(Math.abs(s), e), b * Math.sign(c) * Math.pow(Math.abs(c), e)];
}

// ───────────────────────────── body model ─────────────────────────────

export interface BodyModel {
  height: number;
  gender: BodyGender;
  pose: ArmPose;
  levels: {
    crotch: number;
    hip: number;
    waist: number;
    chest: number;
    armpit: number;
    shoulder: number;
    neckBase: number;
    chin: number;
    top: number;
  };
  /**
   * Torso + neck surface point (x, z) at polar angle θ around the row centre at height y
   * (θ = 0 front, θ = π/2 the body's left). A real torso is not centred on one vertical axis —
   * posture shifts each row front/back — so radial offsets must be taken from torsoCenterZ(y).
   */
  torsoPoint(theta: number, y: number): [number, number];
  /** Front-back centre (z) of the torso row at height y. */
  torsoCenterZ(y: number): number;
  /** Torso girth (m) at height y. */
  torsoGirth(y: number): number;
  /** Arm centreline from just inside the shoulder to the wrist, plus radius along it. */
  arm(side: 1 | -1): {
    path: THREE.Vector3[];
    radius: (s: number) => number;
    /** Envelope radius for collision (defaults to radius). */
    outerRadius?: (s: number) => number;
    length: number;
    shoulderS: number;
  };
  /** Leg centreline from inside the hip to the ankle, plus radius along it. */
  leg(side: 1 | -1): { path: THREE.Vector3[]; radius: (s: number) => number; length: number };
  chestGirth: number;
  waistGirth: number;
  hipGirth: number;
  /** Present on bodies built from the sculpted mannequin template; drives the render mesh. */
  fit?: TemplateFit;
}

/**
 * The body every garment, cloth simulation and mannequin is built around: the sculpted
 * mannequin template fitted to the measurements (height, chest, waist, hip) in the given pose.
 */
export function createBodyModel(
  profile: BodyMeasurementProfile,
  {
    gender,
    pose = 'relaxed',
    model = 'template',
    abductionDeg,
  }: { gender?: BodyGender; pose?: ArmPose; model?: 'template' | 'procedural'; /** overrides the pose's arm angle */ abductionDeg?: number } = {}
): BodyModel {
  const g: BodyGender = gender ?? (profile.gender === 'female' ? 'female' : 'male');
  if (model === 'procedural') return createProceduralBodyModel(profile, { gender: g, pose });
  return createTemplateBodyModel(profile, { gender: g, pose, abductionDeg });
}

/** The original lofted-superellipse body (kept for comparison and as a fallback). */
export function createProceduralBodyModel(
  profile: BodyMeasurementProfile,
  { gender, pose = 'relaxed' }: { gender?: BodyGender; pose?: ArmPose } = {}
): BodyModel {
  const g: BodyGender = gender ?? (profile.gender === 'female' ? 'female' : 'male');
  const female = g === 'female';
  const cm = (v: number | undefined, fallback: number) => (v && v > 0 ? v : fallback) / 100;

  const H = clamp(cm(profile.height, 178), 1.4, 2.1);
  const scale = H / 1.78;
  const chestG = cm(profile.chestGirth, 98);
  const waistG = cm(profile.waistGirth, 84);
  const hipG = cm(profile.hipGirth, 98);
  const neckR = cm(profile.neckGirth, 39) / (2 * Math.PI);
  const shoulderHalf = cm(profile.shoulderWidth, 44) / 2;
  const bicepR = (cm(profile.bicepCircumference, 33) / (2 * Math.PI)) * 0.94;
  const wristR = cm(profile.wristCircumference, 17) / (2 * Math.PI);
  const thighR = cm(profile.thighCircumference, 56) / (2 * Math.PI);
  const kneeR = cm(profile.kneeCircumference, 38) / (2 * Math.PI);
  const ankleR = cm(profile.ankleCircumference, 23) / (2 * Math.PI);

  const levels = {
    top: H,
    chin: 0.868 * H,
    neckBase: 0.828 * H,
    shoulder: 0.812 * H,
    armpit: 0.745 * H,
    chest: 0.72 * H,
    waist: 0.615 * H,
    hip: 0.515 * H,
    crotch: clamp(cm(profile.inseam, 81), 0.43 * H, 0.49 * H),
  };

  // Bust/pec shaping adds a little girth; subtract it so the total matches the tape measure.
  const chest = sectionFromGirth(chestG - (female ? 0.035 : 0.01), female ? 0.72 : 0.68, 2.4);
  const waist = sectionFromGirth(waistG, female ? 0.74 : 0.76, 2.15);
  const hip = sectionFromGirth(hipG - (female ? 0.02 : 0.012), female ? 0.76 : 0.72, 2.3);
  const armTopR = Math.max(bicepR * 1.08, 0.05 * scale);
  const shoulderRx = Math.max(chest.a * 0.93, shoulderHalf - armTopR * 0.8);

  // Torso keyframes, bottom to top: [y, half-width, half-depth, superellipse exponent]
  const keys: [number, number, number, number][] = [
    [levels.crotch - 0.01, hip.a * 0.9, hip.b * 0.82, 2.2],
    [levels.hip, hip.a, hip.b, 2.3],
    [levels.waist, waist.a, waist.b, 2.15],
    [lerp(levels.waist, levels.chest, 0.55), lerp(waist.a, chest.a, 0.6), lerp(waist.b, chest.b, 0.6), 2.25],
    [levels.chest, chest.a, chest.b, 2.4],
    [levels.armpit, chest.a * 0.985, chest.b * 0.95, 2.6],
    [levels.shoulder, shoulderRx, chest.b * 0.74, 2.9],
    [lerp(levels.shoulder, levels.neckBase, 0.55), lerp(shoulderRx, neckR * 1.3, 0.62), lerp(chest.b * 0.74, neckR * 1.15, 0.6), 2.4],
    [levels.neckBase, neckR * 1.14, neckR * 1.1, 2.0],
    [lerp(levels.neckBase, levels.chin, 0.5), neckR, neckR * 0.98, 2.0],
    [levels.chin - 0.004, neckR * 0.96, neckR * 0.95, 2.0],
  ];
  const ky = keys.map((k) => k[0]);
  const fa = monotone(ky, keys.map((k) => k[1]));
  const fb = monotone(ky, keys.map((k) => k[2]));
  const fn = monotone(ky, keys.map((k) => k[3]));

  const bustAmp = female ? 0.032 * scale : 0.009 * scale;
  const bustW = 0.045 * H * (female ? 0.85 : 1);
  const gluteAmp = (female ? 0.024 : 0.016) * scale;

  const torsoPoint = (theta: number, y: number): [number, number] => {
    const [x, z0] = superellipse(theta, fa(y), fb(y), fn(y));
    const c = Math.cos(theta);
    let z = z0 < 0 ? z0 * 0.92 : z0; // flatter back
    // bust / pectorals
    const vy = Math.exp(-Math.pow((y - levels.chest - 0.008) / bustW, 2));
    if (vy > 0.01 && c > 0) {
      const lobes = female
        ? Math.exp(-Math.pow((theta - 0.5) / 0.38, 2)) + Math.exp(-Math.pow((theta + 0.5) / 0.38, 2)) +
          Math.exp(-Math.pow((theta - 0.5 - 2 * Math.PI) / 0.38, 2)) + Math.exp(-Math.pow((theta + 0.5 - 2 * Math.PI) / 0.38, 2))
        : Math.pow(c, 1.5);
      z += bustAmp * vy * Math.min(1, lobes);
    }
    // glutes
    const gy = Math.exp(-Math.pow((y - (levels.hip - 0.02)) / (0.045 * H), 2));
    if (gy > 0.01 && c < 0) z -= gluteAmp * gy * Math.pow(-c, 1.4);
    return [x, z];
  };

  const torsoGirth = (y: number) => {
    let p = 0;
    let prev = torsoPoint(0, y);
    const N = 64;
    for (let i = 1; i <= N; i++) {
      const cur = torsoPoint((i / N) * Math.PI * 2, y);
      p += Math.hypot(cur[0] - prev[0], cur[1] - prev[1]);
      prev = cur;
    }
    return p;
  };

  const poseCfg = {
    relaxed: { abduct: 7, bend: 10, flare: 0 },
    'a-pose': { abduct: 24, bend: 6, flare: 0 },
    runway: { abduct: 11, bend: 24, flare: 6 },
  }[pose];

  const arm = (side: 1 | -1) => {
    const a = THREE.MathUtils.degToRad(poseCfg.abduct);
    const b = THREE.MathUtils.degToRad(poseCfg.bend);
    // joint low enough that the top of the deltoid meets, not overshoots, the shoulder line
    const J = new THREE.Vector3(side * (shoulderHalf - armTopR * 0.95), levels.shoulder - armTopR * 0.85, -0.008 * scale);
    const inside = J.clone().add(new THREE.Vector3(-side * 0.045 * scale, 0.006, 0));
    const d1 = new THREE.Vector3(side * Math.sin(a), -Math.cos(a), -0.02).normalize();
    const E = J.clone().addScaledVector(d1, 0.186 * H);
    const d2 = d1.clone().multiplyScalar(Math.cos(b)).add(new THREE.Vector3(0, 0, Math.sin(b))).normalize();
    d2.x -= side * THREE.MathUtils.degToRad(poseCfg.flare) * 0.3;
    d2.normalize();
    const W = E.clone().addScaledVector(d2, 0.146 * H);
    const curve = new THREE.CatmullRomCurve3([inside, J, J.clone().lerp(E, 0.5), E, E.clone().lerp(W, 0.5), W]);
    const path = curve.getSpacedPoints(40);
    const length = curve.getLength();
    const shoulderS = inside.distanceTo(J) / length;
    const rs = [0, shoulderS, shoulderS + 0.12, shoulderS + 0.36, 0.56, 0.62, 0.8, 1];
    // shoulder, deltoid, biceps, elbow, forearm, wrist
    const rr = [armTopR, armTopR, bicepR * 1.02, bicepR, bicepR * 0.76, bicepR * 0.8, lerp(bicepR * 0.8, wristR, 0.55), wristR];
    const radius = monotone(rs, rr);
    return { path, radius, length, shoulderS };
  };

  const leg = (side: 1 | -1) => {
    const hx = side * hip.a * 0.47;
    const top = new THREE.Vector3(hx, levels.crotch + 0.07 * scale, 0);
    const thigh = new THREE.Vector3(side * hip.a * 0.5, levels.crotch - 0.08 * scale, 0.005);
    const knee = new THREE.Vector3(side * 0.09 * scale, 0.285 * H, 0.012 * scale);
    const calf = new THREE.Vector3(side * 0.088 * scale, 0.2 * H, -0.004 * scale);
    const ankle = new THREE.Vector3(side * 0.082 * scale, 0.05 * H, -0.01 * scale);
    const curve = new THREE.CatmullRomCurve3([top, thigh, knee, calf, ankle]);
    const path = curve.getSpacedPoints(40);
    const length = curve.getLength();
    const radius = monotone([0, 0.12, 0.3, 0.5, 0.62, 0.8, 1], [thighR * 1.05, thighR, thighR * 0.82, kneeR, kneeR * 1.02, lerp(kneeR, ankleR, 0.6), ankleR]);
    return { path, radius, length };
  };

  return {
    height: H,
    gender: g,
    pose,
    levels,
    torsoPoint,
    torsoCenterZ: () => 0,
    torsoGirth,
    arm,
    leg,
    chestGirth: torsoGirth(levels.chest),
    waistGirth: torsoGirth(levels.waist),
    hipGirth: torsoGirth(levels.hip),
  };
}

// ───────────────────────────── geometry builders ─────────────────────────────

/**
 * Sweeps rings along a path. Each ring can be elliptical (aspect on the side / depth axes)
 * and offset from the path (used for sleeves that rest on top of the arm).
 */
function sweep(
  path: THREE.Vector3[],
  ring: (i: number, t: number) => { r: number; ax?: number; az?: number; offset?: THREE.Vector3; ripple?: (phi: number) => number },
  { segments = 40, capStart = false, capEnd = false }: { segments?: number; capStart?: boolean; capEnd?: boolean } = {}
): THREE.BufferGeometry {
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const n = path.length;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const T = path[Math.min(n - 1, i + 1)].clone().sub(path[Math.max(0, i - 1)]).normalize();
    const ref = Math.abs(T.x) < 0.85 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, 1);
    const N = ref.clone().sub(T.clone().multiplyScalar(ref.dot(T))).normalize();
    const B = new THREE.Vector3().crossVectors(T, N).normalize();
    const { r, ax = 1, az = 1, offset, ripple } = ring(i, t);
    const c = offset ? path[i].clone().add(offset) : path[i];
    for (let j = 0; j <= segments; j++) {
      const phi = (j / segments) * Math.PI * 2;
      const rr = r * (1 + (ripple ? ripple(phi) : 0));
      const p = c.clone().addScaledVector(N, Math.cos(phi) * rr * ax).addScaledVector(B, Math.sin(phi) * rr * az);
      pos.push(p.x, p.y, p.z);
      uv.push(j / segments, t);
    }
  }
  const row = segments + 1;
  for (let i = 0; i < n - 1; i++) {
    for (let j = 0; j < segments; j++) {
      const a = i * row + j;
      const b = a + row;
      // wound so normals face outward (T × B points inward, so the order is reversed)
      idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const addCap = (ringIndex: number, dirSign: number) => {
    const centre = new THREE.Vector3();
    for (let j = 0; j < segments; j++) {
      const k = (ringIndex * row + j) * 3;
      centre.x += pos[k];
      centre.y += pos[k + 1];
      centre.z += pos[k + 2];
    }
    centre.divideScalar(segments);
    const T = path[ringIndex === 0 ? 1 : n - 1].clone().sub(path[ringIndex === 0 ? 0 : n - 2]).normalize();
    const { r } = ring(ringIndex, ringIndex === 0 ? 0 : 1);
    centre.addScaledVector(T, dirSign * r * 0.55);
    const ci = pos.length / 3;
    pos.push(centre.x, centre.y, centre.z);
    uv.push(0.5, ringIndex === 0 ? 0 : 1);
    for (let j = 0; j < segments; j++) {
      const a = ringIndex * row + j;
      if (dirSign > 0) idx.push(a, a + 1, ci);
      else idx.push(a, ci, a + 1);
    }
  };
  if (capStart) addCap(0, -1);
  if (capEnd) addCap(n - 1, 1);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/** Torso + neck surface from yBottom to yTop as a ring grid. */
function torsoGeometry(body: BodyModel, yBottom: number, yTop: number, rows = 90, cols = 72, capBottom = true): THREE.BufferGeometry {
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= rows; i++) {
    const v = i / rows;
    const y = lerp(yTop, yBottom, v);
    for (let j = 0; j <= cols; j++) {
      const th = (j / cols) * Math.PI * 2;
      const [x, z] = body.torsoPoint(th, y);
      pos.push(x, y, z);
      uv.push(j / cols, v);
    }
  }
  const row = cols + 1;
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < cols; j++) {
      const a = i * row + j;
      const b = a + row;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  if (capBottom) {
    const ci = pos.length / 3;
    pos.push(0, yBottom - 0.012, 0);
    uv.push(0.5, 1);
    for (let j = 0; j < cols; j++) {
      const a = rows * row + j;
      idx.push(a, ci, a + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/** Faceless egg-shaped mannequin head. */
function headGeometry(body: BodyModel): THREE.BufferGeometry {
  const { chin, top } = body.levels;
  const h = top - chin;
  const w = h * 0.335;
  const pts: THREE.Vector2[] = [];
  const steps = 40;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps; // 0 = chin, 1 = crown
    // round dome at the crown, narrower rounded jaw (classic abstract mannequin egg)
    const u = 2 * t - 1;
    const round = Math.sqrt(Math.max(0, 1 - u * u));
    const egg = round * (0.78 + 0.3 * smoothstep(0, 0.75, t));
    pts.push(new THREE.Vector2(Math.max(0.0001, w * egg), chin - 0.01 * h + h * 1.02 * t));
  }
  const geo = new THREE.LatheGeometry(pts, 56);
  geo.scale(1, 1, 1.18);
  // slight forward lean and chin lift, as on retail mannequins
  geo.rotateX(-0.06);
  geo.translate(0, 0.004, 0.016 * (body.height / 1.78));
  geo.computeVertexNormals();
  return geo;
}

// ───────────────────────────── materials ─────────────────────────────

function mannequinMaterial(finish: MannequinFinish): THREE.MeshPhysicalMaterial {
  switch (finish) {
    // Retail fibreglass: matte-ish base under a clear lacquer gives the soft gloss highlight
    case 'gloss-white':
      return new THREE.MeshPhysicalMaterial({ color: 0xf2f2f0, roughness: 0.4, clearcoat: 1, clearcoatRoughness: 0.1 });
    case 'matte-black':
      return new THREE.MeshPhysicalMaterial({ color: 0x1f2124, roughness: 0.8, clearcoat: 0.12, clearcoatRoughness: 0.6 });
    case 'linen':
      return new THREE.MeshPhysicalMaterial({ color: 0xd9ccb5, roughness: 0.92, sheen: 0.6, sheenRoughness: 0.8, sheenColor: new THREE.Color(0xf0e6d4) });
    case 'matte-grey':
    default:
      return new THREE.MeshPhysicalMaterial({ color: 0x8b9298, roughness: 0.55, clearcoat: 0.15, clearcoatRoughness: 0.4 });
  }
}

function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, name: string): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.name = name;
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

// ───────────────────────────── mannequin ─────────────────────────────

/** Abstract boutique mannequin (full body) or a tailor's dress form on a wooden tripod. */
export function createMannequin(
  body: BodyModel,
  { style = 'boutique', finish = 'gloss-white' }: { style?: MannequinStyle; finish?: MannequinFinish } = {}
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'mannequin';
  const L = body.levels;
  const s = body.height / 1.78;

  if (style === 'dress-form') {
    const linen = mannequinMaterial('linen');
    const yBottom = L.hip - 0.09 * body.height;
    const yTop = lerp(L.neckBase, L.chin, 0.45);
    group.add(mesh(torsoGeometry(body, yBottom, yTop, 80, 72, true), linen, 'form_torso'));
    // neck cap + finial
    const [nx] = body.torsoPoint(Math.PI / 2, yTop);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(nx * 0.98, nx, 0.012, 32), new THREE.MeshStandardMaterial({ color: 0x6b4a2f, roughness: 0.55 }));
    cap.position.y = yTop + 0.006;
    group.add(cap);
    const brass = new THREE.MeshStandardMaterial({ color: 0xb08d57, metalness: 0.85, roughness: 0.3 });
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.018 * s, 20, 16), brass);
    knob.position.y = yTop + 0.04 * s;
    group.add(knob);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.006 * s, 0.008 * s, 0.03 * s, 12), brass);
    stem.position.y = yTop + 0.02 * s;
    group.add(stem);
    // turned wooden pole + tripod
    const wood = new THREE.MeshStandardMaterial({ color: 0x7a4f2c, roughness: 0.5, metalness: 0.02 });
    const poleTop = yBottom - 0.005;
    const poleBottom = 0.36 * s;
    const pole = mesh(new THREE.CylinderGeometry(0.017 * s, 0.021 * s, poleTop - poleBottom, 20), wood, 'form_pole');
    pole.position.y = (poleTop + poleBottom) / 2;
    group.add(pole);
    const turned = new THREE.LatheGeometry(
      [
        [0.016, 0], [0.034, 0.03], [0.04, 0.07], [0.026, 0.11], [0.034, 0.14], [0.02, 0.17],
      ].map(([r, y]) => new THREE.Vector2(r * s, poleBottom - 0.17 * s + y * s)),
      24
    );
    group.add(mesh(turned, wood, 'form_turned'));
    for (let k = 0; k < 3; k++) {
      const ang = (k / 3) * Math.PI * 2 + Math.PI / 6;
      const dir = new THREE.Vector3(Math.sin(ang), 0, Math.cos(ang));
      const p0 = new THREE.Vector3(0, poleBottom - 0.15 * s, 0).addScaledVector(dir, 0.02 * s);
      const p1 = new THREE.Vector3(0, 0.12 * s, 0).addScaledVector(dir, 0.16 * s);
      const p2 = new THREE.Vector3(0, 0.012, 0).addScaledVector(dir, 0.3 * s);
      const leg = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(p0, p1, p2), 24, 0.013 * s, 12, false);
      group.add(mesh(leg, wood, `form_leg_${k}`));
    }
    return group;
  }

  const mat = mannequinMaterial(finish);

  if (body.fit) {
    // Sculpted mannequin: the baked template mesh, deformed by the same fit as the body model.
    // It streams in (~320 KB); the group is returned at once so the scene can be framed.
    const fit = body.fit;
    loadMannequinMesh(body.gender)
      .then((asset) => {
        if (!group.parent) return; // view was rebuilt / unmounted before the mesh arrived
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(deformTemplateMesh(fit, asset.positions, asset.weightsLeft, asset.weightsRight), 3));
        geo.setIndex(new THREE.BufferAttribute(asset.indices, 1));
        geo.computeVertexNormals();
        geo.computeBoundingSphere();
        group.add(mesh(geo, mat, 'body_mannequin'));
      })
      .catch((err) => console.error('Mannequin mesh failed to load', err));
    addBaseAndRod(group, body, s);
    return group;
  }

  group.add(mesh(torsoGeometry(body, L.crotch - 0.01, L.chin - 0.002), mat, 'body_torso'));
  group.add(mesh(headGeometry(body), mat, 'body_head'));

  for (const side of [1, -1] as const) {
    const arm = body.arm(side);
    group.add(
      mesh(
        sweep(arm.path, (i, t) => ({ r: arm.radius(t), ax: 1, az: t > 0.55 ? 0.88 : 1 }), { segments: 32 }),
        mat,
        `body_arm_${side}`
      )
    );
    // abstract mitten hand continuing the forearm direction, palm facing the thigh
    const w = arm.path[arm.path.length - 1];
    const dir = w.clone().sub(arm.path[arm.path.length - 4]).normalize();
    const handLen = 0.105 * body.height;
    const handPath = new THREE.CatmullRomCurve3([
      w.clone().addScaledVector(dir, -0.01),
      w.clone().addScaledVector(dir, handLen * 0.45),
      w.clone().addScaledVector(dir, handLen).add(new THREE.Vector3(0, 0, 0.012 * s)),
    ]).getSpacedPoints(16);
    const wr = arm.radius(1);
    const handR = monotone([0, 0.25, 0.65, 0.9, 1], [wr * 0.95, wr * 1.4, wr * 1.38, wr * 1.05, wr * 0.7]);
    group.add(mesh(sweep(handPath, (i, t) => ({ r: handR(t), ax: 0.5, az: 1.0 }), { segments: 24, capEnd: true }), mat, `body_hand_${side}`));
  }

  for (const side of [1, -1] as const) {
    const leg = body.leg(side);
    group.add(mesh(sweep(leg.path, (i, t) => ({ r: leg.radius(t) }), { segments: 32 }), mat, `body_leg_${side}`));
    const ankle = leg.path[leg.path.length - 1];
    const ar = leg.radius(1);
    const footPath = [
      new THREE.Vector3(ankle.x, ankle.y + 0.01, ankle.z - 0.005),
      new THREE.Vector3(ankle.x, 0.045 * s, ankle.z + 0.03 * s),
      new THREE.Vector3(ankle.x + side * 0.006, 0.034 * s, ankle.z + 0.1 * s),
      new THREE.Vector3(ankle.x + side * 0.01, 0.024 * s, ankle.z + 0.17 * s),
    ];
    const footCurve = new THREE.CatmullRomCurve3(footPath).getSpacedPoints(20);
    const footR = monotone([0, 0.3, 0.7, 1], [ar * 1.05, ar * 1.15, ar * 1.0, ar * 0.55]);
    group.add(
      mesh(sweep(footCurve, (i, t) => ({ r: footR(t), ax: 1.05, az: t < 0.2 ? 1 : 0.62 }), { segments: 24, capEnd: true }), mat, `body_foot_${side}`)
    );
  }

  addBaseAndRod(group, body, s);
  return group;
}

/** Glass base + support rod into the calf, like a retail mannequin. */
function addBaseAndRod(group: THREE.Group, body: BodyModel, s: number) {
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22 * s, 0.23 * s, 0.014, 64),
    new THREE.MeshPhysicalMaterial({ color: 0xdfe6e3, roughness: 0.08, transmission: 0.6, thickness: 0.02, transparent: true, opacity: 0.85 })
  );
  base.position.y = 0.007;
  base.receiveShadow = true;
  group.add(base);
  const steel = new THREE.MeshStandardMaterial({ color: 0xc9ced3, metalness: 0.9, roughness: 0.2 });
  const rodX = body.leg(1).path[30].x;
  const rodTop = 0.2 * body.height;
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.0055 * s, 0.0055 * s, rodTop, 12), steel);
  rod.position.set(rodX, rodTop / 2, -0.06 * s);
  group.add(rod);
}

// ───────────────────────────── garment ─────────────────────────────

export interface TeeSpec {
  chestCirc: number;
  length: number; // nape to hem
  sleeveLength: number;
  sleeveTopCirc: number;
  cuffCirc: number;
  neckDrop: number;
}

/** Reads finished garment dimensions (m) from the drafted pattern pieces. */
export function teeSpecFromPattern(pieces: PatternPiece[], profile: BodyMeasurementProfile): TeeSpec {
  const bbox = (piece?: PatternPiece) => {
    const pts = piece?.seamLine?.length ? piece.seamLine : piece?.cutLine ?? [];
    if (!pts.length) return null;
    const xs = pts.map((p) => p.x);
    const ys = pts.map((p) => p.y);
    return { w: (Math.max(...xs) - Math.min(...xs)) / 1000, h: (Math.max(...ys) - Math.min(...ys)) / 1000 };
  };
  const front = bbox(pieces.find((p) => p.pieceKey === 'front'));
  const back = bbox(pieces.find((p) => p.pieceKey === 'back'));
  const sleevePiece = pieces.find((p) => p.pieceKey === 'sleeve_l' || p.pieceKey === 'sleeve_r');
  const sleeve = bbox(sleevePiece);
  const cuffEdge = sleevePiece?.boundary.find((e) => e.edgeType === 'hem');

  const bodyChest = (profile.chestGirth || 98) / 100;
  const chestCirc = front && back ? Math.max(bodyChest * 0.95, (front.w + back.w) * 0.98) : bodyChest + 0.07;
  return {
    chestCirc,
    length: back ? back.h : (profile.backLength || 70) / 100,
    sleeveLength: sleeve ? clamp(sleeve.h * 0.82, 0.05, 0.7) : 0.2,
    sleeveTopCirc: sleeve ? sleeve.w : (profile.armholeCircumference || 43) / 100 + 0.04,
    cuffCirc: cuffEdge ? cuffEdge.arcLength / 1000 : ((profile.bicepCircumference || 33) / 100) * 1.1,
    neckDrop: 0.06,
  };
}

/** Colour for a body-to-garment gap (m): red = tight, green = comfortable, blue = loose. */
/** Colour for a body-to-fabric gap (m): tight (warm) → loose (cool). */
export function easeColor(gap: number, out: THREE.Color): THREE.Color {
  const stops: [number, number][] = [
    [0.0, 0xd62d20],
    [0.006, 0xf08c00],
    [0.015, 0xf2c400],
    [0.03, 0x3fae5a],
    [0.06, 0x2b7bb9],
  ];
  if (gap <= stops[0][0]) return out.setHex(stops[0][1]);
  for (let i = 0; i < stops.length - 1; i++) {
    const [g0, c0] = stops[i];
    const [g1, c1] = stops[i + 1];
    if (gap <= g1) return out.setHex(c0).lerp(new THREE.Color(c1), (gap - g0) / (g1 - g0));
  }
  return out.setHex(stops[stops.length - 1][1]);
}

export interface FitReport {
  /** Total circumference ease at chest, waist and hem (cm). */
  chestEaseCm: number;
  waistEaseCm: number;
  hemEaseCm: number;
  /** Smallest gap anywhere on the body panels (cm) — negative would mean too tight. */
  minGapCm: number;
}

export interface FittedGarment {
  group: THREE.Group;
  report: FitReport;
  /** Re-applies the material for a view mode without rebuilding geometry. */
  setViewMode(mode: 'fabric' | 'ease' | 'wireframe'): void;
}

/** A T-shirt built around the body: rests on the shoulders, hangs from the chest with folds. */
export function createFittedTee(
  body: BodyModel,
  spec: TeeSpec,
  fabric: FabricMaterial,
  {
    viewMode = 'fabric' as 'fabric' | 'ease' | 'wireframe',
    /** Mesh density multiplier (1 ≈ 13k vertices). Lower values are used for live simulation. */
    resolution = 1,
  } = {}
): FittedGarment {
  const L = body.levels;
  const group = new THREE.Group();
  group.name = 'garment_tee';
  const gapMin = Math.max(0.002, fabric.thicknessMm / 1000) + 0.003;
  const drape = clamp(1 - fabric.bendingStiffness * 0.85, 0.2, 1);
  const easeScale = spec.chestCirc / body.chestGirth;

  const napeY = L.neckBase + 0.012;
  const hemY = Math.max(L.crotch - 0.12, napeY - spec.length);
  const cols = Math.max(24, Math.round((96 * resolution) / 4) * 4);
  const rows = Math.max(24, Math.round(110 * resolution));
  const SEG = Math.max(12, Math.round(40 * resolution));
  const RING = SEG + 1;
  const pos: number[] = [];
  const uv: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const tmpColor = new THREE.Color();
  let minGap = Infinity;
  const ringPoints: THREE.Vector3[] = [];
  const hemPoints: THREE.Vector3[] = [];

  // Neck opening: an ellipse around the neck (clear at the sides, on the nape at the back,
  // dropping to the front-neck depth). Each column starts where the body meets that opening.
  const cz = (y: number) => body.torsoCenterZ(y);
  const radiusAt = (th: number, y: number) => {
    const [x, z] = body.torsoPoint(th, y);
    return Math.hypot(x, z - cz(y));
  };
  const openSide = radiusAt(Math.PI / 2, L.neckBase) + 0.014;
  const openBack = radiusAt(Math.PI, napeY) + 0.006;
  /** Height at which the body's radius at angle θ equals `target` (body narrows going up). */
  const solveRadius = (th: number, target: number) => {
    let lo = L.armpit;
    let hi = L.chin;
    if (radiusAt(th, lo) <= target) return lo;
    for (let k = 0; k < 24; k++) {
      const mid = (lo + hi) / 2;
      if (radiusAt(th, mid) > target) lo = mid;
      else hi = mid;
    }
    return Math.min(napeY, (lo + hi) / 2);
  };
  // High point of the shoulder (where the neckline crosses the side) and centre-front depth
  const hpsY = solveRadius(Math.PI / 2, openSide);
  // Top of each arm (centre height, lateral position, covered radius) for the shoulder drape
  const deltoid = ([1, -1] as const).map((side) => {
    const a = body.arm(side);
    const p = a.path[Math.round(a.shoulderS * (a.path.length - 1))];
    return { x: Math.abs(p.x), y: p.y, r: a.radius(a.shoulderS) + gapMin * 1.5 };
  });
  const frontNeckY = Math.min(hpsY - 0.02, napeY - spec.neckDrop - 0.022);
  // The neck opening as an ellipse in plan view (side half-width, front and back reach). Each
  // column starts where the body — which widens going down — first reaches that opening, so the
  // neckline follows the real neck-to-shoulder surface on any body shape.
  const openFrontR = radiusAt(0, frontNeckY) + 0.004;
  const neckTopY = (th: number) => {
    const c = Math.cos(th);
    const target = Math.hypot(openSide * Math.sin(th), (c > 0 ? openFrontR : openBack) * c);
    return Math.max(frontNeckY, solveRadius(th, target));
  };

  // Neckline heights per column, smoothed around the ring so the front/back hand-over has no kink
  const rawTop = Array.from({ length: cols }, (_, j) => neckTopY((j / cols) * Math.PI * 2));
  const smoothTop = rawTop.map((_, j) => {
    let sum = 0;
    let wsum = 0;
    for (let k = -8; k <= 8; k++) {
      const w = 9 - Math.abs(k);
      sum += rawTop[(j + k + cols) % cols] * w;
      wsum += w;
    }
    return sum / wsum;
  });

  for (let j = 0; j <= cols; j++) {
    const th = (j / cols) * Math.PI * 2;
    const yTop = smoothTop[j % cols];
    // where this column first meets the chest; garment hangs straight below it (about the chest row's centre)
    const hangC = cz(L.chest);
    const [cx, czc] = body.torsoPoint(th, L.chest);
    const chestR = Math.hypot(cx, czc - hangC) * easeScale;
    const chestDir = new THREE.Vector2(cx, czc - hangC).normalize();
    const phase = Math.sin(th * 3 + 0.7) * 0.5; // integer frequency: seam columns match and weld

    for (let i = 0; i <= rows; i++) {
      const v = Math.pow(i / rows, 1.25);
      const y = lerp(yTop, hemY, v);
      const [bx, bz] = body.torsoPoint(th, y);
      const rowC = cz(y);
      const rb = Math.hypot(bx, bz - rowC);
      const dir = new THREE.Vector2(bx, bz - rowC).normalize();
      let px: number;
      let pz: number;
      if (y >= L.chest) {
        // shoulders: lie on the body; armpit→chest: ease opens up
        const w = smoothstep(L.armpit, L.shoulder - 0.005, y);
        const r = lerp(rb * easeScale, rb + gapMin, w);
        px = dir.x * Math.max(r, rb + gapMin);
        pz = rowC + dir.y * Math.max(r, rb + gapMin);
        // drape over the deltoid so bodice and sleeve meet in a rounded shoulder
        const side = px >= 0 ? 1 : -1;
        const d = deltoid[side === 1 ? 0 : 1];
        const dy = y - d.y;
        const reach = dy > d.r ? 0 : dy >= 0 ? d.x + Math.sqrt(d.r * d.r - dy * dy) : d.x + d.r;
        // only the side of the garment, below the shoulder line: it must never pull the
        // neckline or the front/back panels out towards the arm
        const fade = smoothstep(L.armpit - 0.01, d.y, y) * (1 - smoothstep(L.shoulder - 0.03, L.shoulder, y));
        const sideOnly = smoothstep(0.75, 0.95, Math.abs(Math.sin(th)));
        const lateral = reach * fade * sideOnly;
        if (lateral > Math.abs(px)) px = side * lateral;
      } else {
        const t = clamp((L.chest - y) / Math.max(0.05, L.chest - hemY), 0, 1);
        const hang = chestR * (1 + 0.035 * t * drape);
        // body measured from the hang centre, so "does the body push the fabric out" compares like with like
        const rbH = Math.hypot(bx, bz - hangC);
        const dirH = new THREE.Vector2(bx, bz - hangC).normalize();
        if (rbH + gapMin > hang) {
          px = dirH.x * (rbH + gapMin);
          pz = hangC + dirH.y * (rbH + gapMin);
        } else {
          // gravity folds, stronger at the sides and towards the hem
          const excess = hang - (rbH + gapMin);
          const sideW = 0.45 + 0.55 * Math.abs(Math.sin(th));
          const fold =
            Math.min(excess, 0.04) * 1.05 * drape * Math.pow(t, 0.75) * sideW *
            (Math.sin(th * 5 + 1.3 + phase) * 0.45 + Math.sin(th * 9 + 0.2) * 0.3 + Math.sin(th * 3 - 0.6) * 0.25);
          const r = Math.max(rbH + gapMin, hang + fold);
          px = chestDir.x * r;
          pz = hangC + chestDir.y * r;
        }
      }
      if (body.fit && y < L.chest) {
        // A sculpted body has real glutes / bust: make sure the hanging fabric is outside the body
        // along its own direction (torsoPoint is polar about the row centre below the chest).
        let phi = Math.atan2(px, pz - rowC);
        if (phi < 0) phi += Math.PI * 2;
        const [qx, qz] = body.torsoPoint(phi, y);
        // below the waist keep clearance for a layer worn underneath (styling trousers)
        const need = Math.hypot(qx, qz - rowC) + gapMin + (y < L.waist ? 0.006 : 0);
        const have = Math.hypot(px, pz - rowC);
        if (have < need) {
          px *= need / have;
          pz = rowC + (pz - rowC) * (need / have);
        }
      }
      pos.push(px, y, pz);
      uv.push(j / cols, i / rows);
      const gap = Math.hypot(px, pz - rowC) - rb;
      minGap = Math.min(minGap, gap);
      easeColor(gap, tmpColor);
      col.push(tmpColor.r, tmpColor.g, tmpColor.b);
      if (i === 0) ringPoints.push(new THREE.Vector3(px, y, pz));
      if (i === rows) hemPoints.push(new THREE.Vector3(px, y, pz));
    }
  }
  const stride = rows + 1;
  for (let j = 0; j < cols; j++) {
    for (let i = 0; i < rows; i++) {
      const a = j * stride + i;
      const b = (j + 1) * stride + i;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const bodyGeo = new THREE.BufferGeometry();
  bodyGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  bodyGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  bodyGeo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  bodyGeo.setIndex(idx);
  bodyGeo.computeVertexNormals();

  const meshes: THREE.Mesh[] = [];
  const add = (geo: THREE.BufferGeometry, name: string) => {
    const m = new THREE.Mesh(geo, undefined);
    m.name = name;
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
    meshes.push(m);
  };
  add(bodyGeo, 'tee_body');

  // sleeves: rest on top of the arm, open and slightly flared at the cuff
  for (const side of [1, -1] as const) {
    const arm = body.arm(side);
    const sEnd = clamp(arm.shoulderS + spec.sleeveLength / arm.length, arm.shoulderS + 0.05, 0.98);
    const n = Math.max(8, Math.round(28 * resolution));
    // Procedural body: cover the whole deltoid from inside the shoulder outwards. Sculpted body:
    // its torso already includes the shoulder cap, so the sleeve is set in at the joint.
    const sStart = body.fit ? arm.shoulderS + 0.04 : 0;
    const path: THREE.Vector3[] = [];
    for (let i = 0; i <= n; i++) {
      const s = sStart + (i / n) * (sEnd - sStart);
      const fi = s * (arm.path.length - 1);
      const i0 = Math.floor(fi);
      const i1 = Math.min(arm.path.length - 1, i0 + 1);
      path.push(arm.path[i0].clone().lerp(arm.path[i1], fi - i0));
    }
    const topR = Math.max(spec.sleeveTopCirc / (2 * Math.PI), arm.radius(arm.shoulderS) + gapMin * 2);
    const cuffR = spec.cuffCirc / (2 * Math.PI);
    const sleeveCols: number[] = [];
    const sAt = (t: number) => sStart + t * (sEnd - sStart);
    // snug over the deltoid at the seam, opening to the armhole width, then to the cuff
    const sleeveRadius = (t: number) => {
      const armR = arm.radius(sAt(t));
      const open = lerp(topR, Math.max(cuffR, armR + gapMin), smoothstep(0.3, 1, t));
      return Math.max(lerp(armR + gapMin * 1.5, open, smoothstep(0, 0.3, t)), armR + gapMin);
    };
    const geo = sweep(
      path,
      (i, t) => {
        const s = sAt(t);
        const armR = arm.radius(s);
        const r = sleeveRadius(t);
        const sag = (r - armR - gapMin) * 0.65;
        const cuffT = smoothstep(0.6, 1, t);
        return {
          r,
          offset: new THREE.Vector3(0, -sag, 0),
          ripple: (phi) => 0.06 * drape * cuffT * Math.sin(phi * 5 + side),
        };
      },
      { segments: SEG }
    );
    geo.userData.ringSize = RING;
    // ease colours for sleeves (approximate: radius minus arm radius)
    const count = geo.getAttribute('position').count;
    for (let k = 0; k < count; k++) {
      const t = Math.floor(k / RING) / n;
      easeColor(sleeveRadius(t) - arm.radius(sAt(t)), tmpColor);
      sleeveCols.push(tmpColor.r, tmpColor.g, tmpColor.b);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(sleeveCols, 3));
    add(geo, `tee_sleeve_${side}`);
    // cuff hem roll
    const cuffRing: THREE.Vector3[] = [];
    const posAttr = geo.getAttribute('position');
    for (let j = 0; j < SEG; j++) {
      const k = n * RING + j;
      cuffRing.push(new THREE.Vector3(posAttr.getX(k), posAttr.getY(k), posAttr.getZ(k)));
    }
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cuffRing, true), 80, 0.0035, 8, true), `tee_cuff_${side}`);
  }

  // ribbed neckband and hem roll
  add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ringPoints.slice(0, -1), true), 160, 0.0085, 10, true), 'tee_neckband');
  add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hemPoints.slice(0, -1), true), 200, 0.004, 8, true), 'tee_hem');

  const girthAt = (y: number) => {
    // garment girth from the generated ring nearest to y
    let best = 0;
    let bestD = Infinity;
    for (let i = 0; i <= rows; i++) {
      const k = (0 * stride + i) * 3;
      const d = Math.abs(pos[k + 1] - y);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    let p = 0;
    for (let j = 0; j < cols; j++) {
      const a = (j * stride + best) * 3;
      const b = ((j + 1) * stride + best) * 3;
      p += Math.hypot(pos[b] - pos[a], pos[b + 2] - pos[a + 2]);
    }
    return p;
  };
  const report: FitReport = {
    chestEaseCm: Math.round((spec.chestCirc - body.chestGirth) * 1000) / 10,
    waistEaseCm: Math.round((girthAt(L.waist) - body.waistGirth) * 1000) / 10,
    hemEaseCm: Math.round((girthAt(hemY + 0.01) - body.torsoGirth(hemY + 0.01)) * 1000) / 10,
    minGapCm: Math.round(minGap * 1000) / 10,
  };

  const setViewMode = (mode: 'fabric' | 'ease' | 'wireframe') => {
    const mat = createCalibratedFabricMaterial(fabric, {
      uvScaleMeters: 1, // the tee's UVs span roughly one metre (circumference / length)
      wireframe: mode === 'wireframe',
      useStrainColors: mode === 'ease',
    });
    for (const m of meshes) {
      const old = m.material as THREE.Material | undefined;
      m.material = mat;
      if (old && old !== mat) old.dispose();
    }
  };
  setViewMode(viewMode);

  return { group, report, setViewMode };
}

/** Neutral straight-leg trousers so a top is shown as a styled outfit, not on bare legs. */
export function createStylingTrousers(body: BodyModel, color = 0x3a3f46): THREE.Group {
  const group = new THREE.Group();
  group.name = 'styling_trousers';
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.85, side: THREE.DoubleSide });
  const L = body.levels;
  const gap = 0.006;
  const top = L.waist - 0.035 * body.height * 0.5;
  const bottom = L.crotch - 0.015;
  const rows = 30;
  const cols = 72;
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= rows; i++) {
    const y = lerp(top, bottom, i / rows);
    for (let j = 0; j <= cols; j++) {
      const th = (j / cols) * Math.PI * 2;
      const [x, z] = body.torsoPoint(th, y);
      const c = body.torsoCenterZ(y);
      const r = Math.hypot(x, z - c);
      const k = (r + gap) / r;
      pos.push(x * k, y, c + (z - c) * k);
    }
  }
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < cols; j++) {
      const a = i * (cols + 1) + j;
      const b = a + cols + 1;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  if (body.fit) {
    // Sculpted body: the trousers are the mannequin's own waist-to-ankle surface, offset outward
    // (a little at the hips, more towards the hem for a straight leg) so they can never clip.
    const fit = body.fit;
    loadMannequinMesh(body.gender)
      .then((asset) => {
        if (!group.parent) return;
        const P = deformTemplateMesh(fit, asset.positions, asset.weightsLeft, asset.weightsRight);
        const full = new THREE.BufferGeometry();
        full.setAttribute('position', new THREE.BufferAttribute(P, 3));
        full.setIndex(new THREE.BufferAttribute(asset.indices, 1));
        full.computeVertexNormals();
        const N = full.getAttribute('normal');
        const ankleY = body.leg(1).path[body.leg(1).path.length - 1].y;
        const kneeY = body.leg(1).path[20].y;
        const keep = (v: number) =>
          P[v * 3 + 1] <= top && P[v * 3 + 1] >= ankleY + 0.035 && asset.weightsLeft[v] < 128 && asset.weightsRight[v] < 128;
        const remap = new Int32Array(P.length / 3).fill(-1);
        const out: number[] = [];
        const outIdx: number[] = [];
        const I = asset.indices;
        for (let t = 0; t < I.length; t += 3) {
          const a = I[t], b = I[t + 1], c = I[t + 2];
          if (!keep(a) || !keep(b) || !keep(c)) continue;
          for (const v of [a, b, c]) {
            if (remap[v] < 0) {
              remap[v] = out.length / 3;
              const y = P[v * 3 + 1];
              // hug the hips (a top is worn over them), loosen towards the hem for a straight leg
              const off = 0.0025 + 0.004 * smoothstep(L.crotch, kneeY, y) + 0.016 * smoothstep(kneeY + 0.05, ankleY, y);
              out.push(P[v * 3] + N.getX(v) * off, y + N.getY(v) * off * 0.3, P[v * 3 + 2] + N.getZ(v) * off);
            }
            outIdx.push(remap[v]);
          }
        }
        full.dispose();
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
        geo.setIndex(outIdx);
        geo.computeVertexNormals();
        group.add(mesh(geo, mat, 'trousers'));
      })
      .catch((err) => console.error('Styling trousers failed to load', err));
    return group;
  }

  const hips = new THREE.BufferGeometry();
  hips.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  hips.setIndex(idx);
  hips.computeVertexNormals();
  group.add(mesh(hips, mat, 'trousers_hips'));
  for (const side of [1, -1] as const) {
    const leg = body.leg(side);
    const end = 0.93;
    const n = 32;
    const path: THREE.Vector3[] = [];
    for (let i = 0; i <= n; i++) {
      const fi = (i / n) * end * (leg.path.length - 1);
      const i0 = Math.floor(fi);
      path.push(leg.path[i0].clone().lerp(leg.path[Math.min(leg.path.length - 1, i0 + 1)], fi - i0));
    }
    const kneeR = leg.radius(0.5);
    group.add(
      mesh(
        sweep(path, (i, t) => {
          const s = t * end;
          const legR = leg.radius(s);
          const straight = s < 0.3 ? legR + gap : Math.max(legR + gap * 2, kneeR * 1.25);
          return { r: straight };
        }, { segments: 32 }),
        mat,
        `trousers_leg_${side}`
      )
    );
  }
  return group;
}

/** Disposes geometries and materials under a node. */
export function disposeObject(node: THREE.Object3D) {
  node.traverse((child) => {
    const m = child as THREE.Mesh;
    if (m.isMesh) {
      m.geometry?.dispose();
      const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
      for (const mat of mats) {
        for (const key of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'bumpMap'] as const) {
          (mat as THREE.MeshStandardMaterial)[key]?.dispose?.();
        }
        mat.dispose();
      }
    }
  });
}
