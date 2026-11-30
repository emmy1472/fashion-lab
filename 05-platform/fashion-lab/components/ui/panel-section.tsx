import { cn } from "@/lib/utils";

/**
 * A titled group inside a tool panel or inspector (denser than Card).
 * Sections stack with a hairline between them.
 */
export function PanelSection({
  title,
  icon: Icon,
  actions,
  children,
  className,
}: {
  title: React.ReactNode;
  icon?: React.ElementType;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("py-4 first:pt-0 last:pb-0 border-b border-line last:border-b-0 space-y-3", className)}>
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-1.5 text-xs font-semibold text-ink">
          {Icon && <Icon className="size-3.5 text-muted" aria-hidden />}
          {title}
        </h3>
        {actions && <div className="flex items-center gap-1">{actions}</div>}
      </div>
      {children}
    </section>
  );
}
