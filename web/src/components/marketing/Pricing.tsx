import { GradientHeading } from "@/components/brand/GradientHeading";
import { PricingCard } from "@/components/brand/PricingCard";
import { Section } from "@/components/brand/Section";

export function Pricing() {
  return (
    <Section id="pricing">
      <GradientHeading
        eyebrow="Narxlar"
        title="Founderlarga mos reja"
        subtitle="Bugun beta davrida – barcha asosiy imkoniyatlar ochiq. Pullik qatlam yaqin orada."
        align="center"
      />
      <div className="mt-8 grid gap-4 md:grid-cols-2">
        <PricingCard
          title="Starter"
          price="$0"
          description="Beta: dev auth yoki Clerk bilan kirish."
          features={["Idea scoring (Gemini stub)", "Pitch upload + record", "VC matching preview"]}
          actionLabel="Start for free"
          href="/app/pitch/new"
        />
        <PricingCard
          title="Growth"
          price="$29 / founder (coming soon)"
          description="Real Gemini 2.5 Flash chaqiruvlari, ko‘proq video limiti."
          features={["Real-time scoring", "Exportable reports", "Team seats + admin"]}
          actionLabel="Join waitlist"
          href="#waitlist"
          highlight
        />
      </div>
    </Section>
  );
}
