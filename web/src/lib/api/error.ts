export type NormalizedError = {
  message: string;
  code?: string;
  status?: number;
  requestId?: string;
};

export function normalizeError(err: unknown): NormalizedError {
  if (!err) return { message: "Unknown error" };
  if (typeof err === "string") return { message: err };
  if (err instanceof Error) {
    const anyErr = err as { code?: string; status?: number; requestId?: string };
    return {
      message: err.message || "Request failed",
      code: anyErr.code,
      status: anyErr.status,
      requestId: anyErr.requestId,
    };
  }
  if (typeof err === "object") {
    const maybe = err as { error?: { message?: string; code?: string }; message?: string; code?: string; status?: number; request_id?: string; requestId?: string };
    return {
      message: maybe.error?.message || maybe.message || "Request failed",
      code: maybe.error?.code || maybe.code,
      status: maybe.status,
      requestId: maybe.request_id || maybe.requestId,
    };
  }
  return { message: "Request failed" };
}
