import { type Dashboard, recentDays } from "@processpilot/contracts";
import type { Database } from "@processpilot/db";

/** Every figure comes from this organization's rows. Test runs are left out, so trying a workflow doesn't change its record. */
export async function getDashboard(db: Database, organizationId: string, days: number): Promise<Dashboard> {
  return db.tenant(organizationId, async (tx) => {
    const { timezone } = await tx.organization.findUniqueOrThrow({ where: { id: organizationId }, select: { timezone: true } });
    const calendar = recentDays(timezone, days);
    const starts = JSON.stringify(calendar.map((day) => day.startsAt.toISOString()));

    const [workflows] = await tx.$queryRaw<{ total: number; active: number }[]>`
      SELECT count(*)::int AS total, (count(*) FILTER (WHERE status = 'ACTIVE'))::int AS active
      FROM workflows WHERE organization_id = ${organizationId}::uuid AND status <> 'ARCHIVED'`;

    const counts = await tx.$queryRaw<{ day: number; succeeded: number; failed: number }[]>`
      WITH days AS (
        SELECT position::int AS day, value::timestamptz AS starts_at, lead(value::timestamptz, 1, 'infinity') OVER (ORDER BY position) AS ends_at
        FROM jsonb_array_elements_text(${starts}::jsonb) WITH ORDINALITY AS d(value, position))
      SELECT days.day,
        (count(e.id) FILTER (WHERE e.status = 'SUCCEEDED'))::int AS succeeded,
        (count(e.id) FILTER (WHERE e.status IN ('FAILED', 'TIMED_OUT')))::int AS failed
      FROM days LEFT JOIN workflow_executions e
        ON e.organization_id = ${organizationId}::uuid AND NOT e.is_test AND e.created_at >= days.starts_at AND e.created_at < days.ends_at
      GROUP BY days.day ORDER BY days.day`;

    const recentExecutions = await tx.workflowExecution.findMany({
      where: { organizationId, isTest: false }, orderBy: { createdAt: "desc" }, take: 6,
      select: { id: true, status: true, createdAt: true, workflow: { select: { name: true } } },
    });
    const recentWorkflows = await tx.workflow.findMany({
      where: { organizationId, status: { not: "ARCHIVED" } }, orderBy: { updatedAt: "desc" }, take: 6, select: { id: true, name: true, status: true, updatedAt: true },
    });

    const trend = calendar.map(({ date }, i) => ({ date, succeeded: counts[i]!.succeeded, failed: counts[i]!.failed }));
    const sum = (key: "succeeded" | "failed") => trend.reduce((total, day) => total + day[key], 0);
    return {
      days, timezone, workflows: workflows!, trend,
      executions: { succeeded: sum("succeeded"), failed: sum("failed") },
      recentExecutions: recentExecutions.map(({ workflow, createdAt, ...rest }) => ({ ...rest, workflowName: workflow.name, createdAt: createdAt.toISOString() })),
      recentWorkflows: recentWorkflows.map(({ updatedAt, ...rest }) => ({ ...rest, updatedAt: updatedAt.toISOString() })),
    };
  });
}
