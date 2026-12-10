"use client";

import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  Bookmark,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Compass,
  FileText,
  Gavel,
  GitCompare,
  History,
  Scale,
  Search,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { DashboardBackdrop } from "@/components/DashboardBackdrop";
import { AnimatedCounter } from "@/components/ui/animated-counter";
import { useResearch } from "@/context/ResearchContext";
import { fadeUpVariant, floatingCardVariant, VIEWPORT_ONCE } from "@/lib/motion";

const INDICATIVE_MAPPINGS = [
  { legacy: "IPC 120B", current: "BNS 61" },
  { legacy: "IPC 121", current: "BNS 147" },
  { legacy: "CrPC 167(2)", current: "BNSS 187" },
  { legacy: "IPC 420", current: "BNS 318(4)" },
];

export default function DashboardPage() {
  const {
    response,
    history,
    savedAnalyses,
    savedCases,
    comparisonKeys,
    reportCaseKeys,
  } = useResearch();

  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const prefersReduced = useReducedMotion();

  const handlePreviewMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (prefersReduced) return;
    if (typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ rx: Number((-y * 5).toFixed(2)), ry: Number((x * 5).toFixed(2)) });
  };

  const resetTilt = () => setTilt({ rx: 0, ry: 0 });

  const corePillars = [
    {
      num: "01.",
      title: "Targeted Judgment Retrieval",
      desc: "Search Supreme Court and High Court bail orders using plain-language questions alongside filters for court, offence category, bail type, and outcome.",
    },
    {
      num: "02.",
      title: "Citation-Grounded Reasoning",
      desc: "Synthesises judicial reasoning into clear thematic points where every claim links directly to a verified court order—never fabricated or statistically extrapolated.",
    },
    {
      num: "03.",
      title: "Case & Statute Breakdown",
      desc: "Inspect every order with structured excerpts, side-by-side comparison, and transparent Unknown markers for missing fields.",
    },
    {
      num: "04.",
      title: "Statutory Transition Context",
      desc: "Automatically flags legacy IPC and CrPC sections cited in pre-July 2024 judgments with corresponding BNS and BNSS provisions.",
    },
  ];

  const corpusHighlights = [
    { value: 1200, label: "Curated Bail Judgments" },
    { value: 78, label: "Indian Courts Indexed" },
    { value: 28, label: "States & Union Territories" },
  ];

  const workspaceModules = [
    {
      title: "AI Legal Search",
      description: "Hybrid semantic & keyword retrieval across Indian bail judgments.",
      icon: Search,
      category: "Main Workspace",
      meta: response ? `${response.retrieved_cases.length} retrieved` : "Query & Filters",
    },
    {
      title: "Reasoning Analysis",
      description: "Grounded judicial reasoning themes and outcome distribution.",
      icon: Sparkles,
      category: "Main Workspace",
      meta: response ? `${response.retrieved_cases.length} cases` : "Themes & Breakdown",
    },
    {
      title: "Case Explorer",
      description: "Filter and inspect retrieved bail orders locally by metadata.",
      icon: Compass,
      category: "Main Workspace",
      meta: response ? `${response.retrieved_cases.length} in session` : "Local Filters",
    },
    {
      title: "Case Comparison",
      description: "Side-by-side comparison of retrieved or saved bail judgments.",
      icon: GitCompare,
      category: "Main Workspace",
      meta: `${comparisonKeys.length} selected`,
    },
    {
      title: "IPC / CrPC → BNS / BNSS",
      description: "Indicative statutory transition mappings effective 1 July 2024.",
      icon: BookOpen,
      category: "Legal Resources",
      meta: "Statutory Reference",
    },
    {
      title: "Research History",
      description: "Review recent queries and re-run prior searches.",
      icon: History,
      category: "My Research",
      meta: `${history.length} recent`,
    },
    {
      title: "Saved Research",
      description: "Access bookmarked thematic analyses and individual case orders.",
      icon: Bookmark,
      category: "My Research",
      meta: `${savedAnalyses.length} analyses · ${savedCases.length} cases`,
    },
    {
      title: "Reports",
      description: "Compile and print research briefs with traceable citations.",
      icon: FileText,
      category: "My Research",
      meta: `${reportCaseKeys.length} queued`,
    },
  ];

  return (
    <div className="relative text-[#F8F4EC]">
      <DashboardBackdrop />

      <div className="relative z-10 space-y-20 pb-8">
        {/* Stage 1: Cinematic Hero */}
        <motion.section
          initial={prefersReduced ? false : { opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: "easeOut" }}
          className="relative flex min-h-[78vh] flex-col items-center justify-center py-8 text-center"
        >
          <span className="inline-flex items-center gap-2 rounded-full border border-[#C59B43]/45 bg-[#1B1510]/80 px-4 py-1.5 text-xs font-medium tracking-wide text-[#E7C68E] backdrop-blur-md">
            <Scale className="h-3.5 w-3.5" />
            Indian Bail Jurisprudence · Grounded Research Platform
          </span>

          <h1 className="font-serif-display mt-6 max-w-4xl text-4xl font-bold tracking-wide text-[#F8F4EC] drop-shadow-sm sm:text-5xl lg:text-6xl">
            LEGAL REASONING{" "}
            <span className="block bg-gradient-to-r from-[#E7C68E] via-[#C59B43] to-[#E7C68E] bg-clip-text text-transparent">
              &amp; BAIL JURISPRUDENCE
            </span>
          </h1>

          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[#D6CEC0] sm:text-base">
            Analyse how Indian courts reason when granting, rejecting, or cancelling bail—anchored
            strictly to verifiable case citations and IPC/CrPC → BNS/BNSS statutory context.
          </p>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-3.5">
            <Link
              href="/search"
              className="inline-flex h-12 items-center gap-2 rounded-full border border-[#E7C68E]/60 bg-gradient-to-r from-[#B88933] to-[#D4AF5A] px-7 text-sm font-semibold text-[#14100C] shadow-lg transition-transform duration-200 hover:-translate-y-0.5 hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E7C68E]"
            >
              <span>Open Reasoning Analyser</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <a
              href="#explore-workspace"
              className="inline-flex h-12 items-center gap-2 rounded-full border border-[#C59B43]/40 bg-[#1B1510]/75 px-6 text-sm font-medium text-[#F8F4EC] backdrop-blur-md transition-colors hover:border-[#E7C68E] hover:text-[#E7C68E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E7C68E]"
            >
              <span>Scroll to explore</span>
              <ChevronDown className="h-4 w-4 animate-bounce text-[#E7C68E]" />
            </a>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-[#C8BEB0]">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-[#4ADE80]" />
              Strict citation verification
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-[#4ADE80]" />
              IPC/CrPC → BNS/BNSS mapped
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-[#4ADE80]" />
              Non-predictive &amp; judge-free
            </span>
          </div>

          {/* Floating Glassmorphic Preview Cards (matching video 00:02) */}
          <div
            onMouseMove={handlePreviewMove}
            onMouseLeave={resetTilt}
            className="mt-10 grid w-full max-w-4xl grid-cols-1 gap-4 text-left md:grid-cols-2"
          >
            <motion.div
              animate={prefersReduced ? undefined : { rotateX: tilt.rx, rotateY: tilt.ry }}
              transition={{ type: "spring", stiffness: 200, damping: 22 }}
              style={{ transformPerspective: 1000 }}
              className="rounded-2xl border border-[#C59B43]/35 bg-[#1B1510]/80 p-5 shadow-xl backdrop-blur-md"
            >
              <div className="flex items-center justify-between">
                <span className="font-serif-display text-lg font-semibold text-[#E7C68E]">
                  01. Grounded Themes
                </span>
                <span className="rounded-full border border-[#C59B43]/35 bg-[#C59B43]/15 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#E7C68E]">
                  Live Format
                </span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[#D6CEC0]">
                {response
                  ? `Latest session: "${response.query}" — ${response.retrieved_cases.length} cases retrieved.`
                  : 'Synthesises judicial reasoning framed as "Based on the cases retrieved..." with [Case Title, Court, Date] citations.'}
              </p>
            </motion.div>

            <motion.div
              animate={prefersReduced ? undefined : { rotateX: tilt.rx, rotateY: tilt.ry }}
              transition={{ type: "spring", stiffness: 200, damping: 22 }}
              style={{ transformPerspective: 1000 }}
              className="rounded-2xl border border-[#C59B43]/35 bg-[#1B1510]/80 p-5 shadow-xl backdrop-blur-md"
            >
              <div className="flex items-center justify-between">
                <span className="font-serif-display text-lg font-semibold text-[#E7C68E]">
                  02. BNS / BNSS Map
                </span>
                <span className="font-mono-code text-[10px] text-[#C8BEB0]">
                  1 July 2024
                </span>
              </div>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {INDICATIVE_MAPPINGS.map((m) => (
                  <span
                    key={m.legacy}
                    className="font-mono-code inline-flex items-center gap-1 rounded-md border border-[#C59B43]/30 bg-[#14100C]/80 px-2 py-1 text-[11px] text-[#D6CEC0]"
                  >
                    <span>{m.legacy}</span>
                    <span className="text-[#E7C68E]">→</span>
                    <strong className="text-[#F8F4EC]">{m.current}</strong>
                  </span>
                ))}
              </div>
            </motion.div>
          </div>
        </motion.section>

        {/* Stage 2: 2x2 Glassmorphic Pillars + Verified Corpus Metrics (matching video 00:03-00:04) */}
        <motion.section
          id="explore-workspace"
          variants={fadeUpVariant}
          initial={prefersReduced ? false : "hidden"}
          whileInView="visible"
          viewport={VIEWPORT_ONCE}
          className="scroll-mt-24 grid grid-cols-1 items-center gap-8 lg:grid-cols-12"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-7">
            {corePillars.map((pillar, idx) => (
              <motion.div
                key={pillar.num}
                custom={idx}
                variants={floatingCardVariant}
                initial={prefersReduced ? false : "hidden"}
                whileInView="visible"
                viewport={VIEWPORT_ONCE}
                whileHover={prefersReduced ? undefined : { y: -3 }}
                style={{ transformPerspective: 900 }}
                className="rounded-2xl border border-[#C59B43]/30 bg-[#1B1510]/78 p-5 shadow-lg backdrop-blur-md transition-colors hover:border-[#E7C68E]/60"
              >
                <span className="font-serif-display text-2xl font-bold text-[#E7C68E]">
                  {pillar.num}
                </span>
                <h2 className="mt-1.5 font-serif-display text-base font-semibold text-[#F8F4EC]">
                  {pillar.title}
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-[#C8BEB0]">
                  {pillar.desc}
                </p>
              </motion.div>
            ))}
          </div>

          <div className="space-y-6 lg:col-span-5 lg:pl-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-widest text-[#E7C68E]">
                VERIFIED CORPUS SCOPE
              </p>
              <h2 className="font-serif-display mt-1 text-2xl font-bold text-[#F8F4EC]">
                Built for Structured Legal Research
              </h2>
            </div>

            <div className="space-y-5 border-l-2 border-[#C59B43]/40 pl-5">
              {corpusHighlights.map((stat) => (
                <div key={stat.label}>
                  <p className="font-serif-display text-4xl font-bold text-[#E7C68E]">
                    <AnimatedCounter value={stat.value} />
                  </p>
                  <p className="mt-0.5 text-xs tracking-wide text-[#D6CEC0]">
                    {stat.label}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </motion.section>

        {/* Stage 3: Workspace Modules (Non-Redirecting Descriptions, matching video 00:05-00:07) */}
        <motion.section
          aria-label="Workspace features"
          variants={fadeUpVariant}
          initial={prefersReduced ? false : "hidden"}
          whileInView="visible"
          viewport={VIEWPORT_ONCE}
          className="space-y-6"
        >
          <div className="text-center">
            <p className="text-[11px] font-semibold uppercase tracking-widest text-[#E7C68E]">
              WORKSPACE MODULES
            </p>
            <h2 className="font-serif-display mt-1 text-3xl font-bold text-[#F8F4EC]">
              Overview of VerdictReason Research Features
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {workspaceModules.map((service, idx) => {
              const Icon = service.icon;
              return (
                <motion.div
                  key={service.title}
                  custom={idx}
                  variants={floatingCardVariant}
                  initial={prefersReduced ? false : "hidden"}
                  whileInView="visible"
                  viewport={VIEWPORT_ONCE}
                  style={{ transformPerspective: 900 }}
                  className="flex h-full flex-col justify-between rounded-2xl border border-[#C59B43]/30 bg-[#1B1510]/78 p-5 shadow-lg backdrop-blur-md"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#C59B43]/40 bg-[#C59B43]/15 text-[#E7C68E]">
                        <Icon className="h-5 w-5" />
                      </span>
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-[#C8BEB0]">
                        {service.category}
                      </span>
                    </div>
                    <h3 className="mt-4 font-serif-display text-base font-semibold text-[#F8F4EC]">
                      {service.title}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#C8BEB0]">
                      {service.description}
                    </p>
                  </div>
                  <div className="mt-4 border-t border-[#C59B43]/20 pt-3 text-xs">
                    <span className="font-mono-code text-[11px] text-[#E7C68E]">
                      {service.meta}
                    </span>
                  </div>
                </motion.div>
              );
            })}
          </div>

          <div className="flex justify-center pt-2">
            <Link
              href="/search"
              className="inline-flex h-12 items-center gap-2 rounded-full border border-[#E7C68E]/60 bg-gradient-to-r from-[#B88933] to-[#D4AF5A] px-8 text-sm font-semibold text-[#14100C] shadow-lg transition-transform duration-200 hover:-translate-y-0.5 hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E7C68E]"
            >
              <Gavel className="h-4 w-4" />
              <span>Launch AI Reasoning Analyser</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </motion.section>

        {/* Stage 4: Dark Judicial Disclaimer Footer (matching video 00:08) */}
        <footer className="rounded-2xl border border-[#C59B43]/25 bg-[#120E0A]/90 px-6 py-5 text-center text-xs leading-relaxed text-[#C8BEB0] backdrop-blur-md">
          For legal research and educational purposes only. Analysis reflects retrieved cases from
          the indexed dataset and does not constitute legal advice. Judgments prior to 1 July
          2024 cite IPC/CrPC provisions, now replaced by BNS/BNSS.
        </footer>
      </div>
    </div>
  );
}
