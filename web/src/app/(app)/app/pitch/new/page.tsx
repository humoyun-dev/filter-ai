import Link from "next/link";
import { ArrowLeft, Upload, Clock, FileVideo, Info } from "lucide-react";
import { UploadOrRecord } from "@/components/pitch/UploadOrRecord";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export default function NewPitchPage() {
  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/app/pitch">
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <div>
          <h1 className="text-2xl font-semibold">New Pitch Session</h1>
          <p className="text-sm text-muted-foreground">
            Upload or record your pitch for AI analysis
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Main Content */}
        <div className="lg:col-span-2">
          <UploadOrRecord />
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Requirements */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Requirements</CardTitle>
              <CardDescription>
                Make sure your video meets these specs
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-muted">
                  <FileVideo className="h-4 w-4 text-muted-foreground" />
                </div>
                <div>
                  <p className="text-sm font-medium">File Format</p>
                  <p className="text-xs text-muted-foreground">
                    MP4, WebM, or MOV
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-muted">
                  <Upload className="h-4 w-4 text-muted-foreground" />
                </div>
                <div>
                  <p className="text-sm font-medium">Max File Size</p>
                  <p className="text-xs text-muted-foreground">200 MB</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-muted">
                  <Clock className="h-4 w-4 text-muted-foreground" />
                </div>
                <div>
                  <p className="text-sm font-medium">Max Duration</p>
                  <p className="text-xs text-muted-foreground">
                    7 minutes (420 seconds)
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Tips */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Tips for Best Results</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-muted-foreground">
              <div className="flex items-start gap-2">
                <Badge
                  variant="secondary"
                  className="mt-0.5 h-5 w-5 shrink-0 items-center justify-center rounded-full p-0"
                >
                  1
                </Badge>
                <p>Good lighting on your face for expression analysis</p>
              </div>
              <div className="flex items-start gap-2">
                <Badge
                  variant="secondary"
                  className="mt-0.5 h-5 w-5 shrink-0 items-center justify-center rounded-full p-0"
                >
                  2
                </Badge>
                <p>Clear audio without background noise</p>
              </div>
              <div className="flex items-start gap-2">
                <Badge
                  variant="secondary"
                  className="mt-0.5 h-5 w-5 shrink-0 items-center justify-center rounded-full p-0"
                >
                  3
                </Badge>
                <p>Practice your pitch 2-3 times before recording</p>
              </div>
              <div className="flex items-start gap-2">
                <Badge
                  variant="secondary"
                  className="mt-0.5 h-5 w-5 shrink-0 items-center justify-center rounded-full p-0"
                >
                  4
                </Badge>
                <p>Keep it concise — 3-5 minutes is ideal</p>
              </div>
            </CardContent>
          </Card>

          {/* Help */}
          <div className="flex items-start gap-3 rounded-lg border p-4">
            <Info className="h-5 w-5 text-muted-foreground shrink-0" />
            <div>
              <p className="text-sm font-medium">How it works</p>
              <p className="text-xs text-muted-foreground mt-1">
                Upload your video → AI analyzes your pitch → Get detailed
                feedback on delivery, content, and presentation.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
