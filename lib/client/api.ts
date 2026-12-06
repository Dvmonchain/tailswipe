"use client";

/** Error thrown by fetchJson, carrying the server's { error: { code, message } }. */
export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code: string,
    public readonly retryAfterSeconds: number | null,
  ) {
    super(message);
    this.name = "ApiError";
  }
  get isRateLimited() {
    return this.status === 429 || this.code === "UPSTREAM_RATE_LIMITED" || this.code === "RATE_LIMITED";
  }
}

export async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, init);
  } catch {
    throw new ApiError("You appear to be offline.", 0, "NETWORK", null);
  }
  if (res.ok) return (await res.json()) as T;
  let code = "HTTP_" + res.status;
  let message = `Request failed (${res.status})`;
  try {
    const body = (await res.json()) as { error?: { code?: string; message?: string } };
    if (body.error?.code) code = body.error.code;
    if (body.error?.message) message = body.error.message;
  } catch {
    // non-JSON error body
  }
  const ra = Number(res.headers.get("retry-after"));
  throw new ApiError(message, res.status, code, Number.isFinite(ra) && ra > 0 ? ra : null);
}
