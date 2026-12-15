import React from "react";
import { useQuery } from "@tanstack/react-query";
import { HelpCircle } from "lucide-react";
import { selectionChanged } from "@/lib/native/haptics";
import { base44 } from "@/api/base44Client";
import { appParams } from "@/lib/app-params";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";

export default function StoreFaq() {
  const { data: faqs = [] } = useQuery({
    queryKey: ["faqs"],
    queryFn: () => base44.entities.Faq.list("sort_order", 200),
    enabled: appParams.hasBase44Config,
    retry: false,
    meta: { silent: true },
  });

  // Store page shows the "store" FAQs (legacy rows with no category count as
  // store, since that was the original default). Website FAQs live on /faq.
  const visible = faqs.filter((f) => f.is_published !== false && (f.category === "store" || !f.category));
  if (visible.length === 0) return null;

  return (
    <section className="gear-faq grid gap-4 md:grid-cols-[1fr_2fr] md:gap-10" aria-labelledby="gear-help">
      <div>
        <h2 id="gear-help" className="flex items-center gap-2 font-display text-2xl uppercase">
          <HelpCircle className="h-5 w-5 text-accent" /> Store FAQs
        </h2>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">Questions about ordering, sizing or delivery?</p>
      </div>
      <Accordion type="single" collapsible onValueChange={() => selectionChanged()}>
        {visible.map((faq, index) => (
          <AccordionItem key={faq.id} value={faq.id} className="border-border last:border-none data-[state=open]:border-amber-300/50">
            <AccordionTrigger className="min-h-12 gap-3 text-left text-sm font-semibold hover:text-amber-200 data-[state=open]:text-amber-200">
              <span className="flex items-baseline gap-3">
                <span aria-hidden="true" className="font-display text-base tabular-nums text-amber-200">{String(index + 1).padStart(2, "0")}</span>
                {faq.question}
              </span>
            </AccordionTrigger>
            <AccordionContent className="whitespace-pre-wrap text-sm leading-7 text-muted-foreground">{faq.answer}</AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </section>
  );
}
