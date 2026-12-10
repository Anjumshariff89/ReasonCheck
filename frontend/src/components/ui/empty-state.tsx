"use client";

import { motion } from "framer-motion";
import type { LucideIcon } from "lucide-react";
import { Card } from "@/components/ui/card";
import { EASE_JUDICIAL } from "@/lib/motion";

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.35, ease: EASE_JUDICIAL }}
    >
      <Card className="flex flex-col items-center justify-center p-10 text-center">
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#C59B43]/30 bg-[#FEF3E2] text-[#B45309]">
          <Icon className="h-6 w-6" />
        </div>
        <h3 className="font-serif-display text-lg font-semibold text-[#0F172A]">
          {title}
        </h3>
        <p className="mt-1.5 max-w-md text-sm text-[#475569]">{description}</p>
        {action && <div className="mt-5">{action}</div>}
      </Card>
    </motion.div>
  );
}
