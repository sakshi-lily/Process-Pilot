import { Logo } from "@processpilot/ui";
import Link from "next/link";
import type { ReactNode } from "react";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="dot-grid flex min-h-dvh flex-col items-center px-4 py-10 sm:py-20">
      <Link href="/" aria-label="ProcessPilot start page"><Logo size={26} /></Link>
      <main className="mt-8 w-full max-w-[400px] rounded-panel border border-line bg-surface p-6 sm:p-8">{children}</main>
    </div>
  );
}
