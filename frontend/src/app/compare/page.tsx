"use client";

import { GitCompare, Trash2 } from "lucide-react";
import Link from "next/link";
import { DisclaimerFooter } from "@/components/DisclaimerFooter";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { OutcomeBadge } from "@/components/ui/outcome-badge";
import { PageHeader } from "@/components/ui/page-header";
import { useResearch } from "@/context/ResearchContext";
import type { RetrievedCase } from "@/types/bail";

const ROWS: { label: string; getValue: (c: RetrievedCase) => string }[] = [
  { label: "Court", getValue: (c) => c.court || "Unknown" },
  { label: "Region", getValue: (c) => c.region || "Unknown" },
  { label: "Decision Date", getValue: (c) => c.date || "Unknown" },
  { label: "Crime Category", getValue: (c) => c.crime_type || "Unknown" },
  { label: "Bail Type", getValue: (c) => c.bail_type || "Unknown" },
  { label: "IPC Sections", getValue: (c) => c.ipc_sections || "Unknown" },
  { label: "BNS Mapped", getValue: (c) => c.bns_mapped_sections || "Unknown" },
  { label: "BNSS Mapped", getValue: (c) => c.bnss_mapped_sections || "Unknown" },
  { label: "Special Laws", getValue: (c) => c.special_laws || "Unknown" },
  { label: "Prior Cases", getValue: (c) => c.prior_cases || "Unknown" },
  { label: "Excerpt", getValue: (c) => c.chunk_text || "Unknown" },
];

export default function ComparePage() {
  const { comparisonKeys, findCaseByKey, toggleCompareCase, clearCompare } = useResearch();

  const cases = comparisonKeys
    .map((k) => findCaseByKey(k))
    .filter((c): c is RetrievedCase => c !== null);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Case Comparison"
        subtitle="Side-by-side metadata and reasoning excerpt comparison of retrieved or saved cases."
        action={
          cases.length > 0 ? (
            <Button type="button" variant="outline" onClick={clearCompare}>
              <Trash2 className="h-4 w-4" />
              <span>Clear Comparison</span>
            </Button>
          ) : undefined
        }
      />

      {cases.length < 2 ? (
        <EmptyState
          icon={GitCompare}
          title="Select at least 2 cases to compare"
          description={`You currently have ${cases.length} valid case selected. Use the "Compare" button on Case Reference Cards from Search or Saved Research (up to 3 cases).`}
          action={
            <Link href="/search">
              <Button type="button">Browse Search Results</Button>
            </Link>
          }
        />
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#E5E2DA] bg-[#FAF9F6]">
                <th className="w-40 p-4 font-semibold text-[#475569]">Field</th>
                {cases.map((c) => (
                  <th key={c.case_id} className="p-4 align-top">
                    <div className="space-y-2">
                      <p className="font-serif-display text-sm font-semibold text-[#0F172A]">
                        {c.case_title}
                      </p>
                      <div className="flex items-center justify-between gap-2">
                        <OutcomeBadge outcome={c.bail_outcome} />
                        <button
                          type="button"
                          onClick={() => toggleCompareCase(c)}
                          className="text-[11px] font-medium text-[#475569] underline hover:text-[#991B1B]"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ROWS.map((row) => (
                <tr key={row.label} className="border-b border-[#E5E2DA] last:border-b-0">
                  <td className="p-4 align-top font-semibold text-[#475569]">
                    {row.label}
                  </td>
                  {cases.map((c) => (
                    <td
                      key={`${c.case_id}-${row.label}`}
                      className={`p-4 align-top leading-relaxed ${
                        c.bail_outcome === "Granted"
                          ? "bg-[#ECFDF3]/35"
                          : c.bail_outcome === "Rejected"
                          ? "bg-[#FEF2F2]/35"
                          : ""
                      }`}
                    >
                      {row.getValue(c)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      <DisclaimerFooter />
    </div>
  );
}
