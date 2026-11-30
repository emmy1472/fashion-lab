"use client";

import { Plus } from "lucide-react";
import { cn } from "@/lib/utils";

const sizes = { sm: "size-5", md: "size-7", lg: "size-8" } as const;

/** A colour choice. Named for screen readers; selection shown by a ring, not colour alone. */
export function Swatch({
  color,
  name,
  selected,
  onSelect,
  size = "md",
  className,
}: {
  color: string;
  /** Human name of the colour, used as the accessible label. Falls back to the hex value. */
  name?: string;
  selected?: boolean;
  onSelect: () => void;
  size?: keyof typeof sizes;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-label={name ?? color}
      aria-pressed={selected}
      title={name ?? color}
      style={{ backgroundColor: color }}
      className={cn(
        "rounded-full border border-ink/15 shrink-0 cursor-pointer transition-transform hover:scale-105",
        selected && "ring-2 ring-brand ring-offset-2 ring-offset-card",
        sizes[size],
        className
      )}
    />
  );
}

/** Opens the system colour picker. */
export function CustomColorSwatch({
  value,
  onChange,
  size = "md",
  label = "Custom colour",
}: {
  value: string;
  onChange: (hex: string) => void;
  size?: keyof typeof sizes;
  label?: string;
}) {
  return (
    <label
      title={label}
      className={cn(
        "rounded-full border border-dashed border-line-strong flex items-center justify-center cursor-pointer text-muted hover:border-brand hover:text-brand shrink-0 focus-within:ring-2 focus-within:ring-brand",
        sizes[size]
      )}
    >
      <Plus className="size-3.5" aria-hidden />
      <input
        type="color"
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="sr-only"
      />
    </label>
  );
}
