"use client";

import React, { useEffect, useState } from "react";
import { AlertOctagon, Ban, FileCheck2, Lock, Play } from "lucide-react";
import { cn } from "@/lib/utils";

export interface StarterPromptItem {
  title: string;
  question: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const STARTER_PROMPTS: StarterPromptItem[] = [
  {
    title: "Narcotics Bail Rejection",
    question: "What reasons do courts give for rejecting bail in narcotics cases?",
    icon: Ban,
  },
  {
    title: "Anticipatory Bail in Fraud Cases",
    question: "How do courts approach anticipatory bail in fraud cases?",
    icon: AlertOctagon,
  },
  {
    title: "Bail Granted in Cheating Cases",
    question: "Why do courts grant bail in cheating cases?",
    icon: FileCheck2,
  },
  {
    title: "Custodial Interrogation and Bail",
    question: "How does the need for custodial interrogation affect bail decisions?",
    icon: Lock,
  },
];

export function StarterPrompts({
  onSelect,
  onFill,
  disabled,
}: {
  onSelect: (prompt: string) => void;
  onFill?: (prompt: string) => void;
  disabled?: boolean;
}) {
  const [allowTilt, setAllowTilt] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const fine = window.matchMedia("(pointer: fine)").matches;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setAllowTilt(fine && !reduced);
  }, []);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!allowTilt) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    e.currentTarget.style.transform = `perspective(700px) rotateX(${(-y * 4).toFixed(2)}deg) rotateY(${(x * 4).toFixed(2)}deg) translateY(-2px)`;
  };

  const handleMouseLeave = (e: React.MouseEvent<HTMLDivElement>) => {
    e.currentTarget.style.transform = "";
  };

  return (
    <section aria-label="Example research questions" className="space-y-3">
      <h2 className="text-xs font-semibold uppercase tracking-wider text-[#E7C68E]">
        Starter Research Questions
      </h2>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {STARTER_PROMPTS.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.title}
              onMouseMove={handleMouseMove}
              onMouseLeave={handleMouseLeave}
              className="group flex items-stretch justify-between gap-3 rounded-2xl border border-[#E5E2DA] bg-white p-4 transition-all duration-200 hover:border-[#B45309]/50 hover:shadow-sm"
            >
              <button
                type="button"
                disabled={disabled}
                onClick={() => (onFill ? onFill(item.question) : onSelect(item.question))}
                className="flex flex-1 items-start gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B45309] rounded-xl disabled:opacity-55"
              >
                <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FEF3E2] text-[#B45309]">
                  <Icon className="h-4 w-4" />
                </div>
                <div>
                  <span className="block text-sm font-semibold text-[#0F172A]">
                    {item.title}
                  </span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-[#475569]">
                    &ldquo;{item.question}&rdquo;
                  </span>
                </div>
              </button>

              <button
                type="button"
                disabled={disabled}
                onClick={() => onSelect(item.question)}
                aria-label={`Run query: ${item.title}`}
                title="Run query"
                className={cn(
                  "inline-flex h-11 w-11 shrink-0 items-center justify-center self-center rounded-xl border border-[#E5E2DA] bg-[#FAF9F6] text-[#0F172A] transition-colors hover:border-[#B45309] hover:bg-[#0F172A] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B45309] disabled:opacity-55"
                )}
              >
                <Play className="h-4 w-4" />
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
