import { API_BASE_URL } from "../config";
import { getAuthHeaders, type TokenFetcher } from "./auth";

export type ApiRequestOptions = {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  headers?: HeadersInit;
  query?: Record<string, string | number | boolean | undefined | null>;
  body?: unknown;
  getToken?: TokenFetcher;
};

type ApiErrorPayload = {
  error?: {
    code?: string;
    message?: string;
    details?: Record<string, unknown>;
  };
  request_id?: string;
};

export class ApiError extends Error {
  status: number;
  code?: string;
  details?: Record<string, unknown>;
  requestId?: string;

  constructor(message: string, status: number, payload?: ApiErrorPayload) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = payload?.error?.code;
    this.details = payload?.error?.details;
    this.requestId = payload?.request_id;
  }
}

function buildUrl(path: string, query?: ApiRequestOptions["query"]) {
  const sanitizedPath = path.startsWith("http")
    ? path
    : `${API_BASE_URL.replace(/\/$/, "")}/${path.replace(/^\//, "")}`;

  if (!query) return sanitizedPath;

  const url = new URL(sanitizedPath);
  Object.entries(query).forEach(([key, value]) => {
    if (value === undefined || value === null) return;
    url.searchParams.set(key, String(value));
  });
  return url.toString();
}

async function parseJsonSafe(response: Response) {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

export async function apiFetch<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const { method = "GET", query, body, headers: headersInit, getToken } = options;

  const headers = new Headers(headersInit);
  headers.set("Accept", "application/json");
  const url = buildUrl(path, query);

  if (body !== undefined && !(body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }

  const authHeaders = await getAuthHeaders(getToken);
  Object.entries(authHeaders).forEach(([key, value]) => {
    headers.set(key, value);
  });

  const response = await fetch(url, {
    method,
    headers,
    body: body === undefined || body instanceof FormData ? (body as BodyInit | undefined) : JSON.stringify(body),
    cache: "no-store",
  });

  if (!response.ok) {
    const payload = (await parseJsonSafe(response)) as ApiErrorPayload | null;
    const message =
      payload?.error?.message ||
      payload?.error?.code ||
      `Request failed with status ${response.status}`;
    throw new ApiError(message, response.status, payload || undefined);
  }

  const contentType = response.headers.get("Content-Type");
  if (contentType?.includes("application/json")) {
    return (await response.json()) as T;
  }

  return (await response.text()) as unknown as T;
}
