import type { ButtonHTMLAttributes } from "react";
import { cx } from "./cx";

type Variant = "primary" | "secondary" | "quiet" | "danger";

const VARIANT: Record<Variant, string> = {
  primary: "border-accent bg-accent text-white hover:border-accent-hover hover:bg-accent-hover",
  secondary: "border-line-strong bg-surface text-ink hover:bg-canvas",
  quiet: "border-transparent text-ink hover:bg-sunken",
  danger: "border-danger bg-danger text-white hover:opacity-90",
};

/** Shared by buttons and by links that look like buttons. */
export const buttonClass = (variant: Variant = "secondary", large = false) =>
  cx("inline-flex shrink-0 items-center justify-center gap-1.5 rounded-control border font-medium whitespace-nowrap transition-colors duration-150 ease-ui",
    "disabled:cursor-not-allowed disabled:border-line disabled:bg-canvas disabled:text-muted",
    large ? "h-11 px-5 text-body" : "h-8 px-3 text-ui pointer-coarse:h-11", VARIANT[variant]);

export function Button({ variant, large, pending = false, className, type = "button", ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; large?: boolean; pending?: boolean }) {
  // Stays focusable while pending, so keyboard and screen reader users don't lose their place.
  return <button {...props} type={type} aria-disabled={pending || undefined} onClick={pending ? (event) => event.preventDefault() : props.onClick} className={cx(buttonClass(variant, large), pending && "cursor-progress opacity-70", className)} />;
}
