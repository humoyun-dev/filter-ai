import { cn } from "@/lib/utils";

type StatPillProps = {
  label: string;
  value: string;
  className?: string;
};

export function StatPill({ label, value, className }: StatPillProps) {
  return (
    <div
      className={cn(
        "inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-primary",
        className,
      )}
    >
      <span className="h-2 w-2 rounded-full bg-gradient-to-r from-primary to-accent" />
      <span>{label}</span>
      <span className="text-foreground/80">{value}</span>
    </div>
  );
}
