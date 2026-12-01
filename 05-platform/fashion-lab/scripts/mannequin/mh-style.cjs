// Turns a MakeHuman body into a boutique mannequin: egg head, polished surface.
// Works in MakeHuman units (decimetres); conversion to metres happens in the bake.

function neighbours(count, idx) {
  const sets = Array.from({ length: count }, () => new Set());
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t], b = idx[t + 1], c = idx[t + 2];
    sets[a].add(b); sets[a].add(c); sets[b].add(a); sets[b].add(c); sets[c].add(a); sets[c].add(b);
  }
  return sets.map((s) => Int32Array.from(s));
}

/** One uniform-Laplacian step, per-vertex weight 0..1 (0 = frozen). */
function laplace(pos, nb, weight, lambda) {
  const out = Float64Array.from(pos);
  for (let v = 0; v < nb.length; v++) {
    const w = weight[v] * lambda;
    if (w === 0) continue;
    let x = 0, y = 0, z = 0;
    const n = nb[v];
    for (let k = 0; k < n.length; k++) { x += pos[n[k] * 3]; y += pos[n[k] * 3 + 1]; z += pos[n[k] * 3 + 2]; }
    const m = n.length;
    out[v * 3] += (x / m - pos[v * 3]) * w;
    out[v * 3 + 1] += (y / m - pos[v * 3 + 1]) * w;
    out[v * 3 + 2] += (z / m - pos[v * 3 + 2]) * w;
  }
  pos.set(out);
}

const smoothstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

function stylize(human, { smoothIters = 14, headIters = 400 } = {}) {
  let { pos, idx } = human;
  const J = human.joints;
  pos = Float64Array.from(pos);
  let count = pos.length / 3;
  let nb = neighbours(count, idx);
  let holeInfo = null;
  let vertexMap = null;

  // ── egg head ────────────────────────────────────────────────────────────
  const top = Math.max(...Array.from({ length: count }, (_, v) => pos[v * 3 + 1]));
  const eyeY = J['l-eye'][1];
  const neckY = J.neck[1];
  const headY = J.head[1];
  const chinY = neckY + 0.3 * (headY - neckY); // the egg covers the jaw: ~22 cm head
  // skull extents measured above the ears so the ears and nose don't inflate the egg
  let rx = 0, zmin = Infinity, zmax = -Infinity;
  for (let v = 0; v < count; v++) {
    const y = pos[v * 3 + 1];
    if (y > eyeY + 0.35 && y < top - 0.1) {
      rx = Math.max(rx, Math.abs(pos[v * 3]));
      zmin = Math.min(zmin, pos[v * 3 + 2]);
      zmax = Math.max(zmax, pos[v * 3 + 2]);
    }
  }
  const ry = (top - chinY) / 2;
  const c = [0, chinY + ry, (zmin + zmax) / 2 + 0.05];
  const rz = (zmax - zmin) / 2 + 0.04;
  rx *= 0.97;
  const egg = (x, y, z) => {
    // narrower towards the chin, tilted slightly forward at the bottom
    const t = (y - c[1]) / ry; // -1 chin … 1 crown
    const taper = 1 - 0.2 * Math.max(0, -t) ** 1.5;
    const zc = c[2] + 0.12 * Math.max(0, -t);
    const dx = x / (rx * taper), dy = (y - c[1]) / ry, dz = (z - zc) / (rz * (1 - 0.1 * Math.max(0, -t)));
    const L = Math.hypot(dx, dy, dz) || 1;
    return [x / L, c[1] + (y - c[1]) / L, zc + (z - zc) / L];
  };
  // fully projected from just above the chin; the jaw underside blends into the neck below
  let headW = new Float64Array(count);
  for (let v = 0; v < count; v++) {
    const y = pos[v * 3 + 1];
    const front = Math.max(0, pos[v * 3 + 2] - c[2] + 0.2); // jaw/chin are forward of the neck
    headW[v] = smoothstep(chinY - 0.3, chinY + 0.05, y + front * 0.35);
  }

  // Mouth and eye-socket cavities run *into* the head; they fold up when projected. Cut every
  // head vertex lying well inside the egg, then close each hole with a fan over its centre.
  const inside = new Uint8Array(count);
  for (let v = 0; v < count; v++) {
    if (headW[v] < 0.99) continue;
    const [x, y, z] = [pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]];
    const p = egg(x, y, z);
    const dIn = Math.hypot(x - c[0], y - c[1], z - c[2]);
    const dSurf = Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]);
    if (dIn < dSurf * 0.86) inside[v] = 1;
  }
  const kept = [];
  for (let t = 0; t < idx.length; t += 3) if (!inside[idx[t]] && !inside[idx[t + 1]] && !inside[idx[t + 2]]) kept.push(idx[t], idx[t + 1], idx[t + 2]);
  // boundary loops of the cut (directed edges without a twin)
  const dir = new Map();
  for (let t = 0; t < kept.length; t += 3) for (let e = 0; e < 3; e++) dir.set(kept[t + e] + ',' + kept[t + (e + 1) % 3], [kept[t + e], kept[t + (e + 1) % 3]]);
  const next = new Map();
  for (const [a, b] of dir.values()) if (!dir.has(b + ',' + a)) next.set(a, b);
  const extra = [];
  const seen = new Set();
  for (const start of next.keys()) {
    if (seen.has(start)) continue;
    const loop = [];
    for (let v = start; !seen.has(v) && next.has(v); v = next.get(v)) { seen.add(v); loop.push(v); }
    if (loop.length < 3) continue;
    let x = 0, y = 0, z = 0;
    for (const v of loop) { x += pos[v * 3]; y += pos[v * 3 + 1]; z += pos[v * 3 + 2]; }
    const cv = count + extra.length / 3;
    extra.push(x / loop.length, y / loop.length, z / loop.length);
    for (let k = 0; k < loop.length; k++) kept.push(loop[(k + 1) % loop.length], loop[k], cv); // reversed: fills the hole
  }
  holeInfo = { cut: inside.reduce((a, b) => a + b, 0), holes: extra.length / 3 };
  // Rebuild compact arrays (cut vertices dropped, hole centres appended)
  {
    const all = Float64Array.from([...pos, ...extra]);
    const keepV = new Int32Array(all.length / 3).fill(-1);
    const np = [];
    const nw = [];
    for (let v = 0; v < all.length / 3; v++) {
      if (v < count && inside[v]) continue;
      keepV[v] = np.length / 3;
      np.push(all[v * 3], all[v * 3 + 1], all[v * 3 + 2]);
      nw.push(v < count ? headW[v] : 1);
    }
    pos = Float64Array.from(np);
    idx = Uint32Array.from(kept.map((v) => keepV[v]));
    headW = Float64Array.from(nw);
    count = pos.length / 3;
    nb = neighbours(count, idx);
    vertexMap = keepV;
  }
  const project = (strength) => {
    for (let v = 0; v < count; v++) {
      const w = headW[v] * strength;
      if (!w) continue;
      const p = egg(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]);
      for (let k = 0; k < 3; k++) pos[v * 3 + k] += (p[k] - pos[v * 3 + k]) * w;
    }
  };
  project(1);
  const relaxW = headW.map((w) => (w > 0.02 ? 1 : 0));
  for (let i = 0; i < headIters; i++) {
    laplace(pos, nb, relaxW, 0.6); // relax the folded-up face / ear vertices over the egg
    project(1);
  }
  // smooth the neck-to-head transition band
  const band = new Float64Array(count);
  for (let v = 0; v < count; v++) {
    const y = pos[v * 3 + 1];
    band[v] = smoothstep(chinY - 0.9, chinY - 0.4, y) * (1 - smoothstep(chinY + 0.2, chinY + 0.5, y));
  }
  for (let i = 0; i < 25; i++) {
    laplace(pos, nb, band, 0.5);
    laplace(pos, nb, band, -0.53);
    project(1);
  }

  // ── polished body: Taubin smoothing (no shrink), hands and feet kept crisp ──
  const w = new Float64Array(count);
  const hands = [J['l-hand'], J['r-hand']];
  const feet = [J['l-ankle'], J['r-ankle']];
  for (let v = 0; v < count; v++) {
    const p = [pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]];
    const dist = (q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
    const dh = Math.min(...hands.map(dist));
    const df = Math.min(...feet.map(dist));
    w[v] = smoothstep(0.35, 0.9, dh) * (0.35 + 0.65 * smoothstep(0.3, 1.0, df)) * (1 - headW[v]);
  }
  for (let i = 0; i < smoothIters; i++) {
    laplace(pos, nb, w, 0.5);
    laplace(pos, nb, w, -0.53);
  }
  // Bust apex (most forward chest point on each side): smooth away the nipples, keep the form
  const chestLo = J['spine-1'][1] - 0.3, chestHi = J['l-clavicle'][1] - 0.2;
  const apex = [1, -1].map((side) => {
    let best = -1, bz = -Infinity;
    for (let v = 0; v < count; v++) {
      const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2];
      if (x * side < 0.3 || x * side > 1.6 || y < chestLo || y > chestHi) continue;
      if (z > bz) { bz = z; best = v; }
    }
    return [pos[best * 3], pos[best * 3 + 1], pos[best * 3 + 2]];
  });
  const nw = new Float64Array(count);
  for (let v = 0; v < count; v++) {
    const d = Math.min(...apex.map((q) => Math.hypot(pos[v * 3] - q[0], pos[v * 3 + 1] - q[1], pos[v * 3 + 2] - q[2])));
    nw[v] = 1 - smoothstep(0.25, 0.6, d);
  }
  for (let i = 0; i < 40; i++) {
    laplace(pos, nb, nw, 0.5);
    laplace(pos, nb, nw, -0.53);
  }
  return { ...human, pos, idx, vertexMap, styleInfo: { chinY, neckY, eggCenter: c, rx, ry, rz, ...holeInfo } };
}

module.exports = { stylize, neighbours, laplace };
