// Arm skin weights + re-posing (rotation about the shoulder joint in the frontal plane).
const smoothstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Per-vertex weight (0..1) of the left (+x) and right (-x) arm. Units follow the mesh. */
function armWeights(pos, J, { soft = [-0.4, 0.0] } = {}) {
  const n = pos.length / 3;
  const wl = new Float32Array(n), wr = new Float32Array(n);
  for (const [side, out, sh, el] of [[1, wl, J['l-shoulder'], J['l-elbow']], [-1, wr, J['r-shoulder'], J['r-elbow']]]) {
    let dx = el[0] - sh[0], dy = el[1] - sh[1];
    const dl = Math.hypot(dx, dy); dx /= dl; dy /= dl;
    // separating plane between arm and torso: normal = arm direction minus "down", in the frontal plane
    let nx = dx, ny = dy + 1;
    const nl = Math.hypot(nx, ny); nx /= nl; ny /= nl;
    for (let v = 0; v < n; v++) {
      const x = pos[v * 3], y = pos[v * 3 + 1];
      if (x * side < 0) continue;
      const s = (x - sh[0]) * nx + (y - sh[1]) * ny;
      // only the arm side of the shoulder: never the neck / head, never above the shoulder top
      const lateral = y < sh[1] ? 1 : smoothstep(Math.abs(sh[0]) * 0.45, Math.abs(sh[0]) * 0.8, Math.abs(x));
      const below = 1 - smoothstep(sh[1] + 0.35, sh[1] + 0.75, y);
      // along the arm: the shoulder cap around the joint stays mostly put (the humerus turns
      // under the deltoid); the rotation builds up over the first ~8 cm of the upper arm
      const along = (x - sh[0]) * dx + (y - sh[1]) * dy;
      const axial = smoothstep(-0.25, 0.8, along);
      out[v] = smoothstep(soft[0], soft[1], s) * lateral * below * axial;
    }
  }
  return { wl, wr };
}

/** Current abduction (deg from vertical) of an arm. */
function abduction(J, side) {
  const sh = J[side > 0 ? 'l-shoulder' : 'r-shoulder'], el = J[side > 0 ? 'l-elbow' : 'r-elbow'];
  return (Math.atan2(Math.abs(el[0] - sh[0]), sh[1] - el[1]) * 180) / Math.PI;
}

/** Rotates the arms to `targetDeg` abduction. Returns new positions and joints. */
function poseArms(pos, J, weights, targetDeg) {
  const out = Float64Array.from(pos);
  const joints = JSON.parse(JSON.stringify(J));
  for (const [side, w, key] of [[1, weights.wl, 'l'], [-1, weights.wr, 'r']]) {
    const delta = ((abduction(J, side) - targetDeg) * Math.PI) / 180; // rotate down toward the body
    const sh = J[`${key}-shoulder`];
    const rot = (x, y, a) => {
      const ang = -side * a; // left arm (+x) rotates clockwise in the frontal plane to come down
      const c = Math.cos(ang), s = Math.sin(ang);
      const dx = x - sh[0], dy = y - sh[1];
      return [sh[0] + dx * c - dy * s, sh[1] + dx * s + dy * c];
    };
    for (let v = 0; v < w.length; v++) {
      if (!w[v]) continue;
      const [x, y] = rot(out[v * 3], out[v * 3 + 1], delta * w[v]);
      out[v * 3] = x; out[v * 3 + 1] = y;
    }
    for (const j of Object.keys(joints)) {
      if (!j.startsWith(`${key}-`) || /clavicle|scapula|shoulder|upper-leg|knee|ankle|foot|toe|eye|lid/.test(j)) continue;
      const [x, y] = rot(joints[j][0], joints[j][1], delta);
      joints[j][0] = x; joints[j][1] = y;
    }
  }
  return { pos: out, joints };
}

module.exports = { armWeights, poseArms, abduction };
