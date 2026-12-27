import { type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, useId } from "react";
import { cx } from "./cx";

const CONTROL = "block h-10 w-full rounded-control border bg-surface px-3 text-body text-ink pointer-coarse:h-11 pointer-coarse:text-base disabled:border-line disabled:bg-canvas disabled:text-muted";

interface Common { label: string; hint?: string; error?: string; aside?: ReactNode }

function useField({ hint, error }: Common) {
  const id = useId();
  return { id, "aria-invalid": error ? true : undefined, "aria-describedby": error ? `${id}-error` : hint ? `${id}-hint` : undefined, className: cx(CONTROL, error ? "border-danger" : "border-line-strong") };
}

function Wrap({ id, label, hint, error, aside, children }: Common & { id: string; children: ReactNode }) {
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-4">
        <label htmlFor={id} className="text-ui font-medium">{label}</label>{aside}
      </div>
      {children}
      {error ? <p id={`${id}-error`} className="mt-1.5 text-ui text-danger">{error}</p> : hint ? <p id={`${id}-hint`} className="mt-1.5 text-ui text-muted">{hint}</p> : null}
    </div>
  );
}

export function Field({ label, hint, error, aside, ...props }: Common & InputHTMLAttributes<HTMLInputElement>) {
  const control = useField({ label, hint, error });
  return <Wrap id={control.id} {...{ label, hint, error, aside }}><input {...props} {...control} /></Wrap>;
}

export function SelectField({ label, hint, error, aside, ...props }: Common & SelectHTMLAttributes<HTMLSelectElement>) {
  const control = useField({ label, hint, error });
  return <Wrap id={control.id} {...{ label, hint, error, aside }}><select {...props} {...control} /></Wrap>;
}
