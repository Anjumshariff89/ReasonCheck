"use client";

import { FileText, Printer, Trash2 } from "lucide-react";
import Link from "next/link";
import { DisclaimerFooter } from "@/components/DisclaimerFooter";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { OutcomeBadge } from "@/components/ui/outcome-badge";
import { PageHeader } from "@/components/ui/page-header";
import { useResearch } from "@/context/ResearchContext";
import { formatSummary } from "@/lib/formatSummary";
import type { RetrievedCase } from "@/types/bail";

export default function ReportsPage() {
  const { response, reportCaseKeys, findCaseByKey, clearReportCases } = useResearch();

  const queuedCases = reportCaseKeys
    .map((k) => findCaseByKey(k))
    .filter((c): c is RetrievedCase => c !== null);

  const reportCases =
    queuedCases.length > 0 ? queuedCases : response?.retrieved_cases || [];

  const hasReportContent = Boolean(response) || reportCases.length > 0;
  const parsed = response?.thematic_summary
    ? formatSummary(response.thematic_summary)
    : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Research Brief Report"
        subtitle="Print-ready summary of retrieved bail judgments and statutory context."
        action={
          hasReportContent ? (
            <div className="no-print flex flex-wrap gap-2">
              {queuedCases.length > 0 && (
                <Button type="button" variant="outline" onClick={clearReportCases}>
                  <Trash2 className="h-4 w-4" />
                  <span>Clear Selected ({queuedCases.length})</span>
                </Button>
              )}
              <Button type="button" onClick={() => window.print()}>
                <Printer className="h-4 w-4" />
                <span>Print / Save as PDF</span>
              </Button>
            </div>
          ) : undefined
        }
      />

      {!hasReportContent ? (
        <EmptyState
          icon={FileText}
          title="No report data ready"
          description="Run an AI Legal Search or add Case Reference Cards using 'Add to Report' to generate a printable brief."
          action={
            <Link href="/search">
              <Button type="button">Go to AI Legal Search</Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-6">
          <Card className="space-y-4 p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E2DA] pb-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#475569]">
                  VerdictReason Research Brief
                </p>
                <h2 className="font-serif-display text-xl font-semibold text-[#0F172A]">
                  {response?.query || "Selected Bail Jurisprudence Precedents"}
                </h2>
              </div>
              <Badge variant="gold">AI-Assisted Synthesis</Badge>
            </div>

            {response?.statutory_notice && (
              <Alert variant="gold" className="text-xs leading-relaxed">
                {response.statutory_notice}
              </Alert>
            )}

            {parsed && (
              <div className="space-y-3 text-sm leading-relaxed text-[#0F172A]">
                {parsed.intro && <p className="font-medium">{parsed.intro}</p>}
                {parsed.themes.map((t) => (
                  <div key={t.heading} className="space-y-1.5">
                    <h3 className="font-serif-display text-base font-semibold">
                      {t.heading}
                    </h3>
                    <ul className="list-disc space-y-1 pl-5 text-[#475569]">
                      {t.bullets.map((b, i) => (
                        <li key={i} className="text-[#0F172A]">
                          {b}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="space-y-4 p-6">
            <h2 className="font-serif-display text-lg font-semibold text-[#0F172A]">
              Traceable Case References ({reportCases.length})
            </h2>
            <div className="divide-y divide-[#E5E2DA]">
              {reportCases.map((c, idx) => (
                <div key={c.case_id} className="py-4 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-serif-display text-sm font-semibold text-[#0F172A]">
                      {idx + 1}. {c.case_title}
                    </p>
                    <OutcomeBadge outcome={c.bail_outcome} />
                  </div>
                  <p className="mt-0.5 text-xs text-[#475569]">
                    {c.court} • {c.date} • {c.crime_type} • {c.bail_type} Bail
                  </p>
                  <p className="mt-1 text-xs text-[#475569]">
                    IPC: {c.ipc_sections || "Unknown"} | BNS: {c.bns_mapped_sections || "Unknown"}
                  </p>
                  <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-[#0F172A]">
                    {c.chunk_text}
                  </p>
                </div>
              ))}
            </div>
          </Card>

          <Alert variant="info" className="text-xs leading-relaxed">
            <strong>Notice:</strong> Thematic synthesis is AI-generated strictly from the
            retrieved cases listed above. This report is for legal research and educational
            purposes only and does not constitute legal advice.
          </Alert>
        </div>
      )}

      <DisclaimerFooter />
    </div>
  );
}
