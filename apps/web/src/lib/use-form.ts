"use client";
import { type FormEvent, useState } from "react";
import type { z } from "zod";
import { ApiError, messageOf } from "./api";

/** Checks a form with the schema the API uses, sends it, and puts each problem beside its field. */
export function useForm<S extends z.ZodType>(schema: S, submit: (values: z.output<S>, form: HTMLFormElement) => Promise<void>) {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  function show(form: HTMLFormElement, issues: { field: string; message: string }[]) {
    const next: Record<string, string> = {};
    for (const issue of issues) next[issue.field] ??= issue.message;
    setErrors(next);
    const first = Array.from(form.elements).find((element) => (element as HTMLInputElement).name in next);
    (first as HTMLElement | undefined)?.focus();
    return first !== undefined;
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    setErrors({});
    setFailure(null);
    const parsed = schema.safeParse(Object.fromEntries(new FormData(form)));
    if (!parsed.success) {
      const issues = parsed.error.issues.map((issue) => ({ field: issue.path.join("."), message: issue.message }));
      if (!show(form, issues)) setFailure(issues[0]!.message);
      return;
    }
    setPending(true);
    try { await submit(parsed.data, form); }
    catch (error) { if (!(error instanceof ApiError && show(form, error.details))) setFailure(messageOf(error)); }
    finally { setPending(false); }
  }

  return { onSubmit, errors, failure, pending };
}
