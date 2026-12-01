// Loads the MakeHuman (CC0) base mesh body + joints and applies macro targets.
const fs = require('fs');
const path = require('path');

function loadBase(dir) {
  const text = fs.readFileSync(path.join(dir, 'base.obj'), 'utf8');
  const verts = [];
  const groups = new Map(); // group -> face list (vertex index arrays)
  let g = '';
  for (const line of text.split('\n')) {
    if (line.startsWith('v ')) { const [, x, y, z] = line.trim().split(/\s+/); verts.push(+x, +y, +z); }
    else if (line.startsWith('g ')) g = line.trim().slice(2);
    else if (line.startsWith('f ')) {
      const f = line.trim().split(/\s+/).slice(1).map((t) => parseInt(t.split('/')[0], 10) - 1);
      if (!groups.has(g)) groups.set(g, []);
      groups.get(g).push(f);
    }
  }
  return { verts: Float64Array.from(verts), groups };
}

function applyTarget(verts, file, weight) {
  if (!weight) return;
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    if (!line || line[0] === '#') continue;
    const [i, dx, dy, dz] = line.trim().split(/\s+/).map(Number);
    if (!Number.isFinite(i)) continue;
    verts[i * 3] += dx * weight; verts[i * 3 + 1] += dy * weight; verts[i * 3 + 2] += dz * weight;
  }
}

/** Full-weight female or male young adult with ideal proportions (MakeHuman macro model). */
function buildHuman(dir, gender, { proportions = 1 } = {}) {
  const { verts, groups } = loadBase(dir);
  for (const e of ['african', 'asian', 'caucasian']) applyTarget(verts, path.join(dir, `${e}-${gender}-young.target`), 1 / 3);
  applyTarget(verts, path.join(dir, `${gender}-young-averagemuscle-averageweight-idealproportions.target`), proportions);
  const joints = {};
  for (const [name, faces] of groups) {
    if (!name.startsWith('joint-')) continue;
    const ids = new Set(faces.flat());
    let x = 0, y = 0, z = 0;
    for (const i of ids) { x += verts[i * 3]; y += verts[i * 3 + 1]; z += verts[i * 3 + 2]; }
    joints[name.slice(6)] = [x / ids.size, y / ids.size, z / ids.size];
  }
  // Body only, compacted, quads → triangles
  const bodyFaces = groups.get('body');
  const remap = new Map();
  const pos = [];
  const idx = [];
  const id = (v) => { let r = remap.get(v); if (r === undefined) { r = pos.length / 3; remap.set(v, r); pos.push(verts[v * 3], verts[v * 3 + 1], verts[v * 3 + 2]); } return r; };
  for (const f of bodyFaces) for (let k = 1; k + 1 < f.length; k++) idx.push(id(f[0]), id(f[k]), id(f[k + 1]));
  return { pos: Float64Array.from(pos), idx: Uint32Array.from(idx), joints, remap };
}

module.exports = { loadBase, applyTarget, buildHuman };
