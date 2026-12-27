"use client";
import { registerInput } from "@processpilot/contracts";
import { Banner, Button, Field } from "@processpilot/ui";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { useForm } from "@/lib/use-form";
import { FormTitle, TextLink } from "./parts";

export function RegisterForm() {
  const router = useRouter();
  const { onSubmit, errors, failure, pending } = useForm(registerInput, async (values) => {
    await api("POST", "/auth/register", { body: { ...values, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone } });
    router.replace("/dashboard");
  });
  return (
    <>
      <FormTitle note="You'll be the owner of a new organization.">Create an account</FormTitle>
      <form method="post" noValidate onSubmit={onSubmit} className="grid gap-4">
        {failure && <Banner tone="danger">{failure}</Banner>}
        <Field label="Your name" name="name" autoComplete="name" error={errors.name} />
        <Field label="Organization" name="organizationName" autoComplete="organization" hint="Your company or team. You can change it later." error={errors.organizationName} />
        <Field label="Work email" name="email" type="email" autoComplete="username" error={errors.email} />
        <Field label="Password" name="password" type="password" autoComplete="new-password" hint="At least 10 characters." error={errors.password} />
        <Button type="submit" variant="primary" large pending={pending} className="mt-1">{pending ? "Creating your account…" : "Create account"}</Button>
      </form>
      <p className="mt-6 text-muted">Already have one? <TextLink href="/login">Sign in</TextLink></p>
    </>
  );
}
