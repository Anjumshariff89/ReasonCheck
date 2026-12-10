import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AppShell } from "@/components/AppShell";
import { Providers } from "@/components/providers";
import { ResearchProvider } from "@/context/ResearchContext";
import "./globals.css";

export const metadata: Metadata = {
  title: "VerdictReason — Bail Research Workspace",
  description:
    "AI-assisted retrieval and reasoning analysis across Indian bail judgments.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&family=Newsreader:ital,opsz,wght@0,6..72,500;0,6..72,600;1,6..72,400&display=swap"
        />
      </head>
      <body className="min-h-screen bg-[#FAF9F6] text-[#0F172A] antialiased">
        <Providers>
          <ResearchProvider>
            <AppShell>{children}</AppShell>
          </ResearchProvider>
        </Providers>
      </body>
    </html>
  );
}
