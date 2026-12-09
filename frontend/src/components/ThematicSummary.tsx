"use client";

import { motion } from "framer-motion";
import { AlertTriangle, Bookmark, BookmarkCheck, BookOpen, ShieldAlert, Sparkles } from "lucide-react";
import Link from "next/link";
import React, { useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { useResearch } from "@/context/ResearchContext";
import { getCaseKey } from "@/lib/caseKey";
import { extractInlineCitations, formatSummary } from "@/lib/formatSummary";
import { fadeUpVariant } from "@/lib/motion";
import type { AnalyzeResponse, RetrievalFilters } from "@/types/bail";

export function ThematicSummary({
  data,
  query,
  filters,
  onRelaxFilter,
}: {
  data: AnalyzeResponse;
  query: string;
  filters: RetrievalFilters;
  onRelaxFilter?: () => void;
}) {
  const { saveAnalysis } = useResearch();
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);

  if (data.status === "blocked") {
    return (
      <Alert variant="warning" className="flex items-start gap-3">
        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[#B45309]" />
        <div>
          <p className="font-semibold text-[#0F172A]">Query Guardrail Notice</p>
          <p className="mt-1 text-sm text-[#475569]">{data.no_match_message}</p>
        </div>
      </Alert>
    );
  }

  if (data.status === "no_match") {
    return (
      <Alert variant="warning" className="space-y-3">
        <div className="flex items-center gap-2 font-semibold text-[#0F172A]">
          <AlertTriangle className="h-4 w-4 text-[#B45309]" />
          <span>No Matching Judgments Found</span>
        </div>
        <p className="text-sm text-[#475569]">{data.no_match_message}</p>
        {data.suggested_relaxations.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {data.suggested_relaxations.map((tip) => (
              <button
                key={tip}
                type="button"
                onClick={onRelaxFilter}
                className="rounded-full border border-[#B45309]/40 bg-white px-3 py-1 text-xs font-medium text-[#0F172A] hover:bg-[#FEF3E2]"
              >
                {tip}
              </button>
            ))}
          </div>
        )}
      </Alert>
    );
  }

  const parsed = data.thematic_summary ? formatSummary(data.thematic_summary) : null;

  const findCaseLink = (citationTitle: string): string | null => {
    const norm = citationTitle.toLowerCase().replace(/[^a-z0-9\s]/g, " ").trim();
    const match = data.retrieved_cases.find((c) => {
      const target = c.case_title.toLowerCase().replace(/[^a-z0-9\s]/g, " ").trim();
      return target === norm || target.includes(norm) || norm.includes(target);
    });
    return match ? `/case?ref=${encodeURIComponent(getCaseKey(match))}` : null;
  };

  const handleSaveAnalysis = () => {
    const res = saveAnalysis(query, filters, data);
    setSaveFeedback(res.ok ? "Saved" : res.error || "Could not save");
  };

  return (
    <motion.div
      variants={fadeUpVariant}
      initial="hidden"
      animate="visible"
      className="space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E5E2DA] bg-white px-5 py-3">
        <div className="flex flex-wrap items-center gap-2 text-xs text-[#475569]">
          <span className="font-semibold text-[#0F172A]">
            {data.retrieved_cases.length} cases retrieved
          </span>
          <span>·</span>
          <span>Based on the cases retrieved from the indexed corpus</span>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="gold" className="gap-1">
            <Sparkles className="h-3 w-3" />
            AI-generated synthesis
          </Badge>
          <Button type="button" variant="outline" onClick={handleSaveAnalysis} className="h-9 min-h-[36px] px-3 text-xs">
            {saveFeedback === "Saved" ? (
              <>
                <BookmarkCheck className="h-3.5 w-3.5 text-[#166534]" />
                <span>Saved</span>
              </>
            ) : (
              <>
                <Bookmark className="h-3.5 w-3.5" />
                <span>{saveFeedback || "Save Analysis"}</span>
              </>
            )}
          </Button>
        </div>
      </div>

      {data.statutory_notice && (
        <Alert variant="gold" className="flex items-start gap-3">
          <BookOpen className="mt-0.5 h-5 w-5 shrink-0 text-[#B45309]" />
          <div>
            <p className="font-semibold text-[#0F172A]">
              Statutory Transition Context (IPC/CrPC → BNS/BNSS)
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[#475569]">
              {data.statutory_notice}
            </p>
          </div>
        </Alert>
      )}

      <Card>
        <CardHeader className="border-b border-[#E5E2DA]">
          <h2 className="font-serif-display text-xl font-semibold text-[#0F172A]">
            Thematic Reasoning Summary
          </h2>
          <p className="text-xs text-[#475569]">
            Grounded strictly in the retrieved judgments below — verify each point against original case excerpts.
          </p>
        </CardHeader>
        <CardContent className="pt-5">
          {data.status === "ok" && parsed ? (
            <div className="max-w-[68ch] space-y-5 text-sm leading-relaxed text-[#0F172A]">
              {parsed.intro && <p className="font-medium text-[#0F172A]">{parsed.intro}</p>}
              {parsed.themes.map((theme) => (
                <div key={theme.heading} className="space-y-2">
                  <h3 className="font-serif-display text-base font-semibold text-[#0F172A]">
                    {theme.heading}
                  </h3>
                  <ul className="list-disc space-y-2 pl-5 text-[#475569]">
                    {theme.bullets.map((bullet, idx) => {
                      const cites = extractInlineCitations(bullet);
                      return (
                        <li key={idx}>
                          <span className="text-[#0F172A]">{bullet}</span>
                          {cites.length > 0 && (
                            <div className="mt-1 flex flex-wrap gap-1.5">
                              {cites.map((title) => {
                                const href = findCaseLink(title);
                                return href ? (
                                  <Link
                                    key={title}
                                    href={href}
                                    className="font-mono-code inline-flex items-center rounded-md border border-[#E5E2DA] bg-[#FAF9F6] px-2 py-0.5 text-[11px] text-[#B45309] hover:border-[#B45309]"
                                  >
                                    {title} →
                                  </Link>
                                ) : null;
                              })}
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </div>
          ) : (
            <Alert variant="info">
              {data.fallback_reason ||
                "AI synthesis is temporarily unavailable. Displaying the retrieved Case Reference Cards below."}
            </Alert>
          )}
        </CardContent>
      </Card>
    </motion.div>
  );
}
