'use client';

/**
 * Pattern Studio — the 2D side of the design studio. Designers edit the real pattern (the same
 * pieces and seams the 3D drape sews), or draw one from scratch.
 *
 * Layout (fixed regions, nothing floats over the pattern):
 *   toolbar row  ·  [pieces/seams list | table | inspector]  ·  status strip
 * Tools (single-key shortcuts, as in CLO / Figma):
 *   V Select  move pieces on the table; click to select (A also works)
 *   Z Points  drag points (curves reshape smoothly), click an edge to select it,
 *             double-click an edge to add a point, Delete removes the selected point
 *   P Pen     click to draw a new piece; click the first point (or Enter) to close it
 *   S Sew     click an edge, then the edge it is sewn to
 * Selection is shared with the 3D view (selection store). Edits are local while dragging and
 * saved to the project on release (one re-drape per edit).
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Footprints,
  History,
  MessageSquarePlus,
  Link2,
  Unlink2,
  CornerDownRight,
  Copy,
  FlipHorizontal2,
  LayoutGrid,
  Maximize2,
  MousePointer2,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  PenTool,
  Plus,
  Redo2,
  RotateCcw,
  Scissors,
  Spline,
  Trash2,
  Undo2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { garmentStore, useGarmentProject } from '@/lib/production/store';
import type { PatternPiece, Point2D, SewingRelationship } from '@/lib/production/types';
import { draftTShirt } from '@/lib/production/drafting/tshirt';
import {
  autoLayout,
  deleteVertex,
  duplicatePiece,
  edgeIndices,
  edgePoints,
  insertVertex,
  linkedMirrorCopy,
  makeCorner,
  mirrorPiece,
  moveVertex,
  pieceFromPolygon,
  propagateToTwins,
  reconcileSeams,
  rectanglePiece,
  setEdgeLength,
  setVertexPosition,
  sewEdges,
  translatePiece,
} from '@/lib/production/patternEdit';
import { measurementVars, parseLength } from '@/lib/production/lengthExpr';
import { MeasureField } from './MeasureField';
import { SaveBlockForm, StarterGallery, StyleControls } from './StylePanel';
import type { TShirtDraftOptions } from '@/lib/production/drafting/tshirt';
import { NECKLINE_COMPONENTS, SLEEVE_COMPONENTS, STARTERS, sleeveChange } from '@/lib/production/drafting/styles';
import { fasterWay, singleKeyShortcutsEnabled, useRegisterCommands, type Command } from '@/lib/production/commands';
import { addDart, addNotchPair, removeNotchPair, transferNotches, walkSeam } from '@/lib/production/patternTools';
import { newId } from '@/lib/production/patternEdit';
import type { BodyMeasurementProfile, PatternComment } from '@/lib/production/types';
import { downloadDxfAamaFile } from '@/lib/production/exportDxfAama';
import {
  CommentCard,
  CommentPins,
  DartForm,
  DxfButtons,
  GradingSection,
  NestOverlay,
  NotchTicks,
  WalkMarkers,
  WalkPanel,
  currentSize,
  useSizeNest,
} from './ProTools';
import { paletteShortcut } from '@/components/studio/CommandPalette';
import { pieceColor } from '@/lib/production/cloth/arrangementPreview';
import { selectionStore, useSelection } from '@/lib/production/selection';
import { validatePattern } from '@/lib/production/patternValidation';
import { useStudioSim } from '@/lib/production/studioSim';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

type Tool = 'select' | 'points' | 'pen' | 'sew' | 'walk' | 'comment';
interface Pattern {
  pieces: PatternPiece[];
  rels: SewingRelationship[];
}
type EdgeRef = { pieceId: string; edgeId: string };

const TOOLS: { id: Tool; label: string; key: string; icon: React.ElementType; hint: string }[] = [
  { id: 'select', label: 'Select', key: 'V', icon: MousePointer2, hint: 'Click a piece to select it · drag to move it on the table' },
  { id: 'points', label: 'Points', key: 'Z', icon: Spline, hint: 'Drag a point to reshape · click an edge to select it · double-click an edge to add a point · Delete removes a point' },
  { id: 'pen', label: 'Pen', key: 'P', icon: PenTool, hint: 'Click to place corners · click the first point or press Enter to close the piece · Esc cancels' },
  { id: 'sew', label: 'Sew', key: 'S', icon: Scissors, hint: 'Click an edge, then the edge it is sewn to · Esc cancels' },
  { id: 'walk', label: 'Walk', key: 'W', icon: Footprints, hint: 'Click a sewn edge to walk it against its partner · add matching notches' },
  { id: 'comment', label: 'Note', key: 'C', icon: MessageSquarePlus, hint: 'Click the pattern to pin a review note · click a pin to read it' },
];
const TOOL_KEYS: Record<string, Tool> = { v: 'select', a: 'select', z: 'points', p: 'pen', s: 'sew', w: 'walk', c: 'comment' };

const path = (pts: Point2D[], closed = true) =>
  pts.length ? `M${pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join('L')}${closed ? 'Z' : ''}` : '';
const cm = (mm: number) => (mm / 10).toFixed(1);

export function PatternStudio2D() {
  const project = useGarmentProject();
  const selection = useSelection();
  const svgRef = useRef<SVGSVGElement>(null);
  const [tool, setTool] = useState<Tool>('select');
  const [zoom, setZoom] = useState(0.35);
  const [pan, setPan] = useState({ x: 40, y: 40 });
  const [showSA, setShowSA] = useState(true);
  const [selectedPoint, setSelectedPoint] = useState<number | null>(null);
  const [sewFirst, setSewFirst] = useState<EdgeRef | null>(null);
  const [hoverEdge, setHoverEdge] = useState<EdgeRef | null>(null);
  const [penPoints, setPenPoints] = useState<Point2D[]>([]);
  const [cursor, setCursor] = useState<Point2D | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [listOpen, setListOpen] = useState(true);
  const rootRef = useRef<HTMLDivElement>(null);
  // a narrow 2D panel (e.g. 50/50 split on a laptop) starts with the piece list hidden
  useEffect(() => {
    const w = rootRef.current?.getBoundingClientRect().width ?? 1000;
    if (w < 760) setListOpen(false); // one-off, from the measured width
  }, []);
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [listTab, setListTab] = useState<'pieces' | 'seams' | 'issues' | 'history'>('pieces');
  const sim = useStudioSim();
  const [issueCursor, setIssueCursor] = useState(0);

  const selectedPiece = selection.pieceId;
  const selectPiece = (id: string | null) => selectionStore.set({ pieceId: id });

  // Working copy: edited locally during a drag, saved to the project on release
  const projectPattern: Pattern = useMemo(
    () => ({ pieces: project.patternPieces, rels: project.sewingRelationships }),
    [project.patternPieces, project.sewingRelationships]
  );
  const [draft, setDraft] = useState<Pattern | null>(null);
  const pattern = draft ?? projectPattern;
  // named history: the undo button says what it will undo
  // options set = that state was drafted from the sliders (restored by re-drafting, so it stays parametric)
  // profile: the body measurements at that step (grading changes them; undo must bring them back)
  type State = { pattern: Pattern; options?: TShirtDraftOptions; profile?: BodyMeasurementProfile };
  type Entry = State & { label: string };
  const history = useRef<{ past: Entry[]; future: Entry[] }>({ past: [], future: [] });
  // labels mirrored into state so the toolbar and History tab can render them
  const [histLabels, setHistLabels] = useState<{ past: string[]; future: string[] }>({ past: [], future: [] });
  const bump = () =>
    setHistLabels({ past: history.current.past.map((e) => e.label), future: history.current.future.map((e) => e.label) });
  const hist = { undo: histLabels.past.at(-1) ?? '', redo: histLabels.future.at(-1) ?? '' };

  const custom = project.patternSource === 'custom';
  const parametricOptions = useMemo(
    () => (project.patternSource === 'custom' ? undefined : project.draftOptions ?? {}),
    [project.patternSource, project.draftOptions]
  );
  const snapshot = (): State => ({ pattern: projectPattern, options: parametricOptions, profile: project.bodyProfile });
  const restore = (st: State) => {
    if (st.profile && st.profile !== project.bodyProfile) garmentStore.updateBodyMeasurements(st.profile);
    if (st.options) garmentStore.updatePatternDraftOptions(st.options);
    else garmentStore.setCustomPattern(st.pattern.pieces, st.pattern.rels);
  };

  /** Saves an edit. `editedId`: the piece whose shape changed (its linked twins follow). */
  const commit = useCallback(
    (next: Pattern, base: Pattern = projectPattern, label = 'Edit', editedId?: string) => {
      const pieces = editedId ? propagateToTwins(next.pieces, editedId) : next.pieces;
      history.current.past.push({ pattern: base, label, options: parametricOptions, profile: project.bodyProfile });
      if (history.current.past.length > 60) history.current.past.shift();
      history.current.future = [];
      setDraft(null);
      garmentStore.setCustomPattern(pieces, reconcileSeams(next.rels, pieces));
      bump();
    },
    [projectPattern, parametricOptions, project.bodyProfile]
  );
  /** A style change re-drafted from the sliders / components (stays parametric). */
  const commitStyle = (options: TShirtDraftOptions, label: string) => {
    history.current.past.push({ ...snapshot(), label });
    history.current.future = [];
    garmentStore.updatePatternDraftOptions(options);
    bump();
  };
  // a slider gesture: re-draft live, one history entry when it ends
  const styleGesture = useRef<State | null>(null);
  const styleDrag = (options: TShirtDraftOptions) => {
    if (!styleGesture.current) styleGesture.current = snapshot();
    garmentStore.updatePatternDraftOptions(options);
  };
  const styleDragEnd = (label: string) => {
    const base = styleGesture.current;
    if (!base) return;
    styleGesture.current = null;
    history.current.past.push({ ...base, label });
    history.current.future = [];
    bump();
  };
  const [galleryOpen, setGalleryOpen] = useState(false);
  // walk tool: the seam being walked and how far along edge A
  const [walkSt, setWalkSt] = useState<{ relId: string; s: number; flip: boolean } | null>(null);
  // review notes
  const comments = useMemo(() => project.patternComments ?? [], [project.patternComments]);
  const [selectedComment, setSelectedComment] = useState<string | null>(null);
  const saveComments = (next: PatternComment[]) => garmentStore.setPatternComments(next);
  // grading nest overlay
  const [showNest, setShowNest] = useState(false);
  const [savingBlock, setSavingBlock] = useState(false);
  const undo = useCallback(() => {
    const prev = history.current.past.pop();
    if (!prev) return;
    history.current.future.push({ ...snapshot(), label: prev.label });
    restore(prev);
    bump();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectPattern, parametricOptions]);
  /** Steps back to before past edit `k` (several undos at once). */
  const undoTo = (k: number) => {
    const h = history.current;
    let cur: State = snapshot();
    while (h.past.length > k) {
      const e = h.past.pop()!;
      h.future.push({ ...cur, label: e.label });
      cur = { pattern: e.pattern, options: e.options, profile: e.profile };
    }
    restore(cur);
    bump();
  };
  /** Steps forward through redoable edits until `k` of them remain. */
  const redoTo = (k: number) => {
    const h = history.current;
    let cur: State = snapshot();
    while (h.future.length > k) {
      const e = h.future.pop()!;
      h.past.push({ ...cur, label: e.label });
      cur = { pattern: e.pattern, options: e.options, profile: e.profile };
    }
    restore(cur);
    bump();
  };
  const redo = useCallback(() => {
    const next = history.current.future.pop();
    if (!next) return;
    history.current.past.push({ ...snapshot(), label: next.label });
    restore(next);
    bump();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectPattern, parametricOptions]);
  const vars = useMemo(() => measurementVars(project.bodyProfile as unknown as Record<string, unknown>), [project.bodyProfile]);

  const piece = pattern.pieces.find((p) => p.id === selectedPiece) ?? null;
  const selectedEdge = piece && selection.edgeId ? piece.boundary.find((e) => e.id === selection.edgeId) ?? null : null;
  // checked continuously; errors block the drape, warnings are shown
  const issues = useMemo(() => validatePattern(pattern.pieces, pattern.rels), [pattern.pieces, pattern.rels]);
  const errorCount = issues.filter((i) => i.severity === 'error').length;

  // ── view: screen ↔ table (mm) ──
  const toWorld = useCallback(
    (e: { clientX: number; clientY: number }) => {
      const r = svgRef.current!.getBoundingClientRect();
      return { x: (e.clientX - r.left - pan.x) / zoom, y: (e.clientY - r.top - pan.y) / zoom };
    },
    [pan, zoom]
  );
  const fitTo = useCallback((pieces: PatternPiece[]) => {
    const svg = svgRef.current;
    if (!svg || !pieces.length) return;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const p of pieces) {
      for (const q of p.seamLine) {
        minX = Math.min(minX, q.x + p.position2D.x); maxX = Math.max(maxX, q.x + p.position2D.x);
        minY = Math.min(minY, q.y + p.position2D.y); maxY = Math.max(maxY, q.y + p.position2D.y);
      }
    }
    const { width, height } = svg.getBoundingClientRect();
    const pad = 32;
    const z = Math.max(0.06, Math.min(2, Math.min((width - pad * 2) / (maxX - minX || 1), (height - pad * 2) / (maxY - minY || 1))));
    setZoom(z);
    setPan({ x: (width - (maxX + minX) * z) / 2, y: (height - (maxY + minY) * z) / 2 });
  }, []);
  const fitAll = useCallback(() => fitTo(pattern.pieces), [fitTo, pattern.pieces]);
  const fitted = useRef(false);
  // once the designer zooms or pans, the view is theirs: no more automatic fitting
  const userMovedView = useRef(false);
  useEffect(() => {
    if (!fitted.current && pattern.pieces.length) {
      fitted.current = true;
      fitAll();
    }
  }, [fitAll, pattern.pieces.length]);
  // the table settles into its final size after layout (panels, split ratio): keep it fitted
  const fitAllRef = useRef(fitAll);
  useEffect(() => {
    fitAllRef.current = fitAll;
  }, [fitAll]);
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const ro = new ResizeObserver(() => {
      if (!userMovedView.current) fitAllRef.current();
    });
    ro.observe(svg);
    return () => ro.disconnect();
  }, []);
  const refitSoon = () => setTimeout(() => requestAnimationFrame(fitAll), 0);

  // ── pointer interaction ──
  const drag = useRef<
    | { kind: 'pan'; x: number; y: number; px: number; py: number }
    | { kind: 'piece'; id: string; start: Point2D; base: Pattern }
    | { kind: 'point'; id: string; index: number; start: Point2D; base: Pattern }
    | null
  >(null);

  const closePen = useCallback(() => {
    if (penPoints.length < 3) return;
    const at = { x: Math.min(...penPoints.map((p) => p.x)), y: Math.min(...penPoints.map((p) => p.y)) };
    const n = pieceFromPolygon(penPoints, `Piece ${pattern.pieces.length + 1}`, at);
    commit({ ...pattern, pieces: [...pattern.pieces, n] }, projectPattern, 'Add piece');
    setPenPoints([]);
    selectionStore.set({ pieceId: n.id });
    setTool('points');
  }, [penPoints, pattern, commit, projectPattern]);

  // snap to nearby corners/points of any piece (Alt places freely)
  const [snapAt, setSnapAt] = useState<Point2D | null>(null);
  // Pen: a typed segment length ("25", "25cm@90" = 25 cm going up)
  const [penText, setPenText] = useState<string | null>(null);
  const penInputRef = useRef<HTMLInputElement>(null);
  const placeTypedPoint = () => {
    const raw = (penText ?? '').trim();
    if (!raw) { closePen(); return; }
    const [lenPart, anglePart] = raw.split('@');
    const r = parseLength(lenPart, vars, 'cm');
    if (!r.ok) { setMessage(r.error); return; }
    const last = penPoints[penPoints.length - 1];
    let ux = 1, uy = 0;
    if (anglePart !== undefined && anglePart.trim() !== '' && Number.isFinite(Number(anglePart))) {
      const a = (Number(anglePart) * Math.PI) / 180; // 0° right, 90° up (pattern y runs down)
      ux = Math.cos(a); uy = -Math.sin(a);
    } else if (cursor) {
      const l = Math.hypot(cursor.x - last.x, cursor.y - last.y);
      if (l > 1e-6) { ux = (cursor.x - last.x) / l; uy = (cursor.y - last.y) / l; }
    }
    setPenPoints((p) => [...p, { x: last.x + ux * r.mm, y: last.y + uy * r.mm }]);
    setPenText('');
    setMessage(`Placed ${(r.mm / 10).toFixed(1)} cm segment — type the next length, or Enter on empty to close`);
  };
  const snapPoint = (w: Point2D, exclude?: { pieceId: string; index: number }, free?: boolean): Point2D | null => {
    if (free) return null;
    let best: Point2D | null = null;
    let bd = 8 / zoom;
    for (const p of pattern.pieces) {
      p.seamLine.forEach((q, i) => {
        if (exclude && exclude.pieceId === p.id && exclude.index === i) return;
        const x = p.position2D.x + q.x;
        const y = p.position2D.y + q.y;
        const dd = Math.hypot(w.x - x, w.y - y);
        if (dd < bd) { bd = dd; best = { x, y }; }
      });
    }
    return best;
  };

  const addCommentAt = (w: Point2D, pieceId?: string) => {
    const host = pieceId ? pattern.pieces.find((p) => p.id === pieceId) : undefined;
    const c: PatternComment = {
      id: newId('note'),
      pieceId: host?.id,
      x: host ? w.x - host.position2D.x : w.x,
      y: host ? w.y - host.position2D.y : w.y,
      text: '',
      createdAt: new Date().toISOString(),
    };
    saveComments([...comments, c]);
    setSelectedComment(c.id);
    setInspectorOpen(true);
  };
  const onBackgroundDown = (e: React.PointerEvent) => {
    if (tool === 'comment') {
      addCommentAt(toWorld(e));
      return;
    }
    if (tool === 'pen') {
      const raw = toWorld(e);
      const w = snapPoint(raw, undefined, e.altKey) ?? raw;
      const first = penPoints[0];
      if (first && penPoints.length >= 3 && Math.hypot(w.x - first.x, w.y - first.y) < 12 / zoom) closePen();
      else setPenPoints((p) => [...p, w]);
      return;
    }
    drag.current = { kind: 'pan', x: e.clientX, y: e.clientY, px: pan.x, py: pan.y };
    try { (e.target as Element).setPointerCapture?.(e.pointerId); } catch { /* pointer already gone */ }
    if (tool !== 'sew') {
      selectionStore.clear();
      setSelectedPoint(null);
    }
  };
  const onPieceDown = (e: React.PointerEvent, id: string) => {
    if (tool === 'comment') {
      e.stopPropagation();
      addCommentAt(toWorld(e), id);
      return;
    }
    if (tool === 'pen' || tool === 'sew' || tool === 'walk') return;
    e.stopPropagation();
    selectPiece(id);
    if (tool === 'select') {
      drag.current = { kind: 'piece', id, start: toWorld(e), base: pattern };
      try { svgRef.current?.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
    }
  };
  const onPointDown = (e: React.PointerEvent, id: string, index: number) => {
    e.stopPropagation();
    selectPiece(id);
    setSelectedPoint(index);
    drag.current = { kind: 'point', id, index, start: toWorld(e), base: pattern };
    try { svgRef.current?.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
  };
  const onMove = (e: React.PointerEvent) => {
    const w = toWorld(e);
    const d = drag.current;
    if (tool === 'pen' && !d) {
      const sp = snapPoint(w, undefined, e.altKey);
      setSnapAt(sp);
      setCursor(sp ?? w);
      return;
    }
    setCursor(w);
    if (!d) return;
    if (d.kind === 'pan') {
      if (Math.abs(e.clientX - d.x) + Math.abs(e.clientY - d.y) > 3) userMovedView.current = true;
      setPan({ x: d.px + e.clientX - d.x, y: d.py + e.clientY - d.y });
      return;
    }
    let dx = w.x - d.start.x;
    let dy = w.y - d.start.y;
    if (d.kind === 'piece') {
      setDraft({ ...d.base, pieces: d.base.pieces.map((p) => (p.id === d.id ? translatePiece(p, dx, dy) : p)) });
    } else {
      const bp = d.base.pieces.find((p) => p.id === d.id)!;
      const o = bp.seamLine[d.index];
      const target = { x: bp.position2D.x + o.x + dx, y: bp.position2D.y + o.y + dy };
      const sp = snapPoint(target, { pieceId: d.id, index: d.index }, e.altKey);
      setSnapAt(sp);
      if (sp) {
        dx = sp.x - bp.position2D.x - o.x;
        dy = sp.y - bp.position2D.y - o.y;
      }
      const moved = d.base.pieces.map((p) => (p.id === d.id ? moveVertex(p, d.index, dx, dy) : p));
      setDraft({ ...d.base, pieces: propagateToTwins(moved, d.id) }); // linked twins follow live
    }
  };
  const onUp = () => {
    const d = drag.current;
    drag.current = null;
    setSnapAt(null);
    if (d && d.kind !== 'pan' && draft) commit(draft, d.base, d.kind === 'piece' ? 'Move piece' : 'Move point', d.kind === 'point' ? d.id : undefined);
  };
  const onWheel = (e: React.WheelEvent) => {
    userMovedView.current = true;
    const r = svgRef.current!.getBoundingClientRect();
    const f = e.deltaY < 0 ? 1.1 : 0.9;
    const nz = Math.max(0.06, Math.min(3, zoom * f));
    const mx = e.clientX - r.left;
    const my = e.clientY - r.top;
    setPan({ x: mx - ((mx - pan.x) * nz) / zoom, y: my - ((my - pan.y) * nz) / zoom });
    setZoom(nz);
  };

  // ── edits ──
  const replacePiece = (next: PatternPiece, label = 'Edit piece') =>
    commit({ ...pattern, pieces: pattern.pieces.map((p) => (p.id === next.id ? next : p)) }, projectPattern, label, next.id);
  const onEdgeDouble = (e: React.MouseEvent, p: PatternPiece) => {
    if (tool !== 'points') return;
    e.stopPropagation();
    const w = toWorld(e);
    const lx = w.x - p.position2D.x;
    const ly = w.y - p.position2D.y;
    let best = 0;
    let bd = Infinity;
    for (let i = 0; i < p.seamLine.length; i++) {
      const a = p.seamLine[i];
      const b = p.seamLine[(i + 1) % p.seamLine.length];
      const vx = b.x - a.x, vy = b.y - a.y;
      const t = Math.max(0, Math.min(1, ((lx - a.x) * vx + (ly - a.y) * vy) / (vx * vx + vy * vy || 1)));
      const dd = Math.hypot(lx - a.x - vx * t, ly - a.y - vy * t);
      if (dd < bd) { bd = dd; best = i; }
    }
    replacePiece(insertVertex(p, best, { x: lx, y: ly }), 'Add point');
    setSelectedPoint(best + 1);
  };
  const onEdgeClick = (e: React.MouseEvent, ref: EdgeRef) => {
    e.stopPropagation();
    if (tool === 'walk') {
      const rel = pattern.rels.find(
        (r) => (r.edgeA.pieceId === ref.pieceId && r.edgeA.edgeId === ref.edgeId) || (r.edgeB.pieceId === ref.pieceId && r.edgeB.edgeId === ref.edgeId)
      );
      if (!rel) {
        setMessage('This edge isn’t sewn — sew it to its partner first (S), then walk it');
        return;
      }
      setWalkSt({ relId: rel.id, s: 0, flip: false });
      selectionStore.set({ pieceId: ref.pieceId, edgeId: ref.edgeId });
      setInspectorOpen(true);
      setMessage(`Walking “${rel.name}” — drag the slider or use arrow keys on it`);
      return;
    }
    if (tool === 'points') {
      selectionStore.set({ pieceId: ref.pieceId, edgeId: ref.edgeId });
      return;
    }
    if (tool !== 'sew') return;
    if (!sewFirst) {
      setSewFirst(ref);
      setMessage('Now click the edge it is sewn to');
      return;
    }
    if (sewFirst.pieceId === ref.pieceId && sewFirst.edgeId === ref.edgeId) {
      setSewFirst(null);
      setMessage(null);
      return;
    }
    const rels = sewEdges(pattern.rels, pattern.pieces, sewFirst, ref);
    commit({ ...pattern, rels }, projectPattern, 'Sew seam');
    const added = rels[rels.length - 1];
    setMessage(added.warning ? `Sewn. ${added.warning}` : 'Sewn — lengths match');
    selectionStore.set({ pieceId: ref.pieceId, edgeId: ref.edgeId });
    setSewFirst(null);
  };

  const addPiece = (kind: 'rect' | 'front' | 'back' | 'sleeve') => {
    setAddOpen(false);
    const maxX = pattern.pieces.reduce((m, p) => Math.max(m, p.position2D.x + Math.max(...p.seamLine.map((q) => q.x))), 0);
    const at = { x: maxX + 80, y: 0 };
    let n: PatternPiece;
    if (kind === 'rect') n = rectanglePiece(400, 300, `Panel ${pattern.pieces.length + 1}`, at);
    else {
      const block = draftTShirt(project.bodyProfile).pieces.find((p) => p.pieceKey === (kind === 'sleeve' ? 'sleeve_l' : kind))!;
      n = { ...duplicatePiece(block), name: `${kind === 'front' ? 'Front bodice' : kind === 'back' ? 'Back bodice' : 'Sleeve'} block`, position2D: at };
    }
    commit({ ...pattern, pieces: [...pattern.pieces, n] }, projectPattern, 'Add piece');
    selectPiece(n.id);
  };
  const removePiece = () => {
    if (!piece) return;
    const pieces = pattern.pieces.filter((p) => p.id !== piece.id);
    commit({ pieces, rels: reconcileSeams(pattern.rels, pieces) }, projectPattern, 'Delete piece');
    selectionStore.clear();
  };
  const switchTool = (t: Tool) => {
    setTool(t);
    if (t !== 'walk') setWalkSt(null);
    setPenPoints([]);
    setSewFirst(null);
    setMessage(null);
  };
  const goToIssue = (issue: (typeof issues)[number]) => {
    if (issue.pieceId) selectionStore.set({ pieceId: issue.pieceId, edgeId: issue.edgeId ?? null });
    setMessage(issue.message);
  };
  const nextIssue = () => {
    if (!issues.length) return;
    goToIssue(issues[issueCursor % issues.length]);
    setIssueCursor((i) => i + 1);
    setListOpen(true);
    setListTab('issues');
  };

  // ── command palette (Ctrl/Cmd+K) ──
  const TOOL_WORDS: Record<Tool, string[]> = {
    select: ['transform', 'move', 'arrow', 'pick'],
    points: ['edit point', 'edit curve point', 'transform pattern', 'node', 'vertex', 'reshape', 'curve'],
    pen: ['polygon', 'draw', 'create pattern', 'rectangle', 'new piece', 'outline'],
    sew: ['segment sewing', 'free sewing', 'stitch', 'seam', 'join', 'connect'],
    walk: ['walk pieces', 'compare length', 'match seam', 'notch', 'balance', 'true'],
    comment: ['comment', 'note', 'pin', 'annotate', 'review', 'feedback'],
  };
  useRegisterCommands('pattern2d', () => {
    const needPiece = piece ? undefined : 'select a piece first';
    const cmds: Command[] = [
      ...TOOLS.map((t) => ({ id: `tool.${t.id}`, title: `${t.label} tool`, group: '2D tools', keywords: TOOL_WORDS[t.id], shortcut: t.key, run: () => switchTool(t.id) })),
      { id: 'edit.undo', title: hist.undo ? `Undo ${hist.undo}` : 'Undo', group: 'Edit', keywords: ['back', 'revert'], shortcut: 'Ctrl+Z', disabledReason: hist.undo ? undefined : 'nothing to undo', run: undo },
      { id: 'edit.redo', title: hist.redo ? `Redo ${hist.redo}` : 'Redo', group: 'Edit', keywords: ['again'], shortcut: 'Ctrl+Y', disabledReason: hist.redo ? undefined : 'nothing to redo', run: redo },
      { id: 'edit.history', title: 'Show edit history', group: 'Edit', keywords: ['history', 'steps', 'versions'], run: () => { setListOpen(true); setListTab('history'); } },
      { id: 'piece.duplicate', title: 'Duplicate piece', group: 'Piece', keywords: ['copy', 'clone'], disabledReason: needPiece, run: () => piece && commit({ ...pattern, pieces: [...pattern.pieces, duplicatePiece(piece)] }, projectPattern, 'Duplicate piece') },
      { id: 'piece.mirror', title: 'Mirror piece', group: 'Piece', keywords: ['flip', 'reflect', 'symmetric'], disabledReason: needPiece, run: () => piece && replacePiece(mirrorPiece(piece), 'Mirror piece') },
      {
        id: 'piece.linkedMirror',
        title: 'Linked mirrored copy',
        group: 'Piece',
        keywords: ['clone as symmetric', 'symmetric pattern', 'twin', 'left right', 'pair'],
        disabledReason: needPiece,
        run: () => {
          if (!piece) return;
          const { original, twin } = linkedMirrorCopy(piece);
          const w = Math.max(...piece.seamLine.map((q) => q.x)) - Math.min(...piece.seamLine.map((q) => q.x));
          const placed = { ...twin, position2D: { x: piece.position2D.x + w + 60, y: piece.position2D.y } };
          commit({ ...pattern, pieces: [...pattern.pieces.map((p) => (p.id === piece.id ? original : p)), placed] }, projectPattern, 'Linked mirrored copy');
          selectionStore.set({ pieceId: placed.id });
        },
      },
      { id: 'piece.delete', title: 'Delete piece', group: 'Piece', keywords: ['remove'], shortcut: 'Del', disabledReason: needPiece, run: removePiece },
      { id: 'piece.addRect', title: 'Add rectangle panel', group: 'Piece', keywords: ['new piece', 'rectangle', 'shape'], run: () => addPiece('rect') },
      { id: 'piece.addFront', title: 'Add front bodice block', group: 'Piece', keywords: ['block', 'sloper', 'new piece'], run: () => addPiece('front') },
      { id: 'piece.addBack', title: 'Add back bodice block', group: 'Piece', keywords: ['block', 'sloper', 'new piece'], run: () => addPiece('back') },
      { id: 'piece.addSleeve', title: 'Add sleeve block', group: 'Piece', keywords: ['block', 'sloper', 'new piece'], run: () => addPiece('sleeve') },
      { id: 'pattern.layout', title: 'Lay pieces out without overlaps', group: 'Pattern', keywords: ['arrange', 'nest', 'tidy', 'auto layout', 'organise'], run: () => { commit({ ...pattern, pieces: autoLayout(pattern.pieces) }, projectPattern, 'Lay out pieces'); refitSoon(); } },
      { id: 'view.fit', title: 'Fit pattern to view', group: 'View', keywords: ['zoom to fit', 'frame all', 'zoom all'], run: fitAll },
      { id: 'view.sa', title: showSA ? 'Hide seam allowance' : 'Show seam allowance', group: 'View', keywords: ['sa', 'cutting line', 'allowance'], run: () => setShowSA((v) => !v) },
      { id: 'view.list', title: listOpen ? 'Hide pieces list' : 'Show pieces list', group: 'View', keywords: ['object browser', 'pieces', 'seams', 'panel'], run: () => { setListOpen((v) => !v); refitSoon(); } },
      { id: 'view.inspector', title: inspectorOpen ? 'Hide inspector' : 'Show inspector', group: 'View', keywords: ['properties', 'property editor', 'panel'], run: () => { setInspectorOpen((v) => !v); refitSoon(); } },
      { id: 'dxf.export', title: 'Export DXF-AAMA', group: 'File', keywords: ['dxf', 'aama', 'astm', 'export', 'download', 'gerber', 'lectra', 'optitex', 'cutter'], disabledReason: pattern.pieces.length ? undefined : 'the pattern is empty', run: () => downloadDxfAamaFile(project, currentSize(project.bodyProfile) ?? 'custom') },
      { id: 'dxf.import', title: 'Import DXF-AAMA…', group: 'File', keywords: ['dxf', 'aama', 'open', 'import', 'upload'], run: () => { selectionStore.clear(); setInspectorOpen(true); requestAnimationFrame(() => document.querySelector<HTMLInputElement>('input[aria-label="DXF file to import"]')?.click()); } },
      { id: 'grade.nest', title: showNest ? 'Hide size nest' : 'Show size nest', group: 'Grading', keywords: ['grade', 'grading', 'nest', 'sizes', 'stack'], disabledReason: custom ? 'hand-edited pattern — re-draft first' : undefined, run: () => setShowNest((v) => !v) },
      ...(['XS', 'S', 'M', 'L', 'XL', 'XXL'] as const).map((sz) => ({ id: `grade.${sz}`, title: `Grade to size ${sz}`, group: 'Grading', keywords: ['grade', 'size', 'resize'], disabledReason: custom ? 'hand-edited pattern — re-draft first' : undefined, run: () => { history.current.past.push({ ...snapshot(), label: `Grade to ${sz}` }); history.current.future = []; garmentStore.gradeToSize(sz); bump(); } })),
      { id: 'check.next', title: 'Go to next issue', group: 'Check', keywords: ['error', 'warning', 'validate', 'problem', 'check'], disabledReason: issues.length ? undefined : 'no issues', run: nextIssue },
      { id: 'pattern.start', title: 'Start from a starter or block…', group: 'Pattern', keywords: ['template', 'sample', 'new', 'gallery', 'library', 'open'], run: () => setGalleryOpen(true) },
      { id: 'pattern.saveBlock', title: 'Save pattern as block', group: 'Pattern', keywords: ['template', 'save as', 'library'], disabledReason: pattern.pieces.length ? undefined : 'the pattern is empty', run: () => { selectionStore.clear(); setInspectorOpen(true); setSavingBlock(true); } },
      { id: 'pattern.blank', title: 'Blank pattern', group: 'Pattern', keywords: ['new', 'empty', 'clear', 'from scratch'], run: () => { commit({ pieces: [], rels: [] }, projectPattern, 'Blank pattern'); selectionStore.clear(); } },
      ...STARTERS.map((st) => ({
        id: `starter.${st.id}`,
        title: `Start from ${st.name}`,
        group: 'Starters',
        keywords: ['template', 'sample', st.description],
        run: () => { selectionStore.clear(); commitStyle(st.options, `Start from ${st.name}`); refitSoon(); },
      })),
      ...SLEEVE_COMPONENTS.map((c) => ({
        id: `sleeve.${c.id}`,
        title: c.lengthMm === null ? 'Remove sleeves (sleeveless)' : `${c.name} sleeves`,
        group: 'Components',
        keywords: ['sleeve', 'arm', 'component'],
        run: () => {
          const ch = sleeveChange(c.id, custom, pattern.pieces, pattern.rels, project.bodyProfile, project.draftOptions ?? {});
          if (!ch) return;
          if (ch.kind === 'style') commitStyle(ch.options, ch.label);
          else { commit({ pieces: ch.pieces, rels: ch.rels }, projectPattern, ch.label); if (ch.message) setMessage(ch.message); }
        },
      })),
      ...NECKLINE_COMPONENTS.map((c) => ({
        id: `neck.${c.id}`,
        title: `${c.name} neckline`,
        group: 'Components',
        keywords: ['neck', 'collar', 'component'],
        disabledReason: custom ? 'hand-edited pattern — re-draft first' : undefined,
        run: () => commitStyle({ ...(project.draftOptions ?? {}), ...c.options }, `Neckline: ${c.name}`),
      })),
    ];
    if (custom) cmds.push({ id: 'pattern.reset', title: 'Reset to drafted pattern', group: 'Pattern', keywords: ['re-draft', 'parametric', 'discard edits', 'revert'], run: () => { commitStyle(project.draftOptions ?? {}, 'Reset to drafted'); refitSoon(); } });
    return cmds;
  });
  const hintOnce = (key: string, text: string) => {
    const h = fasterWay(key, text);
    if (h) setMessage(h);
  };

  // keyboard: tool shortcuts, undo/redo, Esc, Enter, Delete
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('input, textarea, select, [contenteditable="true"]')) return;
      const k = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); return; }
      if ((e.ctrlKey || e.metaKey) && k === 'y') { e.preventDefault(); redo(); return; }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      // Pen: typing a number starts a precise segment length (Enter places the point)
      const singleKeys = singleKeyShortcutsEnabled();
      if (singleKeys && tool === 'pen' && penPoints.length && /^[0-9.]$/.test(e.key)) {
        e.preventDefault();
        setPenText(e.key);
        requestAnimationFrame(() => penInputRef.current?.focus());
        return;
      }
      if (singleKeys && TOOL_KEYS[k]) { switchTool(TOOL_KEYS[k]); return; }
      // arrows nudge the selected point (Points) or piece: 1 mm, Shift 10 mm
      const arrow = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>)[e.key];
      if (arrow && piece) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        if (tool === 'points' && selectedPoint !== null) {
          replacePiece(moveVertex(piece, selectedPoint, arrow[0] * step, arrow[1] * step, 0), 'Nudge point');
        } else if (tool === 'select' || tool === 'points') {
          commit({ ...pattern, pieces: pattern.pieces.map((p) => (p.id === piece.id ? translatePiece(p, arrow[0] * step, arrow[1] * step) : p)) }, projectPattern, 'Nudge piece');
        }
        return;
      }
      if (e.key === 'Escape') { setPenPoints([]); setSewFirst(null); setMessage(null); setWalkSt(null); setSelectedComment(null); selectionStore.set({ edgeId: null }); }
      if (e.key === 'Enter' && tool === 'pen') closePen();
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (tool === 'points' && piece && selectedPoint !== null) {
          const next = deleteVertex(piece, selectedPoint);
          if (next === piece) setMessage('Corners can’t be deleted — they end an edge');
          else { replacePiece(next, 'Delete point'); setSelectedPoint(null); }
        } else if (tool === 'select' && piece) removePiece();
      }
    };
    // capture phase: runs before the workspace-wide shortcuts, which skip handled keys
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  });

  // seams: colour pairs so the two sides of a seam read as one
  const seamOf = useMemo(() => {
    const m = new Map<string, { n: number; rel: SewingRelationship }>();
    pattern.rels.forEach((r, i) => {
      m.set(`${r.edgeA.pieceId}|${r.edgeA.edgeId}`, { n: i + 1, rel: r });
      m.set(`${r.edgeB.pieceId}|${r.edgeB.edgeId}`, { n: i + 1, rel: r });
    });
    return m;
  }, [pattern.rels]);
  const partnerOf = (ref: EdgeRef | null) => {
    if (!ref) return null;
    const s = seamOf.get(`${ref.pieceId}|${ref.edgeId}`);
    if (!s) return null;
    const other = s.rel.edgeA.pieceId === ref.pieceId && s.rel.edgeA.edgeId === ref.edgeId ? s.rel.edgeB : s.rel.edgeA;
    const op = pattern.pieces.find((p) => p.id === other.pieceId);
    const oe = op?.boundary.find((x) => x.id === other.edgeId);
    return op && oe ? { piece: op, edge: oe, seam: s } : null;
  };
  const selectedPartner = selectedEdge && piece ? partnerOf({ pieceId: piece.id, edgeId: selectedEdge.id }) : null;
  const walkRel = walkSt ? pattern.rels.find((r) => r.id === walkSt.relId) ?? null : null;
  const walk = walkRel && walkSt ? walkSeam(pattern.pieces, walkRel, walkSt.s, walkSt.flip) : null;
  const nest = useSizeNest(showNest && !custom, project.draftOptions);
  const commentIdx = comments.findIndex((c) => c.id === selectedComment);
  const comment = commentIdx >= 0 ? comments[commentIdx] : null;
  // spoken summary of the selection for screen readers
  const announce = piece
    ? `${piece.name} selected, piece ${pattern.pieces.indexOf(piece) + 1} of ${pattern.pieces.length}, ${piece.boundary.length} edges${
        selectedEdge ? `. Edge ${selectedEdge.name}, ${cm(selectedEdge.arcLength)} centimetres${selectedPartner ? `, sewn to ${selectedPartner.piece.name}` : ', not sewn'}` : ''
      }`
    : 'No piece selected';
  const hoverPartner = partnerOf(hoverEdge);

  const sw = 1.5 / zoom; // screen-constant stroke width
  const activeTool = TOOLS.find((t) => t.id === tool)!;

  return (
    <div ref={rootRef} className="flex h-full w-full flex-col overflow-hidden bg-surface text-ink select-none">
      {/* ── toolbar row ── */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-line bg-card px-2 py-1.5 text-xs">
        <Button
          size="icon-sm"
          variant="ghost"
          title={listOpen ? 'Hide pieces & seams' : 'Show pieces & seams'}
          aria-pressed={listOpen}
          onClick={() => { setListOpen((v) => !v); refitSoon(); }}
        >
          {listOpen ? <PanelLeftClose aria-hidden /> : <PanelLeftOpen aria-hidden />}
        </Button>
        <div role="radiogroup" aria-label="Tool" className="flex items-center gap-0.5 rounded-lg border border-line bg-surface p-0.5">
          {TOOLS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="radio"
              aria-checked={tool === t.id}
              aria-keyshortcuts={t.key}
              title={`${t.label} (${t.key}) — ${t.hint}`}
              onClick={() => { switchTool(t.id); hintOnce(`tool-${t.id}`, `press ${t.key} for ${t.label}`); }}
              className={cn('flex items-center gap-1 rounded-md px-2 py-1 font-medium', tool === t.id ? 'bg-brand text-white' : 'text-ink-2 hover:text-ink')}
            >
              <t.icon className="size-3.5" aria-hidden /> {t.label}
              <kbd className={cn('ml-0.5 rounded px-1 font-mono text-[10px]', tool === t.id ? 'bg-white/20' : 'bg-line text-muted')}>{t.key}</kbd>
            </button>
          ))}
        </div>
        <div className="relative">
          <Button size="xs" variant="secondary" onClick={() => { setAddOpen((v) => !v); hintOnce('palette-add', `${paletteShortcut()} finds any command — try “add sleeve”`); }} aria-expanded={addOpen}>
            <Plus aria-hidden /> Add piece
          </Button>
          {addOpen && (
            <div className="absolute left-0 top-full z-30 mt-1 w-48 rounded-lg border border-line bg-card p-1 shadow-md" role="menu">
              {([
                ['rect', 'Rectangle panel'],
                ['front', 'Front bodice block'],
                ['back', 'Back bodice block'],
                ['sleeve', 'Sleeve block'],
              ] as const).map(([k, label]) => (
                <button key={k} role="menuitem" type="button" onClick={() => addPiece(k)} className="block w-full rounded-md px-2 py-1.5 text-left hover:bg-surface">
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>
        <Button size="icon-sm" variant="ghost" title="Duplicate piece" disabled={!piece} onClick={() => piece && commit({ ...pattern, pieces: [...pattern.pieces, duplicatePiece(piece)] }, projectPattern, 'Duplicate piece')}>
          <Copy aria-hidden />
        </Button>
        <Button size="icon-sm" variant="ghost" title="Mirror piece" disabled={!piece} onClick={() => piece && replacePiece(mirrorPiece(piece), 'Mirror piece')}>
          <FlipHorizontal2 aria-hidden />
        </Button>
        <Button size="icon-sm" variant="ghost" title="Delete piece (Delete)" disabled={!piece} onClick={removePiece}>
          <Trash2 aria-hidden />
        </Button>
        <Button size="icon-sm" variant="ghost" title="Lay pieces out without overlaps" disabled={!pattern.pieces.length} onClick={() => { commit({ ...pattern, pieces: autoLayout(pattern.pieces) }, projectPattern, 'Lay out pieces'); refitSoon(); }}>
          <LayoutGrid aria-hidden />
        </Button>
        <span className="mx-0.5 h-4 w-px bg-line" />
        <Button size="icon-sm" variant="ghost" title={hist.undo ? `Undo ${hist.undo} (Ctrl+Z)` : 'Nothing to undo'} disabled={!hist.undo} onClick={() => { undo(); hintOnce('undo', 'Ctrl+Z undoes · Ctrl+Y redoes'); }}>
          <Undo2 aria-hidden />
        </Button>
        <Button size="icon-sm" variant="ghost" title={hist.redo ? `Redo ${hist.redo} (Ctrl+Y)` : 'Nothing to redo'} disabled={!hist.redo} onClick={() => { redo(); hintOnce('redo', 'Ctrl+Y redoes'); }}>
          <Redo2 aria-hidden />
        </Button>
        <span className="mx-0.5 h-4 w-px bg-line" />
        <Button size="icon-sm" variant="ghost" title="Zoom out" onClick={() => { userMovedView.current = true; setZoom((z) => Math.max(0.06, z * 0.85)); }}>
          <ZoomOut aria-hidden />
        </Button>
        <span className="w-9 text-center font-mono text-muted">{Math.round(zoom * 100)}%</span>
        <Button size="icon-sm" variant="ghost" title="Zoom in" onClick={() => { userMovedView.current = true; setZoom((z) => Math.min(3, z * 1.15)); }}>
          <ZoomIn aria-hidden />
        </Button>
        <Button size="icon-sm" variant="ghost" title="Fit all" onClick={() => { userMovedView.current = false; fitAll(); }}>
          <Maximize2 aria-hidden />
        </Button>
        <Button size="xs" variant="ghost" pressed={showSA} onClick={() => setShowSA((v) => !v)}>
          Seam allowance
        </Button>
        <Button
          size="icon-sm"
          variant="ghost"
          className="ml-auto"
          title={inspectorOpen ? 'Hide the inspector' : 'Show the inspector'}
          aria-pressed={inspectorOpen}
          onClick={() => { setInspectorOpen((v) => !v); refitSoon(); }}
        >
          {inspectorOpen ? <PanelRightClose aria-hidden /> : <PanelRightOpen aria-hidden />}
        </Button>
      </div>

      <div className="flex min-h-0 flex-1">
        {/* ── pieces & seams list ── */}
        {listOpen && (
          <aside className="flex w-44 shrink-0 flex-col border-r border-line bg-card text-xs" aria-label="Pieces and seams">
            <div role="tablist" className="flex border-b border-line">
              {(['pieces', 'seams', 'issues', 'history'] as const).map((t) => (
                <button
                  key={t}
                  role="tab"
                  type="button"
                  aria-selected={listTab === t}
                  onClick={() => setListTab(t)}
                  title={t === 'history' ? 'History' : undefined}
                  className={cn(
                    'px-1.5 py-1.5 font-medium capitalize',
                    t === 'history' ? 'shrink-0' : 'flex-1',
                    listTab === t ? 'border-b-2 border-brand text-ink' : 'text-ink-2 hover:text-ink'
                  )}
                >
                  {t === 'history' ? (
                    <>
                      <History className="size-3.5" aria-hidden />
                      <span className="sr-only">History</span>
                    </>
                  ) : t === 'issues' ? (
                    <span className={cn(errorCount ? 'text-danger' : issues.length ? 'text-warning' : '')}>Issues ({issues.length})</span>
                  ) : (
                    <>{t} ({t === 'pieces' ? pattern.pieces.length : pattern.rels.length})</>
                  )}
                </button>
              ))}
            </div>
            <ul className="min-h-0 flex-1 overflow-y-auto p-1">
              {listTab === 'issues' &&
                (issues.length ? (
                  issues.map((issue) => (
                    <li key={issue.id}>
                      <button
                        type="button"
                        onClick={() => goToIssue(issue)}
                        className={cn(
                          'flex w-full items-start gap-1.5 rounded-md px-2 py-1.5 text-left hover:bg-surface',
                          issue.severity === 'error' ? 'text-danger' : 'text-warning'
                        )}
                      >
                        <AlertTriangle className="mt-0.5 size-3 shrink-0" aria-hidden />
                        <span>
                          <span className="sr-only">{issue.severity}: </span>
                          {issue.message}
                        </span>
                      </button>
                    </li>
                  ))
                ) : (
                  <li className="px-2 py-1.5 text-success">No issues — ready to drape</li>
                ))}
              {listTab === 'pieces'
                ? pattern.pieces.map((p) => {
                    const warn = pattern.rels.some((r) => r.warning && (r.edgeA.pieceId === p.id || r.edgeB.pieceId === p.id));
                    return (
                      <li key={p.id}>
                        <button
                          type="button"
                          aria-pressed={p.id === selectedPiece}
                          title="Click to select · double-click to zoom to it"
                          onClick={() => selectPiece(p.id)}
                          onDoubleClick={() => fitTo([p])}
                          className={cn('flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left', p.id === selectedPiece ? 'bg-brand/10 text-ink' : 'text-ink-2 hover:bg-surface')}
                        >
                          <span className="size-3 shrink-0 rounded-sm" style={{ background: pieceColor(pattern.pieces, p.id) }} aria-hidden />
                          <span className="min-w-0 flex-1 truncate">{p.name}</span>
                          {warn && <AlertTriangle className="size-3 shrink-0 text-danger" aria-label="has a seam warning" />}
                        </button>
                      </li>
                    );
                  })
                : listTab === 'seams' && pattern.rels.map((r, i) => (
                    <li key={r.id} className="flex items-start gap-1">
                      <button
                        type="button"
                        onClick={() => selectionStore.set({ pieceId: r.edgeA.pieceId, edgeId: r.edgeA.edgeId })}
                        className={cn(
                          'min-w-0 flex-1 rounded-md px-2 py-1.5 text-left hover:bg-surface',
                          r.warning ? 'text-danger' : 'text-ink-2',
                          selection.edgeId && (r.edgeA.edgeId === selection.edgeId || r.edgeB.edgeId === selection.edgeId) && 'bg-brand/10'
                        )}
                      >
                        <span className="font-mono">{i + 1}.</span> {r.name}
                        {r.warning && <span className="block">{r.warning}</span>}
                      </button>
                      <button
                        type="button"
                        className="mt-1.5 shrink-0 text-muted hover:text-danger"
                        title="Unpick this seam"
                        onClick={() => commit({ ...pattern, rels: pattern.rels.filter((x) => x.id !== r.id) }, projectPattern, 'Unpick seam')}
                      >
                        <Trash2 className="size-3.5" aria-hidden />
                        <span className="sr-only">Unpick seam {i + 1}</span>
                      </button>
                    </li>
                  ))}
              {listTab === 'history' && (
                <>
                  {histLabels.future.map((label, k) => (
                    <li key={`f${k}`}>
                      <button
                        type="button"
                        onClick={() => redoTo(k)}
                        className="w-full rounded-md px-2 py-1 text-left text-muted hover:bg-line/50"
                        title="Redo up to here"
                      >
                        {label}
                      </button>
                    </li>
                  ))}
                  <li className="rounded-md bg-brand/10 px-2 py-1 font-medium text-ink" aria-current="step">
                    Current
                  </li>
                  {histLabels.past
                    .map((label, k) => ({ label, k }))
                    .reverse()
                    .map(({ label, k }) => (
                      <li key={`p${k}`}>
                        <button
                          type="button"
                          onClick={() => undoTo(k)}
                          className="w-full rounded-md px-2 py-1 text-left text-ink-2 hover:bg-line/50"
                          title="Go back to before this edit"
                        >
                          {label}
                        </button>
                      </li>
                    ))}
                  {!histLabels.past.length && !histLabels.future.length && <li className="px-2 py-1.5 text-muted">No edits yet</li>}
                </>
              )}
              {listTab === 'pieces' && !pattern.pieces.length && <li className="px-2 py-1.5 text-muted">No pieces yet</li>}
              {listTab === 'seams' && !pattern.rels.length && <li className="px-2 py-1.5 text-muted">No seams yet — use Sew (S)</li>}
            </ul>
          </aside>
        )}

        {/* ── table ── */}
        <div className="relative min-w-0 flex-1">
          <svg
            ref={svgRef}
            className={cn('h-full w-full touch-none', tool === 'pen' || tool === 'comment' ? 'cursor-crosshair' : 'cursor-default')}
            role="application"
            aria-label="Pattern table — Tab moves between pieces, arrows nudge the selected piece"
            onPointerDown={onBackgroundDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerLeave={() => setCursor(null)}
            onWheel={onWheel}
            style={{
              backgroundImage: 'radial-gradient(circle at 1px 1px, rgba(120,110,90,0.25) 1px, transparent 0)',
              backgroundSize: `${Math.max(8, 100 * zoom)}px ${Math.max(8, 100 * zoom)}px`,
              backgroundPosition: `${pan.x}px ${pan.y}px`,
            }}
          >
            <g transform={`translate(${pan.x} ${pan.y}) scale(${zoom})`}>
              {nest && <NestOverlay pieces={pattern.pieces} nest={nest} zoom={zoom} />}
              {pattern.pieces.map((p) => {
                const sel = p.id === selectedPiece;
                const color = pieceColor(pattern.pieces, p.id);
                return (
                  <g
                    key={p.id}
                    transform={`translate(${p.position2D.x} ${p.position2D.y})`}
                    role="button"
                    tabIndex={0}
                    aria-pressed={sel}
                    aria-label={`${p.name}, ${p.boundary.length} edges`}
                    className="outline-none [&:focus-visible>path:first-of-type]:stroke-brand"
                    onFocus={() => { if (!sel) selectPiece(p.id); }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        e.stopPropagation();
                        selectPiece(p.id);
                      }
                    }}
                  >
                    {showSA && p.cutLine?.length > 2 && (
                      <path d={path(p.cutLine)} fill="none" stroke="#94a3b8" strokeWidth={sw} strokeDasharray={`${6 / zoom} ${4 / zoom}`} />
                    )}
                    <path
                      d={path(p.seamLine)}
                      fill={color}
                      fillOpacity={sel ? 0.24 : 0.1}
                      stroke={sel ? color : '#475569'}
                      strokeWidth={sel ? sw * 1.6 : sw}
                      onPointerDown={(e) => onPieceDown(e, p.id)}
                      className={tool === 'select' ? 'cursor-move' : ''}
                    />
                    {p.boundary.map((edge) => {
                      const seam = seamOf.get(`${p.id}|${edge.id}`);
                      const hovered = hoverEdge?.pieceId === p.id && hoverEdge.edgeId === edge.id;
                      const partnerHover = hoverPartner?.piece.id === p.id && hoverPartner.edge.id === edge.id;
                      const first = sewFirst?.pieceId === p.id && sewFirst.edgeId === edge.id;
                      const isSelected = sel && selection.edgeId === edge.id;
                      const isPartner = selectedPartner?.piece.id === p.id && selectedPartner.edge.id === edge.id;
                      const pts = edgePoints(p, edge);
                      const strong = hovered || partnerHover || first || isSelected || isPartner;
                      const stroke = first || isSelected ? '#2563eb' : hovered || partnerHover || isPartner ? '#0f766e' : seam?.rel.warning ? '#dc2626' : '#16a34a';
                      return (
                        <g key={edge.id}>
                          {(seam || strong) && (
                            <path d={path(pts, false)} fill="none" stroke={stroke} strokeWidth={sw * (strong ? 4 : 2.5)} strokeLinecap="round" />
                          )}
                          <path
                            d={path(pts, false)}
                            fill="none"
                            stroke="transparent"
                            strokeWidth={12 / zoom}
                            pointerEvents={tool === 'sew' || tool === 'points' || tool === 'walk' ? 'stroke' : 'none'}
                            className={tool === 'sew' || tool === 'walk' ? 'cursor-pointer' : 'cursor-copy'}
                            onPointerEnter={() => setHoverEdge({ pieceId: p.id, edgeId: edge.id })}
                            onPointerLeave={() => setHoverEdge(null)}
                            onPointerDown={(e) => e.stopPropagation()}
                            onClick={(e) => onEdgeClick(e, { pieceId: p.id, edgeId: edge.id })}
                            onDoubleClick={(e) => onEdgeDouble(e, p)}
                          >
                            <title>{`${edge.name} · ${cm(edge.arcLength)} cm${seam ? ` · seam ${seam.n}` : ''}`}</title>
                          </path>
                          {seam && (
                            <text
                              x={pts[Math.floor(pts.length / 2)].x}
                              y={pts[Math.floor(pts.length / 2)].y}
                              fontSize={11 / zoom}
                              fill={seam.rel.warning ? '#dc2626' : '#15803d'}
                              textAnchor="middle"
                              dy={-4 / zoom}
                              pointerEvents="none"
                            >
                              {seam.n}
                            </text>
                          )}
                        </g>
                      );
                    })}
                    {(Math.max(...p.seamLine.map((q) => q.x)) - Math.min(...p.seamLine.map((q) => q.x))) * zoom > p.name.length * 7.5 && (
                    <text
                      x={(Math.min(...p.seamLine.map((q) => q.x)) + Math.max(...p.seamLine.map((q) => q.x))) / 2}
                      y={(Math.min(...p.seamLine.map((q) => q.y)) + Math.max(...p.seamLine.map((q) => q.y))) / 2}
                      fontSize={13 / zoom}
                      textAnchor="middle"
                      fill="#1e293b"
                      pointerEvents="none"
                      fontWeight={600}
                    >
                      {p.name}
                    </text>
                    )}
                    <NotchTicks piece={p} zoom={zoom} />
                    {tool === 'points' && sel &&
                      p.seamLine.map((q, i) => {
                        const corner = p.boundary.some((e) => {
                          const ix = edgeIndices(p, e);
                          return ix[0] === i || ix[ix.length - 1] === i;
                        });
                        return (
                          <circle
                            key={i}
                            cx={q.x}
                            cy={q.y}
                            r={(corner ? 5 : 3.5) / zoom}
                            fill={selectedPoint === i ? '#2563eb' : corner ? '#fff' : color}
                            stroke={corner ? '#0f172a' : '#fff'}
                            strokeWidth={1 / zoom}
                            className="cursor-grab"
                            onPointerDown={(e) => onPointDown(e, p.id, i)}
                          />
                        );
                      })}
                  </g>
                );
              })}
              {walk && <WalkMarkers walk={walk} zoom={zoom} />}
              <CommentPins comments={comments} pieces={pattern.pieces} zoom={zoom} selectedId={selectedComment} onSelect={(id) => { setSelectedComment(id); setInspectorOpen(true); }} />
              {snapAt && (
                <circle cx={snapAt.x} cy={snapAt.y} r={7 / zoom} fill="none" stroke="#ea580c" strokeWidth={2 / zoom} pointerEvents="none" />
              )}
              {tool === 'pen' && penPoints.length > 0 && (
                <g pointerEvents="none">
                  <path d={path(cursor ? [...penPoints, cursor] : penPoints, false)} fill="none" stroke="#2563eb" strokeWidth={sw * 1.5} />
                  {penPoints.map((q, i) => (
                    <circle key={i} cx={q.x} cy={q.y} r={(i === 0 ? 6 : 4) / zoom} fill={i === 0 ? '#2563eb' : '#fff'} stroke="#2563eb" strokeWidth={1.2 / zoom} />
                  ))}
                </g>
              )}
            </g>
          </svg>
          {!pattern.pieces.length && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="rounded-xl border border-dashed border-line bg-card/90 px-6 py-5 text-center text-sm text-ink-2">
                <p className="font-medium text-ink">Blank pattern</p>
                <p className="mt-1">Draw a piece with the Pen (P), or use Add piece to start from a block.</p>
              </div>
            </div>
          )}
        </div>

        {/* ── inspector ── */}
        {inspectorOpen && (
          <aside className="flex w-64 shrink-0 flex-col gap-3 overflow-y-auto border-l border-line bg-card p-3 text-xs" aria-label="Inspector">
            {walk && walkRel && walkSt && (
              <WalkPanel
                walk={walk}
                rel={walkRel}
                onWalk={(sMm) => setWalkSt({ ...walkSt, s: sMm })}
                onFlip={() => setWalkSt({ ...walkSt, flip: !walkSt.flip })}
                onAddNotch={() => commit({ ...pattern, pieces: addNotchPair(pattern.pieces, walkRel, walkSt.s, walkSt.flip) }, projectPattern, 'Add notch pair')}
                onRemoveNotch={() => commit({ ...pattern, pieces: removeNotchPair(pattern.pieces, walkRel, walkSt.s, walkSt.flip) }, projectPattern, 'Remove notch pair')}
                onTransfer={(from) => commit({ ...pattern, pieces: transferNotches(pattern.pieces, walkRel, from, walkSt.flip) }, projectPattern, 'Transfer notches')}
                onClose={() => setWalkSt(null)}
              />
            )}
            {comment && (
              <CommentCard
                key={comment.id}
                comment={comment}
                index={commentIdx}
                onChange={(next) => saveComments(comments.map((c) => (c.id === next.id ? next : c)))}
                onDelete={() => { saveComments(comments.filter((c) => c.id !== comment.id)); setSelectedComment(null); }}
                onClose={() => setSelectedComment(null)}
              />
            )}
            {piece ? (
              <>
                <label className="block space-y-1">
                  <span className="font-medium text-ink-2">Piece name</span>
                  <input
                    className="w-full rounded-md border border-line bg-surface px-2 py-1 text-ink"
                    value={piece.name}
                    onChange={(e) => setDraft({ ...pattern, pieces: pattern.pieces.map((p) => (p.id === piece.id ? { ...p, name: e.target.value } : p)) })}
                    onBlur={() => draft && commit(draft, projectPattern, 'Rename piece')}
                  />
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <MeasureField
                    label="Position X"
                    valueMm={piece.position2D.x}
                    vars={vars}
                    onCommit={(mm) => commit({ ...pattern, pieces: pattern.pieces.map((p) => (p.id === piece.id ? { ...p, position2D: { x: mm, y: p.position2D.y } } : p)) }, projectPattern, 'Move piece')}
                  />
                  <MeasureField
                    label="Position Y"
                    valueMm={piece.position2D.y}
                    vars={vars}
                    onCommit={(mm) => commit({ ...pattern, pieces: pattern.pieces.map((p) => (p.id === piece.id ? { ...p, position2D: { x: p.position2D.x, y: mm } } : p)) }, projectPattern, 'Move piece')}
                  />
                </div>
                {tool === 'points' && selectedPoint !== null && piece.seamLine[selectedPoint] && (
                  <div className="grid grid-cols-2 gap-2">
                    <MeasureField label="Point X" valueMm={piece.seamLine[selectedPoint].x} vars={vars} onCommit={(mm) => replacePiece(setVertexPosition(piece, selectedPoint, mm, piece.seamLine[selectedPoint].y), 'Set point')} />
                    <MeasureField label="Point Y" valueMm={piece.seamLine[selectedPoint].y} vars={vars} onCommit={(mm) => replacePiece(setVertexPosition(piece, selectedPoint, piece.seamLine[selectedPoint].x, mm), 'Set point')} />
                  </div>
                )}
                <div className="space-y-1">
                  {piece.linkGroup ? (
                    <div className="flex items-center justify-between gap-2 rounded-md bg-surface px-2 py-1">
                      <span className="flex min-w-0 items-center gap-1 text-ink-2">
                        <Link2 className="size-3 shrink-0" aria-hidden />
                        <span className="truncate">
                          Linked with {pattern.pieces.filter((p) => p.linkGroup === piece.linkGroup && p.id !== piece.id).map((p) => p.name).join(', ') || '—'}
                        </span>
                      </span>
                      <button
                        type="button"
                        className="shrink-0 text-muted hover:text-ink"
                        title="Unlink: edits no longer copy across"
                        onClick={() => commit({ ...pattern, pieces: pattern.pieces.map((p) => (p.id === piece.id ? { ...p, linkGroup: undefined, linkMirror: undefined } : p)) }, projectPattern, 'Unlink piece')}
                      >
                        <Unlink2 className="size-3.5" aria-hidden />
                        <span className="sr-only">Unlink</span>
                      </button>
                    </div>
                  ) : (
                    <Button
                      size="xs"
                      variant="secondary"
                      title="Add a mirrored copy that stays in step with this piece (left/right)"
                      onClick={() => {
                        const { original, twin } = linkedMirrorCopy(piece);
                        const w = Math.max(...piece.seamLine.map((q) => q.x)) - Math.min(...piece.seamLine.map((q) => q.x));
                        const placed = { ...twin, position2D: { x: piece.position2D.x + w + 60, y: piece.position2D.y } };
                        commit({ ...pattern, pieces: [...pattern.pieces.map((p) => (p.id === piece.id ? original : p)), placed] }, projectPattern, 'Linked mirrored copy');
                        selectionStore.set({ pieceId: placed.id });
                      }}
                    >
                      <Link2 aria-hidden /> Linked mirrored copy
                    </Button>
                  )}
                </div>
                {selectedEdge && (
                  <div className="space-y-1 rounded-lg border border-line bg-surface p-2">
                    <p className="font-medium text-ink">{selectedEdge.name}</p>
                    <MeasureField
                      label="Edge length"
                      valueMm={selectedEdge.arcLength}
                      vars={vars}
                      onCommit={(mm) => replacePiece(setEdgeLength(piece, selectedEdge.id, mm), 'Set edge length')}
                    />
                    {selectedPartner ? (
                      <p className={selectedPartner.seam.rel.warning ? 'text-danger' : 'text-success'}>
                        Sewn to {selectedPartner.piece.name} · {selectedPartner.edge.name} ({cm(selectedPartner.edge.arcLength)} cm, Δ{' '}
                        {cm(selectedEdge.arcLength - selectedPartner.edge.arcLength)} cm)
                      </p>
                    ) : (
                      <p className="text-muted">Not sewn — use Sew (S)</p>
                    )}
                    <DartForm
                      key={selectedEdge.id}
                      edge={selectedEdge}
                      sewn={!!selectedPartner || pattern.rels.some((r) => (r.edgeA.pieceId === piece.id && r.edgeA.edgeId === selectedEdge.id) || (r.edgeB.pieceId === piece.id && r.edgeB.edgeId === selectedEdge.id))}
                      vars={vars}
                      onAdd={(at, width, length) => {
                        const res = addDart(piece, selectedEdge.id, at, width, length);
                        if (!res) {
                          setMessage('That dart doesn’t fit — keep it inside the edge and shorter than the piece');
                          return;
                        }
                        commit({ pieces: pattern.pieces.map((p) => (p.id === piece.id ? res.piece : p)), rels: [...pattern.rels, res.seam] }, projectPattern, 'Add dart', piece.id);
                        selectionStore.set({ pieceId: piece.id, edgeId: null });
                        setMessage('Dart cut — its legs are sewn together, so the drape closes it');
                      }}
                    />
                  </div>
                )}
                {tool === 'points' && selectedPoint !== null && (
                  <Button size="xs" variant="secondary" onClick={() => replacePiece(makeCorner(piece, selectedPoint), 'Make corner')}>
                    <CornerDownRight aria-hidden /> Make corner (split edge)
                  </Button>
                )}
                <p className="font-medium text-ink-2">Edges</p>
                <ul className="space-y-1">
                  {piece.boundary.map((edge) => {
                    const partner = partnerOf({ pieceId: piece.id, edgeId: edge.id });
                    return (
                      <li key={edge.id}>
                        <button
                          type="button"
                          onClick={() => selectionStore.set({ pieceId: piece.id, edgeId: edge.id })}
                          className={cn('w-full rounded-md px-2 py-1 text-left', selection.edgeId === edge.id ? 'bg-brand/10' : 'bg-surface hover:bg-line/50')}
                        >
                          <span className="flex justify-between gap-2">
                            <span className="truncate text-ink">{edge.name}</span>
                            <span className="font-mono text-ink-2">{cm(edge.arcLength)} cm</span>
                          </span>
                          {partner && (
                            <span className={cn('mt-0.5 block', partner.seam.rel.warning ? 'text-danger' : 'text-success')}>
                              ↔ {partner.piece.name} · {partner.edge.name}
                            </span>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </>
            ) : (
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <p className="font-semibold text-ink">Pattern</p>
                  <p className="text-ink-2">
                    {custom ? 'Custom pattern — measurement changes keep your edits.' : 'Drafted from the measurements. Any edit makes it a custom pattern.'}
                  </p>
                  <dl className="grid grid-cols-2 gap-x-2 gap-y-1 rounded-lg bg-surface p-2">
                    <dt className="text-muted">Pieces</dt>
                    <dd className="text-right text-ink">{pattern.pieces.length}</dd>
                    <dt className="text-muted">Seams</dt>
                    <dd className="text-right text-ink">{pattern.rels.length}</dd>
                    <dt className="text-muted">Issues</dt>
                    <dd className={cn('text-right', errorCount ? 'text-danger' : issues.length ? 'text-warning' : 'text-success')}>{issues.length}</dd>
                  </dl>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <Button size="xs" onClick={() => setGalleryOpen(true)}>
                    Start from…
                  </Button>
                  <Button size="xs" variant="secondary" disabled={!pattern.pieces.length} onClick={() => setSavingBlock((v) => !v)}>
                    Save as block
                  </Button>
                  {custom && (
                    <Button size="xs" variant="secondary" onClick={() => { commitStyle(project.draftOptions ?? {}, 'Reset to drafted'); refitSoon(); }}>
                      <RotateCcw aria-hidden /> Reset to drafted
                    </Button>
                  )}
                </div>
                <DxfButtons
                  project={project}
                  onImport={(pieces, note) => {
                    setMessage(note);
                    if (!pieces.length) return;
                    selectionStore.clear();
                    commit({ pieces, rels: [] }, projectPattern, 'Import DXF');
                    refitSoon();
                  }}
                />
                {savingBlock && (
                  <SaveBlockForm
                    pattern={pattern}
                    onDone={(m) => {
                      setSavingBlock(false);
                      if (m) setMessage(m);
                    }}
                  />
                )}
                <div className="border-t border-line pt-3">
                  <StyleControls
                    profile={project.bodyProfile}
                    options={project.draftOptions ?? {}}
                    custom={custom}
                    pattern={pattern}
                    onStyleDrag={styleDrag}
                    onStyleDragEnd={styleDragEnd}
                    onStyleChange={commitStyle}
                    onCustomChange={(next, label) => commit(next, projectPattern, label)}
                    onMessage={setMessage}
                  />
                </div>
                <div className="border-t border-line pt-3">
                  <GradingSection
                    project={project}
                    custom={custom}
                    showNest={showNest}
                    onToggleNest={() => setShowNest((v) => !v)}
                    onGrade={(size) => {
                      history.current.past.push({ ...snapshot(), label: `Grade to ${size}` });
                      history.current.future = [];
                      garmentStore.gradeToSize(size);
                      bump();
                      setMessage(`Re-drafted at size ${size}`);
                    }}
                  />
                </div>
                <div className="space-y-1 border-t border-line pt-3">
                  <p className="font-semibold text-ink">Notes ({comments.filter((c) => !c.resolved).length} open)</p>
                  {comments.length ? (
                    <ul className="space-y-0.5">
                      {comments.map((c, i) => (
                        <li key={c.id}>
                          <button
                            type="button"
                            onClick={() => setSelectedComment(c.id)}
                            className={cn('w-full truncate rounded-md px-2 py-1 text-left hover:bg-line/50', c.resolved ? 'text-muted line-through' : 'text-ink')}
                          >
                            {i + 1}. {c.text || '(empty)'}
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-ink-2">Pin review notes on the pattern with the Note tool (C).</p>
                  )}
                </div>
                <div className="space-y-1 border-t border-line pt-3 text-ink-2">
                  <p className="font-medium text-ink">Shortcuts</p>
                  <p>
                    <kbd className="font-mono">V</kbd> Select · <kbd className="font-mono">Z</kbd> Points · <kbd className="font-mono">P</kbd> Pen ·{' '}
                    <kbd className="font-mono">S</kbd> Sew
                  </p>
                  <p>
                    <kbd className="font-mono">Ctrl+Z</kbd> undo · <kbd className="font-mono">Ctrl+Y</kbd> redo · <kbd className="font-mono">Esc</kbd> cancel
                  </p>
                  <p>
                    <kbd className="font-mono">{paletteShortcut()}</kbd> find any command · <kbd className="font-mono">?</kbd> all shortcuts
                  </p>
                  <p>Arrows nudge 1 mm · Shift+arrows 10 mm · Alt while dragging places without snapping</p>
                  <p>Pen: type a length (e.g. 25 or 25cm@90) and press Enter</p>
                  <p>Fields accept formulas: 42cm - 3mm, chest/4 + 1.5</p>
                  <p>
                    <kbd className="font-mono">W</kbd> Walk a seam · <kbd className="font-mono">C</kbd> pin a note · <kbd className="font-mono">Tab</kbd> moves between pieces
                  </p>
                  <p>Wheel to zoom · drag empty table to pan</p>
                </div>
              </div>
            )}
          </aside>
        )}
      </div>

      {galleryOpen && (
        <StarterGallery
          profile={project.bodyProfile}
          onClose={() => setGalleryOpen(false)}
          onStarter={(st) => {
            setGalleryOpen(false);
            selectionStore.clear();
            commitStyle(st.options, `Start from ${st.name}`);
            setMessage(`Started from “${st.name}” — adjust it with the Style sliders`);
            refitSoon();
          }}
          onBlock={(b) => {
            setGalleryOpen(false);
            selectionStore.clear();
            commit({ pieces: b.pieces, rels: b.rels }, projectPattern, `Load block ${b.name}`);
            refitSoon();
          }}
          onBlank={() => {
            setGalleryOpen(false);
            selectionStore.clear();
            commit({ pieces: [], rels: [] }, projectPattern, 'Blank pattern');
          }}
        />
      )}

      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {announce}
      </p>

      {/* ── status strip ── */}
      <div className="flex min-h-8 flex-wrap items-center gap-x-4 gap-y-0.5 border-t border-line bg-card px-3 py-1 text-[11px] text-ink-2" role="status" aria-live="polite">
        <span className="min-w-0 flex-1 truncate">
          <span className="font-medium text-ink">{activeTool.label}:</span> {message ?? activeTool.hint}
        </span>
        {tool === 'pen' && penPoints.length > 0 && (
          <label className="flex items-center gap-1">
            <span>Next segment</span>
            <input
              ref={penInputRef}
              value={penText ?? ''}
              onChange={(e) => setPenText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') { e.preventDefault(); placeTypedPoint(); }
                if (e.key === 'Escape') { setPenText(null); (e.target as HTMLInputElement).blur(); }
              }}
              placeholder="25 or 25cm@90"
              className="w-28 rounded border border-line bg-surface px-1.5 py-0.5 font-mono text-ink outline-none focus:border-brand"
              aria-label="Next segment length (cm), optional @angle in degrees"
            />
          </label>
        )}
        <span className="font-mono">{cursor ? `x ${cm(cursor.x)} · y ${cm(cursor.y)} cm` : '—'}</span>
        {selectedEdge && (
          <span className="font-mono">
            edge {cm(selectedEdge.arcLength)} cm
            {selectedPartner && (
              <span className={selectedPartner.seam.rel.warning ? 'text-danger' : 'text-success'}>
                {' '}· Δ {cm(selectedEdge.arcLength - selectedPartner.edge.arcLength)} cm
              </span>
            )}
          </span>
        )}
        <span className={cn(sim.stale ? 'text-warning' : 'text-ink-2')}>
          3D {sim.live ? 'live' : 'paused'}
          {sim.status.state === 'running'
            ? ` · draping ${Math.round(sim.status.progress * 100)}%`
            : sim.status.state === 'failed'
              ? ' · not draped'
              : sim.stale
                ? ' · out of date'
                : ''}
        </span>
        <button
          type="button"
          onClick={nextIssue}
          disabled={!issues.length}
          title={issues.length ? 'Go to the next issue' : 'No issues'}
          className={cn(
            'flex items-center gap-1 rounded px-1.5 py-0.5',
            errorCount ? 'text-danger hover:bg-danger-soft' : issues.length ? 'text-warning hover:bg-surface' : 'text-success'
          )}
        >
          <AlertTriangle className="size-3" aria-hidden />
          {issues.length ? `${issues.length} issue${issues.length === 1 ? '' : 's'}` : 'No issues'}
        </button>
      </div>
    </div>
  );
}
