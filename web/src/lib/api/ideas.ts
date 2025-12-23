import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { apiFetch } from "./client";
import { useApiAuth } from "./use-api-auth";
import {
  IdeaDetailSchema,
  IdeaListResponseSchema,
  IdeaPayloadSchema,
  IdeaSchema,
  IdeaScoreSchema,
  IdeaScoreStatusSchema,
} from "../schemas/idea";
import { MatchSchema } from "../schemas/vc";
import type { TokenFetcher } from "./auth";

const ideaListKey = ["ideas"];

async function fetchIdeas(params: { limit?: number; offset?: number }, getToken?: TokenFetcher) {
  const data = await apiFetch("/ideas", { query: params, getToken });
  return IdeaListResponseSchema.parse(data);
}

async function fetchIdea(id: string, getToken?: TokenFetcher) {
  const data = await apiFetch(`/ideas/${id}`, { getToken });
  return IdeaDetailSchema.parse(data);
}

type CreateIdeaInput = {
  title: string;
  stage?: string;
  geo?: string;
  payload: z.infer<typeof IdeaPayloadSchema>;
};

async function createIdea(input: CreateIdeaInput, getToken?: TokenFetcher) {
  const payload = IdeaPayloadSchema.parse(input.payload);
  const data = await apiFetch("/ideas", {
    method: "POST",
    body: {
      title: input.title,
      payload,
      stage: input.stage,
      geo: input.geo,
    },
    getToken,
  });
  const ideaWithPayload = {
    ...(data as Record<string, unknown>),
    payload: (data as Record<string, unknown>)?.payload ?? payload,
  };
  return IdeaSchema.parse(ideaWithPayload);
}

async function scoreIdea(id: string, getToken?: TokenFetcher) {
  return apiFetch<{ job_id: string; status: string }>(`/ideas/${id}/score`, { method: "POST", getToken });
}

async function fetchIdeaScore(id: string, getToken?: TokenFetcher) {
  const data = await apiFetch(`/ideas/${id}/score`, { getToken });
  return IdeaScoreStatusSchema.parse(data);
}

async function fetchMatches(id: string, getToken?: TokenFetcher) {
  const data = await apiFetch(`/ideas/${id}/matches`, { getToken });
  const parsed = z
    .object({
      items: z.array(MatchSchema),
    })
    .parse(data);
  return parsed.items;
}

async function refreshMatches(id: string, getToken?: TokenFetcher) {
  return apiFetch<{ job_id: string; status: string }>(`/ideas/${id}/matches/refresh`, { method: "POST", getToken });
}

export function useIdeas(params: { limit?: number; offset?: number } = {}) {
  const { getToken, isLoaded } = useApiAuth();
  return useQuery({
    queryKey: [...ideaListKey, params],
    queryFn: () => fetchIdeas(params, getToken),
    enabled: isLoaded,
  });
}

export function useCreateIdea() {
  const { getToken } = useApiAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CreateIdeaInput) => createIdea(input, getToken),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ideaListKey });
    },
  });
}

export function useIdea(id: string | undefined) {
  const { getToken, isLoaded } = useApiAuth();
  return useQuery({
    queryKey: ["idea", id],
    queryFn: () => fetchIdea(id as string, getToken),
    enabled: Boolean(id) && isLoaded,
  });
}

export function useScoreIdea(id: string | undefined) {
  const { getToken } = useApiAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => scoreIdea(id as string, getToken),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["idea", id] });
      queryClient.invalidateQueries({ queryKey: ["idea-score", id] });
    },
  });
}

export function useIdeaScore(id: string | undefined) {
  const { getToken, isLoaded } = useApiAuth();
  return useQuery({
    queryKey: ["idea-score", id],
    queryFn: () => fetchIdeaScore(id as string, getToken),
    enabled: Boolean(id) && isLoaded,
    refetchInterval: (query) => {
      const status = (query.state.data as z.infer<typeof IdeaScoreStatusSchema> | undefined)?.status;
      return ["queued", "running", "processing"].includes(status ?? "") ? 3000 : false;
    },
  });
}

export function useMatches(id: string | undefined) {
  const { getToken, isLoaded } = useApiAuth();
  return useQuery({
    queryKey: ["idea-matches", id],
    queryFn: () => fetchMatches(id as string, getToken),
    enabled: Boolean(id) && isLoaded,
  });
}

export function useRefreshMatches(id: string | undefined) {
  const { getToken } = useApiAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => refreshMatches(id as string, getToken),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["idea-matches", id] });
      queryClient.invalidateQueries({ queryKey: ["idea-score", id] });
    },
  });
}

export function useLatestScoreOnly(id: string | undefined) {
  const { data } = useIdeaScore(id);
  const latest = data?.latest_score;
  return latest ? IdeaScoreSchema.parse(latest) : null;
}
