export const SITE = {
  name: "Askridge",
  tagline: "See whether AI answers name your business",
  description:
    "Askridge asks Claude, ChatGPT, Gemini and Perplexity the questions your customers actually ask, then shows you whether your business comes up, where, and what to fix first.",
  url: process.env.NEXT_PUBLIC_SITE_URL || "https://askridge-ai-search-visibility.vercel.app",
  studio: "Boolean Works",
  studioUrl: "https://booleanworks.com",
} as const

/** Shown on every report. The point is that a snapshot is a snapshot. */
export function snapshotLine(dateLabel: string, models: string[]) {
  return `AI answers change. This is a snapshot taken on ${dateLabel} with ${models.join(", ")}.`
}
