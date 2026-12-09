import "server-only"
import { parseAnswer } from "@/lib/parse"
import { competitorTable, computeScore } from "@/lib/score"
import { buildFixes } from "@/lib/fixes"
import type { AnswerResult, Business, Intent, QuestionRow, Report, SiteAudit } from "@/lib/types"
import { enabledProviders } from "./providers"
import { writeQuestions } from "./questions"
import { auditSite } from "./site-audit"

const RUN_TIMEOUT_MS = 110_000

type Draft = { id: string; question: string; intent: Intent }

export type RunEvent =
  | { type: "models"; models: { id: string; label: string }[] }
  | { type: "questions"; questions: Draft[]; source: "claude" | "template" }
  | { type: "site"; site: SiteAudit }
  | { type: "answer"; questionId: string; result: AnswerResult }
  | { type: "done"; report: Report }
  | { type: "site-only"; questions: Draft[]; site: SiteAudit }
  | { type: "error"; message: string }

function reportId() {
  return `r-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
}

type EnabledProvider = ReturnType<typeof enabledProviders>[number]

async function askOne(provider: EnabledProvider, question: string, business: Business, signal: AbortSignal): Promise<AnswerResult> {
  try {
    const { text, citations } = await provider.ask(question, signal)
    if (!text) throw new Error("The model returned an empty answer.")
    return parseAnswer({ modelId: provider.id, text, business, citations })
  } catch (error) {
    return {
      modelId: provider.id,
      mentioned: false,
      position: null,
      namedCount: 0,
      sentiment: "none",
      competitors: [],
      sources: [],
      excerpt: "",
      error: error instanceof Error ? error.message.slice(0, 160) : "The request failed.",
    }
  }
}

/**
 * One run, reported as it happens. The site fetch is real whether or not a
 * model key is set, so a deployment with no keys still does something true: it
 * writes the question set and reads the site.
 */
export async function* runReport(business: Business): AsyncGenerator<RunEvent> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), RUN_TIMEOUT_MS)
  try {
    const providers = enabledProviders()
    yield { type: "models", models: providers.map((p) => ({ id: p.id, label: p.model() })) }

    const [{ questions: drafts, source }, site] = await Promise.all([
      writeQuestions(business, controller.signal),
      auditSite(business.website, business),
    ])
    yield { type: "questions", questions: drafts, source }
    yield { type: "site", site }

    if (providers.length === 0) {
      yield { type: "site-only", questions: drafts, site }
      return
    }

    const rows: QuestionRow[] = drafts.map((draft) => ({ ...draft, results: [] }))
    const byId = new Map(rows.map((row) => [row.id, row]))

    // One question at a time, every model in parallel: the answer events land
    // in an order a reader can follow.
    for (const draft of drafts) {
      const results = await Promise.all(providers.map((provider) => askOne(provider, draft.question, business, controller.signal)))
      const row = byId.get(draft.id)
      if (row) row.results = results
      for (const result of results) yield { type: "answer", questionId: draft.id, result }
    }

    const models = providers.map((p) => p.id)
    const score = computeScore(rows, models, site)
    const competitors = competitorTable(rows)
    const report: Report = {
      id: reportId(),
      createdAt: new Date().toISOString(),
      mode: "live",
      business,
      models,
      questions: rows,
      site,
      score,
      fixes: buildFixes({ business, questions: rows, models, site, score, competitors }),
      competitors,
      questionSource: source,
    }
    yield { type: "done", report }
  } catch (error) {
    yield { type: "error", message: error instanceof Error ? error.message.slice(0, 200) : "The run failed." }
  } finally {
    clearTimeout(timer)
  }
}
