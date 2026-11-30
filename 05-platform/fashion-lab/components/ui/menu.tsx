"use client";

import { useEffect, useId, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/**
 * Dropdown menu: a trigger plus a list of actions.
 * Closes on outside click, Escape, or after an item is chosen.
 */
export function Menu({
  trigger,
  children,
  align = "end",
  className,
}: {
  /** Render the trigger; spread the given props onto a Button. */
  trigger: (props: {
    onClick: () => void;
    "aria-haspopup": "menu";
    "aria-expanded": boolean;
    "aria-controls": string;
  }) => React.ReactNode;
  children: (close: () => void) => React.ReactNode;
  align?: "start" | "end";
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      {trigger({
        onClick: () => setOpen((o) => !o),
        "aria-haspopup": "menu",
        "aria-expanded": open,
        "aria-controls": menuId,
      })}
      {open && (
        <div
          id={menuId}
          role="menu"
          className={cn(
            "absolute top-full mt-1.5 min-w-56 bg-card rounded-xl border border-line shadow-lg py-1 z-50",
            align === "end" ? "right-0" : "left-0",
            className
          )}
        >
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}

export function MenuItem({
  onSelect,
  hint,
  children,
  disabled,
}: {
  onSelect: () => void;
  /** Secondary text on the right, e.g. a file extension. */
  hint?: React.ReactNode;
  children: React.ReactNode;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      disabled={disabled}
      onClick={onSelect}
      className="w-full flex items-center justify-between gap-4 px-3 py-2 text-left text-sm text-ink hover:bg-surface focus-visible:bg-surface disabled:opacity-50 cursor-pointer"
    >
      <span>{children}</span>
      {hint && <span className="text-xs text-muted font-mono">{hint}</span>}
    </button>
  );
}

export function MenuSeparator() {
  return <div role="separator" className="my-1 border-t border-line" />;
}
