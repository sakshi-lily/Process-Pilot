"use client";
import { can, type OrganizationDetails, profileInput, updateOrganizationInput } from "@processpilot/contracts";
import { Banner, Button, Field, SelectField, Skeleton } from "@processpilot/ui";
import { useRouter } from "next/navigation";
import { type ReactNode, useCallback, useMemo, useState } from "react";
import { api, messageOf } from "@/lib/api";
import { useSession } from "@/lib/session";
import { useForm } from "@/lib/use-form";
import { useRequest } from "@/lib/use-request";

export function SettingsPage() {
  const { organization, user } = useSession();
  const load = useCallback((signal: AbortSignal) => api<OrganizationDetails>("GET", "/organization", { organizationId: organization.id, signal }), [organization.id]);
  const request = useRequest(load);
  return (
    <>
      <h1 className="mb-6 text-title font-semibold tracking-[-0.02em]">Settings</h1>
      <div className="divide-y divide-line rounded-panel border border-line bg-surface">
        <Section title="Organization" note="The time zone decides when a day starts in charts and schedules.">
          {request.data ? <OrganizationForm key={request.data.id} details={request.data} />
            : request.status === "failed" ? <Banner tone="danger" action={<Button onClick={request.reload}>Try again</Button>}>{messageOf(request.error)}</Banner>
            : <div role="status" aria-label="Loading" className="grid gap-4"><Skeleton className="h-10" /><Skeleton className="h-10" /></div>}
        </Section>
        <Section title="Profile" note="Your name appears beside the workflows you change and the approvals you decide."><ProfileForm key={user.id} /></Section>
        <Section title="Sessions" note="Use this if you've lost a device or signed in on one that isn't yours."><SignOutEverywhere /></Section>
      </div>
    </>
  );
}

const Section = ({ title, note, children }: { title: string; note: string; children: ReactNode }) => (
  <section className="grid grid-cols-1 gap-x-10 gap-y-4 p-5 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:p-6">
    <div><h2 className="font-semibold">{title}</h2><p className="mt-1 max-w-sm text-ui text-muted">{note}</p></div>
    <div className="max-w-md">{children}</div>
  </section>
);

function SaveRow({ pending, saved, disabled }: { pending: boolean; saved: boolean; disabled?: boolean }) {
  return <div className="flex items-center gap-3"><Button type="submit" variant="primary" pending={pending} disabled={disabled}>{pending ? "Saving…" : "Save"}</Button><span role="status" className="text-ui text-success">{saved && !pending && "Saved"}</span></div>;
}

function OrganizationForm({ details }: { details: OrganizationDetails }) {
  const { organization, reload } = useSession();
  const [saved, setSaved] = useState(false);
  const allowed = can(organization.role, "organization.update");
  // The stored zone may be an older name that this browser no longer lists.
  const zones = useMemo(() => [...new Set([details.timezone, "UTC", ...Intl.supportedValuesOf("timeZone")])].sort(), [details.timezone]);
  const { onSubmit, errors, failure, pending } = useForm(updateOrganizationInput, async (body) => {
    await api("PATCH", "/organization", { body, organizationId: organization.id });
    setSaved(true);
    reload();
  });
  return (
    <form noValidate onSubmit={onSubmit} onChange={() => setSaved(false)} className="grid gap-4">
      {failure && <Banner tone="danger">{failure}</Banner>}
      <Field label="Name" name="name" defaultValue={details.name} disabled={!allowed} error={errors.name} />
      <SelectField label="Time zone" name="timezone" defaultValue={details.timezone} disabled={!allowed} error={errors.timezone}>{zones.map((zone) => <option key={zone} value={zone}>{zone.replaceAll("_", " ")}</option>)}</SelectField>
      {allowed ? <SaveRow pending={pending} saved={saved} /> : <p className="text-ui text-muted">Only owners and admins can change these.</p>}
    </form>
  );
}

function ProfileForm() {
  const { user, reload } = useSession();
  const [saved, setSaved] = useState(false);
  const { onSubmit, errors, failure, pending } = useForm(profileInput, async (body) => { await api("PATCH", "/auth/me", { body }); setSaved(true); reload(); });
  return (
    <form noValidate onSubmit={onSubmit} onChange={() => setSaved(false)} className="grid gap-4">
      {failure && <Banner tone="danger">{failure}</Banner>}
      <Field label="Your name" name="name" autoComplete="name" defaultValue={user.name} error={errors.name} />
      <p className="text-ui"><span className="block font-medium">Email</span><span className="text-muted">{user.email}</span></p>
      <SaveRow pending={pending} saved={saved} />
    </form>
  );
}

function SignOutEverywhere() {
  const router = useRouter();
  const [step, setStep] = useState<"idle" | "confirm" | "pending">("idle");
  const [failure, setFailure] = useState<string | null>(null);
  async function signOut() {
    setStep("pending");
    try { await api("POST", "/auth/logout-everywhere"); router.replace("/login"); }
    catch (error) { setFailure(messageOf(error)); setStep("idle"); }
  }
  if (step === "idle") return <div className="grid justify-items-start gap-3">{failure && <Banner tone="danger">{failure}</Banner>}<Button onClick={() => setStep("confirm")}>Sign out everywhere</Button></div>;
  return (
    <div>
      <p className="mb-3">This ends every session, including this one. Other devices may keep working for up to 15 minutes.</p>
      <div className="flex gap-2"><Button variant="danger" pending={step === "pending"} onClick={signOut} autoFocus>{step === "pending" ? "Signing out…" : "Sign out everywhere"}</Button><Button variant="quiet" onClick={() => setStep("idle")}>Cancel</Button></div>
    </div>
  );
}
