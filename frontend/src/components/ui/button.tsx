import * as React from "react";
import { cn } from "@/lib/utils";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "outline" | "ghost";
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "primary", ...props }, ref) => {
    const styles =
      variant === "primary"
        ? "bg-[#0F172A] text-white hover:bg-[#0F172A]/90"
        : variant === "ghost"
        ? "text-[#0F172A] hover:bg-[#E5E2DA]/40"
        : "border border-[#E5E2DA] bg-white text-[#0F172A] hover:border-[#B45309]/50 hover:bg-[#FAF9F6]";

    return (
      <button
        ref={ref}
        className={cn(
          "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B45309] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-55",
          styles,
          className
        )}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";
