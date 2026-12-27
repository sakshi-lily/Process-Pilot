import type { ReactNode } from "react";
import { cx } from "./cx";

const TONE = { neutral: "bg-sunken text-ink", success: "bg-success-soft text-success", warning: "bg-warning-soft text-ink", danger: "bg-danger-soft text-danger" };

/** Errors interrupt a screen reader; everything else waits its turn. */
export function Banner({ tone = "neutral", action, children, className }: { tone?: keyof typeof TONE; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div role={tone === "danger" ? "alert" : "status"} className={cx("flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-control px-3 py-2.5 text-ui", TONE[tone], className)}>
      <div>{children}</div>{action}
    </div>
  );
}
