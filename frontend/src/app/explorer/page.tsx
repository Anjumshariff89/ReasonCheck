"use client";

import { Compass, Filter, X } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { CaseReferenceCard } from "@/components/CaseReferenceCard";
import { DisclaimerFooter } from "@/components/DisclaimerFooter";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { useResearch } from "@/context/ResearchContext";
import { getCaseKey } from "@/lib/caseKey";

export default function ExplorerPage() {
  const { response } = useResearch();
  const cases = useMemo(() => response?.retrieved_cases || [], [response]);

  const [crimeFilter, setCrimeFilter] = useState("All");
  const [outcomeFilter, setOutcomeFilter] = useState("All");
  const [bailTypeFilter, setBailTypeFilter] = useState("All");
  const [regionFilter, setRegionFilter] = useState("All");
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const uniqueOptions = useMemo(() => {
    const uniq = (vals: string[]) =>
      ["All", ...Array.from(new Set(vals.filter(Boolean))).sort()];
    return {
      crimes: uniq(cases.map((c) => c.crime_type || "Unknown")),
      outcomes: uniq(cases.map((c) => c.bail_outcome || "Unknown")),
      bailTypes: uniq(cases.map((c) => c.bail_type || "Unknown")),
      regions: uniq(cases.map((c) => c.region || "Unknown")),
    };
  }, [cases]);

  const filteredCases = useMemo(() => {
    return cases.filter((c) => {
      if (crimeFilter !== "All" && (c.crime_type || "Unknown") !== crimeFilter) return false;
      if (outcomeFilter !== "All" && (c.bail_outcome || "Unknown") !== outcomeFilter) return false;
      if (bailTypeFilter !== "All" && (c.bail_type || "Unknown") !== bailTypeFilter) return false;
      if (regionFilter !== "All" && (c.region || "Unknown") !== regionFilter) return false;
      return true;
    });
  }, [cases, crimeFilter, outcomeFilter, bailTypeFilter, regionFilter]);

  const clearAll = () => {
    setCrimeFilter("All");
    setOutcomeFilter("All");
    setBailTypeFilter("All");
    setRegionFilter("All");
  };

  const hasActiveLocalFilters =
    crimeFilter !== "All" ||
    outcomeFilter !== "All" ||
    bailTypeFilter !== "All" ||
    regionFilter !== "All";

  if (cases.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Case Explorer"
          subtitle="Filter and inspect retrieved bail judgments."
        />
        <EmptyState
          icon={Compass}
          title="No retrieved cases to explore"
          description="Run an AI Legal Search query first to populate retrieved cases for local filtering."
          action={
            <Link href="/search">
              <Button type="button">Run AI Legal Search</Button>
            </Link>
          }
        />
        <DisclaimerFooter />
      </div>
    );
  }

  const filterPanel = (
    <Card className="space-y-4 p-5">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-[#0F172A]">Local Filters</h2>
        {hasActiveLocalFilters && (
          <button
            type="button"
            onClick={clearAll}
            className="text-xs font-medium text-[#B45309] underline"
          >
            Clear all
          </button>
        )}
      </div>
      <Badge variant="gold">Filtering retrieved cases only</Badge>

      <div className="space-y-3">
        <div>
          <label className="mb-1 block text-xs font-semibold text-[#475569]">Crime Type</label>
          <select
            value={crimeFilter}
            onChange={(e) => setCrimeFilter(e.target.value)}
            className="min-h-[44px] w-full rounded-xl border border-[#E5E2DA] bg-white px-3 text-xs text-[#0F172A]"
          >
            {uniqueOptions.crimes.map((v) => (
              <option key={v} value={v}>{v}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-[#475569]">Bail Outcome</label>
          <select
            value={outcomeFilter}
            onChange={(e) => setOutcomeFilter(e.target.value)}
            className="min-h-[44px] w-full rounded-xl border border-[#E5E2DA] bg-white px-3 text-xs text-[#0F172A]"
          >
            {uniqueOptions.outcomes.map((v) => (
              <option key={v} value={v}>{v}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-[#475569]">Bail Type</label>
          <select
            value={bailTypeFilter}
            onChange={(e) => setBailTypeFilter(e.target.value)}
            className="min-h-[44px] w-full rounded-xl border border-[#E5E2DA] bg-white px-3 text-xs text-[#0F172A]"
          >
            {uniqueOptions.bailTypes.map((v) => (
              <option key={v} value={v}>{v}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-[#475569]">Region (Local Filter)</label>
          <select
            value={regionFilter}
            onChange={(e) => setRegionFilter(e.target.value)}
            className="min-h-[44px] w-full rounded-xl border border-[#E5E2DA] bg-white px-3 text-xs text-[#0F172A]"
          >
            {uniqueOptions.regions.map((v) => (
              <option key={v} value={v}>{v}</option>
            ))}
          </select>
        </div>
      </div>
    </Card>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Case Explorer"
        subtitle={`Showing ${filteredCases.length} of ${cases.length} retrieved cases (Filtering retrieved cases only).`}
        action={
          <Button
            type="button"
            variant="outline"
            onClick={() => setMobileFiltersOpen((prev) => !prev)}
            className="lg:hidden"
          >
            <Filter className="h-4 w-4" />
            <span>{mobileFiltersOpen ? "Hide Filters" : "Show Filters"}</span>
          </Button>
        }
      />

      {mobileFiltersOpen && <div className="lg:hidden">{filterPanel}</div>}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <aside className="hidden lg:col-span-4 lg:block">
          <div className="sticky top-24">{filterPanel}</div>
        </aside>

        <div className="space-y-4 lg:col-span-8">
          {hasActiveLocalFilters && (
            <div className="flex flex-wrap items-center gap-2">
              {crimeFilter !== "All" && (
                <button
                  type="button"
                  onClick={() => setCrimeFilter("All")}
                  className="inline-flex items-center gap-1 rounded-full border border-[#B45309]/35 bg-[#FEF3E2] px-3 py-1 text-xs"
                >
                  Crime: {crimeFilter} <X className="h-3 w-3" />
                </button>
              )}
              {outcomeFilter !== "All" && (
                <button
                  type="button"
                  onClick={() => setOutcomeFilter("All")}
                  className="inline-flex items-center gap-1 rounded-full border border-[#B45309]/35 bg-[#FEF3E2] px-3 py-1 text-xs"
                >
                  Outcome: {outcomeFilter} <X className="h-3 w-3" />
                </button>
              )}
              {bailTypeFilter !== "All" && (
                <button
                  type="button"
                  onClick={() => setBailTypeFilter("All")}
                  className="inline-flex items-center gap-1 rounded-full border border-[#B45309]/35 bg-[#FEF3E2] px-3 py-1 text-xs"
                >
                  Bail Type: {bailTypeFilter} <X className="h-3 w-3" />
                </button>
              )}
              {regionFilter !== "All" && (
                <button
                  type="button"
                  onClick={() => setRegionFilter("All")}
                  className="inline-flex items-center gap-1 rounded-full border border-[#B45309]/35 bg-[#FEF3E2] px-3 py-1 text-xs"
                >
                  Region: {regionFilter} <X className="h-3 w-3" />
                </button>
              )}
            </div>
          )}

          {filteredCases.length === 0 ? (
            <EmptyState
              icon={Compass}
              title="No retrieved cases match local filters"
              description="Clear one or more local filters to view the retrieved judgments."
              action={
                <Button type="button" onClick={clearAll}>
                  Clear all filters
                </Button>
              }
            />
          ) : (
            filteredCases.map((item, idx) => (
              <CaseReferenceCard key={getCaseKey(item)} item={item} index={idx} />
            ))
          )}
        </div>
      </div>

      <DisclaimerFooter />
    </div>
  );
}
