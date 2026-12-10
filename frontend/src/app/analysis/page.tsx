"use client";

import { Sparkles } from "lucide-react";
import Link from "next/link";
import { CaseReferenceCard } from "@/components/CaseReferenceCard";
import { DisclaimerFooter } from "@/components/DisclaimerFooter";
import { RetrievedDistributionChart } from "@/components/RetrievedDistributionChart";
import { ThematicSummary } from "@/components/ThematicSummary";
import { AnimatedCounter } from "@/components/ui/animated-counter";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { OutcomeBadge } from "@/components/ui/outcome-badge";
import { PageHeader } from "@/components/ui/page-header";
import { useResearch } from "@/context/ResearchContext";
import { getCaseKey } from "@/lib/caseKey";

export default function AnalysisPage() {
  const { query, filters, response } = useResearch();

  if (!response) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Reasoning Analysis"
          subtitle="Structured themes and outcome distribution among retrieved bail judgments."
        />
        <EmptyState
          icon={Sparkles}
          title="No active analysis in this session"
          description="Run an AI Legal Search query first to inspect grounded reasoning themes and outcome distribution."
          action={
            <Link href="/search">
              <Button type="button">Go to AI Legal Search</Button>
            </Link>
          }
        />
        <DisclaimerFooter />
      </div>
    );
  }

  const cases = response.retrieved_cases || [];
  const granted = cases.filter((c) => c.bail_outcome === "Granted");
  const rejected = cases.filter((c) => c.bail_outcome === "Rejected");
  const other = cases.filter(
    (c) => c.bail_outcome !== "Granted" && c.bail_outcome !== "Rejected"
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reasoning Analysis"
        subtitle={response.query ? `Active Query: "${response.query}"` : undefined}
      />

      <ThematicSummary data={response} query={query || response.query} filters={filters} />

      {cases.length > 0 && (
        <>
          <RetrievedDistributionChart cases={cases} />

          <Card className="p-6">
            <h2 className="font-serif-display text-lg font-semibold text-[#0F172A]">
              Outcome Grouping — Among the {cases.length} cases retrieved
            </h2>
            <p className="mt-1 text-xs text-[#475569]">
              Counts reflect only the {cases.length} cases retrieved for this query, never corpus-wide probabilities.
            </p>
            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="rounded-xl border border-[#166534]/25 bg-[#ECFDF3] p-4">
                <OutcomeBadge outcome="Granted" />
                <p className="mt-2 text-2xl font-bold text-[#166534]">
                  <AnimatedCounter value={granted.length} />
                </p>
              </div>
              <div className="rounded-xl border border-[#991B1B]/25 bg-[#FEF2F2] p-4">
                <OutcomeBadge outcome="Rejected" />
                <p className="mt-2 text-2xl font-bold text-[#991B1B]">
                  <AnimatedCounter value={rejected.length} />
                </p>
              </div>
              <div className="rounded-xl border border-[#E5E2DA] bg-[#FAF9F6] p-4">
                <OutcomeBadge outcome="Other / Unknown" />
                <p className="mt-2 text-2xl font-bold text-[#0F172A]">
                  <AnimatedCounter value={other.length} />
                </p>
              </div>
            </div>
          </Card>

          <div className="space-y-3">
            <h2 className="font-serif-display text-lg font-semibold text-[#F8F4EC]">
              Supporting Precedents ({cases.length})
            </h2>
            {cases.map((item, idx) => (
              <CaseReferenceCard key={getCaseKey(item)} item={item} index={idx} />
            ))}
          </div>
        </>
      )}

      <DisclaimerFooter />
    </div>
  );
}
