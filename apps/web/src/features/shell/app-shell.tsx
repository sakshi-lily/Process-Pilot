"use client";
import { Button, cx, Logo, Mark, Skeleton } from "@processpilot/ui";
import { LogOut, Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { messageOf } from "@/lib/api";
import { SessionProvider, useSession } from "@/lib/session";
import { NAVIGATION } from "./navigation";
import { VerifyEmailBanner } from "./verify-email-banner";

const ITEM = "flex h-8 w-full items-center gap-2.5 rounded-control px-2 text-ui font-medium transition-colors duration-150 pointer-coarse:h-11 focus-visible:outline-accent-on-dark";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <SessionProvider fallback={<LoadingShell />} failed={(error, retry) => (
      <main className="mx-auto max-w-md px-6 py-24">
        <Logo />
        <h1 className="mt-10 text-title font-semibold">We couldn&rsquo;t load your account</h1>
        <p className="mt-2 text-muted">{messageOf(error)}</p>
        <Button variant="primary" className="mt-6" onClick={retry}>Try again</Button>
      </main>
    )}>
      <Frame>{children}</Frame>
    </SessionProvider>
  );
}

const LoadingShell = () => (
  <div className="flex min-h-dvh bg-canvas" role="status" aria-label="Loading">
    <div className="hidden w-14 bg-rail md:block xl:w-50" />
    <div className="flex-1 p-4 md:p-8"><Skeleton className="h-7 w-40" /><Skeleton className="mt-8 h-64 w-full" /></div>
  </div>
);

function Frame({ children }: { children: ReactNode }) {
  const path = usePathname();
  const menu = useRef<HTMLDialogElement>(null);
  useEffect(() => { menu.current?.close(); }, [path]);
  return (
    <div className="min-h-dvh bg-canvas md:pl-14 xl:pl-50">
      <a href="#content" className="sr-only z-20 rounded-control bg-surface px-3 py-2 focus:not-sr-only focus:fixed focus:top-2 focus:left-2">Skip to content</a>
      <header className="flex h-14 items-center justify-between bg-rail px-4 md:hidden">
        <Link href="/dashboard" aria-label="Dashboard"><Logo size={20} onDark /></Link>
        <button type="button" aria-label="Open menu" onClick={() => menu.current?.showModal()} className="-mr-2 grid size-11 place-items-center text-rail-ink"><Menu size={20} /></button>
      </header>
      <aside className="fixed inset-y-0 left-0 hidden w-14 md:block xl:w-50"><Sidebar compact /></aside>
      {/* A native dialog keeps focus inside and closes with Escape. */}
      <dialog ref={menu} aria-label="Menu" onClick={(event) => { if (event.target === menu.current) menu.current.close(); }} className="fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-none w-72 max-w-none bg-rail p-0 backdrop:bg-ink/40 md:hidden">
        <button type="button" aria-label="Close menu" onClick={() => menu.current?.close()} className="absolute top-1.5 right-2 grid size-11 place-items-center text-rail-ink"><X size={20} /></button>
        <Sidebar />
      </dialog>
      <main id="content" className="mx-auto max-w-[1200px] px-4 py-6 md:px-8 md:py-8"><VerifyEmailBanner />{children}</main>
    </div>
  );
}

/** `compact` shows icons alone until the window is wide enough for words. */
function Sidebar({ compact = false }: { compact?: boolean }) {
  const path = usePathname();
  const { user, organization, organizations, chooseOrganization, signOut } = useSession();
  const [leaving, setLeaving] = useState<"no" | "pending" | "failed">("no");
  const words = compact ? "sr-only xl:not-sr-only xl:truncate" : "truncate";
  const only = compact ? "hidden xl:block" : "block";
  return (
    <div className="flex h-full flex-col bg-rail px-2.5 py-3.5 text-rail-muted">
      <div className="flex h-7 items-center px-2">{compact && <Mark size={20} onDark className="xl:hidden" />}<span className={only}><Logo size={20} onDark /></span></div>
      <div className={cx(only, "mt-4 px-2 text-ui")}>
        {organizations.length > 1 ? (
          <select aria-label="Organization" value={organization.id} onChange={(event) => chooseOrganization(event.target.value)} className="h-9 w-full rounded-control border border-rail-muted bg-rail px-2 text-rail-ink">
            {organizations.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
          </select>
        ) : <p className="truncate font-medium text-rail-ink" title={organization.name}>{organization.name}</p>}
      </div>
      <nav aria-label="Main" className="mt-4 grid gap-0.5">
        {NAVIGATION.map(({ href, label, icon: Icon }) => {
          const current = path === href || path.startsWith(`${href}/`);
          return <Link key={href} href={href} title={compact ? label : undefined} aria-current={current ? "page" : undefined} className={cx(ITEM, current ? "bg-rail-active text-rail-ink" : "hover:text-rail-ink")}><Icon size={16} strokeWidth={1.75} className="shrink-0" /><span className={words}>{label}</span></Link>;
        })}
      </nav>
      <div className="mt-auto">
        <div className={cx(only, "px-2 pb-2 text-ui")}><p className="truncate font-medium text-rail-ink">{user.name}</p><p className="truncate" title={user.email}>{user.email}</p></div>
        <button type="button" title={compact ? "Sign out" : undefined} disabled={leaving === "pending"} onClick={() => { setLeaving("pending"); signOut().catch(() => setLeaving("failed")); }} className={cx(ITEM, "hover:text-rail-ink")}>
          <LogOut size={16} strokeWidth={1.75} className="shrink-0" /><span className={words}>{leaving === "failed" ? "Didn't work. Try again" : leaving === "pending" ? "Signing out…" : "Sign out"}</span>
        </button>
      </div>
    </div>
  );
}
