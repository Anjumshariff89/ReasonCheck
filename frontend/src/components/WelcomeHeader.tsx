import { Scale } from "lucide-react";
import { Card } from "@/components/ui/card";

export function WelcomeHeader() {
  return (
    <Card className="p-6 md:p-8">
      <div className="flex items-start gap-4">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#102A43]">
          <Scale className="h-6 w-6 text-[#B48A3E]" />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#102A43] md:text-3xl">
            ReasonCheck
          </h1>
          <p className="text-sm font-medium text-[#B48A3E]">
            Court Reasoning Analyser for Indian Bail Jurisprudence
          </p>
          <p className="mt-3 text-sm leading-relaxed text-[#102A43]/85">
            Ask natural-language analytical questions about how Indian courts
            reason when granting, rejecting, or cancelling bail. Every theme is
            synthesised strictly from retrieved historical judgments in the
            indexed corpus and anchored to verifiable case citations.
          </p>
          <p className="mt-2 text-xs text-[#102A43]/70">
            Disclaimer: Outputs reflect retrieved historical court orders only
            and do not constitute legal advice or outcome predictions.
          </p>
        </div>
      </div>
    </Card>
  );
}
