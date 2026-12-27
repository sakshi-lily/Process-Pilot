"use client";
import { type ReactNode, useEffect, useState } from "react";
import Link from "next/link";

export const FormTitle = ({ children, note }: { children: ReactNode; note?: ReactNode }) => (
  <div className="mb-6"><h1 className="text-title font-semibold tracking-[-0.02em]">{children}</h1>{note && <p className="mt-1.5 text-muted">{note}</p>}</div>
);

export const TextLink = ({ href, children }: { href: string; children: ReactNode }) => (
  <Link href={href} className="font-medium text-accent underline-offset-2 hover:underline">{children}</Link>
);

/** Reads the token after the # in an emailed link, then removes it from the address bar and history. */
export function useLinkToken() {
  const [token, setToken] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    const value = window.location.hash.slice(1);
    if (value) window.history.replaceState(null, "", window.location.pathname);
    // In development React runs effects twice; the second run finds the hash gone and must keep the token.
    setToken((current) => current || value || null);
  }, []);
  return token;
}
