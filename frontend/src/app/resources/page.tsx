"use client";

import { BookOpen } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { DisclaimerFooter } from "@/components/DisclaimerFooter";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { SectionChip } from "@/components/ui/section-chip";
import { useResearch } from "@/context/ResearchContext";

export default function ResourcesPage() {
  const { response, savedCases } = useResearch();
  const [tab, setTab] = useState<"ipc" | "crpc">("ipc");

  const allCases = useMemo(() => {
    const map = new Map<string, (typeof savedCases)[number]["item"]>();
    for (const c of response?.retrieved_cases || []) map.set(c.case_id, c);
    for (const s of savedCases) map.set(s.item.case_id, s.item);
    return Array.from(map.values());
  }, [response, savedCases]);

  const ipcRows = useMemo(() => {
    const seen = new Set<string>();
    const rows: { source: string; mapped: string; caseTitle: string }[] = [];
    for (const c of allCases) {
      if (
        c.ipc_sections &&
        c.ipc_sections !== "Unknown" &&
        c.bns_mapped_sections &&
        c.bns_mapped_sections !== "Unknown"
      ) {
        const key = `${c.ipc_sections}=>${c.bns_mapped_sections}`;
        if (!seen.has(key)) {
          seen.add(key);
          rows.push({
            source: c.ipc_sections,
            mapped: c.bns_mapped_sections,
            caseTitle: c.case_title,
          });
        }
      }
    }
    return rows;
  }, [allCases]);

  const crpcRows = useMemo(() => {
    const seen = new Set<string>();
    const rows: { mapping: string; caseTitle: string }[] = [];
    for (const c of allCases) {
      if (c.bnss_mapped_sections && c.bnss_mapped_sections !== "Unknown") {
        if (!seen.has(c.bnss_mapped_sections)) {
          seen.add(c.bnss_mapped_sections);
          rows.push({
            mapping: c.bnss_mapped_sections,
            caseTitle: c.case_title,
          });
        }
      }
    }
    return rows;
  }, [allCases]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="IPC / CrPC → BNS / BNSS"
        subtitle="Indicative statutory mappings observed in your retrieved or saved judgments."
      />

      <Alert variant="gold" className="text-xs leading-relaxed">
        <strong>Historical Legislation Notice:</strong> Judgments delivered before{" "}
        <strong>1 July 2024</strong> (or trials arising from earlier FIRs) cite legacy
        IPC and CrPC provisions, which were replaced by the Bharatiya Nyaya Sanhita (BNS)
        and Bharatiya Nagarik Suraksha Sanhita (BNSS). Mappings shown below are indicative
        references extracted strictly from retrieved/saved case metadata.
      </Alert>

      <div className="flex gap-2">
        <Button
          type="button"
          variant={tab === "ipc" ? "primary" : "outline"}
          onClick={() => setTab("ipc")}
        >
          IPC → BNS ({ipcRows.length})
        </Button>
        <Button
          type="button"
          variant={tab === "crpc" ? "primary" : "outline"}
          onClick={() => setTab("crpc")}
        >
          CrPC → BNSS ({crpcRows.length})
        </Button>
      </div>

      {tab === "ipc" ? (
        ipcRows.length === 0 ? (
          <EmptyState
            icon={BookOpen}
            title="Coming soon — needs backend support"
            description="No corpus-wide statutory directory endpoint is exposed yet, and no IPC → BNS mappings are present in your current retrieved or saved cases."
            action={
              <Link href="/search">
                <Button type="button">Search Judgments</Button>
              </Link>
            }
          />
        ) : (
          <Card className="divide-y divide-[#E5E2DA]">
            {ipcRows.map((row) => (
              <div
                key={`${row.source}-${row.mapped}`}
                className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <SectionChip label={`IPC: ${row.source}`} />
                    <span className="text-xs text-[#475569]">→</span>
                    <SectionChip label={row.mapped} />
                  </div>
                  <p className="text-xs text-[#475569]">Observed in: {row.caseTitle}</p>
                </div>
                <Badge variant="gold">Indicative</Badge>
              </div>
            ))}
          </Card>
        )
      ) : crpcRows.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="Coming soon — needs backend support"
          description="No corpus-wide CrPC → BNSS directory endpoint is exposed yet, and no CrPC → BNSS mappings are present in your current retrieved or saved cases."
          action={
            <Link href="/search">
              <Button type="button">Search Judgments</Button>
            </Link>
          }
        />
      ) : (
        <Card className="divide-y divide-[#E5E2DA]">
          {crpcRows.map((row) => (
            <div
              key={row.mapping}
              className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="space-y-1">
                <SectionChip label={row.mapping} />
                <p className="text-xs text-[#475569]">Observed in: {row.caseTitle}</p>
              </div>
              <Badge variant="gold">Indicative</Badge>
            </div>
          ))}
        </Card>
      )}

      <DisclaimerFooter />
    </div>
  );
}
