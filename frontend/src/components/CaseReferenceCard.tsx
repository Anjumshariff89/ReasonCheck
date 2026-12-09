"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Bookmark, BookmarkCheck, Check, ChevronDown, ChevronUp, Copy, ExternalLink, FilePlus2, GitCompare } from "lucide-react";
import Link from "next/link";
import React, { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { OutcomeBadge } from "@/components/ui/outcome-badge";
import { SectionChip } from "@/components/ui/section-chip";
import { useResearch } from "@/context/ResearchContext";
import { getCaseKey } from "@/lib/caseKey";
import { EASE_JUDICIAL, floatingCardVariant, VIEWPORT_ONCE } from "@/lib/motion";
import type { RetrievedCase } from "@/types/bail";

export function CaseReferenceCard({
  item,
  index,
}: {
  item: RetrievedCase;
  index: number;
}) {
  const {
    savedCases,
    comparisonKeys,
    reportCaseKeys,
    saveCase,
    removeSavedCase,
    toggleCompareCase,
    toggleReportCase,
  } = useResearch();

  const [open, setOpen] = useState(index === 0);
  const [copied, setCopied] = useState(false);
  const [compareNotice, setCompareNotice] = useState<string | null>(null);

  const key = getCaseKey(item);
  const isSaved = savedCases.some((c) => c.caseKey === key);
  const isCompared = comparisonKeys.includes(key);
  const isInReport = reportCaseKeys.includes(key);

  const handleCopyCitation = async () => {
    const citation = `${item.case_title || "Unknown"}, ${item.court || "Unknown"} (${item.date || "Unknown"}) — ${item.bail_outcome || "Unknown"}`;
    try {
      await navigator.clipboard.writeText(citation);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleToggleCompare = () => {
    const res = toggleCompareCase(item);
    if (!res.ok && res.reason) {
      setCompareNotice(res.reason);
      setTimeout(() => setCompareNotice(null), 2500);
    }
  };

  const ipcLabel =
    item.ipc_sections && item.ipc_sections !== "Unknown"
      ? `IPC ${item.ipc_sections} → ${item.bns_mapped_sections || "Unknown"}`
      : "IPC Unknown";

  return (
    <motion.div
      custom={index}
      variants={floatingCardVariant}
      initial="hidden"
      whileInView="visible"
      viewport={VIEWPORT_ONCE}
      whileHover={{ y: -2 }}
    >
    <Card className="overflow-hidden transition-colors duration-200 hover:border-[#A8792A]/50">
      <div className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h3 className="font-serif-display text-base font-semibold text-[#0F172A] md:text-lg">
              {index + 1}. {item.case_title || "Unknown"}
            </h3>
            <p className="text-xs text-[#475569]">
              {item.court || "Unknown"} • {item.date || "Unknown"} • {item.region || "Unknown"}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <OutcomeBadge outcome={item.bail_outcome || "Unknown"} />
            <Badge variant="gold">{item.crime_type || "Unknown"}</Badge>
            <Badge>{item.bail_type || "Unknown"} Bail</Badge>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          <SectionChip label={ipcLabel} />
          <SectionChip label={`Special Laws: ${item.special_laws || "Unknown"}`} />
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E2DA] pt-3">
          <button
            type="button"
            onClick={() => setOpen((prev) => !prev)}
            aria-expanded={open}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-[#0F172A] hover:bg-[#FAF9F6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B45309]"
          >
            {open ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            <span>{open ? "Hide Excerpt" : "Show Excerpt"}</span>
          </button>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleCopyCitation}
              className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#E5E2DA] bg-white px-2.5 text-xs font-medium text-[#0F172A] hover:bg-[#FAF9F6]"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-[#166534]" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? "Copied" : "Copy Citation"}</span>
            </button>

            <Link
              href={`/case?ref=${encodeURIComponent(key)}`}
              className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#E5E2DA] bg-white px-2.5 text-xs font-medium text-[#0F172A] hover:border-[#B45309]"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>View Details</span>
            </Link>

            <button
              type="button"
              onClick={handleToggleCompare}
              className={`inline-flex min-h-[36px] items-center gap-1 rounded-lg border px-2.5 text-xs font-medium ${
                isCompared
                  ? "border-[#0F172A] bg-[#0F172A] text-white"
                  : "border-[#E5E2DA] bg-white text-[#0F172A] hover:bg-[#FAF9F6]"
              }`}
            >
              <GitCompare className="h-3.5 w-3.5" />
              <span>{isCompared ? "In Compare" : "Compare"}</span>
            </button>

            <button
              type="button"
              onClick={() => (isSaved ? removeSavedCase(key) : saveCase(item))}
              className={`inline-flex min-h-[36px] items-center gap-1 rounded-lg border px-2.5 text-xs font-medium ${
                isSaved
                  ? "border-[#166534]/30 bg-[#ECFDF3] text-[#166534]"
                  : "border-[#E5E2DA] bg-white text-[#0F172A] hover:bg-[#FAF9F6]"
              }`}
            >
              {isSaved ? <BookmarkCheck className="h-3.5 w-3.5" /> : <Bookmark className="h-3.5 w-3.5" />}
              <span>{isSaved ? "Saved" : "Save"}</span>
            </button>

            <button
              type="button"
              onClick={() => toggleReportCase(item)}
              className={`inline-flex min-h-[36px] items-center gap-1 rounded-lg border px-2.5 text-xs font-medium ${
                isInReport
                  ? "border-[#B45309]/40 bg-[#FEF3E2] text-[#B45309]"
                  : "border-[#E5E2DA] bg-white text-[#0F172A] hover:bg-[#FAF9F6]"
              }`}
            >
              <FilePlus2 className="h-3.5 w-3.5" />
              <span>{isInReport ? "In Report" : "Add to Report"}</span>
            </button>
          </div>
        </div>

        {compareNotice && (
          <p className="mt-2 text-xs font-medium text-[#B45309]">{compareNotice}</p>
        )}
      </div>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: EASE_JUDICIAL }}
            className="overflow-hidden border-t border-[#E5E2DA] bg-[#FAF9F6]"
          >
            <div className="px-5 py-4">
              <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#475569]">
                Original Judgment Excerpt
              </p>
              <p className="whitespace-pre-line text-xs leading-relaxed text-[#0F172A]">
                {item.chunk_text || "Unknown"}
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </Card>
    </motion.div>
  );
}
