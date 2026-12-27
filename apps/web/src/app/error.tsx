"use client";
import { Button, Logo } from "@processpilot/ui";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="mx-auto max-w-md px-6 py-24">
      <Logo />
      <h1 className="mt-10 text-title font-semibold">This page stopped working</h1>
      <p className="mt-2 text-muted">Nothing you saved is lost. Try again, or reload the page.{error.digest && ` If it keeps happening, quote ${error.digest}.`}</p>
      <Button variant="primary" className="mt-6" onClick={reset}>Try again</Button>
    </main>
  );
}
