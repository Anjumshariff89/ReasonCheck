import { z } from "zod";
import type { AnalyzeResponse, RetrievalFilters, RetrievedCase } from "@/types/bail";

export const RetrievedCaseSchema: z.ZodType<RetrievedCase> = z.object({
  case_id: z.string(),
  case_title: z.string(),
  court: z.string(),
  region: z.string(),
  date: z.string(),
  crime_type: z.string(),
  bail_type: z.string(),
  bail_outcome: z.string(),
  bail_cancellation_case: z.boolean(),
  ipc_sections: z.string(),
  bns_mapped_sections: z.string(),
  bnss_mapped_sections: z.string(),
  special_laws: z.string(),
  prior_cases: z.string(),
  chunk_text: z.string(),
  rrf_score: z.number(),
});

export const RetrievalFiltersSchema: z.ZodType<RetrievalFilters> = z.object({
  crime_type: z.string().optional(),
  bail_outcome: z.string().optional(),
  bail_type: z.string().optional(),
  court: z.string().optional(),
});

export const AnalyzeResponseSchema: z.ZodType<AnalyzeResponse> = z.object({
  status: z.enum(["ok", "fallback", "no_match", "blocked"]),
  query: z.string(),
  block_reason: z.string().nullable().optional(),
  thematic_summary: z.string().nullable().optional(),
  cited_cases: z.array(z.string()),
  statutory_notice: z.string().nullable().optional(),
  retrieved_cases: z.array(RetrievedCaseSchema),
  active_filters: z.record(z.unknown()),
  no_match_message: z.string().nullable().optional(),
  suggested_relaxations: z.array(z.string()),
  fallback_reason: z.string().nullable().optional(),
  guardrail_audit: z
    .object({
      removed_citations: z.array(z.string()),
      statistical_sanitized: z.boolean(),
      judge_commentary_suppressed: z.boolean(),
    })
    .nullable()
    .optional(),
  disclaimer: z.string().nullable().optional(),
});

export const HistoryEntrySchema: z.ZodType<HistoryEntry> = z.object({
  id: z.string(),
  query: z.string(),
  filters: RetrievalFiltersSchema,
  timestamp: z.string(),
  resultCount: z.number(),
  status: z.string(),
  response: AnalyzeResponseSchema.optional(),
});
export type HistoryEntry = {
  id: string;
  query: string;
  filters: RetrievalFilters;
  timestamp: string;
  resultCount: number;
  status: string;
  response?: AnalyzeResponse;
};

export const SavedAnalysisSchema: z.ZodType<SavedAnalysis> = z.object({
  id: z.string(),
  query: z.string(),
  filters: RetrievalFiltersSchema,
  savedAt: z.string(),
  response: AnalyzeResponseSchema,
});
export type SavedAnalysis = {
  id: string;
  query: string;
  filters: RetrievalFilters;
  savedAt: string;
  response: AnalyzeResponse;
};

export const SavedCaseSchema = z.object({
  caseKey: z.string(),
  savedAt: z.string(),
  item: RetrievedCaseSchema,
});
export type SavedCase = z.infer<typeof SavedCaseSchema>;

export const SessionWorkspaceSchema: z.ZodType<SessionWorkspace> = z.object({
  query: z.string(),
  filters: RetrievalFiltersSchema,
  response: AnalyzeResponseSchema.nullable(),
});
export type SessionWorkspace = {
  query: string;
  filters: RetrievalFilters;
  response: AnalyzeResponse | null;
};

export interface StorageResult<T> {
  ok: boolean;
  data?: T;
  error?: string;
}

function getStore(kind: "local" | "session"): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return kind === "local" ? window.localStorage : window.sessionStorage;
  } catch {
    return null;
  }
}

export function safeReadStorage<T>(
  key: string,
  schema: z.ZodType<T>,
  fallback: T,
  kind: "local" | "session" = "local"
): StorageResult<T> {
  const store = getStore(kind);
  if (!store) {
    return { ok: false, data: fallback, error: "Browser storage unavailable." };
  }
  try {
    const raw = store.getItem(key);
    if (!raw) return { ok: true, data: fallback };
    const parsed = JSON.parse(raw);
    const validated = schema.safeParse(parsed);
    if (!validated.success) {
      return { ok: false, data: fallback, error: "Stored data failed validation." };
    }
    return { ok: true, data: validated.data };
  } catch {
    return { ok: false, data: fallback, error: "Corrupted stored data ignored." };
  }
}

export function safeWriteStorage<T>(
  key: string,
  value: T,
  kind: "local" | "session" = "local"
): StorageResult<T> {
  const store = getStore(kind);
  if (!store) {
    return { ok: false, error: "Browser storage is unavailable." };
  }
  try {
    store.setItem(key, JSON.stringify(value));
    return { ok: true, data: value };
  } catch {
    return { ok: false, error: "Browser storage quota exceeded or blocked." };
  }
}
