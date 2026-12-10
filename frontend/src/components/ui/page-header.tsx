"use client";

import { motion } from "framer-motion";
import { EASE_JUDICIAL } from "@/lib/motion";

export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <motion.div
      initial={{ opacity: 0.96, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32, ease: EASE_JUDICIAL }}
      className="flex flex-col gap-3 border-b border-[#C59B43]/25 pb-5 sm:flex-row sm:items-end sm:justify-between"
    >
      <div>
        <h1 className="font-serif-display text-2xl font-semibold tracking-tight text-[#F8F4EC] md:text-3xl">
          {title}
        </h1>
        {subtitle && (
          <p className="font-serif-display mt-1 text-sm italic text-[#D6CEC0] md:text-base">
            {subtitle}
          </p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </motion.div>
  );
}
