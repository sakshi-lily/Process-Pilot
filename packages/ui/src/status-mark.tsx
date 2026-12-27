/** Every state has its own shape, so it can be told apart without colour. Always shown beside a word. */
export type MarkKind = "succeeded" | "running" | "waiting" | "failed" | "idle";

export function StatusMark({ kind, className }: { kind: MarkKind; className?: string }) {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true" className={className} fill="none">
      {kind === "succeeded" && <><circle cx="10" cy="10" r="8" fill="var(--color-success)" /><path d="M6.5 10.3l2.4 2.4 4.6-5" stroke="#fff" strokeWidth="1.8" /></>}
      {kind === "running" && <><circle cx="10" cy="10" r="7" fill="var(--color-surface)" stroke="var(--color-accent)" strokeWidth="2" /><path d="M10 5.5a4.5 4.5 0 0 1 0 9z" fill="var(--color-accent)" className="origin-center motion-safe:animate-spin" /></>}
      {kind === "waiting" && <><rect x="3" y="3" width="14" height="14" rx="2" fill="var(--color-surface)" stroke="var(--color-warning)" strokeWidth="2" /><path d="M8 7v6M12 7v6" stroke="var(--color-warning)" strokeWidth="2" /></>}
      {kind === "failed" && <><path d="M10 1l9 9-9 9-9-9z" fill="var(--color-danger)" /><path d="M7.4 7.4l5.2 5.2M12.6 7.4l-5.2 5.2" stroke="#fff" strokeWidth="1.8" /></>}
      {kind === "idle" && <circle cx="10" cy="10" r="6" fill="var(--color-surface)" stroke="var(--color-line-strong)" strokeWidth="2" />}
    </svg>
  );
}
