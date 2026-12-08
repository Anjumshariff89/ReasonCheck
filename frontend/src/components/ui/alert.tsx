import * as React from "react";
import { cn } from "@/lib/utils";

export function Alert({
  className,
  variant = "info",
  ...props
}: React.HTMLAttributes<HTMLDivElement> & {
  variant?: "info" | "warning" | "gold";
}) {
  const styles =
    variant === "warning"
      ? "border-amber-600/40 bg-amber-50 text-[#102A43]"
      : variant === "gold"
      ? "border-[#B48A3E] bg-[#FAF8F5] text-[#102A43]"
      : "border-[#102A43]/25 bg-white text-[#102A43]";

  return (
    <div
      role="alert"
      className={cn("rounded-xl border p-4 text-sm", styles, className)}
      {...props}
    />
  );
}
