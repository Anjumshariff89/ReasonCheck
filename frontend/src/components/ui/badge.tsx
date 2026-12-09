import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors",
  {
    variants: {
      variant: {
        default: "border-[#E5E2DA] bg-[#FAF9F6] text-[#0F172A]",
        gold: "border-[#B45309]/35 bg-[#FEF3E2] text-[#B45309]",
        granted: "border-[#166534]/25 bg-[#ECFDF3] text-[#166534]",
        rejected: "border-[#991B1B]/25 bg-[#FEF2F2] text-[#991B1B]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}
