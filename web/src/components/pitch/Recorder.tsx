"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, Pause, Play, RefreshCcw, StopCircle, Video } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { formatTime, getSupportedMimeType } from "@/lib/media/recorder";

type RecorderProps = {
  onRecorded: (file: File) => void;
};

type RecorderState = "idle" | "recording" | "paused" | "preview";

export function Recorder({ onRecorded }: RecorderProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const playbackRef = useRef<HTMLVideoElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunks = useRef<BlobPart[]>([]);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [state, setState] = useState<RecorderState>("idle");
  const [elapsed, setElapsed] = useState(0);
  const [blob, setBlob] = useState<Blob | null>(null);
  const timer = useRef<NodeJS.Timeout | null>(null);

  const supportedMimeType = typeof window !== "undefined" ? getSupportedMimeType() : undefined;
  const unsupported = typeof window !== "undefined" && !supportedMimeType;

  useEffect(() => {
    return () => {
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [stream]);

  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
      videoRef.current.play().catch(() => {});
    }
  }, [stream]);

  const stopTimer = () => {
    if (timer.current) {
      clearInterval(timer.current);
      timer.current = null;
    }
  };

  const startTimer = () => {
    stopTimer();
    timer.current = setInterval(() => {
      setElapsed((prev) => prev + 1);
    }, 1000);
  };

  async function startRecording() {
    if (unsupported) {
      toast.error("Browser recording is not supported here.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 1280, height: 720 },
        audio: true,
      });
      setStream(stream);
      const mimeType = supportedMimeType || undefined;
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      mediaRecorderRef.current = recorder;
      chunks.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunks.current.push(event.data);
        }
      };
      recorder.onstop = handleStop;
      recorder.start();
      setElapsed(0);
      startTimer();
      setState("recording");
    } catch {
      toast.error("Could not access camera/mic. Please allow permissions.");
    }
  }

  function handleStop() {
    stopTimer();
    const recording = new Blob(chunks.current, { type: supportedMimeType || "video/webm" });
    setBlob(recording);
    setState("preview");
    if (playbackRef.current) {
      const url = URL.createObjectURL(recording);
      playbackRef.current.src = url;
      playbackRef.current.onloadedmetadata = () => playbackRef.current?.play();
    }
    stopStream();
  }

  function stopStream() {
    stream?.getTracks().forEach((t) => t.stop());
    setStream(null);
  }

  function pauseRecording() {
    mediaRecorderRef.current?.pause();
    stopTimer();
    setState("paused");
  }

  function resumeRecording() {
    mediaRecorderRef.current?.resume();
    startTimer();
    setState("recording");
  }

  function finishRecording() {
    mediaRecorderRef.current?.stop();
  }

  async function uploadRecording() {
    if (!blob) return;
    const cleanType = blob.type?.split(";")[0] || "video/webm";
    const file = new File([blob], "pitch-recording.webm", { type: cleanType });
    await onRecorded(file);
  }

  function retake() {
    setBlob(null);
    setElapsed(0);
    setState("idle");
  }

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle>Record in browser</CardTitle>
        <CardDescription>
          MediaRecorder preview + timer. Stop qilgandan keyin videoni ko‘rib, upload pipeline’ni ishga tushiring.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {unsupported && (
          <div className="flex items-center gap-2 rounded-lg border border-dashed border-amber-500/50 bg-amber-50 px-3 py-2 text-sm text-amber-800">
            <AlertTriangle className="h-4 w-4" />
            Browser recording is not supported here. Use upload instead.
          </div>
        )}
        <div className="grid gap-3 md:grid-cols-2">
          <div className="relative overflow-hidden rounded-2xl border bg-black/80">
            {state === "preview" && blob ? (
              <video ref={playbackRef} className="h-full w-full" controls />
            ) : (
              <video ref={videoRef} className="h-full w-full" autoPlay muted playsInline />
            )}
            {state === "recording" && (
              <div className="absolute left-3 top-3 flex items-center gap-2 rounded-full bg-black/60 px-3 py-1 text-xs text-white">
                <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />
                Recording...
              </div>
            )}
          </div>
          <div className="space-y-3 rounded-2xl border bg-white/70 p-4 text-sm shadow-sm backdrop-blur dark:bg-white/5">
            <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Timer</p>
            <div className="text-3xl font-semibold">{formatTime(elapsed)}</div>
            <div className="flex flex-wrap items-center gap-2">
              {state === "idle" && (
                <Button onClick={startRecording} disabled={unsupported} className="gap-2">
                  <Camera className="h-4 w-4" />
                  Start recording
                </Button>
              )}
              {state === "recording" && (
                <>
                  <Button variant="outline" onClick={pauseRecording} className="gap-2">
                    <Pause className="h-4 w-4" />
                    Pause
                  </Button>
                  <Button variant="destructive" onClick={finishRecording} className="gap-2">
                    <StopCircle className="h-4 w-4" />
                    Stop
                  </Button>
                </>
              )}
              {state === "paused" && (
                <>
                  <Button variant="outline" onClick={resumeRecording} className="gap-2">
                    <Play className="h-4 w-4" />
                    Resume
                  </Button>
                  <Button variant="destructive" onClick={finishRecording} className="gap-2">
                    <StopCircle className="h-4 w-4" />
                    Stop
                  </Button>
                </>
              )}
              {state === "preview" && blob && (
                <>
                  <Button onClick={uploadRecording} className="gap-2">
                    <Video className="h-4 w-4" />
                    Use this take
                  </Button>
                  <Button variant="outline" onClick={retake} className="gap-2">
                    <RefreshCcw className="h-4 w-4" />
                    Retake
                  </Button>
                </>
              )}
            </div>
            <p className="text-muted-foreground">
              Recording uses your camera/mic locally. Biz faqat yozilgan faylni backend upload-url orqali PUT qilamiz.
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
