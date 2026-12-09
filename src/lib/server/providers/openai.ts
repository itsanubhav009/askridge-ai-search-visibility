import "server-only"
import { ASK_SYSTEM, MAX_ANSWER_TOKENS, type Provider } from "./types"

const model = () => process.env.OPENAI_MODEL || "gpt-5.1"

export const openaiProvider: Provider = {
  id: "openai",
  model,
  enabled: () => Boolean(process.env.OPENAI_API_KEY),
  async ask(question, signal) {
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      signal,
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
      },
      body: JSON.stringify({
        model: model(),
        instructions: ASK_SYSTEM,
        input: question,
        max_output_tokens: MAX_ANSWER_TOKENS,
        tools: [{ type: "web_search" }],
      }),
    })
    if (!response.ok) throw new Error(`OpenAI returned HTTP ${response.status}`)
    const data = (await response.json()) as {
      output_text?: string
      output?: { content?: { text?: string; annotations?: { url?: string }[] }[] }[]
    }
    const parts: string[] = []
    const citations = new Set<string>()
    for (const item of data.output ?? []) {
      for (const content of item.content ?? []) {
        if (content.text) parts.push(content.text)
        for (const annotation of content.annotations ?? []) if (annotation.url) citations.add(annotation.url)
      }
    }
    const text = (data.output_text ?? parts.join("\n")).trim()
    return { text, citations: [...citations] }
  },
}
