"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, PlayCircle, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { GlowCard } from "@/components/brand/GlowCard";
import { StatPill } from "@/components/brand/StatPill";

export function Hero() {
  return (
    <div className="relative overflow-hidden rounded-3xl border border-white/40 bg-white/80 p-6 shadow-xl shadow-primary/10 backdrop-blur-lg dark:border-white/10 dark:bg-white/5 sm:p-8">
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-primary/10 via-accent/10 to-transparent" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(255,255,255,0.35),transparent_35%),radial-gradient(circle_at_80%_0%,rgba(255,255,255,0.18),transparent_30%)]" />
      <div className="relative flex flex-col gap-8 md:flex-row md:items-center">
        <div className="space-y-6 md:w-3/5">
          <BrandLogo />
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            viewport={{ once: true }}
            className="space-y-5"
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-primary">
              <Sparkles className="h-3.5 w-3.5" />
              YC-style coaching, AI speed
            </div>
            <h1 className="text-4xl font-semibold leading-tight sm:text-5xl md:text-6xl">
              Pitchingizni AI bilan kuchaytiring
            </h1>
            <p className="max-w-2xl text-lg text-muted-foreground">
              FilterAI sizga g‘oyalarni baholash, VC mosliklarini topish va pitch videongizni ko‘zga ko‘rinarli
              darajada yaxshilash uchun AI score + coaching beradi.
            </p>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
              <Button asChild size="lg" className="gap-2">
                <Link href="/app/pitch/new">
                  <PlayCircle className="h-5 w-5" />
                  Try Pitch Training
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="gap-2">
                <Link href="/app/ideas/new">
                  Score my idea
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            </div>
          </motion.div>
          <div className="flex flex-wrap items-center gap-3">
            <StatPill label="Average uplift" value="+24% clarity" />
            <StatPill label="Teams" value="YC, Techstars, UZ startups" />
            <StatPill label="Modes" value="Upload • Record • Score" />
          </div>
        </div>
        <div className="md:w-2/5">
          <GlowCard className="glass relative overflow-hidden">
            <div className="flex items-center justify-between gap-2 text-sm text-muted-foreground">
              <span>Realtime preview</span>
              <div className="flex items-center gap-1 text-primary">
                <span className="h-2 w-2 animate-pulse rounded-full bg-primary" />
                Live coaching
              </div>
            </div>
            <div className="mt-4 space-y-3">
              <div className="flex items-center justify-between rounded-2xl border border-white/40 bg-white/50 px-4 py-3 shadow-inner dark:border-white/10 dark:bg-white/5">
                <div>
                  <p className="text-sm text-muted-foreground">Pace</p>
                  <p className="text-xl font-semibold">142 wpm</p>
                </div>
                <div className="h-2 w-28 rounded-full bg-muted">
                  <div className="h-full rounded-full bg-gradient-to-r from-primary to-accent" style={{ width: "72%" }} />
                </div>
              </div>
              <div className="flex items-center justify-between rounded-2xl border border-white/40 bg-white/50 px-4 py-3 shadow-inner dark:border-white/10 dark:bg-white/5">
                <div>
                  <p className="text-sm text-muted-foreground">Eye contact</p>
                  <p className="text-xl font-semibold">63%</p>
                </div>
                <div className="h-2 w-28 rounded-full bg-muted">
                  <div className="h-full rounded-full bg-gradient-to-r from-accent to-primary" style={{ width: "63%" }} />
                </div>
              </div>
              <div className="rounded-2xl border border-white/40 bg-gradient-to-br from-primary/10 via-white to-accent/5 p-4 shadow-inner dark:border-white/10 dark:from-white/10 dark:via-white/5 dark:to-white/5">
                <p className="text-sm font-semibold text-primary">Instant guidance</p>
                <p className="text-sm text-muted-foreground">
                  “Speed up the hook, then slow to 140 WPM when explaining traction. Keep gaze on camera 60%+.”
                </p>
              </div>
            </div>
          </GlowCard>
        </div>
      </div>
    </div>
  );
}
