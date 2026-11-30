'use client';

/**
 * A length input that accepts units and formulas ("24.5", "42cm - 3mm", "chest/4 + 1.5"),
 * shows the evaluated result while typing, and commits on Enter or blur (Esc reverts).
 */

import { useId, useRef, useState } from 'react';
import { parseLength } from '@/lib/production/lengthExpr';
import { cn } from '@/lib/utils';

const fmt = (mm: number) => (Math.round(mm) / 10).toFixed(1);

export function MeasureField({
  label,
  valueMm,
  onCommit,
  vars,
  className,
}: {
  label: string;
  valueMm: number;
  onCommit: (mm: number) => void;
  vars: Record<string, number>;
  className?: string;
}) {
  const id = useId();
  const [text, setText] = useState<string | null>(null); // null = not editing
  const skipCommit = useRef(false); // Esc / Enter already handled: the following blur must not commit
  const shown = text ?? fmt(valueMm);
  const parsed = text !== null ? parseLength(text, vars, 'cm') : null;
  const commit = () => {
    if (skipCommit.current) {
      skipCommit.current = false;
      return;
    }
    if (text === null) return;
    const r = parseLength(text, vars, 'cm');
    if (r.ok && Math.abs(r.mm - valueMm) > 0.01) onCommit(r.mm);
    setText(null);
  };
  return (
    <div className={cn('space-y-0.5', className)}>
      <label htmlFor={id} className="flex items-baseline justify-between gap-2 text-ink-2">
        <span>{label}</span>
        {parsed && (
          <span className={cn('font-mono text-[10px]', parsed.ok ? 'text-muted' : 'text-danger')} aria-live="polite">
            {parsed.ok ? `= ${fmt(parsed.mm)} cm` : parsed.error}
          </span>
        )}
      </label>
      <div className="flex items-center rounded-md border border-line bg-surface focus-within:border-brand">
        <input
          id={id}
          className="min-w-0 flex-1 bg-transparent px-2 py-1 font-mono text-ink outline-none"
          value={shown}
          inputMode="decimal"
          spellCheck={false}
          title="cm by default · units: mm cm m in · formulas: 42cm - 3mm, chest/4 + 1.5"
          onFocus={(e) => {
            setText(fmt(valueMm));
            requestAnimationFrame(() => e.target.select());
          }}
          onChange={(e) => setText(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              commit();
              skipCommit.current = true;
              (e.target as HTMLInputElement).blur();
            } else if (e.key === 'Escape') {
              setText(null);
              skipCommit.current = true;
              (e.target as HTMLInputElement).blur();
            }
          }}
        />
        <span className="pr-2 text-muted">cm</span>
      </div>
    </div>
  );
}
