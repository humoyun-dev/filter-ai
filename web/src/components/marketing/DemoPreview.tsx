import { BarChart3, Eye, Gauge, HeartPulse, Timer } from "lucide-react";
import { GradientHeading } from "@/components/brand/GradientHeading";
import { GlowCard } from "@/components/brand/GlowCard";
import { Section } from "@/components/brand/Section";

export function DemoPreview() {
  return (
    <Section>
      <div className="grid items-center gap-8 lg:grid-cols-2">
        <GradientHeading
          eyebrow="Demo"
          title="AI natijalari qanday ko‘rinadi?"
          subtitle="Polished dashboard: overall ball, metrikalar, timeline highlights va tips to‘plami."
        />
        <GlowCard className="glass">
          <div className="grid gap-4 md:grid-cols-2">
            <MetricTile label="Overall score" value="7.1 / 10" icon={Gauge} accent />
            <MetricTile label="Clarity" value="7.5" icon={BarChart3} />
            <MetricTile label="Pace" value="142 wpm" icon={Timer} />
            <MetricTile label="Eye contact" value="63%" icon={Eye} />
            <MetricTile label="Presence" value="7.0" icon={HeartPulse} />
          </div>
          <div className="mt-4 rounded-2xl border border-white/30 bg-white/60 p-4 text-sm shadow-inner dark:border-white/10 dark:bg-white/5">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">Highlights</p>
            <ul className="mt-2 space-y-2">
              <li className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-primary" />
                00:42–00:55 • Pace too fast → slow to 140 WPM
              </li>
              <li className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-accent" />
                01:20–01:30 • Long pause → tighten story
              </li>
              <li className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-primary/70" />
                Eye-contact dips below 55% at 01:05
              </li>
            </ul>
          </div>
        </GlowCard>
      </div>
    </Section>
  );
}

function MetricTile({
  label,
  value,
  icon: Icon,
  accent,
}: {
  label: string;
  value: string;
  icon: typeof Gauge;
  accent?: boolean;
}) {
  return (
    <div className="rounded-2xl border border-white/30 bg-white/60 p-4 shadow-sm dark:border-white/10 dark:bg-white/5">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">{label}</p>
        <div className="rounded-full bg-primary/10 p-2 text-primary">
          <Icon className="h-4 w-4" />
        </div>
      </div>
      <p className="mt-2 text-xl font-semibold">{value}</p>
      {accent && <div className="mt-2 h-2 rounded-full bg-gradient-to-r from-primary to-accent" />}
    </div>
  );
}
