import Link from "next/link";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Props = {
  title: string;
  description?: string;
  actionLabel?: string;
  actionHref?: string;
  icon?: React.ReactNode;
  className?: string;
};

export function EmptyState({ title, description, actionLabel, actionHref, icon, className }: Props) {
  return (
    <div className={cn("flex flex-col items-center gap-3 rounded-2xl border border-dashed p-6 text-center", className)}>
      {icon}
      <h3 className="text-lg font-semibold">{title}</h3>
      {description && <p className="text-sm text-muted-foreground max-w-md">{description}</p>}
      {actionLabel && actionHref ? (
        <Button asChild className="mt-2">
          <Link href={actionHref}>{actionLabel}</Link>
        </Button>
      ) : null}
    </div>
  );
}
