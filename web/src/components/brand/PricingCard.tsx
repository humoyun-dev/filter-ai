import { Check, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { GlowCard } from "./GlowCard";
import { cn } from "@/lib/utils";

type PricingCardProps = {
  title: string;
  price: string;
  description: string;
  features: string[];
  actionLabel: string;
  href?: string;
  highlight?: boolean;
};

export function PricingCard({
  title,
  price,
  description,
  features,
  actionLabel,
  href,
  highlight,
}: PricingCardProps) {
  return (
    <GlowCard
      className={cn(
        "h-full",
        highlight ? "ring-2 ring-primary/60 shadow-primary/20" : "ring-1 ring-transparent",
      )}
      gradient={highlight ? "from-primary/30 via-accent/20 to-primary/25" : undefined}
    >
      <div className="flex flex-col gap-5">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-semibold text-muted-foreground">{title}</p>
            <p className="mt-1 text-3xl font-semibold">{price}</p>
            <p className="text-sm text-muted-foreground">{description}</p>
          </div>
          {highlight && (
            <div className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
              Beta
            </div>
          )}
        </div>
        <div className="space-y-2">
          {features.map((feature) => (
            <div key={feature} className="flex items-center gap-2 text-sm text-foreground/90">
              <Check className="h-4 w-4 text-primary" />
              <span>{feature}</span>
            </div>
          ))}
        </div>
        <Button asChild className="mt-auto" variant={highlight ? "default" : "outline"}>
          <a href={href || "#"}>{actionLabel}</a>
        </Button>
        {!highlight && (
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Zap className="h-3.5 w-3.5" />
            <span>Coming soon</span>
          </div>
        )}
      </div>
    </GlowCard>
  );
}
