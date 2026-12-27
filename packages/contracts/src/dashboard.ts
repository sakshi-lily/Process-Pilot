import { z } from "zod";

export const DASHBOARD_RANGES = [7, 14, 30] as const;
export const dashboardQuery = z.object({ days: z.coerce.number().pipe(z.union([z.literal(7), z.literal(14), z.literal(30)])).default(14) });

export type ExecutionStatus = "QUEUED" | "RUNNING" | "WAITING" | "SUCCEEDED" | "FAILED" | "CANCELLED" | "TIMED_OUT";
export type WorkflowStatus = "DRAFT" | "ACTIVE" | "PAUSED" | "ARCHIVED";

export interface Dashboard {
  days: number;
  timezone: string;
  workflows: { total: number; active: number };
  executions: { succeeded: number; failed: number };
  trend: { date: string; succeeded: number; failed: number }[];
  recentExecutions: { id: string; workflowName: string; status: ExecutionStatus; createdAt: string }[];
  recentWorkflows: { id: string; name: string; status: WorkflowStatus; updatedAt: string }[];
}
