"use client";

import { motion } from "framer-motion";
import { CheckCircle2, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { EASE_JUDICIAL } from "@/lib/motion";

const STAGES = [
  "Embedding query & searching indexed bail judgments",
  "Synthesising grounded judicial reasoning themes",
  "Verifying citations & IPC/CrPC → BNS/BNSS notices",
];

export function SearchLoadingTracker() {
  const [stageIdx, setStageIdx] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);

  useEffect(() => {
    const stageTimer = setInterval(() => {
      setStageIdx((prev) => (prev < STAGES.length - 1 ? prev + 1 : prev));
    }, 1800);
    const secTimer = setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => {
      clearInterval(stageTimer);
      clearInterval(secTimer);
    };
  }, []);

  const progressPct = ((stageIdx + 1) / STAGES.length) * 100;

  return (
    <motion.div
      aria-live="polite"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: EASE_JUDICIAL }}
      className="space-y-4"
    >
      <Card className="overflow-hidden border-l-4 border-l-[#A8792A] p-5">
        <div className="mb-3 flex items-center justify-between gap-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#475569]">
            Research Pipeline Active
          </p>
          <span className="font-mono-code text-[11px] text-[#A8792A]">
            Step {stageIdx + 1} / {STAGES.length}
          </span>
        </div>

        <div className="mb-4 h-1.5 w-full overflow-hidden rounded-full bg-[#E5E2DA]">
          <motion.div
            initial={{ width: "15%" }}
            animate={{ width: `${progressPct}%` }}
            transition={{ duration: 0.5, ease: EASE_JUDICIAL }}
            className="h-full rounded-full bg-gradient-to-r from-[#0F233A] via-[#A8792A] to-[#C59B43]"
          />
        </div>

        <ul className="space-y-2.5">
          {STAGES.map((label, idx) => {
            const done = idx < stageIdx;
            const active = idx === stageIdx;
            return (
              <motion.li
                key={label}
                initial={{ opacity: 0.5 }}
                animate={{ opacity: done || active ? 1 : 0.55, x: active ? 2 : 0 }}
                transition={{ duration: 0.25 }}
                className="flex items-center gap-2.5 text-sm"
              >
                {done ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#166534]" />
                ) : active ? (
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#A8792A]" />
                ) : (
                  <span className="h-4 w-4 shrink-0 rounded-full border border-[#E5E2DA]" />
                )}
                <span className={active ? "font-medium text-[#0F233A]" : "text-[#475569]"}>
                  {label}
                </span>
              </motion.li>
            );
          })}
        </ul>
        {elapsedSec >= 10 && (
          <motion.p
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-3 rounded-xl bg-[#FEF3E2] px-3 py-2 text-xs text-[#9A6B21]"
          >
            Render free-tier cold start in progress ({elapsedSec}s) — initial model warm-up may take up to 20 seconds.
          </motion.p>
        )}
      </Card>

      <div className="space-y-3">
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
    </motion.div>
  );
}
