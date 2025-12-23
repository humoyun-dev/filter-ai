"use client";

import { useMemo } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  RefreshCcw,
  Sparkles,
  Target,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import { toast } from "sonner";
import {
  useIdea,
  useIdeaScore,
  useMatches,
  useRefreshMatches,
  useScoreIdea,
} from "@/lib/api/ideas";
import { ProgressBar } from "@/components/common/ProgressBar";
import { ErrorState } from "@/components/common/ErrorState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { titleCase } from "@/lib/utils";

export function IdeaDetail({ ideaId }: { ideaId: string }) {
  const { data: ideaData, isLoading, isError, refetch } = useIdea(ideaId);
  const { data: scoreStatus, refetch: refetchScore } = useIdeaScore(ideaId);
  const {
    data: matches,
    isFetching: matchesLoading,
    refetch: refetchMatchesList,
  } = useMatches(ideaId);
  const { mutateAsync: triggerScore, isPending: scoring } =
    useScoreIdea(ideaId);
  const { mutateAsync: triggerRefreshMatches, isPending: refreshingMatches } =
    useRefreshMatches(ideaId);

  const latestScore = useMemo(
    () => scoreStatus?.latest_score ?? ideaData?.latest_score ?? null,
    [ideaData?.latest_score, scoreStatus?.latest_score]
  );

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-40" />
        <Skeleton className="h-32 w-full" />
        <div className="grid gap-6 lg:grid-cols-3">
          <Skeleton className="h-64 lg:col-span-2" />
          <Skeleton className="h-64" />
        </div>
      </div>
    );
  }

  if (isError || !ideaData) {
    return (
      <ErrorState
        title="Idea not found"
        message="We couldn't load this idea. It may have been deleted."
        onRetry={() => refetch()}
      />
    );
  }

  console.log(ideaData);
  

  const idea = ideaData.idea;

  async function handleScore() {
    try {
      const res = await triggerScore();
      toast.success("Scoring job queued", { description: `Job ${res.job_id}` });
      refetchScore();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to queue scoring"
      );
    }
  }

  async function handleMatchesRefresh() {
    try {
      const res = await triggerRefreshMatches();
      toast.success("Matching job queued", {
        description: `Job ${res.job_id}`,
      });
      refetchMatchesList();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to refresh matches"
      );
    }
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-4">
          <Button variant="ghost" size="icon" asChild>
            <Link href="/app/ideas">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div>
            <h1 className="text-2xl font-semibold">{idea.title}</h1>
            <div className="mt-2 flex flex-wrap gap-2">
              {idea.stage && (
                <Badge variant="secondary">{titleCase(idea.stage)}</Badge>
              )}
              {idea.geo && <Badge variant="outline">{idea.geo}</Badge>}
              {idea.sector_label && (
                <Badge variant="outline">{idea.sector_label}</Badge>
              )}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            <RefreshCcw className="mr-2 h-4 w-4" />
            Refresh
          </Button>
          <Button size="sm" onClick={handleScore} disabled={scoring}>
            <Sparkles className="mr-2 h-4 w-4" />
            {scoring ? "Scoring..." : "Score Idea"}
          </Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Main content */}
        <div className="space-y-6 lg:col-span-2">
          {/* Score Overview */}
          {latestScore ? (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Target className="h-5 w-5" />
                  AI Score
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Overall Score */}
                <div className="flex items-center gap-6 rounded-lg bg-muted/50 p-4">
                  <div className="flex h-20 w-20 items-center justify-center rounded-full border-4 border-foreground">
                    <span className="text-3xl font-bold">
                      {(
                        latestScore.overall ??
                        latestScore.overall_score ??
                        0
                      ).toFixed(1)}
                    </span>
                  </div>
                  <div>
                    <p className="text-lg font-medium">Overall Score</p>
                    <p className="text-sm text-muted-foreground">
                      Out of 10 points
                    </p>
                    {latestScore.model_version && (
                      <Badge variant="outline" className="mt-2">
                        {latestScore.model_version}
                      </Badge>
                    )}
                  </div>
                </div>

                {/* Dimension Scores */}
                {latestScore.dimensions && (
                  <div className="space-y-4">
                    <h4 className="font-medium">Score Breakdown</h4>
                    <div className="grid gap-4 sm:grid-cols-2">
                      {Object.entries(latestScore.dimensions).map(
                        ([key, dimension]) =>
                          dimension ? (
                            <div key={key} className="rounded-lg border p-4">
                              <div className="flex items-center justify-between mb-2">
                                <span className="text-sm font-medium capitalize">
                                  {key.replace(/_/g, " ")}
                                </span>
                                <span className="text-sm font-semibold">
                                  {dimension.score.toFixed(1)}/10
                                </span>
                              </div>
                              <ProgressBar
                                value={dimension.score}
                                max={10}
                                size="sm"
                              />
                              {dimension.reasons?.[0] && (
                                <p className="mt-2 text-xs text-muted-foreground line-clamp-2">
                                  {dimension.reasons[0]}
                                </p>
                              )}
                            </div>
                          ) : null
                      )}
                    </div>
                  </div>
                )}

                {/* Questions to Validate */}
                {latestScore.questions_to_validate?.length ? (
                  <div>
                    <h4 className="mb-3 font-medium">Questions to Validate</h4>
                    <ul className="space-y-2">
                      {latestScore.questions_to_validate.map((q, idx) => (
                        <li
                          key={idx}
                          className="flex items-start gap-2 text-sm text-muted-foreground"
                        >
                          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0 text-yellow-500" />
                          {q}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-12">
                <Sparkles className="h-12 w-12 text-muted-foreground" />
                <h3 className="mt-4 text-lg font-medium">No score yet</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Click &quot;Score Idea&quot; to generate an AI analysis
                </p>
                <Button
                  className="mt-4"
                  onClick={handleScore}
                  disabled={scoring}
                >
                  {scoring ? "Scoring..." : "Score Now"}
                </Button>
              </CardContent>
            </Card>
          )}

          {/* Idea Details */}
          <Card>
            <CardHeader>
              <CardTitle>Idea Details</CardTitle>
              <CardDescription>
                Information submitted for AI scoring
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <DetailField label="Problem" value={idea.payload.problem} />
              <DetailField label="Solution" value={idea.payload.solution} />
              <DetailField
                label="Target Users"
                value={idea.payload.target_users}
              />
              <DetailField label="Market" value={idea.payload.market} />
              <DetailField
                label="Monetization"
                value={idea.payload.monetization}
              />
              <DetailField
                label="Competitors"
                value={idea.payload.competitors}
              />
              <DetailField label="Technology" value={idea.payload.technology} />
              {idea.payload.team?.members?.length ? (
                <div className="rounded-lg border p-3 sm:col-span-2">
                  <p className="text-xs font-medium uppercase text-muted-foreground">
                    Team
                  </p>
                  <ul className="mt-2 space-y-1 text-sm">
                    {idea.payload.team.members.map((member, idx) => (
                      <li key={idx}>
                        {member.name} • {member.role || "—"}{" "}
                        {member.experience ? `(${member.experience})` : ""}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </CardContent>
          </Card>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* VC Matches */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0">
              <CardTitle className="text-base">VC Matches</CardTitle>
              <Button
                size="sm"
                variant="ghost"
                onClick={handleMatchesRefresh}
                disabled={refreshingMatches}
              >
                <RefreshCcw className="h-3.5 w-3.5" />
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {matchesLoading && <Skeleton className="h-24" />}
              {!matchesLoading && !matches?.length && (
                <div className="text-center py-6">
                  <p className="text-sm text-muted-foreground">
                    No matches yet. Score the idea first.
                  </p>
                </div>
              )}
              {matches?.slice(0, 5).map((match, idx) => (
                <div
                  key={match.vc_id || idx}
                  className="flex items-center justify-between rounded-lg border p-3"
                >
                  <div>
                    <p className="font-medium text-sm">
                      {match.vc?.name ?? "VC Firm"}
                    </p>
                    {match.reasons?.[0] && (
                      <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5">
                        {match.reasons[0]}
                      </p>
                    )}
                  </div>
                  <Badge variant="secondary">
                    {Math.round(match.match_score)}%
                  </Badge>
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Score Status */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Status</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-2">
                {scoreStatus?.status === "done" ? (
                  <>
                    <CheckCircle2 className="h-4 w-4 text-green-500" />
                    <span className="text-sm">Scoring complete</span>
                  </>
                ) : scoreStatus?.status === "processing" ? (
                  <>
                    <RefreshCcw className="h-4 w-4 animate-spin text-yellow-500" />
                    <span className="text-sm">Processing...</span>
                  </>
                ) : (
                  <>
                    <AlertCircle className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm text-muted-foreground">
                      {scoreStatus?.status
                        ? titleCase(scoreStatus.status)
                        : "Not scored"}
                    </span>
                  </>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function DetailField({
  label,
  value,
}: {
  label: string;
  value?: string | null;
}) {
  return (
    <div className="rounded-lg border p-3">
      <p className="text-xs font-medium uppercase text-muted-foreground">
        {label}
      </p>
      <p className="mt-1 text-sm">{value || "Not provided"}</p>
    </div>
  );
}
