import type { ExecutionStatus } from "@processpilot/contracts";
import type { MarkKind } from "@processpilot/ui";

export const EXECUTION_STATUS: Record<ExecutionStatus, { label: string; mark: MarkKind }> = {
  QUEUED: { label: "Queued", mark: "idle" },
  RUNNING: { label: "Running", mark: "running" },
  WAITING: { label: "Waiting", mark: "waiting" },
  SUCCEEDED: { label: "Succeeded", mark: "succeeded" },
  FAILED: { label: "Failed", mark: "failed" },
  TIMED_OUT: { label: "Timed out", mark: "failed" },
  CANCELLED: { label: "Cancelled", mark: "idle" },
};
