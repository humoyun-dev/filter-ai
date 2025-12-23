import { cn } from "@/lib/utils";

type GradientHeadingProps = {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  className?: string;
  align?: "left" | "center";
};

export function GradientHeading({ eyebrow, title, subtitle, className, align = "left" }: GradientHeadingProps) {
  return (
    <div className={cn("space-y-3", align === "center" && "text-center", className)}>
      {eyebrow && (
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">
          {eyebrow}
        </p>
      )}
      <h2 className="text-3xl font-semibold leading-tight sm:text-4xl md:text-5xl">
        <span className="bg-gradient-to-br from-primary via-accent to-primary bg-clip-text text-transparent">
          {title}
        </span>
      </h2>
      {subtitle && <p className="text-base text-muted-foreground sm:text-lg">{subtitle}</p>}
    </div>
  );
}
