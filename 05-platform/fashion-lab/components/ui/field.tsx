import { forwardRef, useId } from "react";
import { cn } from "@/lib/utils";

type ControlSize = "md" | "sm";

const control =
  "w-full rounded-lg border border-line-strong bg-card text-ink placeholder:text-muted transition-colors focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/15 disabled:opacity-50";

const controlSizes: Record<ControlSize, string> = {
  md: "h-9 px-3 text-sm",
  sm: "h-7 px-2 text-xs rounded-md",
};

type InputProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, "size"> & { size?: ControlSize };

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { className, size = "md", ...props },
  ref
) {
  return <input ref={ref} className={cn(control, controlSizes[size], className)} {...props} />;
});

type SelectProps = Omit<React.SelectHTMLAttributes<HTMLSelectElement>, "size"> & { size?: ControlSize };

export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { className, size = "md", ...props },
  ref
) {
  return <select ref={ref} className={cn(control, controlSizes[size], "pr-7", className)} {...props} />;
});

/** Label + control + optional hint. Pass the control as a render function to receive its id. */
export function Field({
  label,
  hint,
  children,
  size = "md",
  className,
}: {
  label: React.ReactNode;
  hint?: React.ReactNode;
  children: (id: string) => React.ReactNode;
  size?: ControlSize;
  className?: string;
}) {
  const id = useId();
  return (
    <div className={cn(size === "sm" ? "space-y-1" : "space-y-1.5", className)}>
      <label
        htmlFor={id}
        className={cn("block font-medium", size === "sm" ? "text-xs text-ink-2" : "text-sm text-ink")}
      >
        {label}
      </label>
      {children(id)}
      {hint && <p className="text-xs text-muted">{hint}</p>}
    </div>
  );
}
