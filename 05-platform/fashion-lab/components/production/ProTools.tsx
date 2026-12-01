'use client';

/**
 * Production tools for the 2D studio: seam walking with notches, darts, comment pins,
 * grading (size nest + rule table) and DXF-AAMA import/export.
 * Canvas overlays render inside the studio's world <g>; panels render in its inspector.
 */

import { useMemo, useRef, useState } from 'react';
import { ArrowLeftRight, Check, Download, MessageSquare, Trash2, Upload, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { GarmentProject, PatternComment, PatternEdge, PatternPiece, SewingRelationship } from '@/lib/production/types';
import type { TShirtDraftOptions } from '@/lib/production/drafting/tshirt';
import { pointAlong, type WalkState } from '@/lib/production/patternTools';
import { SIZE_NEST_COLORS, SIZE_PROFILES, STANDARD_SIZES, gradePatternNest, type GarmentSize } from '@/lib/production/grading';
import { downloadDxfAamaFile } from '@/lib/production/exportDxfAama';
import { importDxfAama } from '@/lib/production/importDxf';
import { MeasureField } from './MeasureField';

const cm = (mm: number) => (mm / 10).toFixed(1);
const path = (pts: { x: number; y: number }[]) => `M${pts.map((p) => `${p.x},${p.y}`).join('L')}Z`;

// ───────────── canvas overlays ─────────────

/** Notch ticks across the seam line (piece-local; render inside the piece's <g>). */
export function NotchTicks({ piece, zoom }: { piece: PatternPiece; zoom: number }) {
  const half = Math.max(5, 6 / zoom);
  return (
    <g pointerEvents="none">
      {piece.boundary.flatMap((e) =>
        (e.notches ?? []).map((f, k) => {
          const { p, t } = pointAlong(piece, e, f * e.arcLength);
          const n = { x: -t.y, y: t.x };
          return (
            <line
              key={`${e.id}-${k}`}
              x1={p.x - n.x * half}
              y1={p.y - n.y * half}
              x2={p.x + n.x * half}
              y2={p.y + n.y * half}
              stroke="#0f172a"
              strokeWidth={1.6 / zoom}
            />
          );
        })
      )}
    </g>
  );
}

/** The two walked positions on a seam, joined by a dashed line (world coordinates). */
export function WalkMarkers({ walk, zoom }: { walk: WalkState; zoom: number }) {
  const A = { x: walk.a.piece.position2D.x + walk.a.p.x, y: walk.a.piece.position2D.y + walk.a.p.y };
  const B = { x: walk.b.piece.position2D.x + walk.b.p.x, y: walk.b.piece.position2D.y + walk.b.p.y };
  return (
    <g pointerEvents="none">
      <line x1={A.x} y1={A.y} x2={B.x} y2={B.y} stroke="#ea580c" strokeWidth={1.2 / zoom} strokeDasharray={`${5 / zoom} ${4 / zoom}`} />
      {[A, B].map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r={6 / zoom} fill="#ea580c" stroke="#fff" strokeWidth={1.5 / zoom} />
      ))}
    </g>
  );
}

/** Other sizes' outlines over each drafted piece (world coordinates). */
export function NestOverlay({ pieces, nest, zoom }: { pieces: PatternPiece[]; nest: Record<GarmentSize, PatternPiece[]>; zoom: number }) {
  return (
    <g pointerEvents="none">
      {STANDARD_SIZES.map((size) =>
        nest[size]?.map((np) => {
          const cur = pieces.find((p) => p.id === np.id);
          if (!cur) return null;
          return (
            <path
              key={`${size}-${np.id}`}
              d={path(np.seamLine)}
              transform={`translate(${cur.position2D.x} ${cur.position2D.y})`}
              fill="none"
              stroke={SIZE_NEST_COLORS[size]}
              strokeWidth={1.1 / zoom}
              opacity={0.85}
            />
          );
        })
      )}
    </g>
  );
}

export function commentPosition(c: PatternComment, pieces: PatternPiece[]) {
  const p = c.pieceId ? pieces.find((x) => x.id === c.pieceId) : undefined;
  return p ? { x: p.position2D.x + c.x, y: p.position2D.y + c.y } : { x: c.x, y: c.y };
}

/** Numbered comment pins (world coordinates). */
export function CommentPins({
  comments,
  pieces,
  zoom,
  selectedId,
  onSelect,
}: {
  comments: PatternComment[];
  pieces: PatternPiece[];
  zoom: number;
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const r = 9 / zoom;
  return (
    <g>
      {comments.map((c, i) => {
        const p = commentPosition(c, pieces);
        const sel = c.id === selectedId;
        return (
          <g
            key={c.id}
            transform={`translate(${p.x} ${p.y})`}
            className="cursor-pointer"
            role="button"
            tabIndex={0}
            aria-label={`Comment ${i + 1}${c.resolved ? ' (resolved)' : ''}: ${c.text || 'empty'}`}
            onPointerDown={(e) => {
              e.stopPropagation();
              onSelect(c.id);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                e.stopPropagation();
                onSelect(c.id);
              }
            }}
          >
            <path
              d={`M0,0 L${-r * 0.7},${-r * 1.2} A${r},${r} 0 1 1 ${r * 0.7},${-r * 1.2} Z`}
              fill={c.resolved ? '#94a3b8' : sel ? '#2563eb' : '#f59e0b'}
              stroke="#fff"
              strokeWidth={1.5 / zoom}
            />
            <text y={-r * 1.75} fontSize={10 / zoom} textAnchor="middle" fill="#fff" fontWeight={700} dominantBaseline="middle" pointerEvents="none">
              {i + 1}
            </text>
            <title>{c.text || 'Comment'}</title>
          </g>
        );
      })}
    </g>
  );
}

// ───────────── inspector panels ─────────────

export function WalkPanel({
  walk,
  rel,
  onWalk,
  onFlip,
  onAddNotch,
  onRemoveNotch,
  onTransfer,
  onClose,
}: {
  walk: WalkState;
  rel: SewingRelationship;
  onWalk: (sMm: number) => void;
  onFlip: () => void;
  onAddNotch: () => void;
  onRemoveNotch: () => void;
  onTransfer: (from: 'a' | 'b') => void;
  onClose: () => void;
}) {
  const la = walk.a.edge.arcLength;
  const lb = walk.b.edge.arcLength;
  const max = Math.max(la, lb);
  const over = walk.a.s >= la - 0.5 && lb > la ? lb - la : walk.a.s >= lb - 0.5 && la > lb ? la - lb : 0;
  return (
    <div className="space-y-2 rounded-lg border border-orange-300 bg-orange-50/60 p-2 dark:bg-orange-950/20">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-semibold text-ink">Walk: {rel.name}</p>
          <p className="text-ink-2">
            {walk.a.piece.name} · {walk.a.edge.name} ↔ {walk.b.piece.name} · {walk.b.edge.name}
          </p>
        </div>
        <button type="button" className="text-muted hover:text-ink" onClick={onClose} title="Stop walking (Esc)">
          <X className="size-3.5" aria-hidden />
          <span className="sr-only">Stop walking</span>
        </button>
      </div>
      <label className="block space-y-0.5">
        <span className="flex justify-between text-ink-2">
          <span>Walked</span>
          <span className="font-mono text-ink">{cm(walk.a.s)} cm</span>
        </span>
        <input
          type="range"
          min={0}
          max={max}
          step={1}
          value={walk.a.s}
          onChange={(e) => onWalk(Number(e.target.value))}
          className="w-full accent-orange-600"
          aria-label="Walk position along the seam (arrow keys step 1 mm)"
        />
      </label>
      <dl className="grid grid-cols-2 gap-x-2 font-mono text-[11px]">
        <dt className="truncate text-muted">{walk.a.edge.name}</dt>
        <dd className="text-right text-ink">
          {cm(walk.a.s)} / {cm(la)}
        </dd>
        <dt className="truncate text-muted">{walk.b.edge.name}</dt>
        <dd className="text-right text-ink">
          {cm(Math.min(walk.a.s, lb))} / {cm(lb)}
        </dd>
      </dl>
      <p className={cn(Math.abs(walk.diffMm) > (rel.toleranceMm ?? 6) ? 'text-danger' : 'text-success')}>
        {Math.abs(walk.diffMm) < 0.5
          ? 'Both sides are the same length'
          : `${walk.diffMm > 0 ? walk.b.edge.name : walk.a.edge.name} is ${cm(Math.abs(walk.diffMm))} cm longer${over ? ` — ${cm(over)} cm left over at the end` : ''}`}
      </p>
      <div className="flex flex-wrap gap-1">
        <Button size="xs" onClick={onAddNotch}>
          Notch both here
        </Button>
        <Button size="xs" variant="secondary" onClick={onRemoveNotch}>
          Remove notch
        </Button>
        <Button size="xs" variant="secondary" onClick={onFlip} title="Walk the second edge the other way">
          <ArrowLeftRight aria-hidden /> Flip
        </Button>
      </div>
      <div className="flex flex-wrap gap-1">
        <Button size="xs" variant="secondary" onClick={() => onTransfer('a')} disabled={!walk.a.edge.notches?.length}>
          Copy notches → {walk.b.piece.name}
        </Button>
        <Button size="xs" variant="secondary" onClick={() => onTransfer('b')} disabled={!walk.b.edge.notches?.length}>
          Copy notches → {walk.a.piece.name}
        </Button>
      </div>
    </div>
  );
}

export function DartForm({
  edge,
  sewn,
  vars,
  onAdd,
}: {
  edge: PatternEdge;
  sewn: boolean;
  vars: Record<string, number>;
  onAdd: (atMm: number, widthMm: number, lengthMm: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState<number | null>(null);
  const [width, setWidth] = useState(25);
  const [length, setLength] = useState(90);
  if (sewn)
    return <p className="text-muted">Darts go on edges that aren’t sewn (hem, waist). Unpick this seam to add one here.</p>;
  if (!open)
    return (
      <Button size="xs" variant="secondary" onClick={() => setOpen(true)}>
        Add dart…
      </Button>
    );
  const pos = at ?? edge.arcLength / 2;
  return (
    <div className="space-y-1.5 rounded-md bg-card p-2">
      <p className="font-medium text-ink">New dart</p>
      <MeasureField label="Centre, from edge start" valueMm={pos} vars={vars} onCommit={setAt} />
      <div className="grid grid-cols-2 gap-2">
        <MeasureField label="Width" valueMm={width} vars={vars} onCommit={setWidth} />
        <MeasureField label="Length" valueMm={length} vars={vars} onCommit={setLength} />
      </div>
      <div className="flex gap-1">
        <Button
          size="xs"
          onClick={() => {
            onAdd(pos, width, length);
            setOpen(false);
            setAt(null);
          }}
        >
          Cut dart
        </Button>
        <Button size="xs" variant="ghost" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
      <p className="text-muted">The dart legs are sewn together automatically, so the drape closes it.</p>
    </div>
  );
}

export function CommentCard({
  comment,
  index,
  onChange,
  onDelete,
  onClose,
}: {
  comment: PatternComment;
  index: number;
  onChange: (next: PatternComment) => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  const [text, setText] = useState(comment.text);
  const save = () => text !== comment.text && onChange({ ...comment, text });
  return (
    <div className="space-y-1.5 rounded-lg border border-amber-300 bg-amber-50/60 p-2 dark:bg-amber-950/20">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-1 font-semibold text-ink">
          <MessageSquare className="size-3.5" aria-hidden /> Comment {index + 1}
          {comment.resolved && <span className="font-normal text-muted">· resolved</span>}
        </p>
        <button type="button" className="text-muted hover:text-ink" onClick={onClose} title="Close (Esc)">
          <X className="size-3.5" aria-hidden />
          <span className="sr-only">Close comment</span>
        </button>
      </div>
      <textarea
        autoFocus={!comment.text}
        className="min-h-16 w-full rounded-md border border-line bg-surface px-2 py-1 text-ink outline-none focus:border-brand"
        placeholder="What should change here?"
        aria-label={`Comment ${index + 1} text`}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={save}
      />
      <p className="text-muted">{new Date(comment.createdAt).toLocaleString()}</p>
      <div className="flex gap-1">
        <Button
          size="xs"
          variant="secondary"
          onClick={() => {
            onChange({ ...comment, text, resolved: !comment.resolved });
          }}
        >
          <Check aria-hidden /> {comment.resolved ? 'Reopen' : 'Resolve'}
        </Button>
        <Button size="xs" variant="ghost" onClick={onDelete}>
          <Trash2 aria-hidden /> Delete
        </Button>
      </div>
    </div>
  );
}

/** The size the body profile matches (by chest), if it is a standard size. */
export function currentSize(profile: GarmentProject['bodyProfile']): GarmentSize | null {
  return STANDARD_SIZES.find((s) => Math.abs(SIZE_PROFILES[s].chestGirth - profile.chestGirth) < 0.5) ?? null;
}

export function GradingSection({
  project,
  custom,
  showNest,
  onToggleNest,
  onGrade,
}: {
  project: GarmentProject;
  custom: boolean;
  showNest: boolean;
  onToggleNest: () => void;
  onGrade: (size: GarmentSize) => void;
}) {
  const size = currentSize(project.bodyProfile);
  const rows: { label: string; key: 'chestGirth' | 'waistGirth' | 'shoulderWidth' | 'backLength' | 'sleeveLength' | 'neckGirth' }[] = [
    { label: 'Chest', key: 'chestGirth' },
    { label: 'Waist', key: 'waistGirth' },
    { label: 'Shoulder', key: 'shoulderWidth' },
    { label: 'Back length', key: 'backLength' },
    { label: 'Neck', key: 'neckGirth' },
  ];
  const base = size ?? 'M';
  return (
    <div className="space-y-1.5">
      <p className="font-semibold text-ink">Grading</p>
      <p className="text-ink-2">
        {size ? `Drafted at size ${size}.` : 'Custom measurements (not a standard size).'} Grade rules: body measurement change from {base}, cm.
      </p>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-[11px]">
          <thead>
            <tr>
              <th className="py-0.5 text-left font-medium text-muted" scope="col">
                Rule
              </th>
              {STANDARD_SIZES.map((s) => (
                <th key={s} scope="col" className={cn('px-0.5 py-0.5 text-right font-medium', s === size ? 'text-brand' : 'text-muted')}>
                  <span className="mr-0.5 inline-block size-1.5 rounded-full align-middle" style={{ background: SIZE_NEST_COLORS[s] }} aria-hidden />
                  {s}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="font-mono">
            {rows.map((r) => (
              <tr key={r.key} className="border-t border-line">
                <th scope="row" className="py-0.5 text-left font-sans font-normal text-ink-2">
                  {r.label}
                </th>
                {STANDARD_SIZES.map((s) => {
                  const d = SIZE_PROFILES[s][r.key] - SIZE_PROFILES[base][r.key];
                  return (
                    <td key={s} className={cn('px-0.5 py-0.5 text-right', s === base ? 'text-ink' : 'text-ink-2')}>
                      {s === base ? '0' : `${d > 0 ? '+' : ''}${d.toFixed(1)}`}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap gap-1" role="group" aria-label="Grade to size">
        {STANDARD_SIZES.map((s) => (
          <button
            key={s}
            type="button"
            disabled={custom}
            aria-pressed={s === size}
            title={custom ? 'Grading re-drafts the pattern — reset to drafted first' : `Re-draft at size ${s}`}
            onClick={() => onGrade(s)}
            className={cn(
              'rounded-full border px-2 py-0.5 disabled:cursor-not-allowed disabled:opacity-50',
              s === size ? 'border-brand bg-brand/10 text-ink' : 'border-line text-ink-2 hover:border-ink-2'
            )}
          >
            {s}
          </button>
        ))}
      </div>
      <label className={cn('flex items-center gap-1.5 text-ink-2', custom && 'opacity-50')}>
        <input type="checkbox" checked={showNest && !custom} disabled={custom} onChange={onToggleNest} />
        Show size nest on the table
      </label>
    </div>
  );
}

export function useSizeNest(show: boolean, options: TShirtDraftOptions | undefined) {
  return useMemo(() => (show ? gradePatternNest(STANDARD_SIZES, options) : null), [show, options]);
}

export function DxfButtons({ project, onImport }: { project: GarmentProject; onImport: (pieces: PatternPiece[], note: string) => void }) {
  const fileRef = useRef<HTMLInputElement>(null);
  return (
    <div className="flex flex-wrap gap-1.5">
      <Button
        size="xs"
        variant="secondary"
        disabled={!project.patternPieces.length}
        title="Download the pattern as DXF-AAMA (ASTM D6673) for AccuMark, Modaris, Optitex, CLO and cutters"
        onClick={() => downloadDxfAamaFile(project, currentSize(project.bodyProfile) ?? 'custom')}
      >
        <Download aria-hidden /> Export DXF
      </Button>
      <Button size="xs" variant="secondary" title="Open a DXF-AAMA pattern (replaces the current pattern — you can undo)" onClick={() => fileRef.current?.click()}>
        <Upload aria-hidden /> Import DXF
      </Button>
      <input
        ref={fileRef}
        type="file"
        accept=".dxf,application/dxf,image/vnd.dxf"
        className="hidden"
        aria-label="DXF file to import"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (!file) return;
          const res = importDxfAama(await file.text());
          const note = res.pieces.length
            ? `Imported ${res.pieces.length} piece${res.pieces.length > 1 ? 's' : ''} from ${file.name} (${res.unit}) — sew them with S${res.warnings.length ? ` · ${res.warnings.join(' · ')}` : ''}`
            : res.warnings.join(' · ') || 'Nothing to import';
          onImport(res.pieces, note);
        }}
      />
    </div>
  );
}
