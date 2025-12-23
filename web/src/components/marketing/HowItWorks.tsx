"use client";

import { Upload, Cpu, Sparkle } from "lucide-react";
import { Section } from "@/components/brand/Section";
import { GradientHeading } from "@/components/brand/GradientHeading";
import { Steps } from "@/components/brand/Steps";

export function HowItWorks() {
  return (
    <Section id="how-it-works">
      <div className="space-y-8">
        <GradientHeading
          eyebrow="Jarayon"
          title="3 qadamda tayyor pitch"
          subtitle="Upload yoki record → AI tahlil qiladi → ball va tavsiyalarni ko‘rasiz."
          align="center"
        />
        <Steps
          steps={[
            {
              title: "Upload yoki Recording",
              description: "MP4/WEBM yuklang yoki brauzerda MediaRecorder orqali yozib oling.",
              icon: Upload,
            },
            {
              title: "AI tahlili",
              description: "Whisper + MediaPipe metrikalar, Gemini scoring (idea) va matching joblar.",
              icon: Cpu,
            },
            {
              title: "Scores + Tips",
              description: "0..10 subscores, timeline highlights, VC hints va actionable drilllar.",
              icon: Sparkle,
            },
          ]}
        />
      </div>
    </Section>
  );
}
