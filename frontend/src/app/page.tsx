"use client";

import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { CaseReferenceCard } from "@/components/CaseReferenceCard";
import { DisclaimerFooter } from "@/components/DisclaimerFooter";
import { QueryFilterForm } from "@/components/QueryFilterForm";
import { RetrievedDistributionChart } from "@/components/RetrievedDistributionChart";
import { StarterPrompts } from "@/components/StarterPrompts";
import { ThematicSummary } from "@/components/ThematicSummary";
import { Alert } from "@/components/ui/alert";
import { WelcomeHeader } from "@/components/WelcomeHeader";
import { analyzeBailReasoning } from "@/lib/api";
import type { RetrievalFilters } from "@/types/bail";

export default function HomePage() {
  const [selectedPrompt, setSelectedPrompt] = useState("");

  const mutation = useMutation({
    mutationFn: ({
      query,
      filters,
    }: {
      query: string;
      filters: RetrievalFilters;
    }) => analyzeBailReasoning({ query, filters, k: 6 }),
  });

  const handleStarterSelect = (prompt: string) => {
    setSelectedPrompt(prompt);
    mutation.mutate({ query: prompt, filters: {} });
  };

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 md:px-6 md:py-10">
      <WelcomeHeader />

      <StarterPrompts
        onSelect={handleStarterSelect}
        disabled={mutation.isPending}
      />

      <QueryFilterForm
        externalQuery={selectedPrompt}
        isPending={mutation.isPending}
        onSubmitQuery={(query, filters) => mutation.mutate({ query, filters })}
      />

      {mutation.isPending && (
        <Alert variant="info">
          Searching retrieved bail judgments and synthesising judicial reasoning
          (initial Render cold start may take up to 15 seconds)...
        </Alert>
      )}

      {mutation.isError && (
        <Alert variant="warning">
          Unable to reach the ReasonCheck API ({mutation.error.message}). Please
          verify the FastAPI backend is running.
        </Alert>
      )}

      {mutation.data && (
        <section className="space-y-6">
          <ThematicSummary data={mutation.data} />

          {mutation.data.retrieved_cases.length > 0 && (
            <>
              <RetrievedDistributionChart
                cases={mutation.data.retrieved_cases}
              />
              <div className="space-y-3">
                <h3 className="text-base font-bold text-[#102A43]">
                  Retrieved Case Reference Cards (
                  {mutation.data.retrieved_cases.length})
                </h3>
                {mutation.data.retrieved_cases.map((item, idx) => (
                  <CaseReferenceCard key={item.case_id} item={item} index={idx} />
                ))}
              </div>
            </>
          )}
        </section>
      )}

      <DisclaimerFooter />
    </main>
  );
}
