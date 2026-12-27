"use client";
import { forgotPasswordInput } from "@processpilot/contracts";
import { Banner, Button, Field } from "@processpilot/ui";
import { useState } from "react";
import { api } from "@/lib/api";
import { useForm } from "@/lib/use-form";
import { FormTitle, TextLink } from "./parts";

export function ForgotPasswordForm() {
  const [sentTo, setSentTo] = useState<string | null>(null);
  const { onSubmit, errors, failure, pending } = useForm(forgotPasswordInput, async (body) => { await api("POST", "/auth/forgot-password", { body }); setSentTo(body.email); });
  if (sentTo) {
    return (
      <div role="status">
        <FormTitle note={<>If <strong className="font-medium text-ink">{sentTo}</strong> has an account, a link is on its way. It works for 1 hour.</>}>Check your email</FormTitle>
        <p className="text-muted">Nothing after a few minutes? Look in spam, or <button type="button" className="font-medium text-accent hover:underline" onClick={() => setSentTo(null)}>try another address</button>.</p>
      </div>
    );
  }
  return (
    <>
      <FormTitle note="We'll email you a link to choose a new one.">Reset your password</FormTitle>
      <form method="post" noValidate onSubmit={onSubmit} className="grid gap-4">
        {failure && <Banner tone="danger">{failure}</Banner>}
        <Field label="Email" name="email" type="email" autoComplete="username" error={errors.email} />
        <Button type="submit" variant="primary" large pending={pending}>{pending ? "Sending…" : "Send link"}</Button>
      </form>
      <p className="mt-6"><TextLink href="/login">Back to sign in</TextLink></p>
    </>
  );
}
