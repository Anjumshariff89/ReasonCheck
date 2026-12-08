"use client";

import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";

export const STARTER_PROMPTS = [
  "What reasons do courts give when rejecting bail in narcotics cases?",
  "On what grounds do courts grant anticipatory bail in cheating and fraud cases?",
  "How does prolonged custody influence bail decisions in serious offences?",
  "What factors lead to bail cancellation after it has been granted?",
];

export function StarterPrompts({
  onSelect,
  disabled,
}: {
  onSelect: (prompt: string) => void;
  disabled?: boolean;
}) {
  return (
    <section aria-label="Example research questions" className="space-y-3">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#102A43]/75">
        <Sparkles className="h-3.5 w-3.5 text-[#B48A3E]" />
        <span>Example Research Questions</span>
      </div>
      <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
        {STARTER_PROMPTS.map((prompt) => (
          <Button
            key={prompt}
            type="button"
            variant="outline"
            disabled={disabled}
            onClick={() => onSelect(prompt)}
            className="h-auto justify-start whitespace-normal px-4 py-3 text-left text-xs leading-relaxed md:text-sm"
          >
            {prompt}
          </Button>
        ))}
      </div>
    </section>
  );
}
