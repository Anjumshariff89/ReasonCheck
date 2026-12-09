import { Badge } from "@/components/ui/badge";

export function OutcomeBadge({ outcome }: { outcome: string }) {
  const norm = (outcome || "Unknown").trim();
  const variant =
    norm === "Granted" ? "granted" : norm === "Rejected" ? "rejected" : "default";
  return <Badge variant={variant}>{norm}</Badge>;
}
