"use client";
import { type Dashboard, DASHBOARD_RANGES } from "@processpilot/contracts";
import { Banner, Button, cx, Skeleton, StatusMark } from "@processpilot/ui";
import { type ReactNode, useCallback, useState } from "react";
import { EXECUTION_STATUS } from "@/features/executions/status";
import { api, messageOf } from "@/lib/api";
import { count, timeAgo } from "@/lib/format";
import { useSession } from "@/lib/session";
import { useRequest } from "@/lib/use-request";
import { FirstVisit } from "./first-visit";
import { TrendChart } from "./trend-chart";

const WORKFLOW_STATUS = { DRAFT: "Draft", ACTIVE: "Active", PAUSED: "Paused", ARCHIVED: "Archived" };

export function DashboardPage() {
  const { organization } = useSession();
  const [days, setDays] = useState<(typeof DASHBOARD_RANGES)[number]>(14);
  const load = useCallback((signal: AbortSignal) => api<Dashboard>("GET", `/dashboard?days=${days}`, { organizationId: organization.id, signal }), [days, organization.id]);
  const { status, data, reload, ...rest } = useRequest(load);
  const empty = data?.workflows.total === 0;

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-title font-semibold tracking-[-0.02em]">Dashboard</h1>
        {data && !empty && (
          <div role="group" aria-label="Period" className="flex overflow-hidden rounded-control border border-line-strong bg-surface">
            {DASHBOARD_RANGES.map((range) => <button key={range} type="button" aria-pressed={range === days} onClick={() => setDays(range)} className={cx("h-8 px-3 text-ui font-medium pointer-coarse:h-11", range === days ? "bg-ink text-white" : "hover:bg-canvas")}>{range} days</button>)}
          </div>
        )}
      </div>
      {status === "failed" && <Banner tone="danger" className="mb-6" action={<Button onClick={reload}>Try again</Button>}>{"error" in rest ? messageOf(rest.error) : null}</Banner>}
      {!data ? status === "loading" && <Loading /> : empty ? <FirstVisit /> : <Report data={data} busy={status === "loading"} />}
    </>
  );
}

function Report({ data, busy }: { data: Dashboard; busy: boolean }) {
  const figures = [
    ["Workflows", data.workflows.total], ["Active", data.workflows.active],
    [`Succeeded, ${data.days} days`, data.executions.succeeded], [`Failed, ${data.days} days`, data.executions.failed],
  ] as const;
  return (
    <div aria-busy={busy} className={cx("rounded-panel border border-line bg-surface transition-opacity duration-150", busy && "opacity-60")}>
      <dl className="grid grid-cols-2 border-b border-line md:grid-cols-4">
        {figures.map(([label, value], i) => (
          <div key={label} className={cx("px-5 py-4", i % 2 === 1 && "border-l border-line", i >= 2 && "border-t border-line md:border-t-0", i === 2 && "md:border-l")}>
            <dt className="text-ui text-muted">{label}</dt><dd className="tabular text-[1.625rem] leading-9 font-semibold tracking-[-0.02em]">{count(value)}</dd>
          </div>
        ))}
      </dl>
      <section className="border-b border-line p-5"><TrendChart trend={data.trend} /></section>
      <div className="grid grid-cols-1 lg:grid-cols-2">
        <List title="Latest executions" empty="Nothing has run yet." className="border-b border-line lg:border-r lg:border-b-0">
          {data.recentExecutions.map((execution) => {
            const { label, mark } = EXECUTION_STATUS[execution.status];
            return <Row key={execution.id} mark={<StatusMark kind={mark} />} name={execution.workflowName} state={label} time={execution.createdAt} />;
          })}
        </List>
        <List title="Recently changed workflows" empty="No workflows yet.">
          {data.recentWorkflows.map((workflow) => <Row key={workflow.id} name={workflow.name} state={WORKFLOW_STATUS[workflow.status]} time={workflow.updatedAt} />)}
        </List>
      </div>
    </div>
  );
}

const List = ({ title, empty, children, className }: { title: string; empty: string; children: ReactNode[]; className?: string }) => (
  <section className={cx("p-5", className)}>
    <h2 className="mb-2 font-semibold">{title}</h2>
    {children.length > 0 ? <ul className="divide-y divide-line">{children}</ul> : <p className="text-muted">{empty}</p>}
  </section>
);

const Row = ({ mark, name, state, time }: { mark?: ReactNode; name: string; state: string; time: string }) => (
  <li className="flex items-center gap-2.5 py-2 text-ui">
    {mark}<span className="min-w-0 flex-1 truncate font-medium">{name}</span><span className="text-muted">{state}</span>
    <time dateTime={time} title={new Date(time).toLocaleString()} className="w-24 shrink-0 text-right text-muted">{timeAgo(time)}</time>
  </li>
);

const Loading = () => (
  <div role="status" aria-label="Loading the dashboard" className="rounded-panel border border-line bg-surface p-5">
    <div className="grid grid-cols-2 gap-5 md:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i}><Skeleton className="h-4 w-20" /><Skeleton className="mt-2 h-7 w-12" /></div>)}</div>
    <Skeleton className="mt-8 h-44 w-full" />
  </div>
);
