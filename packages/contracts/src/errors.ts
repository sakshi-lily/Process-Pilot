export interface FieldIssue { field: string; message: string }

export type ErrorCode =
  | "VALIDATION_FAILED" | "NOT_SIGNED_IN" | "SESSION_EXPIRED" | "INVALID_CREDENTIALS" | "FORBIDDEN" | "NOT_FOUND"
  | "EMAIL_TAKEN" | "LINK_INVALID" | "RATE_LIMITED" | "MAIL_NOT_CONFIGURED" | "MAIL_FAILED"
  | "BAD_ORIGIN" | "SERVICE_UNAVAILABLE" | "INTERNAL";

export interface ErrorBody {
  error: { code: ErrorCode; message: string; details?: FieldIssue[]; requestId: string };
}
