"use client";
import { Banner, Button } from "@processpilot/ui";
import { useState } from "react";
import { api, messageOf } from "@/lib/api";
import { FormTitle, TextLink, useLinkToken } from "./parts";

/** Waits for a click, because mail scanners open links and would use the token up. */
export function VerifyEmail() {
  const token = useLinkToken();
  const [state, setState] = useState<"idle" | "pending" | "done">("idle");
  const [failure, setFailure] = useState<string | null>(null);

  async function confirm() {
    setState("pending");
    setFailure(null);
    try { await api("POST", "/auth/verify-email", { body: { token } }); setState("done"); }
    catch (error) { setFailure(messageOf(error)); setState("idle"); }
  }

  if (state === "done") return <div role="status"><FormTitle note="Thanks. Your account is set up.">Email confirmed</FormTitle><TextLink href="/dashboard">Open your dashboard</TextLink></div>;
  if (token === null) return <><FormTitle note="Open the link from your email again, or send a new one from your dashboard.">This link is incomplete</FormTitle><TextLink href="/dashboard">Open your dashboard</TextLink></>;
  return (
    <>
      <FormTitle note="One click and you're done.">Confirm your email</FormTitle>
      {failure && <Banner tone="danger" className="mb-4">{failure}</Banner>}
      <Button variant="primary" large pending={state === "pending" || token === undefined} onClick={confirm} className="w-full">{state === "pending" ? "Confirming…" : "Confirm email"}</Button>
    </>
  );
}
