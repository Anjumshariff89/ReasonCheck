import * as React from "react";
import { cn } from "@/lib/utils";

export function Alert({
  className,
  variant = "info",
  ...props
}: React.HTMLAttributes<HTMLDivElement> & {
  variant?: "info" | "warning" | "gold" | "error";
}) {
  const styles =
    variant === "warning"
      ? "border-[#B45309]/40 bg-[#FEF3E2] text-[#0F172A]"
      : variant === "error"
      ? "border-[#991B1B]/30 bg-[#FEF2F2] text-[#991B1B]"
      : variant === "gold"
      ? "border-[#B45309]/40 bg-[#FEF3E2] text-[#0F172A]"
      : "border-[#E5E2DA] bg-white text-[#0F172A]";

  return (
    <div
      role="alert"
      className={cn("rounded-2xl border p-4 text-sm", styles, className)}
      {...props}
    />
  );
}
