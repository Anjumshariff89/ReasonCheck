import { AlertTriangle, BookOpen, ShieldAlert } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import type { AnalyzeResponse } from "@/types/bail";

export function ThematicSummary({ data }: { data: AnalyzeResponse }) {
  if (data.status === "blocked") {
    return (
      <Alert variant="warning" className="flex items-start gap-3">
        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
        <div>
          <p className="font-semibold">Query Guardrail Notice</p>
          <p className="mt-1">{data.no_match_message}</p>
        </div>
      </Alert>
    );
  }

  if (data.status === "no_match") {
    return (
      <Alert variant="warning" className="space-y-2">
        <div className="flex items-center gap-2 font-semibold">
          <AlertTriangle className="h-4 w-4 text-amber-700" />
          <span>No Matching Judgments Found</span>
        </div>
        <p>{data.no_match_message}</p>
        {data.suggested_relaxations.length > 0 && (
          <ul className="list-disc space-y-1 pl-5 text-xs">
            {data.suggested_relaxations.map((tip) => (
              <li key={tip}>{tip}</li>
            ))}
          </ul>
        )}
      </Alert>
    );
  }

  return (
    <div className="space-y-4">
      {data.statutory_notice && (
        <Alert variant="gold" className="flex items-start gap-3">
          <BookOpen className="mt-0.5 h-5 w-5 shrink-0 text-[#B48A3E]" />
          <div>
            <p className="font-semibold text-[#102A43]">
              Statutory Transition Context (IPC/CrPC → BNS/BNSS)
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[#102A43]/85">
              {data.statutory_notice}
            </p>
          </div>
        </Alert>
      )}

      <Card>
        <CardHeader className="border-b border-[#B48A3E]/25">
          <h2 className="text-lg font-bold text-[#102A43]">
            Thematic Reasoning Summary
          </h2>
        </CardHeader>
        <CardContent className="pt-4">
          {data.status === "ok" && data.thematic_summary ? (
            <div className="whitespace-pre-line text-sm leading-relaxed text-[#102A43]/90">
              {data.thematic_summary}
            </div>
          ) : (
            <Alert variant="info">
              {data.fallback_reason ||
                "AI synthesis is temporarily unavailable. Displaying the retrieved Case Reference Cards below."}
            </Alert>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
