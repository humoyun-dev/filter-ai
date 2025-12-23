"use client";

import Link from "next/link";
import { Suspense } from "react";
import { useIdeas } from "@/lib/api/ideas";
import { usePitchSessions } from "@/lib/api/pitch";
import { PageHeader } from "@/components/common/PageHeader";
import { Section } from "@/components/common/Section";
import { MetricCard } from "@/components/common/MetricCard";
import { EmptyState } from "@/components/common/EmptyState";
import { DataTable, Column } from "@/components/common/DataTable";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { HealthBadge } from "@/components/status/HealthBadge";
import {
  Lightbulb,
  Mic2,
  Activity,
  Target,
  ArrowRight,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { useRouter } from "next/navigation";
import { titleCase } from "@/lib/utils";

export default function DashboardPage() {
  return (
    <div className="space-y-8 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <PageHeader
          title="Dashboard"
          description="Welcome back. Here's an overview of your workspace."
        />
        <div className="flex items-center gap-2">
          <HealthBadge />
        </div>
      </div>

      {/* Quick Actions */}
      <div className="grid gap-4 sm:grid-cols-2">
        <QuickActionCard
          icon={Lightbulb}
          title="Create new idea"
          description="Score a startup idea with AI analysis"
          href="/app/ideas/new"
        />
        <QuickActionCard
          icon={Mic2}
          title="New pitch session"
          description="Practice your pitch and get feedback"
          href="/app/pitch/new"
        />
      </div>

      {/* Metrics */}
      <Suspense fallback={<MetricsSkeleton />}>
        <MetricsSection />
      </Suspense>

      {/* Recent Activity */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Suspense fallback={<TableSkeleton title="Recent Ideas" />}>
          <RecentIdeasSection />
        </Suspense>
        <Suspense fallback={<TableSkeleton title="Recent Pitch Sessions" />}>
          <RecentPitchSection />
        </Suspense>
      </div>
    </div>
  );
}

function QuickActionCard({
  icon: Icon,
  title,
  description,
  href,
}: {
  icon: React.ElementType;
  title: string;
  description: string;
  href: string;
}) {
  return (
    <Link
      href={href}
      className="group flex items-center gap-4 rounded-lg border p-4 transition-all hover:border-foreground/20 hover:shadow-premium"
    >
      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-secondary">
        <Icon className="h-6 w-6 text-foreground" />
      </div>
      <div className="flex-1 min-w-0">
        <h3 className="font-medium group-hover:underline">{title}</h3>
        <p className="text-sm text-muted-foreground truncate">{description}</p>
      </div>
      <ArrowRight className="h-5 w-5 text-muted-foreground transition-transform group-hover:translate-x-1" />
    </Link>
  );
}

function MetricsSection() {
  const { data: ideasData } = useIdeas({ limit: 100 });
  const { data: pitchData } = usePitchSessions({ limit: 100 });

  const ideas = ideasData?.items ?? [];
  const pitchSessions = pitchData?.items ?? [];

  const ideasScored = ideas.filter((i) => i.status === "scored").length;

  const pitchDone = pitchSessions.filter((p) => p.status === "done").length;

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <MetricCard
        title="Ideas Created"
        value={ideas.length}
        icon={Lightbulb}
        description="Total ideas in workspace"
      />
      <MetricCard
        title="Ideas Scored"
        value={ideasScored}
        icon={Target}
        description="Ideas with AI scores"
      />
      <MetricCard
        title="Pitch Sessions"
        value={pitchSessions.length}
        icon={Mic2}
        description="Total sessions created"
      />
      <MetricCard
        title="Completed Analysis"
        value={pitchDone}
        icon={Activity}
        description="Pitches fully analyzed"
      />
    </div>
  );
}

function RecentIdeasSection() {
  const router = useRouter();
  const { data, isLoading } = useIdeas({ limit: 5 });
  const ideas = data?.items ?? [];

  const columns: Column<(typeof ideas)[0]>[] = [
    {
      key: "title",
      header: "Title",
      cell: (row) => <span className="font-medium">{row.title}</span>,
    },
    {
      key: "status",
      header: "Status",
      cell: (row) =>
        row.status ? (
          <Badge variant={row.status === "scored" ? "secondary" : "outline"}>
            {titleCase(row.status)}
          </Badge>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
      className: "w-20",
    },
    {
      key: "updated",
      header: "Updated",
      cell: (row) => (
        <span className="text-muted-foreground">
          {row.updated_at
            ? formatDistanceToNow(new Date(row.updated_at), { addSuffix: true })
            : "—"}
        </span>
      ),
      className: "w-32",
    },
  ];

  return (
    <Section
      title="Recent Ideas"
      actions={
        <Button variant="ghost" size="sm" asChild>
          <Link href="/app/ideas">View all</Link>
        </Button>
      }
    >
      {ideas.length === 0 && !isLoading ? (
        <EmptyState
          icon={Lightbulb}
          title="No ideas yet"
          description="Create your first idea to get started"
          action={{ label: "Create idea", href: "/app/ideas/new" }}
        />
      ) : (
        <DataTable
          columns={columns}
          data={ideas}
          keyExtractor={(row) => row.id}
          onRowClick={(row) => router.push(`/app/ideas/${row.id}`)}
          isLoading={isLoading}
        />
      )}
    </Section>
  );
}

function RecentPitchSection() {
  const router = useRouter();
  const { data, isLoading } = usePitchSessions({ limit: 5 });
  const sessions = data?.items ?? [];

  const getStatusBadge = (status: string) => {
    const variants: Record<
      string,
      "default" | "secondary" | "destructive" | "outline"
    > = {
      done: "default",
      processing: "secondary",
      failed: "destructive",
    };
    return (
      <Badge variant={variants[status] || "outline"}>
        {status.charAt(0).toUpperCase() + status.slice(1)}
      </Badge>
    );
  };

  const columns: Column<(typeof sessions)[0]>[] = [
    {
      key: "title",
      header: "Title",
      cell: (row) => (
        <span className="font-medium">
          {row.title || `Session ${row.id.slice(0, 8)}`}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      cell: (row) => getStatusBadge(row.status),
      className: "w-24",
    },
    {
      key: "created",
      header: "Created",
      cell: (row) => (
        <span className="text-muted-foreground">
          {row.created_at
            ? formatDistanceToNow(new Date(row.created_at), { addSuffix: true })
            : "—"}
        </span>
      ),
      className: "w-32",
    },
  ];

  return (
    <Section
      title="Recent Pitch Sessions"
      actions={
        <Button variant="ghost" size="sm" asChild>
          <Link href="/app/pitch">View all</Link>
        </Button>
      }
    >
      {sessions.length === 0 && !isLoading ? (
        <EmptyState
          icon={Mic2}
          title="No pitch sessions"
          description="Record or upload a pitch to get started"
          action={{ label: "New pitch", href: "/app/pitch/new" }}
        />
      ) : (
        <DataTable
          columns={columns}
          data={sessions}
          keyExtractor={(row) => row.id}
          onRowClick={(row) => router.push(`/app/pitch/${row.id}`)}
          isLoading={isLoading}
        />
      )}
    </Section>
  );
}

function MetricsSkeleton() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {Array.from({ length: 4 }).map((_, i) => (
        <Skeleton key={i} className="h-32 rounded-lg" />
      ))}
    </div>
  );
}

function TableSkeleton({ title }: { title: string }) {
  return (
    <Section title={title}>
      <div className="space-y-3">
        <Skeleton className="h-10 w-full" />
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-12 w-full" />
        ))}
      </div>
    </Section>
  );
}
