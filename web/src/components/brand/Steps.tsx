"use client";

import { motion } from "framer-motion";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { GlowCard } from "./GlowCard";

type Step = {
  title: string;
  description: string;
  icon: LucideIcon;
};

type StepsProps = {
  steps: Step[];
  className?: string;
};

export function Steps({ steps, className }: StepsProps) {
  return (
    <div className={cn("grid gap-4 md:grid-cols-3", className)}>
      {steps.map((step, idx) => {
        const Icon = step.icon;
        return (
          <motion.div
            key={step.title}
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.05, duration: 0.35 }}
            viewport={{ once: true }}
          >
            <GlowCard className="h-full">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <Icon className="h-5 w-5" />
                </div>
                <div className="space-y-1">
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                    Step {idx + 1}
                  </p>
                  <h3 className="text-lg font-semibold">{step.title}</h3>
                  <p className="text-sm text-muted-foreground">{step.description}</p>
                </div>
              </div>
            </GlowCard>
          </motion.div>
        );
      })}
    </div>
  );
}
