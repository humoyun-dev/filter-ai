"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

type FAQItem = {
  question: string;
  answer: string;
};

type FAQAccordionProps = {
  items: FAQItem[];
};

export function FAQAccordion({ items }: FAQAccordionProps) {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <div className="space-y-3">
      {items.map((item, idx) => {
        const isOpen = openIndex === idx;
        return (
          <button
            key={item.question}
            onClick={() => setOpenIndex(isOpen ? null : idx)}
            className="w-full rounded-2xl border border-border/60 bg-card/80 px-4 py-3 text-left shadow-sm transition hover:border-primary/40"
            type="button"
          >
            <div className="flex items-center justify-between gap-3">
              <p className="text-base font-semibold">{item.question}</p>
              <ChevronDown className={cn("h-4 w-4 transition", isOpen && "rotate-180 text-primary")} />
            </div>
            <div
              className={cn(
                "grid transition-all duration-300 ease-out",
                isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
              )}
            >
              <div className="overflow-hidden">
                <p className="pt-2 text-sm text-muted-foreground">{item.answer}</p>
              </div>
            </div>
          </button>
        );
      })}
    </div>
  );
}
