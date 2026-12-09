import "server-only"
import Anthropic from "@anthropic-ai/sdk"
import { ASK_SYSTEM, MAX_ANSWER_TOKENS, type Provider } from "./types"

const model = () => process.env.ANTHROPIC_MODEL || "claude-opus-5-5"

export const anthropicProvider: Provider = {
  id: "anthropic",
  model,
  enabled: () => Boolean(process.env.ANTHROPIC_API_KEY),
  async ask(question, signal) {
    const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })
    const response = await client.messages.create(
      {
        model: model(),
        max_tokens: MAX_ANSWER_TOKENS,
        system: ASK_SYSTEM,
        messages: [{ role: "user", content: question }],
        tools: [{ type: "web_search_20260209", name: "web_search", max_uses: 4 }],
      },
      { signal },
    )

    const text: string[] = []
    const citations = new Set<string>()
    for (const block of response.content) {
      if (block.type !== "text") continue
      text.push(block.text)
      for (const citation of block.citations ?? []) {
        if ("url" in citation && typeof citation.url === "string") citations.add(citation.url)
      }
    }
    return { text: text.join("\n").trim(), citations: [...citations] }
  },
}
