import { cx, type MarkKind, StatusMark } from "@processpilot/ui";

export interface LineStep { name: string; detail: string; mark: MarkKind; duration?: string }

/** An execution told along one line: solid where work has happened, dashed from where it stopped. */
export function ExecutionLine({ steps }: { steps: LineStep[] }) {
  return (
    <ol>
      {steps.map((step, i) => (
        <li key={i} className="relative grid grid-cols-[20px_minmax(0,1fr)_auto] gap-x-3.5 pb-5 last:pb-0">
          {i < steps.length - 1 && <span aria-hidden="true" className={cx("absolute top-5 bottom-0 left-[9px] border-l-2", step.mark === "succeeded" ? "border-ink" : "border-dashed border-line-strong")} />}
          <StatusMark kind={step.mark} />
          <div className="text-ui"><p className="font-semibold">{step.name}</p><p className="text-muted">{step.detail}</p></div>
          <span className="tabular text-ui text-muted">{step.duration}</span>
        </li>
      ))}
    </ol>
  );
}
