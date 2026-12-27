"use client";
import { Banner, Button } from "@processpilot/ui";
import { useState } from "react";
import { api, messageOf } from "@/lib/api";
import { useSession } from "@/lib/session";

export function VerifyEmailBanner() {
  const { user } = useSession();
  const [state, setState] = useState<"idle" | "pending" | "sent">("idle");
  const [failure, setFailure] = useState<string | null>(null);
  if (user.emailVerified) return null;

  async function send() {
    setState("pending");
    setFailure(null);
    try { await api("POST", "/auth/resend-verification"); setState("sent"); }
    catch (error) { setFailure(messageOf(error)); setState("idle"); }
  }

  return (
    <Banner tone="warning" className="mb-6" action={state !== "sent" && <Button pending={state === "pending"} onClick={send}>{state === "pending" ? "Sending…" : "Send a new link"}</Button>}>
      {state === "sent" ? <>We sent a link to <strong className="font-medium">{user.email}</strong>.</>
        : failure ?? <>Confirm <strong className="font-medium">{user.email}</strong> with the link in your inbox.</>}
    </Banner>
  );
}
