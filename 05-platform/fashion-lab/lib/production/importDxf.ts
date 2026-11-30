/**
 * DXF-AAMA (ASTM D6673) pattern import.
 *
 * Reads the pieces of a pattern DXF, as written by Gerber AccuMark, Lectra, Optitex, CLO and by
 * Fashion-Lab's own exporter:
 * - pieces as BLOCKs (AAMA) or as loose ENTITIES (one cut outline per piece)
 * - layer 1 = cut line (outline incl. seam allowance), layer 14 (AAMA) or 2 = sew line
 * - POLYLINE/VERTEX/SEQEND and LWPOLYLINE outlines; TEXT/MTEXT for the piece name
 * - units from $INSUNITS (1 in, 4 mm, 5 cm); AAMA files without it are in inches when tiny
 * Curves arrive as dense polylines: corners are found where the outline turns sharply, and the
 * points between corners become one (curved) edge.
 */

import type { PatternEdge, PatternPiece, Point2D } from './types';
import { autoLayout, newId, offsetPolygon, pieceFromPolygon, refreshPiece } from './patternEdit';

interface Poly {
  layer: string;
  pts: Point2D[];
  block: string | null;
}
interface Text {
  layer: string;
  at: Point2D;
  text: string;
  block: string | null;
}

export interface DxfImportResult {
  pieces: PatternPiece[];
  warnings: string[];
  unit: 'mm' | 'cm' | 'in';
}

function pairs(src: string): [number, string][] {
  const lines = src.split(/\r?\n/);
  const out: [number, string][] = [];
  for (let i = 0; i + 1 < lines.length; i += 2) {
    const code = parseInt(lines[i].trim(), 10);
    if (Number.isNaN(code)) {
      i -= 1; // resync on a stray line
      continue;
    }
    out.push([code, lines[i + 1].trim()]);
  }
  return out;
}

function parse(src: string) {
  const g = pairs(src);
  const polys: Poly[] = [];
  const texts: Text[] = [];
  let insUnits: number | null = null;
  let block: string | null = null;
  let i = 0;
  const num = (v: string) => parseFloat(v);
  while (i < g.length) {
    const [c, v] = g[i];
    if (c === 9 && v === '$INSUNITS') {
      const next = g[i + 1];
      if (next && next[0] === 70) insUnits = parseInt(next[1], 10);
      i += 2;
      continue;
    }
    if (c !== 0) {
      i++;
      continue;
    }
    if (v === 'BLOCK') {
      block = null;
      let j = i + 1;
      while (j < g.length && g[j][0] !== 0) {
        if (g[j][0] === 2) block = g[j][1];
        j++;
      }
      i = j;
      continue;
    }
    if (v === 'ENDBLK') {
      block = null;
      i++;
      continue;
    }
    if (v === 'POLYLINE') {
      let layer = '0';
      let j = i + 1;
      while (j < g.length && g[j][0] !== 0) {
        if (g[j][0] === 8) layer = g[j][1];
        j++;
      }
      const pts: Point2D[] = [];
      while (j < g.length && !(g[j][0] === 0 && g[j][1] === 'SEQEND')) {
        if (g[j][0] === 0 && g[j][1] === 'VERTEX') {
          let x = 0, y = 0;
          j++;
          while (j < g.length && g[j][0] !== 0) {
            if (g[j][0] === 10) x = num(g[j][1]);
            if (g[j][0] === 20) y = num(g[j][1]);
            j++;
          }
          pts.push({ x, y });
        } else j++;
      }
      polys.push({ layer, pts, block });
      i = j + 1;
      continue;
    }
    if (v === 'LWPOLYLINE') {
      let layer = '0';
      const pts: Point2D[] = [];
      let j = i + 1;
      while (j < g.length && g[j][0] !== 0) {
        const [cc, vv] = g[j];
        if (cc === 8) layer = vv;
        if (cc === 10) pts.push({ x: num(vv), y: 0 });
        if (cc === 20 && pts.length) pts[pts.length - 1].y = num(vv);
        j++;
      }
      polys.push({ layer, pts, block });
      i = j;
      continue;
    }
    if (v === 'TEXT' || v === 'MTEXT') {
      let layer = '0', x = 0, y = 0, text = '';
      let j = i + 1;
      while (j < g.length && g[j][0] !== 0) {
        const [cc, vv] = g[j];
        if (cc === 8) layer = vv;
        if (cc === 10) x = num(vv);
        if (cc === 20) y = num(vv);
        if (cc === 1 || cc === 3) text += vv;
        j++;
      }
      texts.push({ layer, at: { x, y }, text, block });
      i = j;
      continue;
    }
    i++;
  }
  return { polys, texts, insUnits };
}

const area = (pts: Point2D[]) => {
  let a = 0;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) a += (pts[j].x + pts[i].x) * (pts[j].y - pts[i].y);
  return a / 2;
};
const bbox = (pts: Point2D[]) => ({
  x0: Math.min(...pts.map((p) => p.x)),
  y0: Math.min(...pts.map((p) => p.y)),
  x1: Math.max(...pts.map((p) => p.x)),
  y1: Math.max(...pts.map((p) => p.y)),
});
const inside = (p: Point2D, b: ReturnType<typeof bbox>) => p.x >= b.x0 && p.x <= b.x1 && p.y >= b.y0 && p.y <= b.y1;

/** Drops repeated / closing duplicate points. */
function clean(pts: Point2D[]): Point2D[] {
  const out: Point2D[] = [];
  for (const p of pts) {
    const q = out[out.length - 1];
    if (!q || Math.hypot(p.x - q.x, p.y - q.y) > 0.05) out.push(p);
  }
  if (out.length > 2 && Math.hypot(out[0].x - out[out.length - 1].x, out[0].y - out[out.length - 1].y) < 0.05) out.pop();
  return out;
}

/** A piece from a dense outline: corners where it turns more than `cornerDeg`. */
export function pieceFromOutline(points: Point2D[], name: string, at: Point2D, cornerDeg = 28): PatternPiece {
  const base = pieceFromPolygon(points, name, at); // normalises coordinates, sets cut line, grainline
  const line = base.seamLine;
  const n = line.length;
  const corners: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = line[(i - 1 + n) % n], b = line[i], c = line[(i + 1) % n];
    const t1 = Math.atan2(b.y - a.y, b.x - a.x);
    const t2 = Math.atan2(c.y - b.y, c.x - b.x);
    let d = Math.abs(t2 - t1);
    if (d > Math.PI) d = 2 * Math.PI - d;
    if ((d * 180) / Math.PI > cornerDeg) corners.push(i);
  }
  if (corners.length < 3) {
    // smooth shape (e.g. a circle): split it into four edges
    corners.length = 0;
    for (let k = 0; k < 4; k++) corners.push(Math.floor((k * n) / 4));
  }
  const map = new Map<string, [number, number]>();
  const boundary: PatternEdge[] = corners.map((ci, k) => {
    const cj = corners[(k + 1) % corners.length];
    const id = newId('edge');
    map.set(id, [ci, cj]);
    const span = (cj - ci + n) % n;
    return {
      id,
      name: `Edge ${k + 1}`,
      edgeType: span > 1 ? 'curve' : 'straight',
      startPoint: line[ci],
      endPoint: line[cj],
      arcLength: 0,
      seamAllowance: 10,
      notches: [],
    };
  });
  return refreshPiece({ ...base, boundary }, map);
}

export function importDxfAama(src: string): DxfImportResult {
  const { polys, texts, insUnits } = parse(src);
  const warnings: string[] = [];
  const closed = polys.map((p) => ({ ...p, pts: clean(p.pts) })).filter((p) => p.pts.length >= 3 && Math.abs(area(p.pts)) > 1e-6);
  if (!closed.length) return { pieces: [], warnings: ['No closed outlines found in this DXF'], unit: 'mm' };

  // units
  let scale = 1;
  let unit: DxfImportResult['unit'] = 'mm';
  if (insUnits === 1) { scale = 25.4; unit = 'in'; }
  else if (insUnits === 5) { scale = 10; unit = 'cm'; }
  else if (insUnits === null) {
    const all = bbox(closed.flatMap((p) => p.pts));
    if (Math.max(all.x1 - all.x0, all.y1 - all.y0) < 120) { scale = 25.4; unit = 'in'; warnings.push('No units in the file — read as inches (AAMA default)'); }
  }
  // DXF is y-up; the pattern table is y-down
  const tf = (p: Point2D) => ({ x: p.x * scale, y: -p.y * scale });

  const isCut = (l: string) => l === '1';
  const isSew = (l: string) => l === '14' || l === '2' || /sew|seam/i.test(l);

  // group by block if pieces are blocks, else by containment of cut outlines
  type Group = { outline: Point2D[]; sew: Point2D[] | null; name: string | null };
  const groups: Group[] = [];
  const blocks = [...new Set(closed.map((p) => p.block).filter((b): b is string => !!b && !b.startsWith('*')))];
  const nameFrom = (t: string) => {
    const m = /piece\s*name\s*:\s*(.+)/i.exec(t);
    if (m) return m[1].trim();
    const first = t.split('|')[0].trim();
    return first ? first.replace(/\s+/g, ' ') : null;
  };
  if (blocks.length) {
    for (const b of blocks) {
      const ps = closed.filter((p) => p.block === b);
      const cut = ps.find((p) => isCut(p.layer)) ?? ps.reduce((m, p) => (Math.abs(area(p.pts)) > Math.abs(area(m.pts)) ? p : m));
      const sew = ps.find((p) => p !== cut && isSew(p.layer)) ?? null;
      const t = texts.filter((x) => x.block === b).map((x) => nameFrom(x.text)).find(Boolean) ?? b;
      groups.push({ outline: cut.pts, sew: sew?.pts ?? null, name: t });
    }
  } else {
    const cuts = closed.filter((p) => isCut(p.layer));
    const outlines = cuts.length ? cuts : closed.filter((p) => !isSew(p.layer)).length ? closed.filter((p) => !isSew(p.layer)) : closed;
    for (const c of outlines) {
      const b = bbox(c.pts);
      // the sew line lies inside its cut outline (allow a margin: cut lines are often coarser)
      const loose = { x0: b.x0 - 20 / Math.max(1, scale), y0: b.y0 - 20 / Math.max(1, scale), x1: b.x1 + 20 / Math.max(1, scale), y1: b.y1 + 20 / Math.max(1, scale) };
      const sew =
        closed
          .filter((p) => p !== c && isSew(p.layer) && p.pts.filter((q) => inside(q, loose)).length >= 0.9 * p.pts.length)
          .sort((x, y) => Math.abs(area(y.pts)) - Math.abs(area(x.pts)))[0] ?? null;
      const label = texts.find((t) => inside(t.at, b));
      groups.push({ outline: c.pts, sew: sew?.pts ?? null, name: label ? nameFrom(label.text) : null });
    }
  }

  const pieces: PatternPiece[] = [];
  groups.forEach((gr, k) => {
    let seam = (gr.sew ?? gr.outline).map(tf);
    if (!gr.sew) {
      // only a cut line: the sew line is 1 cm inside it
      const o1 = offsetPolygon(seam, -10);
      const o2 = offsetPolygon(seam, 10);
      const inner = Math.abs(area(o1)) < Math.abs(area(o2)) ? o1 : o2; // the inward one, whatever the winding
      if (Math.abs(area(inner)) > 0.5 * Math.abs(area(seam))) seam = inner;
      else warnings.push(`${gr.name ?? `Piece ${k + 1}`}: no sew line, used the cut line`);
    }
    const name = gr.name ? gr.name.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()) : `Imported piece ${k + 1}`;
    pieces.push(pieceFromOutline(seam, name, { x: 0, y: 0 }));
  });
  if (!pieces.length) warnings.push('No pieces could be built from this DXF');
  return { pieces: autoLayout(pieces), warnings, unit };
}
