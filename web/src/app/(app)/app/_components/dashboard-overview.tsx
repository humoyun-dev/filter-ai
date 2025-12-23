"use client";

import type React from "react";
import Link from "next/link";
import { AlertCircle, Brain, LineChart, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useIdeas } from "@/lib/api/ideas";
import { usePitchSessions } from "@/lib/api/pitch";
import { cn, formatDate } from "@/lib/utils";

export function DashboardOverview() {
  const {
    data: ideas,
    isLoading: ideasLoading,
    isError: ideasError,
    refetch: refetchIdeas,
  } = useIdeas({ limit: 5, offset: 0 });
  const {
    data: sessions,
    isLoading: sessionsLoading,
    isError: sessionsError,
    refetch: refetchSessions,
  } = usePitchSessions();

  const ideaCount = ideas?.items?.length ?? 0;
  const sessionsList = sessions?.items ?? sessions ?? [];
  const pitchCount = Array.isArray(sessionsList) ? sessionsList.length : 0;
  const completedPitches = Array.isArray(sessionsList)
    ? sessionsList.filter((s) => s.status === "done")?.length ?? 0
    : 0;

  if (ideasError || sessionsError) {
    return (
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Something went wrong</CardTitle>
            <CardDescription>
              We could not load your data. Please retry.
            </CardDescription>
          </div>
          <AlertCircle className="h-5 w-5 text-destructive" />
        </CardHeader>
        <CardContent className="flex gap-3">
          <Button variant="outline" onClick={() => refetchIdeas()}>
            Retry ideas
          </Button>
          <Button variant="outline" onClick={() => refetchSessions()}>
            Retry pitch sessions
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-3">
      <StatsCard
        icon={<Brain className="h-5 w-5" />}
        label="Ideas tracked"
        value={ideasLoading ? "..." : ideaCount}
        hint={
          ideasLoading
            ? ""
            : `Latest updated ${
                formatDate(ideas?.items?.[0]?.updated_at) || "recently"
              }`
        }
        href="/app/ideas"
        actionLabel="Open ideas"
      />
      <StatsCard
        icon={<Play className="h-5 w-5" />}
        label="Pitch sessions"
        value={sessionsLoading ? "..." : pitchCount}
        hint={
          sessionsLoading
            ? ""
            : completedPitches > 0
            ? `${completedPitches} analyzed`
            : "Create your first session"
        }
        href="/app/pitch"
        actionLabel="View pitch hub"
      />
      <StatsCard
        icon={<LineChart className="h-5 w-5" />}
        label="Pipeline health"
        value={
          sessionsLoading || ideasLoading
            ? "..."
            : `${completedPitches} pitch results • ${ideaCount} ideas`
        }
        hint="Jobs are processed via Redis + RQ"
        href="/app"
        actionLabel="Refresh"
        onAction={() => {
          refetchIdeas();
          refetchSessions();
        }}
      />
    </div>
  );
}

function StatsCard({
  icon,
  label,
  value,
  hint,
  href,
  actionLabel,
  onAction,
}: {
  icon: React.ReactNode;
  label: string;
  value: string | number;
  hint?: string;
  href: string;
  actionLabel: string;
  onAction?: () => void;
}) {
  return (
    <Card className="overflow-hidden">
      <CardHeader className="flex flex-row items-start justify-between space-y-0">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
          {icon}
        </div>
      </CardHeader>
      <CardContent className="space-y-2 px-6 pb-6">
        <p className="text-sm font-medium text-muted-foreground">{label}</p>
        <p
          className={cn(
            "text-3xl font-semibold leading-tight",
            typeof value === "string" && "tracking-tight"
          )}
        >
          {value}
        </p>
        <p className="text-xs text-muted-foreground">{hint}</p>
        {onAction ? (
          <Button size="sm" variant="outline" onClick={onAction}>
            {actionLabel}
          </Button>
        ) : (
          <Button size="sm" variant="outline" asChild>
            <Link href={href}>{actionLabel}</Link>
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
