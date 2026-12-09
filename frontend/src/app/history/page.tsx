"use client";

import { ArrowRight, History, RotateCw, Search, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { DisclaimerFooter } from "@/components/DisclaimerFooter";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { useResearch } from "@/context/ResearchContext";

export default function HistoryPage() {
  const router = useRouter();
  const { history, deleteHistoryEntry, setWorkspaceState } = useResearch();
  const [searchTerm, setSearchTerm] = useState("");
  const [sortOrder, setSortOrder] = useState<"newest" | "oldest">("newest");

  const items = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const filtered = history.filter((h) => !q || h.query.toLowerCase().includes(q));
    return [...filtered].sort((a, b) =>
      sortOrder === "newest"
        ? b.timestamp.localeCompare(a.timestamp)
        : a.timestamp.localeCompare(b.timestamp)
    );
  }, [history, searchTerm, sortOrder]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Research History"
        subtitle="Recent queries stored locally in your browser (up to 20 deduplicated entries)."
      />

      {history.length === 0 ? (
        <EmptyState
          icon={History}
          title="No search history yet"
          description="Queries you run in AI Legal Search will appear here for quick continuation."
          action={
            <Link href="/search">
              <Button type="button">Start Research</Button>
            </Link>
          }
        />
      ) : (
        <>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#475569]" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Filter history..."
                className="min-h-[44px] w-full rounded-xl border border-[#E5E2DA] bg-white pl-9 pr-3 text-sm text-[#0F172A]"
              />
            </div>
            <select
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value as "newest" | "oldest")}
              aria-label="Sort history"
              className="min-h-[44px] rounded-xl border border-[#E5E2DA] bg-white px-3 text-xs font-medium text-[#0F172A]"
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
            </select>
          </div>

          <div className="space-y-3">
            {items.map((entry) => (
              <Card key={entry.id} className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <p className="font-serif-display text-base font-semibold text-[#0F172A]">
                    {entry.query}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#475569]">
                    <span>{new Date(entry.timestamp).toLocaleString()}</span>
                    <Badge>{entry.resultCount} cases</Badge>
                    <Badge variant="gold">{entry.status}</Badge>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {entry.response && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        setWorkspaceState(entry.query, entry.filters, entry.response || null);
                        router.push("/analysis");
                      }}
                    >
                      <span>Continue</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setWorkspaceState(entry.query, entry.filters, entry.response || null);
                      router.push("/search?autorun=1");
                    }}
                  >
                    <RotateCw className="h-3.5 w-3.5" />
                    <span>Re-run</span>
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    aria-label={`Delete ${entry.query}`}
                    onClick={() => deleteHistoryEntry(entry.id)}
                  >
                    <Trash2 className="h-4 w-4 text-[#991B1B]" />
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        </>
      )}

      <DisclaimerFooter />
    </div>
  );
}
