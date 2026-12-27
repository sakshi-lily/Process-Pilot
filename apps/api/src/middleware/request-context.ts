import { randomUUID } from "node:crypto";
import type { Logger } from "@processpilot/config";
import type { RequestHandler } from "express";

/** Gives each request an id and a logger, and writes one line when it ends. Query strings are left out: they can hold personal data. */
export const requestContext = (logger: Logger): RequestHandler => (req, res, next) => {
  const startedAt = performance.now();
  req.id = randomUUID();
  req.log = logger.child({ requestId: req.id });
  const path = req.path;
  res.setHeader("X-Request-Id", req.id);
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.on("finish", () => {
    if (path.startsWith("/api/v1/health")) return;
    req.log.info("request", { method: req.method, path, status: res.statusCode, durationMs: Math.round(performance.now() - startedAt), userId: req.userId, organizationId: req.tenant?.organizationId });
  });
  next();
};
