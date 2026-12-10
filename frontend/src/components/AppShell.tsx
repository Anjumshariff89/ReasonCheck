"use client";

import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, MotionConfig, motion, useScroll, useSpring } from "framer-motion";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bookmark,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Compass,
  FileText,
  GitCompare,
  History,
  Menu,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import { useResearch } from "@/context/ResearchContext";
import { WorkspaceTabBackdrop } from "@/components/WorkspaceTabBackdrop";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { cn } from "@/lib/utils";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_GROUPS: { heading: string; items: NavItem[] }[] = [
  {
    heading: "MAIN WORKSPACE",
    items: [
      { label: "AI Legal Search", href: "/search", icon: Search },
      { label: "Reasoning Analysis", href: "/analysis", icon: Sparkles },
      { label: "Case Explorer", href: "/explorer", icon: Compass },
      { label: "Case Comparison", href: "/compare", icon: GitCompare },
    ],
  },
  {
    heading: "LEGAL RESOURCES",
    items: [{ label: "IPC / CrPC → BNS / BNSS", href: "/resources", icon: BookOpen }],
  },
  {
    heading: "MY RESEARCH",
    items: [
      { label: "Research History", href: "/history", icon: History },
      { label: "Saved Research", href: "/saved", icon: Bookmark },
      { label: "Reports", href: "/reports", icon: FileText },
    ],
  },
];

const ROUTE_META: Record<string, { title: string; crumb: string }> = {
  "/": { title: "Bail Research Workspace", crumb: "Dashboard" },
  "/search": { title: "AI Legal Search", crumb: "Search Results" },
  "/analysis": { title: "Reasoning Analysis", crumb: "Reasoning Analysis" },
  "/explorer": { title: "Case Explorer", crumb: "Case Explorer" },
  "/case": { title: "Case Details", crumb: "Case Details" },
  "/compare": { title: "Case Comparison", crumb: "Case Comparison" },
  "/resources": { title: "Statutory Transition Reference", crumb: "Legal Resources" },
  "/history": { title: "Research History", crumb: "Research History" },
  "/saved": { title: "Saved Research", crumb: "Saved Research" },
  "/reports": { title: "Research Report", crumb: "Reports" },
};

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "/";
  const normalizedPath = pathname === "/" ? "/" : pathname.replace(/\/$/, "");
  const { sidebarCollapsed, setSidebarCollapsed } = useResearch();
  const [mobileOpen, setMobileOpen] = useState(false);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 180, damping: 28, restDelta: 0.001 });

  const meta = ROUTE_META[normalizedPath] || {
    title: "Bail Research Workspace",
    crumb: "Workspace",
  };
  const isOverview = normalizedPath === "/";

  useEffect(() => {
    setMobileOpen(false);
  }, [normalizedPath]);

  useEffect(() => {
    if (!mobileOpen) return;
    closeBtnRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen]);

  const renderNav = (collapsed: boolean) => (
    <div className="flex h-full flex-col justify-between bg-[#0B111E]/95 text-[#F8F4EC] backdrop-blur-md">
      <div>
        <div
          className={cn(
            "flex h-16 items-center border-b border-[#C59B43]/25 px-4",
            collapsed ? "justify-center" : "justify-between"
          )}
        >
          <Link
            href="/"
            className="flex items-center gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C59B43] rounded-lg"
            title="VerdictReason — Court Reasoning Analyser"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#C59B43]/45 bg-[#141D2F]/90 p-1 shadow-[0_0_12px_rgba(197,155,67,0.18)]">
              <img
                src="/images/verdict-reason-logo.png"
                alt="VerdictReason logo"
                className="h-full w-full object-contain"
              />
            </div>
            {!collapsed && (
              <div className="leading-tight">
                <span className="font-serif-display block text-base font-semibold text-[#F8F4EC]">
                  VerdictReason
                </span>
                <span className="block text-[11px] text-[#C8BEB0]">
                  Court Reasoning Analyser
                </span>
              </div>
            )}
          </Link>
          {!collapsed && (
            <button
              type="button"
              onClick={() => setSidebarCollapsed(true)}
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
              className="hidden lg:inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#C8BEB0] hover:bg-[#141D2F] hover:text-[#E7C68E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C59B43]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          )}
        </div>

        {collapsed && (
          <div className="hidden lg:flex justify-center pt-2">
            <button
              type="button"
              onClick={() => setSidebarCollapsed(false)}
              aria-label="Expand sidebar"
              title="Expand sidebar"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#C8BEB0] hover:bg-[#141D2F] hover:text-[#E7C68E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C59B43]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}

        <nav aria-label="Workspace navigation" className="space-y-5 p-3">
          {NAV_GROUPS.map((group) => (
            <div key={group.heading}>
              {!collapsed && (
                <p className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-wider text-[#C59B43]">
                  {group.heading}
                </p>
              )}
              <ul className="space-y-1">
                {group.items.map((item) => {
                  const active = normalizedPath === item.href;
                  const Icon = item.icon;
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        aria-current={active ? "page" : undefined}
                        title={collapsed ? item.label : undefined}
                        className={cn(
                          "flex min-h-[44px] items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C59B43]",
                          collapsed && "justify-center px-2",
                          active
                            ? "border-l-4 border-[#C59B43] bg-[#C59B43]/15 text-[#F8F4EC] shadow-[0_0_14px_rgba(197,155,67,0.14)]"
                            : "text-[#D6CEC0] hover:bg-[#141D2F] hover:text-[#E7C68E]"
                        )}
                      >
                        <Icon className={cn("h-4 w-4 shrink-0", active && "text-[#E7C68E]")} />
                        {!collapsed && <span className="truncate">{item.label}</span>}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>
      </div>

      <div className="border-t border-[#C59B43]/20 p-4">
        {!collapsed ? (
          <p className="text-[11px] leading-relaxed text-[#C8BEB0]">
            For research purposes only — Not legal advice.
          </p>
        ) : (
          <p className="text-center text-[10px] text-[#C8BEB0]" title="For research purposes only — Not legal advice.">
            §
          </p>
        )}
      </div>
    </div>
  );

  return (
    <MotionConfig reducedMotion="user">
    <div
      className={cn(
        "relative flex min-h-screen",
        isOverview ? "bg-[#14100C] text-[#F8F4EC]" : "bg-[#090D16] text-[#F8F4EC]"
      )}
    >
      {!isOverview && <WorkspaceTabBackdrop route={normalizedPath} />}

      {/* Desktop Fixed Sidebar (shown on service pages, split from Dashboard Overview) */}
      {!isOverview && (
        <aside
          className={cn(
            "no-print hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block border-r border-[#C59B43]/25 transition-all duration-200",
            sidebarCollapsed ? "lg:w-[72px]" : "lg:w-[272px]"
          )}
        >
          {renderNav(sidebarCollapsed)}
        </aside>
      )}

      {/* Mobile Off-Canvas Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="no-print fixed inset-0 z-50 flex lg:hidden"
            role="dialog"
            aria-modal="true"
            aria-label="Navigation menu"
          >
            <div
              className="fixed inset-0 bg-[#05080F]/70 backdrop-blur-xs"
              onClick={() => setMobileOpen(false)}
            />
            <motion.div
              initial={{ x: -24, opacity: 0.6 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: -24, opacity: 0 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              className="relative z-10 flex w-[272px] max-w-[85vw] flex-col border-r border-[#C59B43]/25 bg-[#0B111E]"
            >
              <button
                ref={closeBtnRef}
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation menu"
                className="absolute right-3 top-3.5 inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#C8BEB0] hover:bg-[#141D2F] hover:text-[#E7C68E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C59B43]"
              >
                <X className="h-5 w-5" />
              </button>
              {renderNav(false)}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <div
        className={cn(
          "relative z-10 flex min-h-screen flex-1 flex-col transition-all duration-200",
          !isOverview && (sidebarCollapsed ? "lg:pl-[72px]" : "lg:pl-[272px]")
        )}
      >
        <header
          className={cn(
            "no-print sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b px-4 backdrop-blur-md md:px-8",
            isOverview
              ? "border-[#C59B43]/25 bg-[#14100C]/80 text-[#F8F4EC]"
              : "border-[#C59B43]/25 bg-[#0B111E]/85 text-[#F8F4EC]"
          )}
        >
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className={cn(
                "inline-flex h-11 w-11 items-center justify-center rounded-xl border lg:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C59B43]",
                isOverview
                  ? "border-[#C59B43]/30 bg-[#1D1712] text-[#E7C68E]"
                  : "border-[#C59B43]/30 bg-[#141D2F] text-[#E7C68E]"
              )}
            >
              <Menu className="h-5 w-5" />
            </button>
            {isOverview ? (
              <Link
                href="/"
                className="flex items-center gap-3 rounded-lg pr-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C59B43]"
                title="VerdictReason — Grounded Court Reasoning Analyser"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#C59B43]/45 bg-[#1E1711]/90 p-1 shadow-[0_0_12px_rgba(197,155,67,0.18)]">
                  <img
                    src="/images/verdict-reason-logo.png"
                    alt="VerdictReason logo"
                    className="h-full w-full object-contain"
                  />
                </div>
                <div className="leading-tight">
                  <div className="flex items-center gap-2">
                    <span className="font-serif-display text-base font-bold tracking-wide text-[#F8F4EC] md:text-lg">
                      VerdictReason
                    </span>
                    <span className="hidden rounded-full border border-[#C59B43]/40 bg-[#C59B43]/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#E7C68E] sm:inline-block">
                      Bail Jurisprudence
                    </span>
                  </div>
                  <span className="block text-[11px] text-[#C8BEB0]">
                    Grounded Court Reasoning Analyser
                  </span>
                </div>
              </Link>
            ) : (
              <div className="min-w-0">
                <Breadcrumbs
                  items={[{ label: "Overview", href: "/" }, { label: meta.crumb }]}
                />
                <p className="truncate text-sm font-semibold text-[#F8F4EC] md:text-base">
                  {meta.title}
                </p>
              </div>
            )}
          </div>

          {isOverview && (
            <nav
              aria-label="Overview quick links"
              className="hidden items-center gap-6 text-xs font-medium text-[#D6CEC0] md:flex"
            >
              <Link href="/" className="border-b-2 border-[#C59B43] pb-1 text-[#F8F4EC]">
                Overview
              </Link>
              <Link href="/search" className="pb-1 transition-colors hover:text-[#E7C68E]">
                Analyser
              </Link>
              <Link href="/resources" className="pb-1 transition-colors hover:text-[#E7C68E]">
                BNS / BNSS
              </Link>
              <Link href="/saved" className="pb-1 transition-colors hover:text-[#E7C68E]">
                Saved
              </Link>
              <Link href="/reports" className="pb-1 transition-colors hover:text-[#E7C68E]">
                Reports
              </Link>
            </nav>
          )}

          <div className="flex shrink-0 items-center gap-2.5">
            {!isOverview && (
              <div
                role="group"
                aria-label="Workspace mode"
                className="hidden sm:inline-flex items-center rounded-xl border border-[#C59B43]/30 bg-[#141D2F] p-0.5 text-xs font-medium"
              >
                <Link
                  href="/"
                  className="rounded-lg px-3 py-1.5 text-[#D6CEC0] transition-colors hover:text-[#E7C68E]"
                >
                  Overview
                </Link>
                <Link
                  href="/search"
                  className="rounded-lg border border-[#C59B43]/40 bg-[#C59B43]/20 px-3 py-1.5 text-[#F8F4EC] shadow-sm transition-colors"
                >
                  Analyser
                </Link>
              </div>
            )}

            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium",
                isOverview
                  ? "border-[#C59B43]/35 bg-[#1E1711]/90 text-[#E7C68E]"
                  : "border-[#C59B43]/35 bg-[#141D2F]/90 text-[#E7C68E]"
              )}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-[#4ADE80]" />
              <span className="hidden md:inline">Guardrails Active</span>
              <span className="md:hidden">Guardrails</span>
            </span>

            {isOverview && (
              <Link
                href="/search"
                className="inline-flex items-center gap-1.5 rounded-full border border-[#C59B43]/40 bg-[#C59B43]/15 px-3.5 py-1.5 text-xs font-medium text-[#F8F4EC] transition-colors hover:bg-[#C59B43]/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C59B43]"
              >
                <Search className="h-3.5 w-3.5 text-[#E7C68E]" />
                <span>Search</span>
              </Link>
            )}
          </div>
          {isOverview && (
            <motion.div
              aria-hidden="true"
              style={{ scaleX }}
              className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] origin-left bg-gradient-to-r from-[#A8792A] via-[#E7C68E] to-[#A8792A]"
            />
          )}
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 md:px-8 md:py-8">
          <motion.div
            key={normalizedPath}
            initial={{ opacity: 0.96, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
          >
            {children}
          </motion.div>
        </main>
      </div>
    </div>
    </MotionConfig>
  );
}
