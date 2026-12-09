import "server-only"
import { ASK_SYSTEM, MAX_ANSWER_TOKENS, type Provider } from "./types"

const model = () => process.env.PERPLEXITY_MODEL || "sonar-pro"

export const perplexityProvider: Provider = {
  id: "perplexity",
  model,
  enabled: () => Boolean(process.env.PERPLEXITY_API_KEY),
  async ask(question, signal) {
    const response = await fetch("https://api.perplexity.ai/chat/completions", {
      method: "POST",
      signal,
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${process.env.PERPLEXITY_API_KEY}`,
      },
      body: JSON.stringify({
        model: model(),
        max_tokens: MAX_ANSWER_TOKENS,
        messages: [
          { role: "system", content: ASK_SYSTEM },
          { role: "user", content: question },
        ],
      }),
    })
    if (!response.ok) throw new Error(`Perplexity returned HTTP ${response.status}`)
    const data = (await response.json()) as {
      choices?: { message?: { content?: string } }[]
      citations?: string[]
      search_results?: { url?: string }[]
    }
    const text = (data.choices?.[0]?.message?.content ?? "").trim()
    const citations = [...(data.citations ?? []), ...(data.search_results ?? []).map((r) => r.url ?? "")].filter(Boolean)
    return { text, citations }
  },
}
