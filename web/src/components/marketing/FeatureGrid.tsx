import { Brain, Lightbulb, PlayCircle, Workflow } from "lucide-react";
import { FeatureCard } from "@/components/brand/FeatureCard";
import { GradientHeading } from "@/components/brand/GradientHeading";
import { Section } from "@/components/brand/Section";

export function FeatureGrid() {
  return (
    <Section id="features">
      <GradientHeading
        eyebrow="Nima uchun FilterAI?"
        title="Idea scoring + Pitch training + VC moslik bitta joyda"
        subtitle="AI ballari, signal-driven highlights va actionable tips bilan investor uchrashuvlariga tayyorlaning."
        align="center"
      />
      <div className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <FeatureCard
          icon={Lightbulb}
          title="Idea Scoring"
          description="Gemini 2.5 Flash asosidagi 5 mezonli baholash, savollar va keyingi qadamlari bilan."
          items={["Overall + dimension scores", "Risks & next steps", "VC search hints"]}
        />
        <FeatureCard
          icon={PlayCircle}
          title="Pitch Training"
          description="Pace, clarity, gestures, eye contact va presence bo‘yicha real ko‘rsatkichlar."
          items={["Upload yoki record", "Progress bars + highlights", "Rule-based tips"]}
        />
        <FeatureCard
          icon={Brain}
          title="Actionable tips"
          description="Rule-layer va LLM-stub sug‘urtasi bilan har bir metrikaga mos tavsiyalar."
          items={["Filler ratio <3%", "Camera-facing >60%", "Gesture balance"]}
        />
        <FeatureCard
          icon={Workflow}
          title="VC matching"
          description="Sector, stage, geo va ticket fit bo‘yicha moslik. Tez filtr + refresh job."
          items={["Match score 0..100", "Top reasons", "Admin VC katalogi"]}
        />
      </div>
    </Section>
  );
}
