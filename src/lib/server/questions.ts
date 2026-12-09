import "server-only"
import Anthropic from "@anthropic-ai/sdk"
import { QUESTION_BRIEF, templateQuestions } from "@/lib/questions"
import type { Business, Intent, QuestionRow } from "@/lib/types"

type Draft = Pick<QuestionRow, "id" | "question" | "intent">

const INTENTS: Intent[] = ["discovery", "comparison", "urgent", "price", "trust"]

/**
 * Claude writes the question set when a key is present. Without one, the
 * template set is used — the flow never depends on an account being connected.
 */
export async function writeQuestions(business: Business, signal: AbortSignal): Promise<{ questions: Draft[]; source: "claude" | "template" }> {
  if (!process.env.ANTHROPIC_API_KEY) return { questions: templateQuestions(business), source: "template" }

  try {
    const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })
    const response = await client.messages.create(
      {
        model: process.env.ANTHROPIC_MODEL || "claude-opus-5-5",
        max_tokens: 1_000,
        system: `${QUESTION_BRIEF}\n\nReturn JSON only: {"questions":[{"question":"…","intent":"discovery|comparison|urgent|price|trust"}]} with between 8 and 12 entries.`,
        messages: [
          {
            role: "user",
            content: `Business: ${business.name}\nCategory: ${business.category}\nCity: ${business.city}`,
          },
        ],
      },
      { signal },
    )
    const text = response.content.map((block) => (block.type === "text" ? block.text : "")).join("")
    const json = text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)
    const parsed = JSON.parse(json) as { questions?: { question?: unknown; intent?: unknown }[] }
    const questions = (parsed.questions ?? [])
      .map((row, i) => ({
        id: `q${i + 1}`,
        question: typeof row.question === "string" ? row.question.trim().slice(0, 120) : "",
        intent: (INTENTS.includes(row.intent as Intent) ? row.intent : "discovery") as Intent,
      }))
      .filter((row) => row.question.length > 6)
      .slice(0, 12)
    if (questions.length >= 8) return { questions, source: "claude" }
  } catch {
    /* fall through to the template set rather than failing the run */
  }
  return { questions: templateQuestions(business), source: "template" }
}
