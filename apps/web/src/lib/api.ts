import type { ErrorBody, ErrorCode, FieldIssue } from "@processpilot/contracts";

export class ApiError extends Error {
  constructor(readonly code: ErrorCode | "NETWORK", message: string, readonly details: FieldIssue[] = []) { super(message); }
}

interface Options { body?: unknown; organizationId?: string; signal?: AbortSignal }

async function send(method: string, path: string, { body, organizationId, signal }: Options): Promise<Response> {
  try {
    return await fetch(`/api/v1${path}`, {
      method, signal, credentials: "same-origin", body: body === undefined ? undefined : JSON.stringify(body),
      headers: { ...(body !== undefined && { "Content-Type": "application/json" }), ...(organizationId && { "X-Organization-Id": organizationId }) },
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new ApiError("NETWORK", "We couldn't reach ProcessPilot. Check your connection and try again.");
  }
}

/** Requests that fail together share one refresh. */
let refreshing: Promise<boolean> | null = null;
const refresh = () => (refreshing ??= send("POST", "/auth/refresh", {}).then((r) => r.ok, () => false).finally(() => { refreshing = null; }));

export async function api<T = void>(method: "GET" | "POST" | "PATCH" | "PUT" | "DELETE", path: string, options: Options = {}): Promise<T> {
  let response = await send(method, path, options);
  let failure = response.ok ? null : ((await response.json().catch(() => null)) as ErrorBody | null);
  if (failure?.error.code === "NOT_SIGNED_IN" && (await refresh())) {
    response = await send(method, path, options);
    failure = response.ok ? null : ((await response.json().catch(() => null)) as ErrorBody | null);
  }
  if (!response.ok) throw new ApiError(failure?.error.code ?? "SERVICE_UNAVAILABLE", failure?.error.message ?? "ProcessPilot isn't answering right now. Try again in a minute.", failure?.error.details);
  const text = await response.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

export const messageOf = (error: unknown) => (error instanceof ApiError ? error.message : "Something went wrong. Try again.");
