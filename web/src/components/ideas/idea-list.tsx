"use client";

import Link from "next/link";
import { ArrowRight, Loader2, Sparkles } from "lucide-react";
import { useIdeas } from "@/lib/api/ideas";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDate, titleCase, truncate } from "@/lib/utils";

export function IdeaList() {
  const { data, isLoading, isError, refetch, isFetching } = useIdeas({ limit: 20, offset: 0 });

  if (isLoading) {
    return (
      <div className="grid gap-4 md:grid-cols-2">
        {Array.from({ length: 4 }).map((_, idx) => (
          <Skeleton key={idx} className="h-32 rounded-xl" />
        ))}
      </div>
    );
  }

  if (isError) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Could not load ideas</CardTitle>
          <CardDescription>Please retry. The API may be warming up.</CardDescription>
        </CardHeader>
        <CardContent>
          <Button onClick={() => refetch()}>Retry</Button>
        </CardContent>
      </Card>
    );
  }

  const ideas = data?.items ?? [];

  if (!ideas.length) {
    return (
      <Card className="border-dashed">
        <CardHeader>
          <CardTitle>No ideas yet</CardTitle>
          <CardDescription>Add your first idea to get scoring and VC matches.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-2 rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground">
            <Sparkles className="h-4 w-4 text-primary" />
            The Gemini scorer and matching jobs run via Redis/RQ. Queue will pick them up after you create ideas.
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {ideas.map((idea) => (
        <Card key={idea.id} className="h-full">
          <CardHeader>
            <div className="flex items-start justify-between gap-2">
              <div>
                <CardTitle className="line-clamp-1">{idea.title}</CardTitle>
                <CardDescription>Created {formatDate(idea.created_at)}</CardDescription>
              </div>
              <div className="flex items-center gap-2">
                {idea.stage && <Badge variant="secondary">{titleCase(idea.stage)}</Badge>}
                {idea.geo && <Badge variant="outline">{idea.geo}</Badge>}
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground line-clamp-3">
              {truncate(idea.payload?.problem || idea.payload?.solution || "", 200)}
            </p>
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">
                {idea.sector_label ? `Sector: ${idea.sector_label}` : "Awaiting scoring"}
              </span>
              <Button size="sm" variant="outline" asChild>
                <Link href={`/app/ideas/${idea.id}`} className="inline-flex items-center gap-1">
                  Open
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      ))}
      {isFetching && (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          Refreshing ideas...
        </div>
      )}
    </div>
  );
}
