'use client';

import { Loader2, RotateCcw, Sparkles, Wand2 } from 'lucide-react';
import { ANCHOR_LABELS, type PiecePlacement, type PlacementAnchor, type PlacementMap } from '@/lib/production/cloth/placement';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { Select } from '@/components/ui/field';
import { cn } from '@/lib/utils';

export type AiArrangeState =
  | { state: 'idle' }
  | { state: 'loading'; progress?: number }
  | { state: 'done'; summary: string; pose?: string; reasons?: Record<string, string> }
  | { state: 'error'; message: string };

/** Side panel for arranging pattern pieces on the mannequin before the drape. */
export function ArrangePanel({
  pieces,
  placements,
  selectedId,
  onSelect,
  onChange,
  onReset,
  onCancel,
  onApply,
  ai,
  onAi,
}: {
  pieces: { id: string; name: string; color: string }[];
  placements: PlacementMap;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onChange: (id: string, patch: Partial<PiecePlacement>) => void;
  onReset: () => void;
  onCancel: () => void;
  onApply: () => void;
  ai: AiArrangeState;
  onAi: () => void;
}) {
  const sel = selectedId ? placements[selectedId] : undefined;
  const isArm = sel?.anchor === 'arm-left' || sel?.anchor === 'arm-right';
  return (
    <div className="pointer-events-auto w-[280px] max-h-[calc(100%-2rem)] overflow-y-auto rounded-xl border border-line bg-card/95 p-3 text-xs shadow-xs backdrop-blur-md space-y-3">
      <div>
        <p className="text-sm font-semibold text-ink">Arrange pieces</p>
        <p className="mt-0.5 text-ink-2">Drag a piece around the body, or fine-tune it below. The drape is sewn from here.</p>
      </div>

      <Button variant="primary" size="sm" className="w-full" onClick={onAi} disabled={ai.state === 'loading'}>
        {ai.state === 'loading' ? <Loader2 className="animate-spin" aria-hidden /> : <Wand2 aria-hidden />}
        {ai.state === 'loading'
          ? `Arranging… ${ai.progress !== undefined ? Math.round(ai.progress * 100) + '%' : ''}`
          : 'Smart auto-arrange'}
      </Button>
      {ai.state === 'done' && (
        <div className="rounded-lg border border-line bg-surface p-2 text-ink-2" role="status">
          <p className="mb-1 flex items-center gap-1 font-medium text-ink">
            <Sparkles className="size-3.5 text-brand" aria-hidden /> Auto-arranged
          </p>
          {ai.summary}
          {ai.reasons && (
            <ul className="mt-1.5 space-y-1">
              {pieces
                .filter((p) => ai.reasons?.[p.id])
                .map((p) => (
                  <li key={p.id} className="flex gap-1.5">
                    <span className="mt-1 size-2 shrink-0 rounded-sm" style={{ background: p.color }} aria-hidden />
                    <span>
                      <span className="text-ink">{p.name}:</span> {ai.reasons?.[p.id]}
                    </span>
                  </li>
                ))}
            </ul>
          )}
        </div>
      )}
      {ai.state === 'error' && (
        <p className="rounded-lg border border-danger/30 bg-danger-soft p-2 text-danger" role="alert">
          {ai.message}
        </p>
      )}

      <ul className="space-y-1" aria-label="Pattern pieces">
        {pieces.map((p) => {
          const pl = placements[p.id];
          return (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => onSelect(p.id)}
                aria-pressed={selectedId === p.id}
                className={cn(
                  'flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left transition-colors',
                  selectedId === p.id ? 'bg-brand/10 text-ink' : 'text-ink-2 hover:bg-surface'
                )}
              >
                <span className="size-3 shrink-0 rounded-sm" style={{ background: p.color, opacity: pl?.anchor === 'skip' ? 0.35 : 1 }} aria-hidden />
                <span className="min-w-0 flex-1 truncate">{p.name}</span>
                <span className="shrink-0 text-muted">{pl ? ANCHOR_LABELS[pl.anchor].replace(" (body's ", ' ').replace(')', '') : '—'}</span>
              </button>
            </li>
          );
        })}
      </ul>

      {sel && selectedId && (
        <div className="space-y-3 border-t border-line pt-3">
          <label className="block space-y-1">
            <span className="font-medium text-ink-2">Placed on</span>
            <Select
              size="sm"
              value={sel.anchor}
              onChange={(e) => {
                const anchor = e.target.value as PlacementAnchor;
                const arm = anchor === 'arm-left' || anchor === 'arm-right';
                onChange(selectedId, { anchor, clearanceMm: arm ? 21 : 35, mirror: arm ? undefined : sel.mirror ?? false });
              }}
            >
              {(Object.keys(ANCHOR_LABELS) as PlacementAnchor[]).map((a) => (
                <option key={a} value={a}>
                  {ANCHOR_LABELS[a]}
                </option>
              ))}
            </Select>
          </label>
          {sel.anchor !== 'skip' && (
            <>
              <Slider
                label={isArm ? 'Turn around the arm' : 'Around the body'}
                value={Math.round(sel.angleDeg)}
                min={-180}
                max={180}
                step={1}
                unit="°"
                hint={isArm ? undefined : '0° front · 90° left · 180° back'}
                onChange={(v) => onChange(selectedId, { angleDeg: v })}
              />
              <Slider
                label={isArm ? 'Along the arm' : 'Height'}
                value={Math.round(sel.offsetMm)}
                min={-200}
                max={200}
                step={5}
                unit="mm"
                onChange={(v) => onChange(selectedId, { offsetMm: v })}
              />
              <Slider
                label="Distance from body"
                value={Math.round(sel.clearanceMm)}
                min={10}
                max={80}
                step={1}
                unit="mm"
                onChange={(v) => onChange(selectedId, { clearanceMm: v })}
              />
              <label className="block space-y-1">
                <span className="font-medium text-ink-2">{isArm ? 'Wrap direction' : 'Facing'}</span>
                <Select
                  size="sm"
                  value={sel.mirror === undefined ? 'auto' : sel.mirror ? 'yes' : 'no'}
                  onChange={(e) =>
                    onChange(selectedId, { mirror: e.target.value === 'auto' ? undefined : e.target.value === 'yes' })
                  }
                >
                  {isArm && <option value="auto">Automatic</option>}
                  <option value="no">{isArm ? 'Clockwise' : 'As drafted (front)'}</option>
                  <option value="yes">{isArm ? 'Anticlockwise' : 'Mirrored (back)'}</option>
                </Select>
              </label>
            </>
          )}
        </div>
      )}

      <div className="flex flex-wrap gap-2 border-t border-line pt-3">
        <Button variant="ghost" size="sm" onClick={onReset}>
          <RotateCcw aria-hidden /> Automatic
        </Button>
        <Button variant="secondary" size="sm" onClick={onCancel}>
          Cancel
        </Button>
        <Button variant="primary" size="sm" className="flex-1" onClick={onApply}>
          Drape this
        </Button>
      </div>
    </div>
  );
}
