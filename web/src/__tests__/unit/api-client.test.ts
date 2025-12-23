import { afterEach, describe, expect, it, vi } from "vitest";

describe("apiFetch", () => {
  const originalEnv = process.env.NEXT_PUBLIC_AUTH_MODE;

  afterEach(() => {
    process.env.NEXT_PUBLIC_AUTH_MODE = originalEnv;
    vi.resetModules();
    vi.restoreAllMocks();
  });

  it("does not attach auth header in dev mode", async () => {
    process.env.NEXT_PUBLIC_AUTH_MODE = "dev";
    const { apiFetch } = await import("@/lib/api/client");
    const fetchSpy = vi.spyOn(global, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    await apiFetch("/health");

    const headers = fetchSpy.mock.calls[0][1]?.headers as Headers;
    expect(headers?.get("Authorization")).toBeFalsy();
  });

  it("attaches auth header when auth mode is clerk and token present", async () => {
    process.env.NEXT_PUBLIC_AUTH_MODE = "clerk";
    const { apiFetch } = await import("@/lib/api/client");

    const fetchSpy = vi.spyOn(global, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    const getToken = vi.fn().mockResolvedValue("test-token");
    await apiFetch("/ideas", { getToken });

    const headers = fetchSpy.mock.calls[0][1]?.headers as Headers;
    expect(headers.get("Authorization")).toBe("Bearer test-token");
  });

  it("normalizes backend error shape", async () => {
    process.env.NEXT_PUBLIC_AUTH_MODE = "dev";
    const { apiFetch, ApiError } = await import("@/lib/api/client");

    vi.spyOn(global, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ error: { code: "BAD_REQUEST", message: "Nope" }, request_id: "req_123" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      }),
    );

    await expect(apiFetch("/ideas")).rejects.toMatchObject({
      constructor: ApiError,
      status: 400,
      code: "BAD_REQUEST",
      message: "Nope",
      requestId: "req_123",
    });
  });

  it("throws readable error on non-JSON response", async () => {
    process.env.NEXT_PUBLIC_AUTH_MODE = "dev";
    const { apiFetch, ApiError } = await import("@/lib/api/client");

    vi.spyOn(global, "fetch").mockResolvedValue(
      new Response("Server exploded", {
        status: 500,
        headers: { "Content-Type": "text/plain" },
      }),
    );

    await expect(apiFetch("/ideas")).rejects.toBeInstanceOf(ApiError);
  });
});
