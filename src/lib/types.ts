export const MODEL_IDS = ["anthropic", "openai", "gemini", "perplexity"] as const
export type ModelId = (typeof MODEL_IDS)[number]

export const MODEL_LABELS: Record<ModelId, string> = {
  anthropic: "Claude",
  openai: "ChatGPT",
  gemini: "Gemini",
  perplexity: "Perplexity",
}

/** Which key switches each adapter on. Shown in the UI so nothing is implied. */
export const MODEL_ENV: Record<ModelId, string> = {
  anthropic: "ANTHROPIC_API_KEY",
  openai: "OPENAI_API_KEY",
  gemini: "GEMINI_API_KEY",
  perplexity: "PERPLEXITY_API_KEY",
}

export type Sentiment = "positive" | "neutral" | "negative" | "none"

export type Intent = "discovery" | "comparison" | "urgent" | "price" | "trust"

export const INTENT_LABELS: Record<Intent, string> = {
  discovery: "Discovery",
  comparison: "Comparison",
  urgent: "Urgent need",
  price: "Price",
  trust: "Trust",
}

export type Business = {
  name: string
  city: string
  category: string
  website: string
}

export type AnswerResult = {
  modelId: ModelId
  /** Did the answer name this business at all? */
  mentioned: boolean
  /** 1-based rank among the businesses the answer named. null when not mentioned. */
  position: number | null
  /** How many businesses the answer named in total. */
  namedCount: number
  sentiment: Sentiment
  competitors: string[]
  sources: string[]
  /** The sentence that names the business, or the opening sentence when it does not. */
  excerpt: string
  /** Set when the adapter failed; the row is kept so nothing is silently dropped. */
  error?: string
}

export type QuestionRow = {
  id: string
  question: string
  intent: Intent
  results: AnswerResult[]
}

export type CheckStatus = "pass" | "warn" | "fail" | "unknown"

export type SiteCheck = {
  id: "jsonld" | "meta" | "faq" | "nap"
  label: string
  status: CheckStatus
  detail: string
}

export type SiteAudit = {
  url: string
  fetched: boolean
  /** Plain reason when the fetch did not happen or did not finish. */
  note: string
  checks: SiteCheck[]
}

export type ScoreParts = {
  /** Share of questions where at least one model named the business. 0–1 */
  mentionRate: number
  /** Average rank quality over the answers that named it. 0–1 */
  position: number
  /** Share of asked models that named it at least once. 0–1 */
  modelCoverage: number
  /** Average sentiment of the answers that named it. 0–1 */
  sentiment: number
  /** Share of the four on-site checks that pass. 0–1 */
  site: number
}

export type Score = {
  total: number
  parts: ScoreParts
  /** Points each part contributed, after its weight. */
  points: Record<keyof ScoreParts, number>
}

export type Fix = {
  id: string
  title: string
  why: string
  how: string
  impact: "high" | "medium" | "low"
  effort: "quick" | "medium" | "project"
  /** Points on the 0–100 score this fix can move, at most. */
  points: number
}

export type Competitor = { name: string; mentions: number; share: number }

export type Report = {
  id: string
  createdAt: string
  mode: "demo" | "live"
  business: Business
  /** The models that were actually asked. */
  models: ModelId[]
  questions: QuestionRow[]
  site: SiteAudit
  score: Score
  fixes: Fix[]
  competitors: Competitor[]
  /** How the question set was written. */
  questionSource: "claude" | "template"
}
