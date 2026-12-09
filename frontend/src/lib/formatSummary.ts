export interface SummaryTheme {
  heading: string;
  bullets: string[];
}

export interface ParsedSummary {
  intro: string;
  themes: SummaryTheme[];
}

/**
 * Lightweight parser for Gemini thematic summaries ("### Theme" and "* " / "- " bullets).
 */
export function formatSummary(raw: string): ParsedSummary {
  const lines = raw.split(/\r?\n/);
  let intro = "";
  const themes: SummaryTheme[] = [];
  let current: SummaryTheme | null = null;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    if (line.startsWith("###") || line.startsWith("##")) {
      const heading = line.replace(/^#{2,3}\s*/, "").trim();
      current = { heading, bullets: [] };
      themes.push(current);
    } else if (/^[\*\-•]\s+/.test(line)) {
      const text = line.replace(/^[\*\-•]\s+/, "").trim();
      if (!current) {
        current = { heading: "Key Judicial Reasoning", bullets: [] };
        themes.push(current);
      }
      current.bullets.push(text);
    } else if (!current) {
      intro = intro ? `${intro} ${line}` : line;
    } else {
      current.bullets.push(line);
    }
  }

  return { intro, themes };
}

/**
 * Extract [Case Title, Court, Date] or (Case Title, Court, Date) references from a bullet.
 */
export function extractInlineCitations(text: string): string[] {
  const results: string[] = [];
  const regex = /[\[(]([^\]\)]+?\s+(?:vs\.?|v\.|versus)\s+[^\]\)]+?)[\])]/gi;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    const full = match[1].trim();
    const titlePart = full.split(",")[0]?.trim();
    if (titlePart && !results.includes(titlePart)) {
      results.push(titlePart);
    }
  }
  return results;
}
