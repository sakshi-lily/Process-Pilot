import { Router } from "express";

/** Live: the process answers. Ready: it can do its job, so a load balancer may send it traffic. */
export function healthRoutes(checks: Record<string, () => Promise<unknown>>) {
  const router = Router();
  router.get("/live", (_req, res) => { res.json({ status: "ok" }); });
  router.get("/ready", async (req, res) => {
    const names = Object.keys(checks);
    const results = await Promise.allSettled(names.map((name) => checks[name]!()));
    const failed = names.filter((_, i) => results[i]!.status === "rejected");
    if (failed.length > 0) req.log.warn("not ready", { failed });
    res.status(failed.length > 0 ? 503 : 200).json({ status: failed.length > 0 ? "unavailable" : "ok", failed });
  });
  return router;
}
