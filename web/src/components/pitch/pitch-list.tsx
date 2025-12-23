"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Video, Play, CheckCircle2, Loader2 } from "lucide-react";
import { usePitchSessions } from "@/lib/api/pitch";
import { DataTable, type Column } from "@/components/common/DataTable";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDate, titleCase } from "@/lib/utils";
import type { PitchSession } from "@/lib/schemas/pitch";

const statusConfig: Record<
  string,
  {
    variant: "default" | "secondary" | "outline" | "destructive";
    icon: React.ReactNode;
  }
> = {
  done: { variant: "secondary", icon: <CheckCircle2 className="h-3 w-3" /> },
  processing: {
    variant: "outline",
    icon: <Loader2 className="h-3 w-3 animate-spin" />,
  },
  failed: { variant: "destructive", icon: null },
};

export function PitchList() {
  const router = useRouter();
  const { data, isLoading, isError, refetch, isFetching } = usePitchSessions();

  const columns: Column<PitchSession>[] = [
    {
      key: "title",
      header: "Session",
      sortable: true,
      cell: (session) => (
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-muted">
            <Video className="h-4 w-4 text-muted-foreground" />
          </div>
          <div>
            <p className="font-medium">{session.title || "Untitled session"}</p>
            <p className="text-xs text-muted-foreground">
              {session.duration_sec
                ? `${Math.round(session.duration_sec)}s`
                : "Processing..."}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      sortable: true,
      cell: (session) => {
        const config = statusConfig[session.status] || {
          variant: "outline" as const,
          icon: null,
        };
        return (
          <Badge variant={config.variant} className="gap-1">
            {config.icon}
            {titleCase(session.status)}
          </Badge>
        );
      },
    },
    {
      key: "created_at",
      header: "Created",
      sortable: true,
      cell: (session) => (
        <span className="text-sm text-muted-foreground">
          {formatDate(session.created_at)}
        </span>
      ),
    },
    {
      key: "actions",
      header: "",
      cell: (session) => (
        <Button size="sm" variant="ghost" asChild>
          <Link href={`/app/pitch/${session.id}`}>
            <Play className="mr-1.5 h-3 w-3" />
            View
          </Link>
        </Button>
      ),
    },
  ];

  if (isLoading) {
    return (
      <div className="space-y-3">
        {Array.from({ length: 4 }).map((_, idx) => (
          <Skeleton key={idx} className="h-16" />
        ))}
      </div>
    );
  }

  if (isError) {
    return (
      <ErrorState
        title="Failed to load sessions"
        message="We couldn't load your pitch sessions. Please try again."
        onRetry={() => refetch()}
      />
    );
  }

  const sessionsData = data?.items ?? data;
  const sessions = Array.isArray(sessionsData) ? sessionsData : [];

  if (!sessions.length) {
    return (
      <EmptyState
        icon={Video}
        title="No pitch sessions yet"
        description="Upload a pitch video to receive AI-powered feedback on your presentation skills."
        action={{ label: "Upload First Pitch", href: "/app/pitch/new" }}
      />
    );
  }

  return (
    <div className="space-y-4">
      <DataTable
        data={sessions}
        columns={columns}
        keyExtractor={(session) => session.id}
        onRowClick={(session) => router.push(`/app/pitch/${session.id}`)}
        searchable
        searchPlaceholder="Search sessions..."
      />
      {isFetching && (
        <div className="flex items-center justify-center gap-2 py-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          Refreshing...
        </div>
      )}
    </div>
  );
}
