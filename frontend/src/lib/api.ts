import type { AnalyzeRequest, AnalyzeResponse } from "@/types/bail";

const RENDER_BACKEND_URL = "https://reasoncheck-backend.onrender.com";
const LOCAL_BACKEND_URL = "http://127.0.0.1:8000";

export function getApiBaseUrl(): string {
  const envUrl = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "");
  if (envUrl) return envUrl;
  if (typeof window !== "undefined") {
    const host = window.location.hostname;
    if (host === "localhost" || host === "127.0.0.1" || host === "") {
      return LOCAL_BACKEND_URL;
    }
  }
  return RENDER_BACKEND_URL;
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
