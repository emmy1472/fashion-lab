'use client';

import { Loader2, Sparkles, TriangleAlert } from 'lucide-react';
import type { DrapeStatus } from '@/lib/production/cloth/physicsDrape';
import { cn } from '@/lib/utils';

const PHASE: Record<string, string> = {
  sewing: 'Sewing seams',
  draping: 'Draping',
  posing: 'Posing',
  settling: 'Settling',
};

/** Small viewport badge: progress of the physics drape, then what is being shown. */
export function DrapeStatusBadge({ status, className }: { status: DrapeStatus; className?: string }) {
  if (status.state === 'off') return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'pointer-events-none inline-flex items-center gap-1.5 rounded-full border border-line bg-card/95 px-2.5 py-1 text-xs text-ink-2 shadow-xs',
        className
      )}
    >
      {status.state === 'running' && (
        <>
          <Loader2 aria-hidden className="size-3.5 animate-spin" />
          <span>
            {PHASE[status.phase]} · {Math.round(status.progress * 100)}%
          </span>
          <span className="sr-only">— showing a quick fit until the physics drape is ready</span>
        </>
      )}
      {status.state === 'ready' && (
        <>
          <Sparkles aria-hidden className="size-3.5 text-brand" />
          <span>Physics drape</span>
        </>
      )}
      {status.state === 'failed' && (
        <>
          <TriangleAlert aria-hidden className="size-3.5 text-warning" />
          <span>Quick fit (drape unavailable)</span>
        </>
      )}
    </div>
  );
}
