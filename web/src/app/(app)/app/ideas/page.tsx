"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useIdeas } from "@/lib/api/ideas";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState } from "@/components/common/EmptyState";
import { DataTable, Column } from "@/components/common/DataTable";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Lightbulb, Plus } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { titleCase } from "@/lib/utils";

export default function IdeasPage() {
  const router = useRouter();
  const { data, isLoading, isError, refetch } = useIdeas({ limit: 50 });
  const ideas = data?.items ?? [];

  const columns: Column<(typeof ideas)[0]>[] = [
    {
      key: "title",
      header: "Title",
      cell: (row) => (
        <div>
          <p className="font-medium">{row.title}</p>
          {row.sector_label && (
            <p className="text-xs text-muted-foreground">{row.sector_label}</p>
          )}
        </div>
      ),
      sortable: true,
    },
    {
      key: "stage",
      header: "Stage",
      cell: (row) =>
        row.stage ? (
          <Badge variant="outline">{titleCase(row.stage)}</Badge>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
      className: "w-28",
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
      className: "w-28",
      sortable: true,
    },
    {
      key: "updated",
      header: "Updated",
      cell: (row) => (
        <span className="text-muted-foreground text-sm">
          {row.updated_at
            ? formatDistanceToNow(new Date(row.updated_at), { addSuffix: true })
            : "—"}
        </span>
      ),
      className: "w-32",
      sortable: true,
    },
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Ideas"
        description="Create and score startup ideas with AI analysis. Find VC matches powered by our backend worker."
        actions={
          <Button asChild>
            <Link href="/app/ideas/new">
              <Plus className="mr-2 h-4 w-4" />
              New Idea
            </Link>
          </Button>
        }
      />

      {isError ? (
        <EmptyState
          icon={Lightbulb}
          title="Failed to load ideas"
          description="Something went wrong while loading your ideas."
          action={{ label: "Try again", onClick: () => refetch() }}
        />
      ) : ideas.length === 0 && !isLoading ? (
        <EmptyState
          icon={Lightbulb}
          title="No ideas yet"
          description="Create your first idea to get started with AI scoring."
          action={{ label: "Create idea", href: "/app/ideas/new" }}
        />
      ) : (
        <DataTable
          columns={columns}
          data={ideas}
          keyExtractor={(row) => row.id}
          onRowClick={(row) => router.push(`/app/ideas/${row.id}`)}
          isLoading={isLoading}
          searchable
          searchPlaceholder="Search ideas..."
        />
      )}
    </div>
  );
}
