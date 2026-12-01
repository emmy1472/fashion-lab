'use client';

/**
 * Modify-first design controls for the 2D studio:
 * - StyleControls: style sliders + swappable components (sleeves, neckline), shown in the
 *   inspector when nothing is selected
 * - StarterGallery: start from a ready style, a saved block, or a blank pattern
 * - SaveBlockForm: keep the current pattern as a reusable block (this browser)
 */

import { useMemo, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import type { BodyMeasurementProfile, PatternPiece, SewingRelationship } from '@/lib/production/types';
import { draftTShirt, type TShirtDraftOptions } from '@/lib/production/drafting/tshirt';
import {
  NECKLINE_COMPONENTS,
  SLEEVE_COMPONENTS,
  STARTERS,
  currentSleeveId,
  deleteBlock,
  draftDefaults,
  loadBlocks,
  saveBlock,
  sleeveChange,
  styleSliders,
  type SavedBlock,
  type Starter,
} from '@/lib/production/drafting/styles';

type Pattern = { pieces: PatternPiece[]; rels: SewingRelationship[] };

// ───────────── thumbnail ─────────────

export function PatternThumb({ pieces, className }: { pieces: PatternPiece[]; className?: string }) {
  const box = useMemo(() => {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const p of pieces)
      for (const q of p.seamLine) {
        x0 = Math.min(x0, p.position2D.x + q.x);
        y0 = Math.min(y0, p.position2D.y + q.y);
        x1 = Math.max(x1, p.position2D.x + q.x);
        y1 = Math.max(y1, p.position2D.y + q.y);
      }
    return Number.isFinite(x0) ? { x0, y0, w: x1 - x0, h: y1 - y0 } : null;
  }, [pieces]);
  if (!box) return <div className={cn('rounded-md bg-surface', className)} />;
  const pad = Math.max(box.w, box.h) * 0.06;
  return (
    <svg
      viewBox={`${box.x0 - pad} ${box.y0 - pad} ${box.w + pad * 2} ${box.h + pad * 2}`}
      className={cn('rounded-md bg-surface', className)}
      aria-hidden
    >
      {pieces.map((p) => (
        <path
          key={p.id}
          d={`M${p.seamLine.map((q) => `${p.position2D.x + q.x},${p.position2D.y + q.y}`).join('L')}Z`}
          fill="rgb(37 99 235 / 0.12)"
          stroke="rgb(37 99 235)"
          strokeWidth={Math.max(box.w, box.h) / 160}
        />
      ))}
    </svg>
  );
}

// ───────────── sliders + components ─────────────

export function StyleControls({
  profile,
  options,
  custom,
  pattern,
  onStyleDrag,
  onStyleDragEnd,
  onStyleChange,
  onCustomChange,
  onMessage,
}: {
  profile: BodyMeasurementProfile;
  options: TShirtDraftOptions;
  custom: boolean;
  pattern: Pattern;
  /** live re-draft while a slider moves (one history entry per gesture) */
  onStyleDrag: (next: TShirtDraftOptions) => void;
  onStyleDragEnd: (label: string) => void;
  /** a one-step style change (component chips, re-draft) */
  onStyleChange: (next: TShirtDraftOptions, label: string) => void;
  /** an edit to a custom pattern that keeps the designer's other changes */
  onCustomChange: (next: Pattern, label: string) => void;
  onMessage: (m: string) => void;
}) {
  const defaults = draftDefaults(profile);
  const sliders = styleSliders(profile);
  const sleeveless = options.sleeves === false;
  const sleeveId = currentSleeveId(pattern.pieces, options);
  const neckId =
    NECKLINE_COMPONENTS.find(
      (c) =>
        (c.options.neckStyle ?? 'crew') === (options.neckStyle ?? 'crew') &&
        c.options.neckDropFrontMm === options.neckDropFrontMm &&
        c.options.neckWidthMm === options.neckWidthMm
    )?.id ?? null;

  const pickSleeve = (id: string) => {
    const ch = sleeveChange(id, custom, pattern.pieces, pattern.rels, profile, options);
    if (!ch) return;
    if (ch.kind === 'style') onStyleChange(ch.options, ch.label);
    else {
      onCustomChange({ pieces: ch.pieces, rels: ch.rels }, ch.label);
      if (ch.message) onMessage(ch.message);
    }
  };

  return (
    <div className="space-y-3">
      <div className="space-y-2">
        <p className="font-semibold text-ink">Style</p>
        {custom ? (
          <div className="space-y-1.5 rounded-lg bg-surface p-2 text-ink-2">
            <p>The pattern has hand edits. Sliders re-draft it from the measurements, replacing those edits (you can undo).</p>
            <Button size="xs" variant="secondary" onClick={() => onStyleChange(options, 'Re-draft for sliders')}>
              Re-draft to use sliders
            </Button>
          </div>
        ) : (
          sliders.map((s) => {
            const value = (options[s.key] as number | undefined) ?? defaults[s.key];
            const disabled = s.key === 'sleeveLengthMm' && sleeveless;
            return (
              <label key={s.key} className={cn('block space-y-0.5', disabled && 'opacity-50')}>
                <span className="flex justify-between gap-2 text-ink-2">
                  <span>{s.label}</span>
                  <span className="font-mono text-[10px] text-ink">{s.describe(value)}</span>
                </span>
                <input
                  type="range"
                  className="w-full accent-[var(--color-brand,#2563eb)]"
                  min={s.min}
                  max={s.max}
                  step={s.step}
                  value={value}
                  disabled={disabled}
                  onChange={(e) => onStyleDrag({ ...options, [s.key]: Number(e.target.value) })}
                  onPointerUp={() => onStyleDragEnd(s.label)}
                  onKeyUp={() => onStyleDragEnd(s.label)}
                  onBlur={() => onStyleDragEnd(s.label)}
                />
              </label>
            );
          })
        )}
      </div>

      <div className="space-y-1.5">
        <p className="font-semibold text-ink">Components</p>
        <p className="text-ink-2">Sleeves</p>
        <div className="flex flex-wrap gap-1" role="radiogroup" aria-label="Sleeves">
          {SLEEVE_COMPONENTS.map((c) => (
            <button
              key={c.id}
              type="button"
              role="radio"
              aria-checked={sleeveId === c.id}
              onClick={() => sleeveId !== c.id && pickSleeve(c.id)}
              className={cn(
                'rounded-full border px-2 py-0.5',
                sleeveId === c.id ? 'border-brand bg-brand/10 text-ink' : 'border-line text-ink-2 hover:border-ink-2'
              )}
            >
              {c.name}
            </button>
          ))}
        </div>
        <p className="text-ink-2">Neckline</p>
        <div className="flex flex-wrap gap-1" role="radiogroup" aria-label="Neckline">
          {NECKLINE_COMPONENTS.map((c) => (
            <button
              key={c.id}
              type="button"
              role="radio"
              aria-checked={!custom && neckId === c.id}
              disabled={custom}
              title={custom ? 'Changing the neckline re-drafts the bodice — use “Re-draft to use sliders” first' : undefined}
              onClick={() => onStyleChange({ ...options, ...c.options }, `Neckline: ${c.name}`)}
              className={cn(
                'rounded-full border px-2 py-0.5 disabled:cursor-not-allowed disabled:opacity-50',
                !custom && neckId === c.id ? 'border-brand bg-brand/10 text-ink' : 'border-line text-ink-2 hover:border-ink-2'
              )}
            >
              {c.name}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

// ───────────── starter gallery ─────────────

export function StarterGallery({
  profile,
  onClose,
  onStarter,
  onBlock,
  onBlank,
}: {
  profile: BodyMeasurementProfile;
  onClose: () => void;
  onStarter: (s: Starter) => void;
  onBlock: (b: SavedBlock) => void;
  onBlank: () => void;
}) {
  const [blocks, setBlocks] = useState<SavedBlock[]>(() => (typeof window === 'undefined' ? [] : loadBlocks()));
  const drafts = useMemo(() => STARTERS.map((s) => ({ s, pieces: draftTShirt(profile, s.options).pieces })), [profile]);
  const card = 'group flex flex-col gap-1.5 rounded-xl border border-line bg-card p-2 text-left hover:border-brand focus-visible:border-brand';
  return (
    <Dialog
      onClose={onClose}
      title="Start from"
      description="Each starter is drafted to the current measurements and drapes straight away. Starting replaces the pattern — you can undo."
      className="max-w-4xl"
    >
      <div className="space-y-4 p-4 text-xs">
        <section>
          <h3 className="mb-2 font-semibold text-ink">Starters</h3>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {drafts.map(({ s, pieces }) => (
              <button key={s.id} type="button" className={card} onClick={() => onStarter(s)}>
                <PatternThumb pieces={pieces} className="h-24 w-full" />
                <span className="font-medium text-ink">{s.name}</span>
                <span className="text-ink-2">{s.description}</span>
              </button>
            ))}
            <button type="button" className={card} onClick={onBlank}>
              <div className="flex h-24 w-full items-center justify-center rounded-md border border-dashed border-line text-muted">Empty table</div>
              <span className="font-medium text-ink">Blank pattern</span>
              <span className="text-ink-2">Draw your own pieces with the Pen</span>
            </button>
          </div>
        </section>
        <section>
          <h3 className="mb-2 font-semibold text-ink">My blocks</h3>
          {blocks.length ? (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {blocks.map((b) => (
                <div key={b.id} className="relative">
                  <button type="button" className={cn(card, 'w-full')} onClick={() => onBlock(b)}>
                    <PatternThumb pieces={b.pieces} className="h-24 w-full" />
                    <span className="truncate pr-5 font-medium text-ink">{b.name}</span>
                    <span className="text-ink-2">
                      {b.pieces.length} pieces · {new Date(b.savedAt).toLocaleDateString()}
                    </span>
                  </button>
                  <button
                    type="button"
                    className="absolute bottom-2 right-2 rounded p-1 text-muted hover:bg-line/50 hover:text-danger"
                    title={`Delete block “${b.name}”`}
                    onClick={() => setBlocks(deleteBlock(b.id))}
                  >
                    <Trash2 className="size-3.5" aria-hidden />
                    <span className="sr-only">Delete block {b.name}</span>
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-ink-2">No saved blocks yet. Use “Save as block” in the inspector to keep a pattern you want to reuse.</p>
          )}
        </section>
      </div>
    </Dialog>
  );
}

// ───────────── save as block ─────────────

export function SaveBlockForm({ pattern, onDone }: { pattern: Pattern; onDone: (message: string) => void }) {
  const [name, setName] = useState('');
  const save = () => {
    const r = saveBlock(name, pattern.pieces, pattern.rels);
    onDone(r ? `Saved block “${name.trim() || 'Untitled block'}” — find it under Start from → My blocks` : 'Could not save the block (browser storage is full or blocked)');
  };
  return (
    <form
      className="flex gap-1"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <input
        autoFocus
        className="min-w-0 flex-1 rounded-md border border-line bg-surface px-2 py-1 text-ink outline-none focus:border-brand"
        placeholder="Block name"
        aria-label="Block name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => e.key === 'Escape' && onDone('')}
      />
      <Button size="xs" type="submit" disabled={!pattern.pieces.length}>
        Save
      </Button>
    </form>
  );
}
