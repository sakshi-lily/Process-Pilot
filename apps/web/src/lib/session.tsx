"use client";
import type { CurrentUser, Membership } from "@processpilot/contracts";
import { usePathname, useRouter } from "next/navigation";
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api, ApiError } from "./api";
import { useRequest } from "./use-request";

interface Session { user: CurrentUser["user"]; organizations: Membership[]; organization: Membership; chooseOrganization: (id: string) => void; reload: () => void; signOut: () => Promise<void> }
const SessionContext = createContext<Session | null>(null);
const KEY = "pp.organization";

export function useSession(): Session {
  const session = useContext(SessionContext);
  if (!session) throw new Error("useSession needs SessionProvider");
  return session;
}

/** `fallback` shows until the person is known; `failed` when that cannot be found out. */
export function SessionProvider({ children, fallback, failed }: { children: ReactNode; fallback: ReactNode; failed: (error: unknown, retry: () => void) => ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const load = useCallback((signal: AbortSignal) => api<CurrentUser>("GET", "/auth/me", { signal }), []);
  const request = useRequest(load);
  const [chosen, setChosen] = useState<string | null>(null);
  useEffect(() => { try { setChosen(localStorage.getItem(KEY)); } catch { /* Storage can be blocked; the first organization is used. */ } }, []);

  const signedOut = request.status === "failed" && request.error instanceof ApiError && request.error.code === "NOT_SIGNED_IN";
  useEffect(() => { if (signedOut) router.replace(`/login?next=${encodeURIComponent(path)}`); }, [signedOut, router, path]);

  const { data, reload } = request;
  const session = useMemo<Session | null>(() => {
    const organization = data?.organizations.find((o) => o.id === chosen) ?? data?.organizations[0];
    if (!data || !organization) return null;
    return {
      user: data.user, organizations: data.organizations, organization, reload,
      chooseOrganization: (id) => { setChosen(id); try { localStorage.setItem(KEY, id); } catch { /* Lasts until the page reloads. */ } },
      signOut: async () => { await api("POST", "/auth/logout"); router.replace("/login"); },
    };
  }, [data, chosen, reload, router]);

  if (signedOut) return fallback;
  if (session) return <SessionContext value={session}>{children}</SessionContext>;
  if (request.status === "loading") return fallback;
  return failed(request.status === "failed" ? request.error : new Error("No organization"), reload);
}
