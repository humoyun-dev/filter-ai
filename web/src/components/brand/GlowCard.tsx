import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

type GlowCardProps = {
  children: ReactNode;
  className?: string;
  gradient?: string;
  padding?: string;
};

export function GlowCard({
  children,
  className,
  gradient = "from-primary/40 via-primary/10 to-accent/30",
  padding = "p-4 md:p-6",
}: GlowCardProps) {
  return (
    <div
      className={cn(
        "group relative overflow-hidden rounded-3xl border border-white/40 bg-white/70 text-foreground shadow-lg shadow-primary/10 backdrop-blur-lg transition-transform duration-300 hover:-translate-y-1 dark:border-white/10 dark:bg-white/5",
        className,
      )}
    >
      <div className={cn("pointer-events-none absolute inset-0 opacity-80 blur-xl", `bg-gradient-to-br ${gradient}`)} />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(255,255,255,0.28),transparent_40%),radial-gradient(circle_at_80%_0%,rgba(255,255,255,0.12),transparent_35%)]" />
      <div className={cn("relative", padding)}>{children}</div>
    </div>
  );
}
