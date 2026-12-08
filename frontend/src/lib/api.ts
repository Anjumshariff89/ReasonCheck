import type { AnalyzeRequest, AnalyzeResponse } from "@/types/bail";

const LOCAL_DEV_BACKEND_URL = "http://127.0.0.1:8000";

export function getApiBaseUrl(): string {
  const envUrl = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "");
  if (envUrl) return envUrl;
  if (typeof window !== "undefined") {
    const { hostname, port } = window.location;
    if ((hostname === "localhost" || hostname === "127.0.0.1") && port !== "8000") {
      return LOCAL_DEV_BACKEND_URL;
    }
  }
  return "";
}

export async function analyzeBailReasoning(
  payload: AnalyzeRequest
): Promise<AnalyzeResponse> {
  const res = await fetch(`${getApiBaseUrl()}/api/analyze`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    throw new Error(`Backend returned HTTP ${res.status}`);
  }
  return res.json() as Promise<AnalyzeResponse>;
}
