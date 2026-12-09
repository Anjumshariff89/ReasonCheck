import { AlertCircle, RefreshCw } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

export function ErrorState({
  title = "Unable to complete request",
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <Alert variant="error" className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3">
        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
        <div>
          <p className="font-semibold">{title}</p>
          <p className="mt-0.5 text-xs opacity-90">{message}</p>
        </div>
      </div>
      {onRetry && (
        <Button type="button" variant="outline" onClick={onRetry} className="shrink-0">
          <RefreshCw className="h-4 w-4" />
          <span>Retry</span>
        </Button>
      )}
    </Alert>
  );
}
