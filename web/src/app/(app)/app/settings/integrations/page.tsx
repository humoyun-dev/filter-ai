"use client";

import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { API_BASE_URL } from "@/lib/config";
import { apiFetch } from "@/lib/api/client";
import { useApiAuth } from "@/lib/api/use-api-auth";

type HealthDetail = {
  status?: string;
  llm_provider?: string;
  storage_mode?: string;
};

export default function IntegrationsSettingsPage() {
  const { getToken } = useApiAuth();
  const { data } = useQuery<HealthDetail>({
    queryKey: ["health-detail"],
    queryFn: () => apiFetch<HealthDetail>("/health", { getToken }),
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Integrations</CardTitle>
        <CardDescription>Backend connectivity and provider hints.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <Row label="API Base" value={API_BASE_URL} />
        <Row label="LLM Provider" value={String(data?.llm_provider || "unknown")} />
        <Row label="Storage mode" value={String(data?.storage_mode || "local")} />
        <Row label="Status" value={String(data?.status || "ok")} badge />
      </CardContent>
    </Card>
  );
}

function Row({ label, value, badge }: { label: string; value: string; badge?: boolean }) {
  return (
    <div className="flex items-center justify-between rounded-lg border px-3 py-2">
      <div className="text-sm text-muted-foreground">{label}</div>
      {badge ? <Badge variant="secondary">{value}</Badge> : <div className="text-sm font-medium">{value}</div>}
    </div>
  );
}
