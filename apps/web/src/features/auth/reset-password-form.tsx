"use client";
import { resetPasswordInput } from "@processpilot/contracts";
import { Banner, Button, Field } from "@processpilot/ui";
import { useMemo, useState } from "react";
import { api } from "@/lib/api";
import { useForm } from "@/lib/use-form";
import { FormTitle, TextLink, useLinkToken } from "./parts";

const passwordOnly = resetPasswordInput.pick({ password: true });

export function ResetPasswordForm() {
  const token = useLinkToken();
  const [done, setDone] = useState(false);
  const { onSubmit, errors, failure, pending } = useForm(passwordOnly, async ({ password }) => { await api("POST", "/auth/reset-password", { body: { token, password } }); setDone(true); });
  const title = useMemo(() => <FormTitle note="You'll be signed out everywhere else.">Choose a new password</FormTitle>, []);

  if (done) return <div role="status"><FormTitle note="Your other sessions have been signed out.">Password changed</FormTitle><TextLink href="/login">Sign in with your new password</TextLink></div>;
  if (token === undefined) return title;
  if (token === null) return <><FormTitle note="Open the link from your email again, or ask for a new one.">This link is incomplete</FormTitle><TextLink href="/forgot-password">Send a new link</TextLink></>;
  return (
    <>
      {title}
      <form method="post" noValidate onSubmit={onSubmit} className="grid gap-4">
        {failure && <Banner tone="danger" action={<TextLink href="/forgot-password">Send a new link</TextLink>}>{failure}</Banner>}
        <Field label="New password" name="password" type="password" autoComplete="new-password" hint="At least 10 characters." error={errors.password} />
        <Button type="submit" variant="primary" large pending={pending}>{pending ? "Saving…" : "Change password"}</Button>
      </form>
    </>
  );
}
