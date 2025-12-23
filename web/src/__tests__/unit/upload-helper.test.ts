import { describe, expect, it, vi } from "vitest";

/**
 * Helper that mirrors the URL building logic in pitch.ts uploadPitch function.
 * Used to test the fix for the double-slash bug (//storage/).
 */
function buildUploadUrl(
  uploadUrlFromBackend: string,
  apiBaseUrl: string
): string {
  if (
    uploadUrlFromBackend.startsWith("http://") ||
    uploadUrlFromBackend.startsWith("https://")
  ) {
    // Use absolute URL directly, but ensure no double slashes in path
    return uploadUrlFromBackend.replace(/([^:]\/)\/+/g, "$1");
  } else {
    // Relative path: join safely
    const baseTrimmed = apiBaseUrl.replace(/\/+$/, "");
    const pathTrimmed = uploadUrlFromBackend.replace(/^\/+/, "");
    return `${baseTrimmed}/${pathTrimmed}`;
  }
}

describe("buildUploadUrl", () => {
  it("uses absolute URL directly without modification when correct", () => {
    const result = buildUploadUrl(
      "http://localhost:8000/storage/upload/pitch/abc/raw.mp4",
      "http://localhost:8000"
    );
    expect(result).toBe(
      "http://localhost:8000/storage/upload/pitch/abc/raw.mp4"
    );
  });

  it("fixes double slash in absolute URL (//storage/)", () => {
    const result = buildUploadUrl(
      "http://localhost:8000//storage/upload/pitch/abc/raw.mp4",
      "http://localhost:8000"
    );
    expect(result).toBe(
      "http://localhost:8000/storage/upload/pitch/abc/raw.mp4"
    );
    expect(result).not.toContain("//storage/");
  });

  it("joins relative path safely when base has trailing slash", () => {
    const result = buildUploadUrl(
      "/storage/upload/pitch/abc/raw.mp4",
      "http://localhost:8000/"
    );
    expect(result).toBe(
      "http://localhost:8000/storage/upload/pitch/abc/raw.mp4"
    );
    expect(result).not.toContain("//storage/");
  });

  it("joins relative path safely when path has leading slashes", () => {
    const result = buildUploadUrl(
      "///storage/upload/pitch/abc/raw.mp4",
      "http://localhost:8000"
    );
    expect(result).toBe(
      "http://localhost:8000/storage/upload/pitch/abc/raw.mp4"
    );
  });

  it("handles both trailing and leading slashes", () => {
    const result = buildUploadUrl(
      "//storage/upload/pitch/abc/raw.mov",
      "http://localhost:8000//"
    );
    expect(result).toBe(
      "http://localhost:8000/storage/upload/pitch/abc/raw.mov"
    );
  });
});

describe("uploadPitch helper", () => {
  it("uses PUT upload with correct headers and body", async () => {
    vi.resetModules();
    const { uploadPitch } = await import("@/lib/api/pitch");
    const putSpy = vi.fn();

    const uploadUrlResponse = new Response(
      JSON.stringify({
        object_key: "pitch/pitch-123/raw.mp4",
        upload_url:
          "http://localhost:8000/storage/upload/pitch/pitch-123/raw.mp4",
        method: "PUT",
        headers: { "Content-Type": "video/mp4" },
        max_upload_mb: 200,
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );

    const uploadResponse = new Response(
      JSON.stringify({
        object_key: "pitch/pitch-123/raw.mp4",
        bytes_written: 4,
      }),
      { status: 201, headers: { "Content-Type": "application/json" } }
    );

    vi.spyOn(global, "fetch").mockImplementation((url, options) => {
      if (typeof url === "string" && url.includes("/storage/upload/")) {
        putSpy(options);
        return Promise.resolve(uploadResponse);
      }
      return Promise.resolve(uploadUrlResponse);
    });

    const file = new File(["data"], "pitch.mp4", { type: "video/mp4" });
    const result = await uploadPitch("pitch-123", file);

    expect(result.object_key).toContain("pitch-123");
    expect(putSpy).toHaveBeenCalled();
    const putOptions = putSpy.mock.calls[0][0] as RequestInit;
    expect(putOptions.method).toBe("PUT");
    expect((putOptions.headers as Headers).get("Content-Type")).toBe(
      "video/mp4"
    );
    expect(putOptions.body).toBe(file);
  });

  it("surfaces upload errors", async () => {
    vi.resetModules();
    const { uploadPitch } = await import("@/lib/api/pitch");

    vi.spyOn(global, "fetch").mockImplementation((url) => {
      if (typeof url === "string" && url.includes("/storage/upload/")) {
        return Promise.resolve(new Response("fail", { status: 500 }));
      }
      return Promise.resolve(
        new Response(
          JSON.stringify({
            object_key: "pitch/pitch-err/raw.mp4",
            upload_url:
              "http://localhost:8000/storage/upload/pitch/pitch-err/raw.mp4",
            method: "PUT",
            headers: { "Content-Type": "video/mp4" },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      );
    });

    const file = new File(["data"], "pitch.mp4", { type: "video/mp4" });
    await expect(uploadPitch("pitch-err", file)).rejects.toBeInstanceOf(Error);
  });
});
