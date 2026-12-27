import { Button } from "@processpilot/ui";
import { Plus } from "lucide-react";

/** Phase 3 enables the button, once there is a builder for it to open. */
export function FirstVisit() {
  return (
    <section className="dot-grid rounded-panel border border-line px-5 py-12 sm:px-10">
      <div className="max-w-md rounded-panel border border-line-strong bg-surface p-5">
        <h2 className="text-heading font-semibold">No workflows yet</h2>
        <p className="mt-1 text-muted">Once one runs, this page shows what succeeded, what failed and when.</p>
        <Button variant="primary" disabled className="mt-4" aria-describedby="builder-note"><Plus size={16} />New workflow</Button>
        <p id="builder-note" className="mt-2 text-ui text-muted">The workflow builder isn&rsquo;t available yet.</p>
      </div>
    </section>
  );
}
