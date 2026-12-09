"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { z } from "zod";
import { getCaseKey } from "@/lib/caseKey";
import {
  HistoryEntrySchema,
  SavedAnalysisSchema,
  SavedCaseSchema,
  SessionWorkspaceSchema,
  safeReadStorage,
  safeWriteStorage,
  type HistoryEntry,
  type SavedAnalysis,
  type SavedCase,
  type StorageResult,
} from "@/lib/storage";
import type { AnalyzeResponse, RetrievalFilters, RetrievedCase } from "@/types/bail";

const KEYS = {
  session: "rc_session_workspace_v1",
  history: "rc_history_v1",
  savedAnalyses: "rc_saved_analyses_v1",
  savedCases: "rc_saved_cases_v1",
  compare: "rc_compare_keys_v1",
  report: "rc_report_keys_v1",
  sidebar: "rc_sidebar_collapsed_v1",
};

interface ResearchContextValue {
  query: string;
  filters: RetrievalFilters;
  response: AnalyzeResponse | null;
  history: HistoryEntry[];
  savedAnalyses: SavedAnalysis[];
  savedCases: SavedCase[];
  comparisonKeys: string[];
  reportCaseKeys: string[];
  sidebarCollapsed: boolean;
  storageWarning: string | null;
  setWorkspaceState: (query: string, filters: RetrievalFilters, response: AnalyzeResponse | null) => void;
  recordSearchResult: (query: string, filters: RetrievalFilters, response: AnalyzeResponse) => void;
  deleteHistoryEntry: (id: string) => void;
  saveAnalysis: (query: string, filters: RetrievalFilters, response: AnalyzeResponse) => StorageResult<SavedAnalysis[]>;
  removeSavedAnalysis: (id: string) => void;
  saveCase: (item: RetrievedCase) => StorageResult<SavedCase[]>;
  removeSavedCase: (caseKey: string) => void;
  toggleCompareCase: (item: RetrievedCase) => { ok: boolean; reason?: string };
  clearCompare: () => void;
  toggleReportCase: (item: RetrievedCase) => void;
  clearReportCases: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  findCaseByKey: (caseKey: string) => RetrievedCase | null;
}

const ResearchContext = createContext<ResearchContextValue | null>(null);

function normalizeFilterSig(filters: RetrievalFilters): string {
  return JSON.stringify({
    crime_type: filters.crime_type || "",
    bail_outcome: filters.bail_outcome || "",
    bail_type: filters.bail_type || "",
    court: filters.court || "",
  });
}

export function ResearchProvider({ children }: { children: React.ReactNode }) {
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<RetrievalFilters>({});
  const [response, setResponse] = useState<AnalyzeResponse | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [savedAnalyses, setSavedAnalyses] = useState<SavedAnalysis[]>([]);
  const [savedCases, setSavedCases] = useState<SavedCase[]>([]);
  const [comparisonKeys, setComparisonKeys] = useState<string[]>([]);
  const [reportCaseKeys, setReportCaseKeys] = useState<string[]>([]);
  const [sidebarCollapsed, setSidebarCollapsedState] = useState(false);
  const [storageWarning, setStorageWarning] = useState<string | null>(null);

  useEffect(() => {
    const sess = safeReadStorage(
      KEYS.session,
      SessionWorkspaceSchema,
      { query: "", filters: {}, response: null },
      "session"
    );
    if (sess.data) {
      setQuery(sess.data.query);
      setFilters(sess.data.filters || {});
      setResponse(sess.data.response);
    }

    const hist = safeReadStorage(KEYS.history, z.array(HistoryEntrySchema), [], "local");
    if (hist.data) setHistory(hist.data);
    if (!hist.ok && hist.error) setStorageWarning(hist.error);

    const sa = safeReadStorage(KEYS.savedAnalyses, z.array(SavedAnalysisSchema), [], "local");
    if (sa.data) setSavedAnalyses(sa.data);

    const sc = safeReadStorage(KEYS.savedCases, z.array(SavedCaseSchema), [], "local");
    if (sc.data) setSavedCases(sc.data);

    const cmp = safeReadStorage(KEYS.compare, z.array(z.string()), [], "local");
    if (cmp.data) setComparisonKeys(cmp.data);

    const rpt = safeReadStorage(KEYS.report, z.array(z.string()), [], "local");
    if (rpt.data) setReportCaseKeys(rpt.data);

    const sb = safeReadStorage(KEYS.sidebar, z.boolean(), false, "local");
    if (typeof sb.data === "boolean") setSidebarCollapsedState(sb.data);
  }, []);

  const setWorkspaceState = useCallback(
    (q: string, f: RetrievalFilters, r: AnalyzeResponse | null) => {
      setQuery(q);
      setFilters(f);
      setResponse(r);
      safeWriteStorage(KEYS.session, { query: q, filters: f, response: r }, "session");
    },
    []
  );

  const recordSearchResult = useCallback(
    (q: string, f: RetrievalFilters, r: AnalyzeResponse) => {
      setWorkspaceState(q, f, r);
      const sig = `${q.trim().toLowerCase()}::${normalizeFilterSig(f)}`;
      setHistory((prev) => {
        const filtered = prev.filter(
          (item) => `${item.query.trim().toLowerCase()}::${normalizeFilterSig(item.filters)}` !== sig
        );
        const next: HistoryEntry[] = [
          {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            query: q.trim(),
            filters: f,
            timestamp: new Date().toISOString(),
            resultCount: r.retrieved_cases.length,
            status: r.status,
            response: r,
          },
          ...filtered,
        ].slice(0, 20);
        const res = safeWriteStorage(KEYS.history, next, "local");
        if (!res.ok && res.error) setStorageWarning(res.error);
        return next;
      });
    },
    [setWorkspaceState]
  );

  const deleteHistoryEntry = useCallback((id: string) => {
    setHistory((prev) => {
      const next = prev.filter((item) => item.id !== id);
      safeWriteStorage(KEYS.history, next, "local");
      return next;
    });
  }, []);

  const saveAnalysis = useCallback(
    (q: string, f: RetrievalFilters, r: AnalyzeResponse): StorageResult<SavedAnalysis[]> => {
      const sig = `${q.trim().toLowerCase()}::${normalizeFilterSig(f)}`;
      const exists = savedAnalyses.some(
        (a) => `${a.query.trim().toLowerCase()}::${normalizeFilterSig(a.filters)}` === sig
      );
      if (exists) {
        return { ok: true, data: savedAnalyses };
      }
      const next: SavedAnalysis[] = [
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          query: q.trim(),
          filters: f,
          savedAt: new Date().toISOString(),
          response: r,
        },
        ...savedAnalyses,
      ];
      const res = safeWriteStorage(KEYS.savedAnalyses, next, "local");
      if (res.ok) setSavedAnalyses(next);
      return res;
    },
    [savedAnalyses]
  );

  const removeSavedAnalysis = useCallback((id: string) => {
    setSavedAnalyses((prev) => {
      const next = prev.filter((a) => a.id !== id);
      safeWriteStorage(KEYS.savedAnalyses, next, "local");
      return next;
    });
  }, []);

  const saveCase = useCallback(
    (item: RetrievedCase): StorageResult<SavedCase[]> => {
      const key = getCaseKey(item);
      if (savedCases.some((c) => c.caseKey === key)) {
        return { ok: true, data: savedCases };
      }
      const next: SavedCase[] = [
        { caseKey: key, savedAt: new Date().toISOString(), item },
        ...savedCases,
      ];
      const res = safeWriteStorage(KEYS.savedCases, next, "local");
      if (res.ok) setSavedCases(next);
      return res;
    },
    [savedCases]
  );

  const removeSavedCase = useCallback((caseKey: string) => {
    setSavedCases((prev) => {
      const next = prev.filter((c) => c.caseKey !== caseKey);
      safeWriteStorage(KEYS.savedCases, next, "local");
      return next;
    });
  }, []);

  const toggleCompareCase = useCallback(
    (item: RetrievedCase): { ok: boolean; reason?: string } => {
      const key = getCaseKey(item);
      // Ensure case stays retrievable in savedCases if selected from current session
      if (comparisonKeys.includes(key)) {
        const next = comparisonKeys.filter((k) => k !== key);
        setComparisonKeys(next);
        safeWriteStorage(KEYS.compare, next, "local");
        return { ok: true };
      }
      if (comparisonKeys.length >= 3) {
        return { ok: false, reason: "You can compare up to 3 cases at a time." };
      }
      const next = [...comparisonKeys, key];
      setComparisonKeys(next);
      safeWriteStorage(KEYS.compare, next, "local");
      return { ok: true };
    },
    [comparisonKeys]
  );

  const clearCompare = useCallback(() => {
    setComparisonKeys([]);
    safeWriteStorage(KEYS.compare, [], "local");
  }, []);

  const toggleReportCase = useCallback(
    (item: RetrievedCase) => {
      const key = getCaseKey(item);
      setReportCaseKeys((prev) => {
        const next = prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key];
        safeWriteStorage(KEYS.report, next, "local");
        return next;
      });
    },
    []
  );

  const clearReportCases = useCallback(() => {
    setReportCaseKeys([]);
    safeWriteStorage(KEYS.report, [], "local");
  }, []);

  const setSidebarCollapsed = useCallback((collapsed: boolean) => {
    setSidebarCollapsedState(collapsed);
    safeWriteStorage(KEYS.sidebar, collapsed, "local");
  }, []);

  const findCaseByKey = useCallback(
    (caseKey: string): RetrievedCase | null => {
      if (response?.retrieved_cases) {
        const found = response.retrieved_cases.find((c) => getCaseKey(c) === caseKey);
        if (found) return found;
      }
      const saved = savedCases.find((c) => c.caseKey === caseKey);
      if (saved) return saved.item;
      for (const h of history) {
        const found = h.response?.retrieved_cases.find((c) => getCaseKey(c) === caseKey);
        if (found) return found;
      }
      return null;
    },
    [response, savedCases, history]
  );

  return (
    <ResearchContext.Provider
      value={{
        query,
        filters,
        response,
        history,
        savedAnalyses,
        savedCases,
        comparisonKeys,
        reportCaseKeys,
        sidebarCollapsed,
        storageWarning,
        setWorkspaceState,
        recordSearchResult,
        deleteHistoryEntry,
        saveAnalysis,
        removeSavedAnalysis,
        saveCase,
        removeSavedCase,
        toggleCompareCase,
        clearCompare,
        toggleReportCase,
        clearReportCases,
        setSidebarCollapsed,
        findCaseByKey,
      }}
    >
      {children}
    </ResearchContext.Provider>
  );
}

export function useResearch(): ResearchContextValue {
  const ctx = useContext(ResearchContext);
  if (!ctx) {
    throw new Error("useResearch must be used inside ResearchProvider");
  }
  return ctx;
}
