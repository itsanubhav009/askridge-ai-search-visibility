import "server-only"
import { ASK_SYSTEM, MAX_ANSWER_TOKENS, type Provider } from "./types"

const model = () => process.env.GEMINI_MODEL || "gemini-3-pro"

export const geminiProvider: Provider = {
  id: "gemini",
  model,
  enabled: () => Boolean(process.env.GEMINI_API_KEY),
  async ask(question, signal) {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model())}:generateContent`,
      {
        method: "POST",
        signal,
        headers: {
          "content-type": "application/json",
          "x-goog-api-key": process.env.GEMINI_API_KEY ?? "",
        },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: ASK_SYSTEM }] },
          contents: [{ role: "user", parts: [{ text: question }] }],
          tools: [{ google_search: {} }],
          generationConfig: { maxOutputTokens: MAX_ANSWER_TOKENS },
        }),
      },
    )
    if (!response.ok) throw new Error(`Gemini returned HTTP ${response.status}`)
    const data = (await response.json()) as {
      candidates?: {
        content?: { parts?: { text?: string }[] }
        groundingMetadata?: { groundingChunks?: { web?: { uri?: string; domain?: string } }[] }
      }[]
    }
    const candidate = data.candidates?.[0]
    const text = (candidate?.content?.parts ?? [])
      .map((part) => part.text ?? "")
      .join("")
      .trim()
    const citations = new Set<string>()
    for (const chunk of candidate?.groundingMetadata?.groundingChunks ?? []) {
      const value = chunk.web?.domain ?? chunk.web?.uri
      if (value) citations.add(value)
    }
    return { text, citations: [...citations] }
  },
}
