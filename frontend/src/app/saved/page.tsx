"use client";

import { ArrowRight, Bookmark, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { DisclaimerFooter } from "@/components/DisclaimerFooter";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { OutcomeBadge } from "@/components/ui/outcome-badge";
import { PageHeader } from "@/components/ui/page-header";
import { useResearch } from "@/context/ResearchContext";

export default function SavedPage() {
  const router = useRouter();
  const {
    savedAnalyses,
    savedCases,
    removeSavedAnalysis,
    removeSavedCase,
    setWorkspaceState,
  } = useResearch();

  const [tab, setTab] = useState<"analyses" | "cases">("analyses");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Saved Research"
        subtitle="Bookmarked thematic analyses and individual bail precedents stored locally."
      />

      <div className="flex gap-2">
        <Button
          type="button"
          variant={tab === "analyses" ? "primary" : "outline"}
          onClick={() => setTab("analyses")}
        >
          Saved Analyses ({savedAnalyses.length})
        </Button>
        <Button
          type="button"
          variant={tab === "cases" ? "primary" : "outline"}
          onClick={() => setTab("cases")}
        >
          Saved Cases ({savedCases.length})
        </Button>
      </div>

      {tab === "analyses" ? (
        savedAnalyses.length === 0 ? (
          <EmptyState
            icon={Bookmark}
            title="No saved analyses yet"
            description="Click 'Save Analysis' on any search result to bookmark it here."
            action={
              <Link href="/search">
                <Button type="button">Go to AI Legal Search</Button>
              </Link>
            }
          />
        ) : (
          <div className="space-y-3">
            {savedAnalyses.map((item) => (
              <Card
                key={item.id}
                className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-1">
                  <p className="font-serif-display text-base font-semibold text-[#0F172A]">
                    {item.query}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#475569]">
                    <span>Saved {new Date(item.savedAt).toLocaleString()}</span>
                    <Badge>{item.response.retrieved_cases.length} cases</Badge>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setWorkspaceState(item.query, item.filters, item.response);
                      router.push("/analysis");
                    }}
                  >
                    <span>Open</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    aria-label={`Remove ${item.query}`}
                    onClick={() => removeSavedAnalysis(item.id)}
                  >
                    <Trash2 className="h-4 w-4 text-[#991B1B]" />
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        )
      ) : savedCases.length === 0 ? (
        <EmptyState
          icon={Bookmark}
          title="No saved cases yet"
          description="Click 'Save' on any Case Reference Card to bookmark it for comparison or reports."
          action={
            <Link href="/search">
              <Button type="button">Go to AI Legal Search</Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-3">
          {savedCases.map((sc) => (
            <Card
              key={sc.caseKey}
              className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="space-y-1">
                <p className="font-serif-display text-base font-semibold text-[#0F172A]">
                  {sc.item.case_title}
                </p>
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#475569]">
                  <span>
                    {sc.item.court} • {sc.item.date}
                  </span>
                  <OutcomeBadge outcome={sc.item.bail_outcome} />
                  <Badge variant="gold">{sc.item.crime_type}</Badge>
                </div>
              </div>
              <div className="flex gap-2">
                <Link href={`/case?ref=${encodeURIComponent(sc.caseKey)}`}>
                  <Button type="button" variant="outline">
                    <span>Open</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </Link>
                <Button
                  type="button"
                  variant="ghost"
                  aria-label={`Remove ${sc.item.case_title}`}
                  onClick={() => removeSavedCase(sc.caseKey)}
                >
                  <Trash2 className="h-4 w-4 text-[#991B1B]" />
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <DisclaimerFooter />
    </div>
  );
}
