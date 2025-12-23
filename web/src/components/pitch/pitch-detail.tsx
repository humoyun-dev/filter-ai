"use client";

import Link from "next/link";
import {
  ArrowLeft,
  RefreshCcw,
  Play,
  Loader2,
  AlertCircle,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";
import { toast } from "sonner";
import {
  usePitchResultPolling,
  usePitchSession,
  useStartPitchAnalysis,
} from "@/lib/api/pitch";
import { ErrorState } from "@/components/common/ErrorState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { PitchResultView } from "./PitchResultView";
import { titleCase, formatDate } from "@/lib/utils";

// Stage labels for progress display
const STAGE_LABELS: Record<string, string> = {
  open_video: "Validating video...",
  extract_audio: "Extracting audio...",
  volume_check: "Checking audio levels...",
  transcribe: "Transcribing speech...",
  speech_metrics: "Analyzing speech patterns...",
  video_metrics: "Analyzing body language...",
  scoring: "Computing scores...",
  complete: "Analysis complete",
};

// Warning message mapping
const WARNING_MESSAGES: Record<string, string> = {
  AUDIO_TOO_QUIET:
    "Audio is too quiet. Consider re-recording with better mic placement.",
  AUDIO_EXTRACT_FAILED: "Could not extract audio from video.",
  TRANSCRIPTION_FAILED: "Speech-to-text failed. Audio may be unclear.",
  TRANSCRIPTION_EMPTY: "No speech detected. Check your audio levels.",
  VIDEO_DECODE_FAILED: "Could not analyze video frames.",
  VOLUME_CHECK_FAILED: "Could not measure audio volume.",
};

export function PitchDetail({ sessionId }: { sessionId: string }) {
  const {
    data: session,
    isLoading,
    isError,
    refetch,
  } = usePitchSession(sessionId);
  const { data: result, isFetching } = usePitchResultPolling(sessionId);
  const { mutateAsync: startAnalysis, isPending: starting } =
    useStartPitchAnalysis();

  const status = result?.status ?? session?.status;
  const progressPercent = session?.progress_percent ?? 0;
  const currentStage = session?.current_stage;
  const canStart = status ? ["created", "uploaded"].includes(status) : false;
  const canRetry = status === "failed" || status === "done_partial";
  const isProcessing = status === "queued" || status === "running";
  const meanVolume = result?.volume?.mean_volume_db;
  const volumeLabel =
    meanVolume === undefined || meanVolume === null
      ? "Unknown"
      : `${meanVolume.toFixed(1)} dB`;
  const volumeBadgeVariant =
    meanVolume === undefined || meanVolume === null
      ? "outline"
      : meanVolume < -35
      ? "destructive"
      : "secondary";

  // Get warnings from result
  const warnings = result?.warnings ?? [];

  async function handleStart() {
    try {
      await startAnalysis({ sessionId });
      toast.success("Pitch analysis started");
    } catch (error) {
      toast.error("Unable to start analysis", {
        description: error instanceof Error ? error.message : undefined,
      });
    }
  }

  async function handleRetry() {
    try {
      await startAnalysis({ sessionId, force: true });
      toast.success("Pitch analysis retried");
      refetch();
    } catch (error) {
      toast.error("Unable to retry analysis", {
        description: error instanceof Error ? error.message : undefined,
      });
    }
  }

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

  if (isError || !session) {
    return (
      <ErrorState
        title="Session not found"
        message="We couldn't load this pitch session. It may have been deleted."
        onRetry={() => refetch()}
      />
    );
  }

  const statusIcon =
    status === "done" ? (
      <CheckCircle2 className="h-3 w-3" />
    ) : status === "done_partial" ? (
      <AlertTriangle className="h-3 w-3" />
    ) : status === "running" || status === "queued" ? (
      <Loader2 className="h-3 w-3 animate-spin" />
    ) : status === "failed" ? (
      <AlertCircle className="h-3 w-3" />
    ) : null;

  const statusVariant =
    status === "done"
      ? "secondary"
      : status === "done_partial"
      ? "secondary"
      : status === "failed"
      ? "destructive"
      : status === "running" || status === "queued"
      ? "outline"
      : "outline";

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-4">
          <Button variant="ghost" size="icon" asChild>
            <Link href="/app/pitch">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div>
            <h1 className="text-2xl font-semibold">
              {session.title || "Untitled Session"}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <Badge variant={statusVariant} className="gap-1">
                {statusIcon}
                {titleCase(status ?? "unknown")}
              </Badge>
              {isFetching && <Badge variant="outline">Polling...</Badge>}
              <span>•</span>
              <span>{formatDate(session.created_at)}</span>
              {session.duration_sec && (
                <>
                  <span>•</span>
                  <span>{Math.round(session.duration_sec)}s</span>
                </>
              )}
              <Badge variant={volumeBadgeVariant}>
                Audio level: {volumeLabel}
              </Badge>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            <RefreshCcw className="mr-2 h-4 w-4" />
            Refresh
          </Button>
          {canStart && (
            <Button size="sm" onClick={handleStart} disabled={starting}>
              <Play className="mr-2 h-4 w-4" />
              {starting ? "Starting..." : "Start Analysis"}
            </Button>
          )}
          {canRetry && (
            <Button
              size="sm"
              variant="secondary"
              onClick={handleRetry}
              disabled={starting}
            >
              <Play className="mr-2 h-4 w-4" />
              Retry Analysis
            </Button>
          )}
        </div>
      </div>

      {/* Status Alert */}
      {status === "failed" && (
        <div className="flex items-center gap-3 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <div>
            <p className="font-medium">Analysis failed</p>
            <p className="text-destructive/80">
              {session?.error_message ||
                result?.error_message ||
                "Please retry the analysis or upload a new video."}
            </p>
            {session?.error_code && (
              <p className="mt-1 text-xs font-mono">{session.error_code}</p>
            )}
          </div>
        </div>
      )}

      {/* Progress bar for processing status */}
      {isProcessing && (
        <div className="rounded-lg border border-primary/30 bg-primary/5 p-4 space-y-3">
          <div className="flex items-center gap-3">
            <Loader2 className="h-4 w-4 shrink-0 animate-spin text-primary" />
            <div className="flex-1">
              <p className="font-medium">Processing your pitch</p>
              <p className="text-sm text-muted-foreground">
                {currentStage
                  ? STAGE_LABELS[currentStage] ?? currentStage
                  : "Starting analysis..."}
              </p>
            </div>
            <span className="text-sm font-medium">{progressPercent}%</span>
          </div>
          <Progress value={progressPercent} className="h-2" />
        </div>
      )}

      {/* Warning banner for partial results */}
      {status === "done_partial" && warnings.length > 0 && (
        <Alert
          variant="default"
          className="border-yellow-500/50 bg-yellow-50 dark:bg-yellow-950/20"
        >
          <AlertTriangle className="h-4 w-4 text-yellow-600" />
          <AlertTitle className="text-yellow-800 dark:text-yellow-200">
            Partial Results
          </AlertTitle>
          <AlertDescription className="text-yellow-700 dark:text-yellow-300">
            <p>Some analysis metrics could not be computed:</p>
            <ul className="mt-2 list-disc pl-4 space-y-1">
              {warnings.map(
                (w: { code: string; message?: string }, idx: number) => (
                  <li key={idx}>
                    {WARNING_MESSAGES[w.code] || w.message || w.code}
                  </li>
                )
              )}
            </ul>
            <p className="mt-2 text-sm">
              Consider re-recording with better audio quality for complete
              results.
            </p>
          </AlertDescription>
        </Alert>
      )}

      {/* Results */}
      {status && ["done", "done_partial"].includes(status) && (
        <PitchResultView
          session={session}
          result={result}
          status={status}
          onRetry={canStart ? handleStart : undefined}
        />
      )}
    </div>
  );
}
