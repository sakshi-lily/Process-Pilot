import type { RequestHandler } from "express";
import { AppError } from "../lib/errors";

/** Cookies travel with requests other sites start, so a change must come from our own pages. Browsers always send Origin on these. */
export const sameOrigin = (appUrl: string): RequestHandler => {
  const allowed = new URL(appUrl).origin;
  return (req, _res, next) => {
    if (!["GET", "HEAD", "OPTIONS"].includes(req.method) && req.headers.origin !== allowed) throw new AppError("BAD_ORIGIN", "This request didn't come from ProcessPilot.");
    next();
  };
};
