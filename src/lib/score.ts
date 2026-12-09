import type { AnswerResult, ModelId, QuestionRow, Score, ScoreParts, SiteAudit } from "./types"

/**
 * The visibility score. Every weight is shown in the UI and in the PDF, so the
 * number can be checked by hand against the answer table.
 */
export const WEIGHTS: Record<keyof ScoreParts, number> = {
  mentionRate: 40,
  position: 25,
  modelCoverage: 15,
  sentiment: 10,
  site: 10,
}

export const WEIGHT_LABELS: Record<keyof ScoreParts, string> = {
  mentionRate: "Mention rate",
  position: "Position",
  modelCoverage: "Model coverage",
  sentiment: "Sentiment",
  site: "Site readiness",
}

export const WEIGHT_NOTES: Record<keyof ScoreParts, string> = {
  mentionRate: "Questions where at least one model named the business.",
  position: "How high it ranked, over every answer. 1st = full marks, 6th or lower = none, not named at all = none.",
  modelCoverage: "Models that named it at least once, out of the models that answered.",
  sentiment: "Positive 1, neutral 0.5, negative 0, over the answers that named it. No mentions scores nothing.",
  site: "The four on-page checks below.",
}

const SENTIMENT_VALUE = { positive: 1, neutral: 0.5, negative: 0, none: 0.5 } as const

/** 1st → 1, 2nd → 0.8 … 6th and lower → 0. */
export function positionValue(position: number | null) {
  if (position === null) return 0
  return Math.max(0, 1 - (position - 1) / 5)
}

function mean(values: number[]) {
  if (values.length === 0) return 0
  return values.reduce((a, b) => a + b, 0) / values.length
}

export function siteValue(site: SiteAudit) {
  if (!site.fetched || site.checks.length === 0) return 0
  const scored = site.checks.map((c) => (c.status === "pass" ? 1 : c.status === "warn" ? 0.5 : 0))
  return mean(scored)
}

export function allResults(questions: QuestionRow[]): AnswerResult[] {
  return questions.flatMap((q) => q.results)
}

export function computeScore(questions: QuestionRow[], models: ModelId[], site: SiteAudit): Score {
  const results = allResults(questions)
  const answered = results.filter((r) => !r.error)
  const hits = results.filter((r) => r.mentioned)
  // A model that failed on every question is left out of coverage rather than
  // counted as a miss; the failures are reported separately.
  const respondingModels = models.filter((m) => answered.some((r) => r.modelId === m))

  const parts: ScoreParts = {
    mentionRate: questions.length === 0 ? 0 : questions.filter((q) => q.results.some((r) => r.mentioned)).length / questions.length,
    position: mean(answered.map((r) => positionValue(r.position))),
    modelCoverage: respondingModels.length === 0 ? 0 : respondingModels.filter((m) => hits.some((r) => r.modelId === m)).length / respondingModels.length,
    sentiment: mean(hits.map((r) => SENTIMENT_VALUE[r.sentiment])),
    site: siteValue(site),
  }

  const keys = Object.keys(WEIGHTS) as (keyof ScoreParts)[]
  const points = {} as Record<keyof ScoreParts, number>
  for (const key of keys) points[key] = Math.round(parts[key] * WEIGHTS[key] * 10) / 10

  const total = Math.round(keys.reduce((sum, key) => sum + parts[key] * WEIGHTS[key], 0))
  return { total, parts, points }
}

export function scoreBand(total: number) {
  if (total >= 70) return { label: "Strong", note: "AI answers name this business for most of the questions asked." } as const
  if (total >= 40) return { label: "Patchy", note: "It shows up for some questions and is missing from others." } as const
  if (total >= 15) return { label: "Thin", note: "It appears rarely, and usually below competitors." } as const
  return { label: "Invisible", note: "AI answers to these questions do not name this business." } as const
}

export function perModelMentionRate(questions: QuestionRow[], models: ModelId[]) {
  return models.map((modelId) => {
    const rows = questions.map((q) => q.results.find((r) => r.modelId === modelId)).filter((r): r is AnswerResult => Boolean(r))
    const mentioned = rows.filter((r) => r.mentioned).length
    return {
      modelId,
      asked: rows.length,
      mentioned,
      rate: rows.length === 0 ? 0 : Math.round((mentioned / rows.length) * 100),
      bestPosition: rows.reduce<number | null>((best, r) => (r.position !== null && (best === null || r.position < best) ? r.position : best), null),
      failures: rows.filter((r) => r.error).length,
    }
  })
}

export function competitorTable(questions: QuestionRow[]) {
  const counts = new Map<string, number>()
  for (const result of allResults(questions)) {
    for (const name of result.competitors) counts.set(name, (counts.get(name) ?? 0) + 1)
  }
  const total = [...counts.values()].reduce((a, b) => a + b, 0)
  return [...counts.entries()]
    .map(([name, mentions]) => ({ name, mentions, share: total === 0 ? 0 : Math.round((mentions / total) * 100) }))
    .sort((a, b) => b.mentions - a.mentions || a.name.localeCompare(b.name))
}
