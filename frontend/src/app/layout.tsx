import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Providers } from "@/components/providers";
import "./globals.css";

export const metadata: Metadata = {
  title: "ReasonCheck — Court Reasoning Analyser",
  description:
    "AI-Powered Court Reasoning Analyser for Indian Bail Jurisprudence",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#FAF8F5] text-[#102A43] antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
