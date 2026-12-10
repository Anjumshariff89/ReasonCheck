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
        ? "bg-gradient-to-r from-[#0F233A] to-[#1A3554] text-white border border-[#C59B43]/35 hover:border-[#E7C68E]/70 hover:shadow-[0_0_18px_rgba(197,155,67,0.28)]"
        : variant === "ghost"
        ? "text-[#0F172A] hover:bg-[#E5E2DA]/40"
        : "border border-[#E5E2DA] bg-white text-[#0F172A] hover:border-[#C59B43]/65 hover:bg-[#FAF9F6] hover:shadow-[0_0_14px_rgba(197,155,67,0.18)]";

    return (
      <button
        ref={ref}
        className={cn(
          "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition-all duration-200 active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C59B43] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-55",
          styles,
          className
        )}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";
