"use client";
import { loginInput } from "@processpilot/contracts";
import { Banner, Button, Field } from "@processpilot/ui";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { useForm } from "@/lib/use-form";
import { FormTitle, TextLink } from "./parts";

export function LoginForm({ next }: { next: string }) {
  const router = useRouter();
  const { onSubmit, errors, failure, pending } = useForm(loginInput, async (body) => { await api("POST", "/auth/login", { body }); router.replace(next); });
  return (
    <>
      <FormTitle>Sign in</FormTitle>
      {/* method="post" keeps a password out of the address bar if the form is sent before the page has loaded. */}
      <form method="post" noValidate onSubmit={onSubmit} className="grid gap-4">
        {failure && <Banner tone="danger">{failure}</Banner>}
        <Field label="Email" name="email" type="email" autoComplete="username" error={errors.email} />
        <Field label="Password" name="password" type="password" autoComplete="current-password" error={errors.password} aside={<span className="text-ui"><TextLink href="/forgot-password">Forgot it?</TextLink></span>} />
        <Button type="submit" variant="primary" large pending={pending} className="mt-1">{pending ? "Signing in…" : "Sign in"}</Button>
      </form>
      <p className="mt-6 text-muted">New here? <TextLink href="/register">Create an account</TextLink></p>
    </>
  );
}
