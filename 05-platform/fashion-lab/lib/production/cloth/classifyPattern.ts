/**
 * Works out what each pattern piece is from its geometry and the seam graph (not its name),
 * and where it starts around the body: body panels on the torso (deeper neckline = front),
 * tubes sewn into an armhole = sleeves on that side, collar bands / trims left out.
 * Fast and synchronous: used as the drape's default arrangement for any pattern, and as the
 * starting point of smart auto-arrange.
 */

import type { PatternEdge, PatternPiece, SewingRelationship } from '../types';
import type { PlacementMap } from './placement';

export type Role = 'front' | 'back' | 'panel' | 'sleeve' | 'skip';

const area = (pts: { x: number; y: number }[]) => {
  let a = 0;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) a += (pts[j].x + pts[i].x) * (pts[j].y - pts[i].y);
  return Math.abs(a) / 2;
};

/** The seam-line points of one edge, start → end. */
export function edgePolyline(piece: PatternPiece, edge: PatternEdge) {
  const loop = piece.seamLine;
  const nearest = (p: { x: number; y: number }) => {
    let best = 0;
    let bd = Infinity;
    loop.forEach((q, i) => {
      const d = (q.x - p.x) ** 2 + (q.y - p.y) ** 2;
      if (d < bd) { bd = d; best = i; }
    });
    return best;
  };
  const i0 = nearest(edge.startPoint);
  const i1 = nearest(edge.endPoint);
  const out = [];
  for (let i = i0; ; i = (i + 1) % loop.length) {
    out.push(loop[i]);
    if (i === i1 || out.length > loop.length) break;
  }
  return out;
}

const isNeckEdge = (e: PatternEdge) => e.edgeType === 'neckline' || /neck/i.test(e.name);

export function classifyPieces(pieces: PatternPiece[], rels: SewingRelationship[]) {
  const byId = new Map(pieces.map((p) => [p.id, p]));
  const areas = new Map(pieces.map((p) => [p.id, area(p.seamLine)]));
  const maxArea = Math.max(...areas.values());
  const role = new Map<string, Role>();
  const reasons: Record<string, string> = {};
  const seamsOf = (id: string) => rels.filter((r) => r.edgeA.pieceId === id || r.edgeB.pieceId === id);

  // tubes: closed on themselves (sleeves, but also collar bands) — decided once panels are known
  const tubes = new Set(pieces.filter((p) => rels.some((r) => r.edgeA.pieceId === p.id && r.edgeB.pieceId === p.id)).map((p) => p.id));
  for (const id of tubes) role.set(id, 'sleeve');
  // panels: large, sewn to another non-tube piece at two or more seams
  const panelLinks = new Map<string, number>();
  for (const r of rels) {
    const a = r.edgeA.pieceId;
    const b = r.edgeB.pieceId;
    if (a === b || role.get(a) === 'sleeve' || role.get(b) === 'sleeve') continue;
    panelLinks.set(`${a}|${b}`, (panelLinks.get(`${a}|${b}`) ?? 0) + 1);
    panelLinks.set(`${b}|${a}`, (panelLinks.get(`${b}|${a}`) ?? 0) + 1);
  }
  const panelIds = pieces
    .filter((p) => !role.has(p.id) && (areas.get(p.id) ?? 0) > maxArea * 0.25)
    .filter((p) => [...panelLinks.entries()].some(([k, n]) => k.startsWith(p.id + '|') && n >= 2))
    .map((p) => p.id);
  // front vs back: the deeper neckline is the front
  const neckDepth = (p: PatternPiece) => {
    const e = p.boundary.find(isNeckEdge);
    if (!e) return 0;
    const ys = edgePolyline(p, e).map((q) => q.y);
    return Math.max(...ys) - Math.min(...ys);
  };
  const sortedPanels = [...panelIds].sort((a, b) => neckDepth(byId.get(b)!) - neckDepth(byId.get(a)!));
  sortedPanels.forEach((id, i) => {
    const d = Math.round(neckDepth(byId.get(id)!));
    if (i === 0 && sortedPanels.length > 1) {
      role.set(id, 'front');
      reasons[id] = `Main body panel with the deeper neckline (${d} mm) → front`;
    } else if (i === 1) {
      role.set(id, 'back');
      reasons[id] = `Main body panel with the shallower neckline (${d} mm) → back, mirrored`;
    } else {
      role.set(id, i === 0 ? 'front' : 'panel');
      reasons[id] = i === 0 ? 'Only body panel → front' : 'Additional body panel → torso side';
    }
  });
  // a tube is a sleeve only if it is sewn into a body panel away from the neckline (an armhole)
  const isPanel = (id: string) => ['front', 'back', 'panel'].includes(role.get(id) ?? '');
  for (const id of tubes) {
    const intoArmhole = seamsOf(id).some((r) => {
      const other = r.edgeA.pieceId === id ? r.edgeB : r.edgeA;
      if (other.pieceId === id || !isPanel(other.pieceId)) return false;
      const e = byId.get(other.pieceId)?.boundary.find((x) => x.id === other.edgeId);
      return !!e && !isNeckEdge(e);
    });
    if (intoArmhole) reasons[id] = 'Closes on itself (underarm seam)';
    else role.delete(id); // falls through to the rules below (e.g. a neckband)
  }

  // everything else: left out, with the reason
  for (const p of pieces) {
    if (role.has(p.id)) continue;
    role.set(p.id, 'skip');
    const seams = seamsOf(p.id).filter((r) => r.edgeA.pieceId !== r.edgeB.pieceId); // ignore its own closing seam
    const neckOnly = seams.length > 0 && seams.every((r) => {
      const other = r.edgeA.pieceId === p.id ? r.edgeB : r.edgeA;
      const e = byId.get(other.pieceId)?.boundary.find((x) => x.id === other.edgeId);
      return !!e && isNeckEdge(e);
    });
    reasons[p.id] = seams.length === 0
      ? 'Not sewn to the garment → left out'
      : neckOnly
        ? 'Band sewn to the neckline → collar; left out (the simulator cannot fold bands yet)'
        : 'Small piece the simulator cannot place yet → left out';
  }
  return { role, reasons, byId };
}

/** Which arm a sleeve goes on: the side (pattern x sign) of the body-panel edge it is sewn into. */
export function sleeveSide(sleeve: PatternPiece, rels: SewingRelationship[], role: Map<string, Role>, byId: Map<string, PatternPiece>): 1 | -1 {
  let sum = 0;
  for (const r of rels) {
    const mine = r.edgeA.pieceId === sleeve.id ? r.edgeA : r.edgeB.pieceId === sleeve.id ? r.edgeB : null;
    const other = mine === r.edgeA ? r.edgeB : r.edgeA;
    if (!mine || other.pieceId === sleeve.id) continue;
    const rr = role.get(other.pieceId);
    if (rr !== 'front' && rr !== 'back' && rr !== 'panel') continue;
    const panel = byId.get(other.pieceId)!;
    const e = panel.boundary.find((x) => x.id === other.edgeId);
    if (!e) continue;
    const pts = edgePolyline(panel, e);
    sum += pts.reduce((s, q) => s + q.x, 0) / pts.length;
  }
  // front and back both wrap pattern +x onto the body's left (the back is mirrored)
  return sum >= 0 ? 1 : -1;
}


/** Placements (and one-line reasons) for every piece, straight from the classification. */
export function initialArrangement(pieces: PatternPiece[], rels: SewingRelationship[]) {
  const { role, reasons, byId } = classifyPieces(pieces, rels);
  const placements: PlacementMap = {};
  let sleeves = 0;
  for (const p of pieces) {
    const r = role.get(p.id)!;
    if (r === 'front') placements[p.id] = { anchor: 'torso', angleDeg: 0, offsetMm: 0, clearanceMm: 35, mirror: false };
    else if (r === 'back') placements[p.id] = { anchor: 'torso', angleDeg: 180, offsetMm: 0, clearanceMm: 35, mirror: true };
    else if (r === 'panel') placements[p.id] = { anchor: 'torso', angleDeg: 90, offsetMm: 0, clearanceMm: 35, mirror: false };
    else if (r === 'sleeve') {
      const side = sleeveSide(p, rels, role, byId);
      placements[p.id] = { anchor: side > 0 ? 'arm-left' : 'arm-right', angleDeg: 0, offsetMm: 0, clearanceMm: 21 };
      reasons[p.id] += side > 0
        ? " and is sewn into the armhole on the body's left → left sleeve"
        : " and is sewn into the armhole on the body's right → right sleeve";
      sleeves++;
    } else placements[p.id] = { anchor: 'skip', angleDeg: 0, offsetMm: 0, clearanceMm: 35 };
  }
  return { placements, reasons, role, sleeves };
}
