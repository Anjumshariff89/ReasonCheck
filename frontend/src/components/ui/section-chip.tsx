import { cn } from "@/lib/utils";

export function SectionChip({
  label,
  className,
}: {
  label: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "font-mono-code inline-flex items-center rounded-lg border border-[#E5E2DA] bg-[#FAF9F6] px-2.5 py-1 text-xs font-medium text-[#0F172A]",
        className
      )}
    >
      {label}
    </span>
  );
}
