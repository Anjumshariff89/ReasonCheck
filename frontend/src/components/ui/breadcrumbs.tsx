import Link from "next/link";
import { ChevronRight } from "lucide-react";

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export function Breadcrumbs({ items }: { items: BreadcrumbItem[] }) {
  return (
    <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-[#475569]">
      {items.map((item, idx) => (
        <span key={item.label} className="inline-flex items-center gap-1.5">
          {idx > 0 && <ChevronRight className="h-3.5 w-3.5 text-[#475569]/60" />}
          {item.href ? (
            <Link
              href={item.href}
              className="hover:text-[#0F172A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B45309] rounded"
            >
              {item.label}
            </Link>
          ) : (
            <span className="font-medium text-[#0F172A]">{item.label}</span>
          )}
        </span>
      ))}
    </nav>
  );
}
