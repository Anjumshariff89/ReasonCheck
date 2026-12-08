import * as React from "react";
import { cn } from "@/lib/utils";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "outline";
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "primary", ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={cn(
          "inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60",
          variant === "primary"
            ? "bg-[#102A43] text-[#FAF8F5] hover:bg-[#102A43]/90"
            : "border border-[#B48A3E]/50 bg-white text-[#102A43] hover:bg-[#FAF8F5]",
          className
        )}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";
