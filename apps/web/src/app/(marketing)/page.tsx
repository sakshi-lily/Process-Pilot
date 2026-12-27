import { buttonClass, Logo } from "@processpilot/ui";
import Link from "next/link";
import { ExecutionLine } from "@/features/executions/execution-line";
import { SentenceToWorkflow } from "@/features/marketing/sentence-to-workflow";
import { STEP_TYPES } from "@/features/steps/step-types";

const PROMISES = [
  ["You see every step first", "A description becomes a draft, never a running workflow. Read it, change it, test it, then publish."],
  ["It asks when it isn’t sure", "If you write “the operations team” and it doesn’t know who that is, it asks. It won’t guess an address."],
  ["People stay in charge", "Put an approval in front of anything that matters. The workflow waits, for days if it has to."],
];

const WIDE = "mx-auto max-w-[1200px] px-5 sm:px-8";
const H2 = "max-w-xl text-[1.75rem] leading-tight font-semibold tracking-[-0.02em]";

export default function LandingPage() {
  return (
    <>
      <header className={`${WIDE} flex h-18 items-center justify-between`}>
        <Link href="/" aria-label="ProcessPilot start page" className="flex"><Logo size={26} /></Link>
        <nav aria-label="Account" className="flex items-center gap-1 sm:gap-2"><Link href="/login" className={buttonClass("quiet")}>Sign in</Link><Link href="/register" className={`${buttonClass("primary")} max-sm:hidden`}>Create account</Link></nav>
      </header>
      <main>
        <section className={`${WIDE} pt-10 pb-20 sm:pt-16 sm:pb-28`}>
          <h1 className="max-w-3xl text-[2.125rem] leading-[1.1] font-semibold tracking-[-0.035em] text-balance sm:text-display">Describe a task in plain words. Get a workflow you can check.</h1>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-muted">ProcessPilot turns the work your team repeats into steps that run by themselves, and shows you exactly what each one did.</p>
          <div className="mt-7 mb-14 flex flex-wrap gap-3"><Link href="/register" className={buttonClass("primary", true)}>Create an account</Link><a href="#how" className={buttonClass("secondary", true)}>See how it works</a></div>
          <SentenceToWorkflow />
        </section>

        <section id="how" className="bg-rail py-20 text-rail-ink sm:py-24">
          <div className={WIDE}>
            <h2 className={H2}>Nothing runs until you say so</h2>
            <dl className="mt-10 grid gap-8 md:grid-cols-3 md:gap-0 md:divide-x md:divide-rail-active">
              {PROMISES.map(([title, text]) => <div key={title} className="md:px-8 md:first:pl-0 md:last:pr-0"><dt className="text-heading font-semibold">{title}</dt><dd className="mt-2 text-[0.9375rem] leading-relaxed text-rail-muted">{text}</dd></div>)}
            </dl>
          </div>
        </section>

        <section className={`${WIDE} grid items-center gap-x-16 gap-y-10 py-20 sm:py-28 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]`}>
          <div>
            <h2 className={H2}>When something breaks, you can see where</h2>
            <p className="mt-4 max-w-md text-base leading-relaxed text-muted">Every execution is one line. Problems that pass, like a slow server, are retried for you. For the ones that don&rsquo;t, you get the reason in words, and you continue from that step without repeating the ones before it.</p>
          </div>
          <figure className="rounded-panel border border-line p-5 sm:p-7">
            <ExecutionLine steps={[
              { name: "Order received", detail: "Webhook", mark: "succeeded", duration: "0.1 s" },
              { name: "Check the stock", detail: "Second try worked. The first timed out after 10 s", mark: "succeeded", duration: "10.6 s" },
              { name: "Post to the orders channel", detail: "Slack rejected the token. Reconnect Slack, then retry", mark: "failed", duration: "0.3 s" },
              { name: "Email the customer", detail: "Not reached", mark: "idle" },
            ]} />
            <figcaption className="mt-6 border-t border-line pt-4 text-ui text-muted">An example of a failed execution.</figcaption>
          </figure>
        </section>

        <section className="border-t border-line bg-canvas py-20 sm:py-24">
          <div className={WIDE}>
            <h2 className={H2}>Ten kinds of step, and most work fits</h2>
            <ul className="mt-10 grid gap-x-12 sm:grid-cols-2">
              {Object.values(STEP_TYPES).map(({ label, icon: Icon, does }) => (
                <li key={label} className="flex gap-3.5 border-t border-line py-4"><Icon size={18} strokeWidth={1.75} className={`mt-0.5 shrink-0 ${label === "AI agent" ? "text-ai" : ""}`} /><p className="text-[0.9375rem] leading-relaxed"><strong className="font-semibold">{label}.</strong> <span className="text-muted">{does}</span></p></li>
              ))}
            </ul>
          </div>
        </section>

        <section className={`${WIDE} flex flex-wrap items-center justify-between gap-6 py-16 sm:py-20`}>
          <h2 className={H2}>Start with one task you&rsquo;re tired of doing</h2>
          <Link href="/register" className={buttonClass("primary", true)}>Create an account</Link>
        </section>
      </main>
      <footer className="border-t border-line"><div className={`${WIDE} flex flex-wrap items-center justify-between gap-4 py-8 text-ui text-muted`}><Logo size={20} /><p>Describe it. Automate it. Scale it.</p></div></footer>
    </>
  );
}
