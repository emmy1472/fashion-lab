import Link from "next/link";
import { forwardRef } from "react";
import { cn } from "@/lib/utils";

type Variant = "primary" | "secondary" | "ghost" | "danger";
/**
 * md / sm: page-level actions.
 * xs: dense tool UIs (studio toolbars, inspectors).
 * icon / icon-sm: square icon-only buttons — always pass `aria-label`.
 */
type Size = "md" | "sm" | "xs" | "icon" | "icon-sm";

const base =
  "inline-flex items-center justify-center gap-1.5 rounded-lg font-medium whitespace-nowrap transition-colors cursor-pointer disabled:opacity-50 disabled:pointer-events-none [&_svg]:shrink-0";

const variants: Record<Variant, string> = {
  primary: "bg-brand text-white hover:bg-brand-hover",
  secondary: "bg-card text-ink border border-line hover:bg-surface",
  ghost: "text-ink-2 hover:text-ink hover:bg-surface-2",
  danger: "bg-danger text-white hover:bg-danger/90",
};

/** Applied instead of the variant colours when a toggle button is on. */
const pressedClasses = "bg-brand-soft text-brand border border-brand/30 hover:bg-brand-soft-hover hover:text-brand";

const sizes: Record<Size, string> = {
  md: "h-9 px-4 text-sm [&_svg]:size-4",
  sm: "h-8 px-3 text-sm [&_svg]:size-4",
  xs: "h-7 px-2.5 text-xs rounded-md [&_svg]:size-3.5",
  icon: "size-8 [&_svg]:size-4",
  "icon-sm": "size-7 rounded-md [&_svg]:size-3.5",
};

export function buttonClasses({
  variant = "primary",
  size = "md",
  pressed,
  className,
}: { variant?: Variant; size?: Size; pressed?: boolean; className?: string } = {}) {
  return cn(base, pressed ? pressedClasses : variants[variant], sizes[size], className);
}

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  size?: Size;
  /** Makes this a toggle button: sets aria-pressed and the "on" styling. */
  pressed?: boolean;
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant, size, pressed, className, type = "button", ...props },
  ref
) {
  return (
    <button
      ref={ref}
      type={type}
      aria-pressed={pressed}
      className={buttonClasses({ variant, size, pressed, className })}
      {...props}
    />
  );
});

type ButtonLinkProps = React.ComponentProps<typeof Link> & { variant?: Variant; size?: Size };

export function ButtonLink({ variant, size, className, ...props }: ButtonLinkProps) {
  return <Link className={buttonClasses({ variant, size, className })} {...props} />;
}
