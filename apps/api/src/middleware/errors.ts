import type { ErrorBody } from "@processpilot/contracts";
import type { ErrorRequestHandler, RequestHandler } from "express";
import { AppError } from "../lib/errors";

export const notFound: RequestHandler = () => { throw new AppError("NOT_FOUND", "There's nothing at this address."); };

/** The only place an error becomes a response. Unexpected errors are logged in full and described in general. */
export const errorHandler: ErrorRequestHandler = (thrown: unknown, req, res, next) => {
  if (res.headersSent) return next(thrown);
  const parserStatus = (thrown as { status?: number } | null)?.status;
  const error = thrown instanceof AppError ? thrown
    : parserStatus === 400 || parserStatus === 413 ? new AppError("VALIDATION_FAILED", parserStatus === 413 ? "That request is too large." : "The request isn't valid JSON.")
    : new AppError("INTERNAL", "Something went wrong on our side. Try again, and quote the request id if it keeps happening.", { cause: thrown });
  if (error.status >= 500) req.log.error(error.message, { code: error.code, error: error.cause ?? error });
  if (error.extra.retryAfter) res.setHeader("Retry-After", error.extra.retryAfter);
  const body: ErrorBody = { error: { code: error.code, message: error.message, details: error.extra.details, requestId: req.id } };
  res.status(error.status).json(body);
};
