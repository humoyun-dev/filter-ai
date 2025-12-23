import { Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

type BrandLogoProps = {
  className?: string;
  showWordmark?: boolean;
};

export function BrandLogo({ className, showWordmark = true }: BrandLogoProps) {
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <div className="relative flex h-11 w-11 items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-primary/90 via-accent/70 to-primary shadow-lg shadow-primary/25">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_30%,rgba(255,255,255,0.5),transparent_45%)]" />
        <Sparkles className="h-5 w-5 text-primary-foreground drop-shadow" />
      </div>
      {showWordmark && (
        <div className="leading-tight">
          <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">FilterAI</p>
          <p className="text-lg font-semibold">Founder Studio</p>
        </div>
      )}
    </div>
  );
}
