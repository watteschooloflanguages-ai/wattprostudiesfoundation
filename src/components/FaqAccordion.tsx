"use client";

import { useState } from "react";
import { ChevronDown, Info } from "lucide-react";

export interface FaqAccordionItem {
  id: string | number;
  question: string;
  answer: string;
  category?: string;
  needsConfirmation?: boolean;
}

export function FaqAccordion({
  items,
  defaultOpenFirst = true,
}: {
  items: FaqAccordionItem[];
  defaultOpenFirst?: boolean;
}) {
  const [openId, setOpenId] = useState<string | number | null>(
    defaultOpenFirst && items.length > 0 ? items[0].id : null
  );

  return (
    <div className="space-y-3">
      {items.map((item) => {
        const isOpen = openId === item.id;
        return (
          <div
            key={item.id}
            className={`rounded-2xl border transition-colors ${
              isOpen
                ? "border-coral/40 bg-white shadow-sm"
                : "border-neutral-200 bg-white hover:border-neutral-300"
            }`}
          >
            <button
              type="button"
              onClick={() => setOpenId(isOpen ? null : item.id)}
              aria-expanded={isOpen}
              className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 cursor-pointer"
            >
              <span className="font-heading text-base sm:text-lg font-bold text-charcoal">
                {item.question}
              </span>
              <ChevronDown
                className={`w-5 h-5 shrink-0 text-coral transition-transform duration-200 ${
                  isOpen ? "rotate-180" : ""
                }`}
                aria-hidden="true"
              />
            </button>
            {isOpen && (
              <div className="px-5 pb-5 pt-1 text-sm sm:text-base text-neutral-700 leading-relaxed space-y-2.5 border-t border-neutral-100">
                <p className="whitespace-pre-line">{item.answer}</p>
                {item.needsConfirmation && (
                  <p className="inline-flex items-start gap-1.5 text-xs text-plum bg-plum/8 rounded-lg px-3 py-2">
                    <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      Editable Foundation note: factual figures, founding history, or
                      policy wording in this answer are subject to final confirmation by
                      Nana Bene I Foundation leadership.
                    </span>
                  </p>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
