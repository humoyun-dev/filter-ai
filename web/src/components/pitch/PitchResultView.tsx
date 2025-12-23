import { useState } from "react";
import {
  Check,
  PlayCircle,
  Target,
  BarChart3,
  Clock,
  ListChecks,
} from "lucide-react";
import type {
  PitchHighlight,
  PitchResult,
  PitchSession,
} from "@/lib/schemas/pitch";
import { ProgressBar } from "@/components/common/ProgressBar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatNumber, titleCase } from "@/lib/utils";

type PitchResultViewProps = {
  session: PitchSession;
  result?: PitchResult;
  status?: string;
  onRetry?: () => void;
};

export function PitchResultView({
  session,
  result,
  status,
  onRetry,
}: PitchResultViewProps) {
  const overall = result?.scores?.overall_pitch_score ?? null;
  const hasResults = Boolean(result);
  const warnings = result?.warnings ?? [];
  const isPartial = status === "done_partial" || warnings.length > 0;
  const transcript = result?.transcript;

  if (!hasResults) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-12">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-muted">
            <BarChart3 className="h-8 w-8 text-muted-foreground" />
          </div>
          <h3 className="mt-4 text-lg font-medium">No results yet</h3>
          <p className="mt-1 text-center text-sm text-muted-foreground max-w-sm">
            {status === "processing"
              ? "Your pitch is being analyzed. Results will appear automatically."
              : "Start the analysis to receive AI-powered feedback on your pitch."}
          </p>
          {onRetry && status !== "processing" && (
            <Button className="mt-4" onClick={onRetry}>
              <PlayCircle className="mr-2 h-4 w-4" />
              Start Analysis
            </Button>
          )}
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {(isPartial || result?.error_code) && (
        <div className="flex flex-col gap-2 rounded-lg border border-amber-200/60 bg-amber-50/70 px-4 py-3 text-sm text-amber-900">
          <div className="font-semibold">
            {status === "done_partial" ? "Partial analysis completed" : "Analysis warning"}
          </div>
          <div className="space-y-1">
            {warnings.map((w) => (
              <p key={w.code}>
                <span className="font-medium">{w.code}: </span>
                {w.message || "Audio transcription was incomplete. Please retry with clearer audio (MP4/AAC, quiet room)."}
              </p>
            ))}
            {warnings.length === 0 && result?.error_code ? (
              <p>
                <span className="font-medium">{result.error_code}: </span>
                {result.error_message || "Issue detected during analysis."}
              </p>
            ) : null}
            <ul className="list-disc pl-5 text-xs text-amber-800">
              <li>Ensure your microphone is audible (aim for -20 to -10 dB).</li>
              <li>Prefer MP4/H.264 + AAC audio; avoid muted screen recordings.</li>
              <li>Record in a quiet room; keep the camera stable and face the lens.</li>
              {result?.volume?.mean_volume_db !== undefined &&
              result?.volume?.mean_volume_db !== null ? (
                <li>Detected mean volume: {result.volume.mean_volume_db.toFixed(1)} dB</li>
              ) : null}
            </ul>
          </div>
        </div>
      )}

      {/* Overall Score */}
      <Card>
        <CardContent className="p-6">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-6">
              <div className="flex h-24 w-24 items-center justify-center rounded-full border-4 border-foreground">
                <span className="text-2xl font-semibold text-muted-foreground">
                  {overall === null ? "N/A" : overall.toFixed(1)}
                </span>
              </div>
              <div>
                <p className="text-lg font-semibold">Overall Score</p>
                <p className="text-sm text-muted-foreground">
                  {overall === null
                    ? "Not enough data to score. Record 30–60s, speak continuously, avoid long silence."
                    : "Combined score across all presentation dimensions"}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="secondary">
                {session.content_type || "video/mp4"}
              </Badge>
              {session.duration_sec && (
                <Badge variant="outline">
                  {Math.round(session.duration_sec)}s
                </Badge>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Dimension Scores */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Target className="h-5 w-5" />
              Performance Breakdown
            </CardTitle>
            <CardDescription>
              Individual scores for each presentation dimension
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <ScoreCard
              label="Pace"
              score={result?.scores?.pace_score}
              description="Speaking speed and rhythm"
            />
            <ScoreCard
              label="Clarity"
              score={result?.scores?.clarity_score}
              description="Clear articulation"
            />
            <ScoreCard
              label="Gestures"
              score={result?.scores?.gesture_score}
              description="Hand movements"
            />
            <ScoreCard
              label="Posture"
              score={result?.scores?.posture_score}
              description="Body positioning"
            />
            <ScoreCard
              label="Eye Contact"
              score={result?.scores?.eye_contact_score}
              description="Camera engagement"
            />
            <ScoreCard
              label="Presence"
              score={result?.scores?.presence_score}
              description="Overall confidence"
            />
          </CardContent>
        </Card>

        {/* Metrics */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5" />
              Raw Metrics
            </CardTitle>
            <CardDescription>Data from video analysis</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <MetricRow
              label="Words per minute"
              value={result?.metrics?.words_per_minute}
              suffix=" wpm"
            />
            <MetricRow
              label="Filler ratio"
              value={
                result?.metrics?.filler_ratio
                  ? result?.metrics?.filler_ratio * 100
                  : null
              }
              suffix="%"
            />
            <MetricRow
              label="Long pauses"
              value={result?.metrics?.long_pauses}
              suffix=""
            />
            <MetricRow
              label="Movement"
              value={result?.metrics?.movement_score_raw}
              suffix=""
            />
            <MetricRow
              label="Frozen ratio"
              value={
                result?.metrics?.frozen_ratio
                  ? result?.metrics?.frozen_ratio * 100
                  : null
              }
              suffix="%"
            />
            <MetricRow
              label="Camera facing"
              value={
                result?.metrics?.camera_facing_ratio
                  ? result?.metrics?.camera_facing_ratio * 100
                  : null
              }
              suffix="%"
            />
          </CardContent>
        </Card>
      </div>

      {/* Transcript */}
      <Card>
        <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">Transcript</CardTitle>
            <CardDescription>What you said, transcribed from the video</CardDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            {transcript?.language && <Badge variant="outline">Lang: {transcript.language}</Badge>}
            {transcript?.confidence !== undefined && transcript?.confidence !== null && (
              <Badge variant="secondary">
                Confidence: {Math.round(transcript.confidence * 100)}%
              </Badge>
            )}
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                if (transcript?.text) navigator.clipboard?.writeText(transcript.text);
              }}
              disabled={!transcript?.text}
            >
              Copy
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {transcript?.text ? (
            <div className="max-h-60 overflow-auto rounded-lg border bg-muted/40 p-3 text-sm leading-relaxed">
              {transcript.text}
            </div>
          ) : (
            <div className="rounded-lg border border-amber-200/70 bg-amber-50 px-3 py-2 text-sm text-amber-900">
              Audio transcript not available. Record a longer, clearer clip and ensure your microphone is close.
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Timeline Highlights */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="h-5 w-5" />
              Timeline Highlights
            </CardTitle>
            <CardDescription>
              Key moments identified in your pitch
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {result?.highlights?.length ? (
              result.highlights.map((item) => (
                <HighlightItem
                  key={`${item.t_start}-${item.t_end}-${item.type}`}
                  highlight={item}
                />
              ))
            ) : (
              <p className="text-sm text-muted-foreground py-4 text-center">
                No highlights identified
              </p>
            )}
          </CardContent>
        </Card>

        {/* Tips */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ListChecks className="h-5 w-5" />
              Improvement Tips
            </CardTitle>
            <CardDescription>
              Actionable feedback to improve your pitch
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {result?.tips?.length ? (
              result.tips.map((tip, idx) => (
                <TipItem key={tip} tip={tip} defaultChecked={idx < 2} />
              ))
            ) : (
              <p className="text-sm text-muted-foreground py-4 text-center">
                No tips available
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function ScoreCard({
  label,
  score,
  description,
}: {
  label: string;
  score?: number | null;
  description: string;
}) {
  const isNA = score === null || score === undefined;
  const value = score ?? 0;
  return (
    <div className="rounded-lg border p-4">
      <div className="flex items-center justify-between mb-2">
        <div>
          <p className="font-medium text-sm">{label}</p>
          <p className="text-xs text-muted-foreground">{description}</p>
        </div>
        <span className="text-lg font-semibold">
          {isNA ? "N/A" : value.toFixed(1)}
        </span>
      </div>
      <ProgressBar value={isNA ? 0 : value} max={10} size="sm" />
    </div>
  );
}

function MetricRow({
  label,
  value,
  suffix,
}: {
  label: string;
  value?: number | null;
  suffix: string;
}) {
  return (
    <div className="flex items-center justify-between text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium">
        {value === null || value === undefined
          ? "—"
          : `${formatNumber(value, { maximumFractionDigits: 1 })}${suffix}`}
      </span>
    </div>
  );
}

function HighlightItem({ highlight }: { highlight: PitchHighlight }) {
  return (
    <div className="flex items-start gap-3 rounded-lg border p-3">
      <Badge variant="secondary" className="shrink-0">
        {titleCase(highlight.type.replace(/_/g, " "))}
      </Badge>
      <div className="flex-1 min-w-0">
        <p className="text-xs text-muted-foreground">
          {formatNumber(highlight.t_start, { maximumFractionDigits: 0 })}s –{" "}
          {formatNumber(highlight.t_end, { maximumFractionDigits: 0 })}s
        </p>
        {highlight.note && (
          <p className="text-sm mt-0.5 line-clamp-2">{highlight.note}</p>
        )}
      </div>
    </div>
  );
}

function TipItem({
  tip,
  defaultChecked,
}: {
  tip: string;
  defaultChecked?: boolean;
}) {
  const [checked, setChecked] = useState(defaultChecked ?? false);
  return (
    <button
      onClick={() => setChecked((prev) => !prev)}
      className="flex w-full items-center gap-3 rounded-lg border px-3 py-2 text-left text-sm transition hover:bg-muted/50"
    >
      <div
        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
          checked
            ? "border-primary bg-primary text-primary-foreground"
            : "border-muted-foreground/30"
        }`}
      >
        {checked && <Check className="h-3 w-3" />}
      </div>
      <span
        className={`flex-1 ${
          checked ? "line-through text-muted-foreground" : ""
        }`}
      >
        {tip}
      </span>
    </button>
  );
}
