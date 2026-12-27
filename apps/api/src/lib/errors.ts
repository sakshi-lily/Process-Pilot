import type { ErrorCode, FieldIssue } from "@processpilot/contracts";

const STATUS: Record<ErrorCode, number> = {
  VALIDATION_FAILED: 422, NOT_SIGNED_IN: 401, SESSION_EXPIRED: 401, INVALID_CREDENTIALS: 401, FORBIDDEN: 403, BAD_ORIGIN: 403,
  NOT_FOUND: 404, EMAIL_TAKEN: 409, LINK_INVALID: 410, RATE_LIMITED: 429, INTERNAL: 500, MAIL_FAILED: 502,
  MAIL_NOT_CONFIGURED: 503, SERVICE_UNAVAILABLE: 503,
};

/** An error whose message is written for the person using the product. Anything else becomes INTERNAL. */
export class AppError extends Error {
  readonly status: number;
  constructor(readonly code: ErrorCode, message: string, readonly extra: { details?: FieldIssue[]; retryAfter?: number; cause?: unknown } = {}) {
    super(message, { cause: extra.cause });
    this.status = STATUS[code];
  }
}
