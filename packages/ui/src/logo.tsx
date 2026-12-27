import { cx } from "./cx";

/** A P drawn as a route: a line that leaves, turns, comes back and lands on a step. */
export function Mark({ size = 24, onDark = false, className }: { size?: number; onDark?: boolean; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className={className}>
      <path d="M6 21.5V4h12.5v9H14" fill="none" stroke={onDark ? "var(--color-rail-ink)" : "var(--color-ink)"} strokeWidth="3" />
      <path d="M9 10h6v6H9z" fill={onDark ? "var(--color-accent-on-dark)" : "var(--color-accent)"} />
    </svg>
  );
}

export function Logo({ size = 24, onDark = false }: { size?: number; onDark?: boolean }) {
  return (
    <span className={cx("inline-flex items-center gap-2 font-semibold tracking-[-0.03em]", onDark ? "text-rail-ink" : "text-ink")} style={{ fontSize: size * 0.78 }}>
      <Mark size={size} onDark={onDark} />ProcessPilot
    </span>
  );
}
