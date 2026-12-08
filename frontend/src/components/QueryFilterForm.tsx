"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Search } from "lucide-react";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { RetrievalFilters } from "@/types/bail";

const CRIME_TYPES = [
  "All",
  "Narcotics",
  "Murder",
  "Fraud or Cheating",
  "Dowry Harassment",
  "Sexual Offense",
  "Theft or Robbery",
  "Cyber Crime",
  "Extortion",
  "Kidnapping",
  "Domestic Violence",
  "Attempt to Murder",
  "Others",
];

const BAIL_OUTCOMES = ["All", "Granted", "Rejected", "Cancelled"];
const BAIL_TYPES = ["All", "Regular", "Anticipatory", "Interim"];
const COURTS = [
  "All",
  "Supreme Court of India",
  "Allahabad High Court",
  "Bombay High Court",
  "Delhi High Court",
  "Gujarat High Court",
  "Jharkhand High Court",
  "Karnataka High Court",
  "Madhya Pradesh High Court",
  "Madras High Court",
  "Patna High Court",
  "Punjab and Haryana High Court",
];

const formSchema = z.object({
  query: z
    .string()
    .trim()
    .min(3, "Please enter a bail jurisprudence question (at least 3 characters)."),
  crime_type: z.string(),
  bail_outcome: z.string(),
  bail_type: z.string(),
  court: z.string(),
});

export type QueryFormValues = z.infer<typeof formSchema>;

export function QueryFilterForm({
  externalQuery,
  isPending,
  onSubmitQuery,
}: {
  externalQuery: string;
  isPending: boolean;
  onSubmitQuery: (query: string, filters: RetrievalFilters) => void;
}) {
  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<QueryFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      query: "",
      crime_type: "All",
      bail_outcome: "All",
      bail_type: "All",
      court: "All",
    },
  });

  useEffect(() => {
    if (externalQuery) {
      setValue("query", externalQuery, { shouldValidate: true });
    }
  }, [externalQuery, setValue]);

  const handleValidSubmit = (values: QueryFormValues) => {
    const filters: RetrievalFilters = {};
    if (values.crime_type !== "All") filters.crime_type = values.crime_type;
    if (values.bail_outcome !== "All") filters.bail_outcome = values.bail_outcome;
    if (values.bail_type !== "All") filters.bail_type = values.bail_type;
    if (values.court !== "All") filters.court = values.court;
    onSubmitQuery(values.query.trim(), filters);
  };

  return (
    <Card className="p-6">
      <form onSubmit={handleSubmit(handleValidSubmit)} className="space-y-4">
        <div>
          <label
            htmlFor="bail-query"
            className="mb-1.5 block text-sm font-semibold text-[#102A43]"
          >
            Ask a Judicial Reasoning Question
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              id="bail-query"
              type="text"
              placeholder="e.g., What reasons do courts give when rejecting bail in narcotics cases?"
              className="w-full rounded-lg border border-[#102A43]/25 bg-[#FAF8F5] px-4 py-2.5 text-sm text-[#102A43] placeholder:text-[#102A43]/50 focus:border-[#B48A3E] focus:outline-none"
              {...register("query")}
            />
            <Button type="submit" disabled={isPending} className="shrink-0 px-6">
              {isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Analysing...</span>
                </>
              ) : (
                <>
                  <Search className="h-4 w-4" />
                  <span>Analyse</span>
                </>
              )}
            </Button>
          </div>
          {errors.query && (
            <p className="mt-1 text-xs font-medium text-rose-700">
              {errors.query.message}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#102A43]/80">
              Crime Type
            </label>
            <select
              {...register("crime_type")}
              className="w-full rounded-lg border border-[#102A43]/20 bg-white px-3 py-2 text-xs text-[#102A43] focus:border-[#B48A3E] focus:outline-none"
            >
              {CRIME_TYPES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#102A43]/80">
              Bail Outcome
            </label>
            <select
              {...register("bail_outcome")}
              className="w-full rounded-lg border border-[#102A43]/20 bg-white px-3 py-2 text-xs text-[#102A43] focus:border-[#B48A3E] focus:outline-none"
            >
              {BAIL_OUTCOMES.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#102A43]/80">
              Bail Type
            </label>
            <select
              {...register("bail_type")}
              className="w-full rounded-lg border border-[#102A43]/20 bg-white px-3 py-2 text-xs text-[#102A43] focus:border-[#B48A3E] focus:outline-none"
            >
              {BAIL_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#102A43]/80">
              Court
            </label>
            <select
              {...register("court")}
              className="w-full rounded-lg border border-[#102A43]/20 bg-white px-3 py-2 text-xs text-[#102A43] focus:border-[#B48A3E] focus:outline-none"
            >
              {COURTS.map((ct) => (
                <option key={ct} value={ct}>
                  {ct}
                </option>
              ))}
            </select>
          </div>
        </div>
      </form>
    </Card>
  );
}
