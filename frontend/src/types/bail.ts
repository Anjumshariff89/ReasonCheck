export interface RetrievalFilters {
  crime_type?: string;
  bail_outcome?: string;
  bail_type?: string;
  court?: string;
}

export interface AnalyzeRequest {
  query: string;
  filters?: RetrievalFilters;
  k?: number;
}

export interface RetrievedCase {
  case_id: string;
  case_title: string;
  court: string;
  region: string;
  date: string;
  crime_type: string;
  bail_type: string;
  bail_outcome: string;
  bail_cancellation_case: boolean;
  ipc_sections: string;
  bns_mapped_sections: string;
  bnss_mapped_sections: string;
  special_laws: string;
  prior_cases: string;
  chunk_text: string;
  rrf_score: number;
}

export interface AnalyzeResponse {
  status: "ok" | "fallback" | "no_match" | "blocked";
  query: string;
  block_reason?: string | null;
  thematic_summary?: string | null;
  cited_cases: string[];
  statutory_notice?: string | null;
  retrieved_cases: RetrievedCase[];
  active_filters: Record<string, unknown>;
  no_match_message?: string | null;
  suggested_relaxations: string[];
  fallback_reason?: string | null;
  guardrail_audit?: {
    removed_citations: string[];
    statistical_sanitized: boolean;
    judge_commentary_suppressed: boolean;
  } | null;
  disclaimer?: string | null;
}
