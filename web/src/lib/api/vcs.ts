import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { apiFetch } from "./client";
import { useApiAuth } from "./use-api-auth";
import { VCFirmSchema } from "../schemas/vc";
import type { TokenFetcher } from "./auth";

type CreateVCInput = {
  name: string;
  thesis?: string | null;
  sectors?: string[];
  stages?: string[];
  geos?: string[];
  ticket_min?: number | null;
  ticket_max?: number | null;
  url?: string | null;
};

const vcListKey = ["vcs"];

async function fetchVCs(getToken?: TokenFetcher) {
  const data = await apiFetch("/vcs", { getToken });
  const list = z.object({ items: z.array(VCFirmSchema) }).safeParse(data);
  if (list.success) return list.data.items;

  const arrayOnly = z.array(VCFirmSchema).safeParse(data);
  if (arrayOnly.success) return arrayOnly.data;

  throw list.error ?? arrayOnly.error;
}

async function createVC(input: CreateVCInput, getToken?: TokenFetcher) {
  const data = await apiFetch("/admin/vcs", {
    method: "POST",
    body: input,
    getToken,
  });
  return VCFirmSchema.parse(data);
}

async function updateVC(id: string, input: Partial<CreateVCInput>, getToken?: TokenFetcher) {
  const data = await apiFetch(`/admin/vcs/${id}`, {
    method: "PATCH",
    body: input,
    getToken,
  });
  return VCFirmSchema.parse(data);
}

async function deleteVC(id: string, getToken?: TokenFetcher) {
  await apiFetch(`/admin/vcs/${id}`, { method: "DELETE", getToken });
  return id;
}

export function useVCs() {
  const { getToken, isLoaded } = useApiAuth();
  return useQuery({
    queryKey: vcListKey,
    queryFn: () => fetchVCs(getToken),
    enabled: isLoaded,
  });
}

export function useCreateVC() {
  const { getToken } = useApiAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateVCInput) => createVC(input, getToken),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: vcListKey }),
  });
}

export function useUpdateVC() {
  const { getToken } = useApiAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: Partial<CreateVCInput> }) =>
      updateVC(id, input, getToken),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: vcListKey }),
  });
}

export function useDeleteVC() {
  const { getToken } = useApiAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteVC(id, getToken),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: vcListKey }),
  });
}
