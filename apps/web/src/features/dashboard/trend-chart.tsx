import type { Dashboard } from "@processpilot/contracts";
import { count, shortDate } from "@/lib/format";

/** Bars for the eye and a table for screen readers, drawn from the same rows. */
export function TrendChart({ trend }: { trend: Dashboard["trend"] }) {
  const highest = Math.max(...trend.map((day) => day.succeeded + day.failed));
  return (
    <>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h2 className="font-semibold">Executions per day</h2>
        <p className="flex gap-4 text-small text-muted"><Key className="bg-ink">Succeeded</Key><Key className="bg-danger">Failed</Key></p>
      </div>
      {highest === 0 ? <p className="grid h-44 place-items-center border-b border-line-strong text-muted">Nothing ran in this period.</p> : (
        <div aria-hidden="true" className="relative pt-5">
          <span className="tabular absolute top-0 left-0 text-small text-muted">Busiest day: {count(highest)}</span>
          <div className="flex h-44 items-end gap-1 border-b border-line-strong">
            {trend.map((day) => (
              <div key={day.date} title={`${shortDate(day.date)}: ${count(day.succeeded)} succeeded, ${count(day.failed)} failed`} className="flex h-full flex-1 flex-col justify-end gap-px hover:bg-canvas">
                {day.failed > 0 && <div className="min-h-0.5 bg-danger" style={{ height: `${(day.failed / highest) * 100}%` }} />}
                {day.succeeded > 0 && <div className="min-h-0.5 bg-ink" style={{ height: `${(day.succeeded / highest) * 100}%` }} />}
              </div>
            ))}
          </div>
        </div>
      )}
      <div aria-hidden="true" className="mt-1.5 flex justify-between text-small text-muted"><span>{shortDate(trend[0]!.date)}</span><span>Today</span></div>
      {/* Hidden by a wrapper, because a table grows past the size it is given. */}
      <div className="sr-only"><table>
        <caption>Executions per day</caption>
        <thead><tr><th>Day</th><th>Succeeded</th><th>Failed</th></tr></thead>
        <tbody>{trend.map((day) => <tr key={day.date}><th>{shortDate(day.date)}</th><td>{day.succeeded}</td><td>{day.failed}</td></tr>)}</tbody>
      </table></div>
    </>
  );
}

const Key = ({ className, children }: { className: string; children: string }) => <span className="inline-flex items-center gap-1.5"><span className={`size-2 ${className}`} />{children}</span>;
