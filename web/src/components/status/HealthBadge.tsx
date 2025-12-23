"use client";

import { useQuery } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { apiFetch } from "@/lib/api/client";
import { useApiAuth } from "@/lib/api/use-api-auth";

export function HealthBadge() {
  const { getToken } = useApiAuth();
  const { data, isLoading, isError } = useQuery({
    queryKey: ["health"],
    queryFn: () => apiFetch<{ status: string }>("/health", { getToken }),
    staleTime: 30_000,
  });

  if (isLoading) {
    return <Badge variant="outline">Checking...</Badge>;
  }
  if (isError) {
    return (
      <Badge variant="destructive" className="gap-1">
        Offline
      </Badge>
    );
  }
  return (
    <Badge variant="secondary" className="bg-emerald-50 text-emerald-700">
      Connected • {data?.status || "ok"}
    </Badge>
  );
}
