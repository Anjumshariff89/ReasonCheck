"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, ChevronUp } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import type { RetrievedCase } from "@/types/bail";

export function CaseReferenceCard({
  item,
  index,
}: {
  item: RetrievedCase;
  index: number;
}) {
  const [open, setOpen] = useState(index === 0);
  const outcome = item.bail_outcome || "Unknown";

  return (
    <Card className="overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="flex w-full items-center justify-between gap-4 p-5 text-left transition-colors hover:bg-[#FAF8F5]/70"
      >
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-bold text-[#102A43]">
              {index + 1}. {item.case_title || "Unknown"}
            </span>
            <Badge variant={outcome === "Granted" ? "granted" : "rejected"}>
              {outcome}
            </Badge>
            <Badge variant="gold">{item.crime_type || "Unknown"}</Badge>
          </div>
          <p className="text-xs text-[#102A43]/70">
            {item.court || "Unknown"} · {item.date || "Unknown"} ·{" "}
            {item.bail_type || "Unknown"} Bail
          </p>
        </div>
        {open ? (
          <ChevronUp className="h-4 w-4 shrink-0 text-[#102A43]/70" />
        ) : (
          <ChevronDown className="h-4 w-4 shrink-0 text-[#102A43]/70" />
        )}
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="border-t border-[#B48A3E]/20 bg-[#FAF8F5]/40 px-5 py-4 text-xs leading-relaxed text-[#102A43]/90"
          >
            <div className="mb-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
              <div>
                <span className="font-semibold">IPC Sections:</span>{" "}
                {item.ipc_sections || "Unknown"}
              </div>
              <div>
                <span className="font-semibold">BNS Mapped:</span>{" "}
                {item.bns_mapped_sections || "Unknown"}
              </div>
              <div>
                <span className="font-semibold">Special Laws:</span>{" "}
                {item.special_laws || "Unknown"}
              </div>
            </div>
            <p className="whitespace-pre-line">{item.chunk_text}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </Card>
  );
}
