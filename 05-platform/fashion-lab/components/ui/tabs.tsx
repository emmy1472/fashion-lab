"use client";

import { cn } from "@/lib/utils";

export interface TabOption<T extends string> {
  value: T;
  label: React.ReactNode;
  icon?: React.ElementType;
}

/**
 * Underlined tab strip for switching between views of the same panel.
 * (For a compact either/or setting, use SegmentedControl instead.)
 */
export function Tabs<T extends string>({
  value,
  onChange,
  options,
  label,
  fill = false,
  className,
}: {
  value: T;
  onChange: (value: T) => void;
  options: TabOption<T>[];
  /** Accessible name for the tab list. */
  label: string;
  /** Stretch tabs to share the full width. */
  fill?: boolean;
  className?: string;
}) {
  return (
    <div role="tablist" aria-label={label} className={cn("flex items-stretch gap-3 border-b border-line", className)}>
      {options.map((opt) => {
        const active = opt.value === value;
        const Icon = opt.icon;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.value)}
            className={cn(
              "relative -mb-px inline-flex items-center justify-center gap-1.5 py-2 text-xs whitespace-nowrap border-b-2 transition-colors cursor-pointer",
              fill && "flex-1",
              active ? "border-brand text-ink font-semibold" : "border-transparent text-ink-2 hover:text-ink"
            )}
          >
            {Icon && <Icon className="size-3.5" aria-hidden />}
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
