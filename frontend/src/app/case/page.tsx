"use client";

import { ArrowLeft, Bookmark, BookmarkCheck, Check, Copy, Scale } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { DisclaimerFooter } from "@/components/DisclaimerFooter";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { OutcomeBadge } from "@/components/ui/outcome-badge";
import { PageHeader } from "@/components/ui/page-header";
import { SectionChip } from "@/components/ui/section-chip";
import { Skeleton } from "@/components/ui/skeleton";
import { useResearch } from "@/context/ResearchContext";
import { getCaseKey } from "@/lib/caseKey";

function CaseDetailsInner() {
  const searchParams = useSearchParams();
  const refKey = searchParams.get("ref") || "";
  const { findCaseByKey, savedCases, saveCase, removeSavedCase } = useResearch();
  const [copied, setCopied] = useState(false);

  const item = refKey ? findCaseByKey(refKey) : null;

  if (!item) {
    return (
      <div className="space-y-6">
        <PageHeader title="Case Details" />
        <EmptyState
          icon={Scale}
          title="Case record not available in current session"
          description="Run an AI Legal Search or open a Saved Case to inspect full judgment details."
          action={
            <Link href="/search">
              <Button type="button">Return to Search</Button>
            </Link>
          }
        />
        <DisclaimerFooter />
      </div>
    );
  }

  const key = getCaseKey(item);
  const isSaved = savedCases.some((c) => c.caseKey === key);

  const handleCopy = async () => {
    const text = `${item.case_title}, ${item.court} (${item.date}) — Bail ${item.bail_outcome}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/analysis">
          <Button type="button" variant="outline">
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Analysis</span>
          </Button>
        </Link>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={handleCopy}>
            {copied ? <Check className="h-4 w-4 text-[#166534]" /> : <Copy className="h-4 w-4" />}
            <span>{copied ? "Citation Copied" : "Copy Citation"}</span>
          </Button>
          <Button
            type="button"
            onClick={() => (isSaved ? removeSavedCase(key) : saveCase(item))}
          >
            {isSaved ? <BookmarkCheck className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
            <span>{isSaved ? "Saved Case" : "Save Case"}</span>
          </Button>
        </div>
      </div>

      <PageHeader
        title={item.case_title || "Unknown"}
        subtitle={`${item.court || "Unknown"} • ${item.date || "Unknown"} • ${item.region || "Unknown"}`}
        action={<OutcomeBadge outcome={item.bail_outcome || "Unknown"} />}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="space-y-4 p-6 lg:col-span-8">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="gold">{item.crime_type || "Unknown"}</Badge>
            <Badge>{item.bail_type || "Unknown"} Bail</Badge>
            {item.bail_cancellation_case && <Badge>Bail Cancellation Proceeding</Badge>}
          </div>

          <div className="border-t border-[#E5E2DA] pt-4">
            <h2 className="font-serif-display text-lg font-semibold text-[#0F172A]">
              Retrieved Judgment Excerpt
            </h2>
            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-[#0F172A]">
              {item.chunk_text || "Unknown"}
            </p>
          </div>
        </Card>

        <aside className="space-y-4 lg:col-span-4">
          <Card className="space-y-4 p-5">
            <h2 className="font-serif-display text-base font-semibold text-[#0F172A]">
              Statutory Provisions
            </h2>
            <div className="space-y-2 text-xs">
              <div>
                <p className="font-semibold text-[#475569]">Historical (IPC / CrPC):</p>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  <SectionChip label={`IPC: ${item.ipc_sections || "Unknown"}`} />
                </div>
              </div>
              <div>
                <p className="font-semibold text-[#475569]">Current (BNS / BNSS · 1 July 2024):</p>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  <SectionChip label={`BNS: ${item.bns_mapped_sections || "Unknown"}`} />
                  <SectionChip label={`BNSS: ${item.bnss_mapped_sections || "Unknown"}`} />
                </div>
              </div>
              <div>
                <p className="font-semibold text-[#475569]">Special Laws:</p>
                <p className="mt-1 text-[#0F172A]">{item.special_laws || "Unknown"}</p>
              </div>
              <div>
                <p className="font-semibold text-[#475569]">Prior Cases:</p>
                <p className="mt-1 text-[#0F172A]">{item.prior_cases || "Unknown"}</p>
              </div>
            </div>
          </Card>

          <Alert variant="gold" className="text-xs leading-relaxed">
            Historical IPC/CrPC citations were replaced by BNS/BNSS effective 1 July 2024.
            This view presents retrieved record fields only without legal advice.
          </Alert>
        </aside>
      </div>

      <DisclaimerFooter />
    </div>
  );
}

export default function CasePage() {
  return (
    <Suspense fallback={<Skeleton className="h-64 w-full" />}>
      <CaseDetailsInner />
    </Suspense>
  );
}
