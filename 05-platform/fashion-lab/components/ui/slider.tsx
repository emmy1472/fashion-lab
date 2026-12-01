"use client";

import { useId } from "react";
import { cn } from "@/lib/utils";

/** Labelled range input with its current value shown. Used for fit, scale and simulation controls. */
export function Slider({
  label,
  value,
  onChange,
  min = 0,
  max = 100,
  step = 1,
  unit,
  formatValue,
  hint,
  disabled,
  onCommit,
  marks,
  className,
}: {
  /** Labels spread evenly under the track, e.g. ["Fitted", "Regular", "Oversized"]. */
  marks?: string[];
  /** Called once when the user releases the handle (e.g. to record an undo step). */
  onCommit?: () => void;
  label: React.ReactNode;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  /** Appended to the displayed value, e.g. "cm" or "%". */
  unit?: string;
  formatValue?: (value: number) => React.ReactNode;
  hint?: React.ReactNode;
  disabled?: boolean;
  className?: string;
}) {
  const id = useId();
  return (
    <div className={cn("space-y-1.5", disabled && "opacity-50", className)}>
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="text-xs font-medium text-ink-2">
          {label}
        </label>
        <output htmlFor={id} className="text-xs font-mono text-ink tabular-nums">
          {formatValue ? formatValue(value) : value}
          {unit && <span className="text-muted ml-0.5">{unit}</span>}
        </output>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
        onPointerUp={onCommit}
        onKeyUp={onCommit}
        className="w-full h-1.5 cursor-pointer accent-brand disabled:cursor-not-allowed"
      />
      {marks && marks.length > 0 && (
        <div className="flex justify-between gap-2 text-xs text-muted" aria-hidden>
          {marks.map((m) => (
            <span key={m}>{m}</span>
          ))}
        </div>
      )}
      {hint && <p className="text-xs text-muted">{hint}</p>}
    </div>
  );
}
