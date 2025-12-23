"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { AlertTriangle, CloudUpload, Sparkles, Video } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { NewPitchForm } from "./new-pitch-form";
import { Recorder } from "./Recorder";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useCreatePitchSession, useStartPitchAnalysis, useUploadPitch } from "@/lib/api/pitch";
import { toast } from "sonner";

type FlowStatus = "idle" | "uploading" | "analyzing";

export function UploadOrRecord() {
  const router = useRouter();
  const { mutateAsync: createSession, isPending: creating } = useCreatePitchSession();
  const { mutateAsync: uploadPitch, isPending: uploading } = useUploadPitch();
  const { mutateAsync: startAnalysis, isPending: starting } = useStartPitchAnalysis();
  const [status, setStatus] = useState<FlowStatus>("idle");
  const isBusy = creating || uploading || starting || status !== "idle";

  async function runFlow(file: File, title: string) {
    try {
      setStatus("uploading");
      const contentType = file.type || "video/webm";
      const session = await createSession({ title, content_type: contentType });
      await uploadPitch({ sessionId: session.id, file });
      setStatus("analyzing");
      await startAnalysis({ sessionId: session.id });
      toast.success("Pitch analysis started", { description: "Worker job queued." });
      router.push(`/app/pitch/${session.id}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to process pitch";
      toast.error(message);
      setStatus("idle");
    }
  }

  async function handleUploadFlow(values: { title: string; file: File }) {
    await runFlow(values.file, values.title);
  }

  async function handleRecorded(file: File) {
    const label = `Recorded pitch (${new Date().toLocaleTimeString()})`;
    await runFlow(file, label);
  }

  const chips = useMemo(
    () => [
      { label: "Max upload", value: "200 MB" },
      { label: "Max duration", value: "420s" },
      { label: "Formats", value: "mp4 · webm · mov" },
    ],
    [],
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        {chips.map((chip) => (
          <Badge key={chip.label} variant="secondary" className="bg-primary/5 text-primary">
            {chip.label}: {chip.value}
          </Badge>
        ))}
      </div>
      <Tabs defaultValue="upload" className="space-y-4">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="upload" className="gap-2">
            <CloudUpload className="h-4 w-4" />
            Upload video
          </TabsTrigger>
          <TabsTrigger value="record" className="gap-2">
            <Video className="h-4 w-4" />
            Record in browser
          </TabsTrigger>
        </TabsList>
        <TabsContent value="upload" className="space-y-4">
          <NewPitchForm
            onFlow={handleUploadFlow}
            isProcessing={isBusy}
            ctaLabel="Upload & analyze"
            subtitle="Upload MP4/WEBM/MOV, biz upload-url → PUT → start-analysis pipeline’ni ishga tushiramiz."
            hint={
              <div className="flex items-center gap-2 rounded-lg bg-muted/60 px-3 py-2">
                <Sparkles className="h-4 w-4 text-primary" />
                <span>Progress: upload → queue job → redirect to results page automatically.</span>
              </div>
            }
          />
        </TabsContent>
        <TabsContent value="record" className="space-y-3">
          <Recorder onRecorded={handleRecorded} />
          <Card>
            <CardContent className="flex flex-wrap items-center justify-between gap-3 py-4 text-sm text-muted-foreground">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-500" />
                Recording uses MediaRecorder (best on Chromium). If it fails, switch to upload tab.
              </div>
              <Button variant="outline" size="sm" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}>
                Need help? Retry permissions
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
      <FlowStatusBanner status={status} />
    </div>
  );
}

function FlowStatusBanner({ status }: { status: FlowStatus }) {
  if (status === "idle") return null;
  const copy =
    status === "uploading"
      ? { title: "Uploading video", desc: "Writing bytes to local storage via upload-url." }
      : { title: "Starting analysis", desc: "Worker job queued — redirecting to results..." };
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-2xl border border-primary/30 bg-primary/5 px-4 py-3 text-sm shadow-sm"
    >
      <div className="flex items-center gap-2 text-primary">
        <Sparkles className="h-4 w-4" />
        <p className="font-semibold">{copy.title}</p>
      </div>
      <p className="text-muted-foreground">{copy.desc}</p>
    </motion.div>
  );
}
