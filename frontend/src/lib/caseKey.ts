import type { RetrievedCase } from "@/types/bail";

function fnv1a32(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(36);
}

/**
 * Deterministic internal identifier for a retrieved or saved case.
 * Never displayed as an official legal citation.
 */
export function getCaseKey(
  item: Pick<RetrievedCase, "case_id" | "case_title" | "court" | "date">
): string {
  const rawId = (item.case_id || "").trim();
  const sig = `${rawId}|${item.case_title || ""}|${item.court || ""}|${item.date || ""}`;
  const suffix = fnv1a32(sig);
  return rawId ? `${rawId}-${suffix}` : `case-${suffix}`;
}
