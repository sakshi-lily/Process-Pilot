"use client";
import { cx } from "@processpilot/ui";
import { useState } from "react";
import { STEP_TYPES, type StepType } from "@/features/steps/step-types";

/** Text before each phrase, the phrase, and the step it becomes. */
const PARTS: { before: string; phrase: string; type: StepType; name: string }[] = [
  { before: "When a customer submits the ", phrase: "contact form", type: "TRIGGER", name: "Contact form submitted" },
  { before: ", ", phrase: "check the email address", type: "CONDITION", name: "Is the email valid?" },
  { before: ", ", phrase: "save the lead", type: "DATABASE", name: "Save the lead" },
  { before: ", ", phrase: "send a confirmation", type: "EMAIL", name: "Send confirmation" },
  { before: " and ", phrase: "tell the sales team", type: "NOTIFICATION", name: "Notify the sales team" },
];

/** The idea of the product in one picture: each phrase is a step, and choosing either shows the other. */
export function SentenceToWorkflow() {
  const [active, setActive] = useState(0);
  const link = (i: number) => ({ type: "button" as const, "aria-pressed": i === active, onClick: () => setActive(i), onFocus: () => setActive(i), onPointerEnter: () => setActive(i) });
  return (
    <figure className="grid overflow-hidden rounded-panel border border-line-strong lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)]">
      <div className="flex flex-col justify-between gap-10 bg-surface p-6 sm:p-10">
        <p className="text-[1.375rem] leading-[1.65] tracking-[-0.01em] sm:text-[1.75rem]">
          {PARTS.map((part, i) => (
            <span key={part.phrase}>{part.before}
              <button {...link(i)} className={cx("rounded-mark text-left underline decoration-2 underline-offset-[6px] transition-colors duration-150", i === active ? "bg-accent-soft text-accent decoration-accent" : "decoration-line-strong")}>{part.phrase}</button>
            </span>
          ))}.
        </p>
        <figcaption className="text-ui text-muted">An example. Choose a phrase to see the step it becomes.</figcaption>
      </div>
      <ol className="dot-grid grid content-center justify-items-center border-t border-line p-6 lg:border-t-0 lg:border-l lg:py-10">
        {PARTS.map((part, i) => {
          const { icon: Icon, label } = STEP_TYPES[part.type];
          return (
            <li key={part.name} className="flex w-full max-w-64 flex-col items-center">
              {i > 0 && <span aria-hidden="true" className="h-6 border-l-[1.5px] border-line-strong" />}
              <button {...link(i)} className={cx("flex h-13 w-full items-center gap-2.5 rounded-panel border bg-surface px-3 text-left transition-colors duration-150", i === active ? "border-accent ring-1 ring-accent" : "border-line-strong")}>
                <Icon size={18} strokeWidth={1.75} className="shrink-0" />
                <span className="min-w-0 leading-snug"><span className="block truncate text-ui font-semibold">{part.name}</span><span className="block text-small text-muted">{label}</span></span>
              </button>
            </li>
          );
        })}
      </ol>
    </figure>
  );
}
