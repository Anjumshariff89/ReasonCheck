"use client";

import { motion } from "framer-motion";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { fadeUpVariant, VIEWPORT_ONCE } from "@/lib/motion";
import type { RetrievedCase } from "@/types/bail";

export function RetrievedDistributionChart({
  cases,
}: {
  cases: RetrievedCase[];
}) {
  if (cases.length === 0) return null;

  const counts = cases.reduce<Record<string, number>>((acc, c) => {
    const key = c.bail_outcome || "Unknown";
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});

  const data = Object.entries(counts).map(([outcome, count]) => ({
    outcome,
    count,
  }));

  return (
    <motion.div
      variants={fadeUpVariant}
      initial="hidden"
      whileInView="visible"
      viewport={VIEWPORT_ONCE}
    >
      <Card>
        <CardHeader className="pb-2">
          <h3 className="text-sm font-bold text-[#102A43]">
            Distribution among retrieved cases only (n = {cases.length})
          </h3>
          <p className="text-xs text-[#102A43]/65">
            Reflects the retrieved subset for this query only — not corpus-wide
            statistics.
          </p>
        </CardHeader>
        <CardContent>
          <div className="h-44 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data}>
                <CartesianGrid strokeDasharray="3 3" stroke="#102A4315" />
                <XAxis dataKey="outcome" tick={{ fill: "#102A43", fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fill: "#102A43", fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#102A43" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}
