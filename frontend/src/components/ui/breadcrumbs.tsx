import Link from "next/link";
import { ChevronRight } from "lucide-react";

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export function Breadcrumbs({ items }: { items: BreadcrumbItem[] }) {
  return (
    <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-[#C8BEB0]">
      {items.map((item, idx) => (
        <span key={item.label} className="inline-flex items-center gap-1.5">
          {idx > 0 && <ChevronRight className="h-3.5 w-3.5 text-[#C59B43]/70" />}
          {item.href ? (
            <Link
              href={item.href}
              className="hover:text-[#E7C68E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C59B43] rounded"
            >
              {item.label}
            </Link>
          ) : (
            <span className="font-medium text-[#E7C68E]">{item.label}</span>
          )}
        </span>
      ))}
    </nav>
  );
}
