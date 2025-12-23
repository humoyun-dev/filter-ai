import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

type SectionProps = {
  id?: string;
  children: ReactNode;
  className?: string;
  spacing?: string;
};

export function Section({ id, children, className, spacing = "py-16 sm:py-20" }: SectionProps) {
  return (
    <section id={id} className={cn("relative", spacing, className)}>
      {children}
    </section>
  );
}
