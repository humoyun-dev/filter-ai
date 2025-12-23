import { LucideIcon } from "lucide-react";
import { GlowCard } from "./GlowCard";
import { cn } from "@/lib/utils";

type FeatureCardProps = {
  icon: LucideIcon;
  title: string;
  description: string;
  items?: string[];
  className?: string;
};

export function FeatureCard({ icon: Icon, title, description, items, className }: FeatureCardProps) {
  return (
    <GlowCard className={cn("h-full", className)}>
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <Icon className="h-5 w-5" />
        </div>
        <div className="space-y-1.5">
          <h3 className="text-lg font-semibold">{title}</h3>
          <p className="text-sm text-muted-foreground">{description}</p>
          {items?.length ? (
            <ul className="mt-2 space-y-1 text-sm text-foreground/80">
              {items.map((item) => (
                <li key={item} className="flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-primary/70" />
                  {item}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </div>
    </GlowCard>
  );
}
