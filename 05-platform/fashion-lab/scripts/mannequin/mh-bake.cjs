// Bakes the MakeHuman (CC0) bodies into Fashion-Lab mannequin templates:
//   public/models/mannequin-{female,male}.bin   (styled render mesh + arm skin weights)
//   lib/production/mannequin/templates.ts       (torso table, levels, joints, limb profiles)
//
// Source assets (CC0 since September 2020), downloaded into <makehumanDir> from
// https://raw.githubusercontent.com/makehumancommunity/makehuman/master/makehuman/data/ :
//   3dobjs/base.obj
//   targets/macrodetails/{african,asian,caucasian}-{female,male}-young.target
//   targets/macrodetails/proportions/{female,male}-young-averagemuscle-averageweight-idealproportions.target
//
// Usage: node scripts/mannequin/mh-bake.cjs <makehumanDir> <projectRoot>
const fs = require('fs');
const path = require('path');
const { buildHuman } = require('./mh-load.cjs');
const { stylize } = require('./mh-style.cjs');
const { armWeights } = require('./mh-pose.cjs');

const [mhDir, root] = process.argv.slice(2);
const UNIT = 0.1; // MakeHuman decimetres → metres
const T = 96; // torso table angles
const YS = 128; // torso table heights
const PROFILE_BINS = 24;

const smoothstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

function hull(points) {
  const p = points.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower = [], upper = [];
  for (const q of p) { while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], q) <= 0) lower.pop(); lower.push(q); }
  for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], q) <= 0) upper.pop(); upper.push(q); }
  return lower.slice(0, -1).concat(upper.slice(0, -1));
}
const perimeter = (poly) => poly.reduce((s, q, i) => s + Math.hypot(q[0] - poly[(i + 1) % poly.length][0], q[1] - poly[(i + 1) % poly.length][1]), 0);

/** Radius of a convex polygon from (0, cz) along polar angle θ (θ=0 → +z, θ=π/2 → +x). */
function rayRadius(poly0, th, cz = 0) {
  const poly = poly0.map(([x, z]) => [x, z - cz]);
  const dx = Math.sin(th), dz = Math.cos(th);
  let best = 0;
  for (let i = 0; i < poly.length; i++) {
    const [ax, az] = poly[i], [bx, bz] = poly[(i + 1) % poly.length];
    const ex = bx - ax, ez = bz - az;
    const den = dx * ez - dz * ex;
    if (Math.abs(den) < 1e-12) continue;
    const t = (ax * ez - az * ex) / den; // ray param
    const u = (ax * dz - az * dx) / den; // segment param
    if (t > 0 && u >= -1e-9 && u <= 1 + 1e-9) best = Math.max(best, t);
  }
  return best;
}

function bake(gender) {
  const m = stylize(buildHuman(mhDir, gender));
  const n = m.pos.length / 3;
  // metres, soles on y = 0
  let minY = Infinity;
  for (let v = 0; v < n; v++) minY = Math.min(minY, m.pos[v * 3 + 1]);
  const P = new Float64Array(n * 3);
  for (let v = 0; v < n; v++) { P[v * 3] = m.pos[v * 3] * UNIT; P[v * 3 + 1] = (m.pos[v * 3 + 1] - minY) * UNIT; P[v * 3 + 2] = m.pos[v * 3 + 2] * UNIT; }
  const J = {};
  for (const [k, q] of Object.entries(m.joints)) J[k] = [q[0] * UNIT, (q[1] - minY) * UNIT, q[2] * UNIT];
  const { wl, wr } = armWeights(m.pos, m.joints);
  const armW = (v) => Math.max(wl[v], wr[v]);
  const I = m.idx;

  // ── levels ──
  let top = 0;
  for (let v = 0; v < n; v++) top = Math.max(top, P[v * 3 + 1]);
  const chin = (m.styleInfo.chinY - minY) * UNIT;
  let crotch = Infinity;
  for (let v = 0; v < n; v++) if (Math.abs(P[v * 3]) < 0.008 && P[v * 3 + 1] > J['l-knee'][1] + 0.1) crotch = Math.min(crotch, P[v * 3 + 1]);
  const sh = J['l-shoulder'];
  let shoulder = 0;
  for (let v = 0; v < n; v++) {
    if (Math.abs(Math.abs(P[v * 3]) - Math.abs(sh[0]) * 0.92) < 0.012 && P[v * 3 + 1] > sh[1] && P[v * 3 + 1] < sh[1] + 0.15) shoulder = Math.max(shoulder, P[v * 3 + 1]);
  }
  // armpit: highest level below the shoulder joint where the arm separates from the torso
  let armpit = sh[1] - 0.12;
  for (let y = sh[1]; y > sh[1] - 0.3; y -= 0.002) {
    // slice the actual surface: an uncovered x-interval between torso and arm = arm has separated
    const iv = [];
    for (let t = 0; t < I.length; t += 3) {
      const xs = [];
      for (let e = 0; e < 3; e++) {
        const a = I[t + e], b = I[t + (e + 1) % 3];
        const ya = P[a * 3 + 1], yb = P[b * 3 + 1];
        if ((ya - y) * (yb - y) > 0 || ya === yb) continue;
        xs.push(P[a * 3] + (P[b * 3] - P[a * 3]) * ((y - ya) / (yb - ya)));
      }
      if (xs.length >= 2 && Math.max(...xs) > 0.02) iv.push([Math.min(...xs), Math.max(...xs)]);
    }
    iv.sort((a, b) => a[0] - b[0]);
    let reach = -Infinity, gap = false;
    for (const [a, b] of iv) {
      if (reach > 0.02 && a - reach > 0.003 && reach < sh[0] + 0.02) { gap = true; break; }
      reach = Math.max(reach, b);
    }
    if (gap) { armpit = y; break; }
  }
  // ── torso slices: convex hull of the torso surface (arms and head excluded) ──
  const yMin = crotch - 0.02, yMax = chin;
  const torsoTri = [];
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t], b = I[t + 1], c = I[t + 2];
    if (armW(a) > 0.5 || armW(b) > 0.5 || armW(c) > 0.5) continue; // torso = mostly-torso vertices
    torsoTri.push(a, b, c);
  }
  const slice = (y) => {
    const pts = [];
    for (let t = 0; t < torsoTri.length; t += 3) {
      const vs = [torsoTri[t], torsoTri[t + 1], torsoTri[t + 2]];
      for (let e = 0; e < 3; e++) {
        const a = vs[e], b = vs[(e + 1) % 3];
        const ya = P[a * 3 + 1], yb = P[b * 3 + 1];
        if ((ya - y) * (yb - y) > 0 || ya === yb) continue;
        const f = (y - ya) / (yb - ya);
        const x = P[a * 3] + (P[b * 3] - P[a * 3]) * f, z = P[a * 3 + 2] + (P[b * 3 + 2] - P[a * 3 + 2]) * f;
        // below the crotch only the region between the hips counts (legs split apart there)
        pts.push([x, z]);
      }
    }
    return hull(pts);
  };
  const radius = new Uint16Array(T * YS);
  const centerZ = new Int16Array(YS);
  const girth = new Float64Array(YS);
  for (let iy = 0; iy < YS; iy++) {
    const y = yMin + ((yMax - yMin) * iy) / (YS - 1);
    const poly = slice(y);
    girth[iy] = perimeter(poly);
    let zlo = Infinity, zhi = -Infinity;
    for (const [, z] of poly) { zlo = Math.min(zlo, z); zhi = Math.max(zhi, z); }
    const cz = (zlo + zhi) / 2; // each row is measured from its own front-back centre
    centerZ[iy] = Math.round(cz * 1e5);
    for (let it = 0; it < T; it++) radius[iy * T + it] = Math.round(rayRadius(poly, (it / T) * Math.PI * 2, centerZ[iy] / 1e5) * 1e5); // 0.01 mm
  }
  const girthAt = (y) => girth[Math.round(((y - yMin) / (yMax - yMin)) * (YS - 1))];
  const searchY = (lo, hi, pick) => { let best = lo, bv = pick === 'max' ? -Infinity : Infinity; for (let y = lo; y <= hi; y += 0.002) { const g = girthAt(y); if (pick === 'max' ? g > bv : g < bv) { bv = g; best = y; } } return best; };
  let chest;
  if (gender === 'female') {
    // bust apex height
    let bz = -Infinity;
    for (let v = 0; v < n; v++) { const y = P[v * 3 + 1]; if (y > armpit - 0.25 && y < armpit && Math.abs(P[v * 3]) > 0.03 && armW(v) < 0.1 && P[v * 3 + 2] > bz) { bz = P[v * 3 + 2]; chest = y; } }
  } else chest = searchY(armpit - 0.15, armpit - 0.03, 'max');
  const waist = searchY(crotch + 0.15, chest - 0.1, 'min');
  const hip = searchY(crotch + 0.06, waist - 0.08, 'max');
  const neckMin = searchY(shoulder, chin - 0.01, 'min');
  const gNeck = girthAt(neckMin);
  let neckBase = neckMin;
  for (let y = neckMin; y > shoulder; y -= 0.002) { if (girthAt(y) > gNeck * 1.12) break; neckBase = y; }

  // ── limb radius profiles along joint polylines ──
  const profile = (chain, select, pct = 0.6) => {
    const seg = [];
    let total = 0;
    for (let i = 0; i + 1 < chain.length; i++) { const L = Math.hypot(...chain[i + 1].map((c, k) => c - chain[i][k])); seg.push(L); total += L; }
    const bins = Array.from({ length: PROFILE_BINS }, () => []);
    for (let v = 0; v < n; v++) {
      if (!select(v)) continue;
      const p = [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]];
      let best = Infinity, bs = 0, acc = 0;
      for (let i = 0; i < seg.length; i++) {
        const a = chain[i], b = chain[i + 1];
        const d = b.map((c, k) => c - a[k]);
        const t = Math.min(1, Math.max(0, d.reduce((s, c, k) => s + c * (p[k] - a[k]), 0) / (seg[i] * seg[i])));
        const q = a.map((c, k) => c + d[k] * t);
        const dist = Math.hypot(...p.map((c, k) => c - q[k]));
        if (dist < best) { best = dist; bs = (acc + t * seg[i]) / total; }
        acc += seg[i];
      }
      if (bs <= 0 || bs >= 1) continue;
      bins[Math.min(PROFILE_BINS - 1, Math.floor(bs * PROFILE_BINS))].push(best);
    }
    return bins.map((b) => { if (!b.length) return 0; b.sort((x, y) => x - y); return +b[Math.min(b.length - 1, Math.floor(b.length * pct))].toFixed(4); });
  };
  const fill = (arr) => { for (let i = 0; i < arr.length; i++) if (!arr[i]) arr[i] = arr[i - 1] || arr.find((x) => x) || 0.03; return arr; };
  const armProfile = fill(profile([J['l-shoulder'], J['l-elbow'], J['l-hand']], (v) => wl[v] > 0.5)); // incl. the deltoid
  // outer envelope of the arm (collision): cloth must stay outside the whole arm surface
  const armOuterProfile = fill(profile([J['l-shoulder'], J['l-elbow'], J['l-hand']], (v) => wl[v] > 0.5, 0.98));
  const legProfile = fill(profile([J['l-upper-leg'], J['l-knee'], J['l-ankle']], (v) => P[v * 3] > 0.005 && P[v * 3 + 1] < crotch && P[v * 3 + 1] > J['l-ankle'][1]));

  const pick = ['l-shoulder', 'r-shoulder', 'l-elbow', 'r-elbow', 'l-hand', 'r-hand', 'l-upper-leg', 'r-upper-leg', 'l-knee', 'r-knee', 'l-ankle', 'r-ankle', 'neck', 'head'];
  const joints = Object.fromEntries(pick.map((k) => [k, J[k].map((c) => +c.toFixed(4))]));
  const r4 = (x) => +x.toFixed(4);
  const template = {
    gender,
    height: r4(top),
    levels: { crotch: r4(crotch), hip: r4(hip), waist: r4(waist), chest: r4(chest), armpit: r4(armpit), shoulder: r4(shoulder), neckBase: r4(neckBase), chin: r4(chin), top: r4(top) },
    girths: { chest: r4(girthAt(chest)), waist: r4(girthAt(waist)), hip: r4(girthAt(hip)) },
    table: { thetaSteps: T, ySteps: YS, yMin: r4(yMin), yMax: r4(yMax), radius: Buffer.from(radius.buffer).toString('base64'), centerZ: Buffer.from(centerZ.buffer).toString('base64') },
    joints,
    armProfile,
    armOuterProfile,
    legProfile,
  };

  // ── mesh binary: [u32 headerLen][header JSON][f32 pos][u16 idx][u8 wl][u8 wr] ──
  const header = Buffer.from(JSON.stringify({ version: 1, vertices: n, triangles: I.length / 3 }));
  const pad = (b) => Buffer.concat([b, Buffer.alloc((4 - (b.length % 4)) % 4, 32)]);
  const hdr = pad(header);
  const len = Buffer.alloc(4); len.writeUInt32LE(hdr.length);
  const pos32 = Buffer.from(Float32Array.from(P).buffer);
  const idx16 = Buffer.from(Uint16Array.from(I).buffer);
  const w8 = (w) => Buffer.from(Uint8Array.from(w, (x) => Math.round(x * 255)).buffer);
  const bin = Buffer.concat([len, hdr, pos32, pad(idx16), pad(w8(wl)), pad(w8(wr))]);
  return { template, bin, info: { vertices: n, triangles: I.length / 3, levels: template.levels, girths: template.girths } };
}

const out = {};
fs.mkdirSync(path.join(root, 'public/models'), { recursive: true });
for (const g of ['female', 'male']) {
  const { template, bin, info } = bake(g);
  fs.writeFileSync(path.join(root, `public/models/mannequin-${g}.bin`), bin);
  out[g] = template;
  console.log(g, `${(bin.length / 1024).toFixed(0)} KB`, JSON.stringify(info));
}
const ts = `/**
 * Generated by the mannequin bake from the MakeHuman base mesh and macro targets
 * (CC0 since September 2020, https://github.com/makehumancommunity/makehuman).
 * Do not edit by hand. Metres, soles at y = 0, arms in the template pose (~43° abduction).
 *
 * torso table: convex-envelope radius (0.01 mm units, little-endian uint16) per height row and
 * polar angle θ (θ = 0 front/+z, θ = π/2 the body's left/+x), measured from that row's
 * front-back centre centerZ (0.01 mm units, int16); arms and head excluded.
 */
import type { MannequinTemplate } from './types';

export const MANNEQUIN_TEMPLATES: Record<'female' | 'male', MannequinTemplate> = ${JSON.stringify(out, null, 2)};
`;
fs.mkdirSync(path.join(root, 'lib/production/mannequin'), { recursive: true });
fs.writeFileSync(path.join(root, 'lib/production/mannequin/templates.ts'), ts);
console.log('templates.ts', (ts.length / 1024).toFixed(0), 'KB');
