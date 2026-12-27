import { buttonClass, Logo } from "@processpilot/ui";
import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-md px-6 py-24">
      <Logo />
      <h1 className="mt-10 text-title font-semibold">There&rsquo;s no page here</h1>
      <p className="mt-2 text-muted">The address may be mistyped, or the page has moved.</p>
      <Link href="/" className={buttonClass("secondary") + " mt-6"}>Go to the start page</Link>
    </main>
  );
}
