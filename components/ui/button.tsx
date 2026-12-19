import type { ButtonHTMLAttributes, CSSProperties } from "react";
import { cn } from "@/lib/utils";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "light" | "sample";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant };

const base =
  "focus-ring inline-flex min-h-10 select-none items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-[color,background-color,border-color,box-shadow,transform] duration-300 active:scale-[0.97] disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50";

const variantClasses: Record<ButtonVariant, string> = {
  // Blue buttons: a simple hover, no fill.
  primary: "border border-blue-600 bg-blue-600 text-white shadow-sm shadow-blue-600/20 hover:bg-white hover:text-blue-700 hover:shadow-md hover:shadow-blue-600/20",
  // White buttons: colour sweeps in from the left.
  secondary: "btn-fill border border-slate-200 bg-white text-slate-700 hover:border-blue-600 hover:text-white",
  ghost: "btn-fill text-slate-600 hover:text-slate-900",
  light: "btn-fill bg-white text-blue-700 shadow-sm hover:text-white",
  // "Try with sample data": keeps the rising liquid fill.
  sample: "btn-liquid border border-slate-200 bg-white text-slate-700 hover:border-blue-600 hover:text-white",
};

/** Fill colour used by the hover effect. */
const fills: Record<ButtonVariant, string> = {
  primary: "#1d4ed8",
  secondary: "#2563eb",
  ghost: "#f1f5f9",
  light: "#1e3a8a",
  sample: "#2563eb",
};

/** Classes and style for anything that should look like a button (e.g. a Link). */
export function buttonProps(variant: ButtonVariant = "primary", className?: string): { className: string; style: CSSProperties } {
  return { className: cn(base, variantClasses[variant], className), style: { "--fill": fills[variant] } as CSSProperties };
}

export function Button({ className, variant = "primary", style, ...props }: ButtonProps) {
  const styled = buttonProps(variant, className);
  return <button className={styled.className} style={{ ...styled.style, ...style }} {...props} />;
}
