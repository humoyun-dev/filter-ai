import { Quote } from "lucide-react";
import { GlowCard } from "./GlowCard";

type TestimonialCardProps = {
  quote: string;
  name: string;
  title: string;
  company?: string;
};

export function TestimonialCard({ quote, name, title, company }: TestimonialCardProps) {
  return (
    <GlowCard gradient="from-primary/25 via-accent/10 to-primary/25">
      <div className="flex items-start gap-3">
        <div className="mt-1 rounded-full bg-primary/10 p-2 text-primary">
          <Quote className="h-4 w-4" />
        </div>
        <div className="space-y-3">
          <p className="text-lg font-medium leading-relaxed">{quote}</p>
          <div className="text-sm text-muted-foreground">
            <p className="font-semibold text-foreground">{name}</p>
            <p>
              {title}
              {company ? ` • ${company}` : ""}
            </p>
          </div>
        </div>
      </div>
    </GlowCard>
  );
}
