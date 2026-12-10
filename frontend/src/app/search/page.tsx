"use client";

import { useMutation } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef } from "react";
import { CaseReferenceCard } from "@/components/CaseReferenceCard";
import { DisclaimerFooter } from "@/components/DisclaimerFooter";
import { QueryFilterForm } from "@/components/QueryFilterForm";
import { SearchLoadingTracker } from "@/components/SearchLoadingTracker";
import { StarterPrompts } from "@/components/StarterPrompts";
import { ThematicSummary } from "@/components/ThematicSummary";
import { ErrorState } from "@/components/ui/error-state";
import { PageHeader } from "@/components/ui/page-header";
import { useResearch } from "@/context/ResearchContext";
import { analyzeBailReasoning } from "@/lib/api";
import { getCaseKey } from "@/lib/caseKey";
import type { RetrievalFilters } from "@/types/bail";

function SearchWorkspaceInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { query, filters, response, recordSearchResult } = useResearch();
  const autorunDoneRef = useRef(false);

  const mutation = useMutation({
    mutationFn: ({
      q,
      f,
    }: {
      q: string;
      f: RetrievalFilters;
    }) => analyzeBailReasoning({ query: q, filters: f, k: 6 }),
    onSuccess: (data, variables) => {
      recordSearchResult(variables.q, variables.f, data);
    },
  });

  useEffect(() => {
    const autorun = searchParams.get("autorun");
    if (autorun === "1" && query.trim().length >= 3 && !autorunDoneRef.current) {
      autorunDoneRef.current = true;
      mutation.mutate({ q: query, f: filters });
      router.replace("/search");
    }
  }, [searchParams, query, filters, mutation, router]);

  const activeData = mutation.data || response;

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Legal Search"
        subtitle="Hybrid semantic & keyword retrieval grounded in the indexed Indian bail corpus."
      />

      <QueryFilterForm
        externalQuery={query}
        externalFilters={filters}
        isPending={mutation.isPending}
        onSubmitQuery={(q, f) => mutation.mutate({ q, f })}
      />

      {!activeData && !mutation.isPending && !mutation.isError && (
        <StarterPrompts
          disabled={mutation.isPending}
          onSelect={(prompt) => mutation.mutate({ q: prompt, f: {} })}
        />
      )}

      {mutation.isPending && <SearchLoadingTracker />}

      {mutation.isError && (
        <ErrorState
          title="Unable to reach VerdictReason API"
          message={mutation.error.message}
          onRetry={() => {
            if (query.trim().length >= 3) {
              mutation.mutate({ q: query, f: filters });
            }
          }}
        />
      )}

      {!mutation.isPending && activeData && (
        <section className="space-y-6">
          <ThematicSummary
            data={activeData}
            query={activeData.query || query}
            filters={filters}
            onRelaxFilter={() => {
              if (query.trim().length >= 3) {
                mutation.mutate({ q: query, f: {} });
              }
            }}
          />

          {activeData.retrieved_cases.length > 0 && (
            <div className="space-y-3">
              <h2 className="font-serif-display text-lg font-semibold text-[#F8F4EC]">
                Retrieved Case Reference Cards ({activeData.retrieved_cases.length})
              </h2>
              {activeData.retrieved_cases.map((item, idx) => (
                <CaseReferenceCard
                  key={getCaseKey(item)}
                  item={item}
                  index={idx}
                />
              ))}
            </div>
          )}
        </section>
      )}

      <DisclaimerFooter />
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={<SearchLoadingTracker />}>
      <SearchWorkspaceInner />
    </Suspense>
  );
}
