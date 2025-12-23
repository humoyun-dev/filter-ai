import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { apiFetch } from "./client";
import { useApiAuth } from "./use-api-auth";
import {
  PitchHighlightSchema,
  PitchMetricsSchema,
  PitchResultSchema,
  PitchScoresSchema,
  PitchSessionSchema,
} from "../schemas/pitch";
import { ApiError } from "./client";
import { API_BASE_URL } from "../config";
import { getAuthHeaders, type TokenFetcher } from "./auth";
import { joinApiUrl } from "./url";

const pitchSessionListKey = ["pitch-sessions"];

function normalizeContentType(type?: string | null) {
  if (!type) return "video/mp4";
  const base = type.split(";")[0]?.trim();
  return base || "video/mp4";
}

async function fetchPitchSessions(getToken?: TokenFetcher) {
  let data: unknown;
  try {
    data = await apiFetch("/pitch-sessions", { getToken });
  } catch (error) {
    if (error instanceof ApiError && error.status === 405) {
      // Backend may not expose list endpoint in some modes; fall back to empty list.
      return [];
    }
    throw error;
  }
  const list = z.object({ items: z.array(PitchSessionSchema) }).safeParse(data);
  if (list.success) return list.data.items;

  const arrayOnly = z.array(PitchSessionSchema).safeParse(data);
  if (arrayOnly.success) return arrayOnly.data;

  throw list.error ?? arrayOnly.error;
}

async function fetchPitchSession(id: string, getToken?: TokenFetcher) {
  const data = await apiFetch(`/pitch-sessions/${id}`, { getToken });
  return PitchSessionSchema.parse(data);
}

async function createPitchSession(
  input: { title: string; content_type: string },
  getToken?: TokenFetcher
) {
  const contentType = normalizeContentType(input.content_type);
  const data = await apiFetch("/pitch-sessions", {
    method: "POST",
    body: { ...input, content_type: contentType },
    getToken,
  });
  return PitchSessionSchema.parse(data);
}

async function getUploadUrl(
  sessionId: string,
  contentType: string,
  getToken?: TokenFetcher
) {
  const data = await apiFetch(`/pitch-sessions/${sessionId}/upload-url`, {
    method: "POST",
    body: { content_type: contentType },
    getToken,
  });
  return z
    .object({
      object_key: z.string(),
      upload_url: z.string(),
      method: z.string(),
      headers: z.record(z.string(), z.string()).optional(),
      max_upload_mb: z.number().optional(),
    })
    .parse(data);
}

export async function uploadPitch(
  sessionId: string,
  file: File,
  getToken?: TokenFetcher
): Promise<{ object_key: string; bytes_written: number }> {
  const contentType = normalizeContentType(file.type);
  const uploadDetails = await getUploadUrl(sessionId, contentType, getToken);
  const headers = new Headers(uploadDetails.headers);
  if (!headers.has("Content-Type")) {
    headers.set("Content-Type", contentType);
  } else if (headers.get("Content-Type")) {
    headers.set(
      "Content-Type",
      normalizeContentType(headers.get("Content-Type"))
    );
  }

  // Normalize upload URL (absolute or relative) and remove accidental double slashes.
  const uploadUrl = joinApiUrl(API_BASE_URL, uploadDetails.upload_url);

  // Attach auth header for storage PUT if required (Clerk mode).
  const authHeaders = await getAuthHeaders(getToken);
  Object.entries(authHeaders).forEach(([key, value]) =>
    headers.set(key, value)
  );

  if (process.env.NODE_ENV === "development") {
    console.debug("[uploadPitch] PUT URL:", uploadUrl);
  }

  const response = await fetch(uploadUrl, {
    method: "PUT",
    headers,
    body: file,
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(text || "Upload failed");
  }

  const data = await response.json().catch(() => null);
  return (
    data || {
      object_key: uploadDetails.object_key,
      bytes_written: file.size,
    }
  );
}

async function startPitchAnalysis(
  sessionId: string,
  options: { force?: boolean } = {},
  getToken?: TokenFetcher
) {
  const query = options.force ? "?force=1" : "";
  return apiFetch<{ job_id?: string; status: string; error_code?: string; error_message?: string }>(
    `/pitch-sessions/${sessionId}/start-analysis${query}`,
    {
      method: "POST",
      getToken,
    }
  );
}

async function fetchPitchResult(sessionId: string, getToken?: TokenFetcher) {
  try {
    const data = await apiFetch(`/pitch-sessions/${sessionId}/result`, {
      getToken,
    });
    return PitchResultSchema.parse(data);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return { status: "processing" } as z.infer<typeof PitchResultSchema>;
    }
    throw error;
  }
}

export function usePitchSessions(params: { limit?: number } = {}) {
  const { getToken, isLoaded } = useApiAuth();
  return useQuery({
    queryKey: [...pitchSessionListKey, params],
    queryFn: async () => {
      const items = await fetchPitchSessions(getToken);
      // Apply limit client-side since backend may not support it
      return { items: params.limit ? items.slice(0, params.limit) : items };
    },
    enabled: isLoaded,
  });
}

export function usePitchSession(id: string | undefined) {
  const { getToken, isLoaded } = useApiAuth();
  return useQuery({
    queryKey: ["pitch-session", id],
    queryFn: () => fetchPitchSession(id as string, getToken),
    enabled: Boolean(id) && isLoaded,
    refetchInterval: (query) => {
      const status = (query.state.data as PitchSession | undefined)?.status;
      return status && ["queued", "processing", "running"].includes(status) ? 1000 : false;
    },
  });
}

export function useCreatePitchSession() {
  const { getToken } = useApiAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { title: string; content_type: string }) =>
      createPitchSession(input, getToken),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: pitchSessionListKey });
    },
  });
}

export function useUploadPitch() {
  const { getToken } = useApiAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { sessionId: string; file: File }) =>
      uploadPitch(input.sessionId, input.file, getToken),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: ["pitch-session", variables.sessionId],
      });
      queryClient.invalidateQueries({ queryKey: pitchSessionListKey });
    },
  });
}

export function useStartPitchAnalysis() {
  const { getToken } = useApiAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { sessionId: string; force?: boolean }) =>
      startPitchAnalysis(input.sessionId, { force: input.force }, getToken),
    onSuccess: (_data, input) => {
      queryClient.invalidateQueries({ queryKey: ["pitch-result", input.sessionId] });
      queryClient.invalidateQueries({ queryKey: ["pitch-session", input.sessionId] });
    },
  });
}

export function usePitchResultPolling(id: string | undefined) {
  const { getToken, isLoaded } = useApiAuth();
  return useQuery({
    queryKey: ["pitch-result", id],
    queryFn: () => fetchPitchResult(id as string, getToken),
    enabled: Boolean(id) && isLoaded,
    refetchInterval: (query) => {
      const status = (
        query.state.data as z.infer<typeof PitchResultSchema> | undefined
      )?.status;
      return ["queued", "running", "processing"].includes(status ?? "")
        ? 2000
        : false;
    },
  });
}

export function usePitchResultMetrics(id: string | undefined) {
  const { data } = usePitchResultPolling(id);
  return {
    status: data?.status,
    metrics: data
      ? PitchMetricsSchema.partial().parse(data.metrics ?? {})
      : undefined,
    scores: data
      ? PitchScoresSchema.partial().parse(data.scores ?? {})
      : undefined,
    highlights: data
      ? z.array(PitchHighlightSchema).parse(data.highlights ?? [])
      : [],
    tips: data?.tips ?? [],
  };
}
