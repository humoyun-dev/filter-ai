import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { GlowCard } from "@/components/brand/GlowCard";
import { Section } from "@/components/brand/Section";

export function CTA() {
  return (
    <Section>
      <GlowCard className="glass">
        <div className="flex flex-col items-start gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-sm uppercase tracking-[0.2em] text-primary">Boshlash oson</p>
            <h3 className="text-2xl font-semibold">Pitchingizni AI bilan mashq qiling</h3>
            <p className="text-sm text-muted-foreground">
              Upload yoki browser recording — 2 daqiqada natijalar. VC matching va idea scoring ham shu yerda.
            </p>
          </div>
          <div className="flex gap-3">
            <Button asChild className="gap-2">
              <Link href="/app/pitch/new">
                Try Pitch Training
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/app/ideas/new">Score my idea</Link>
            </Button>
          </div>
        </div>
      </GlowCard>
    </Section>
  );
}
