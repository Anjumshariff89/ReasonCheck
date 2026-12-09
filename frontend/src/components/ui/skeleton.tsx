import { cn } from "@/lib/utils";

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn("animate-pulse rounded-xl bg-[#E5E2DA]/60", className)}
      aria-hidden="true"
    />
  );
}
