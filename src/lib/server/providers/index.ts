import "server-only"
import { MODEL_IDS, type ModelId } from "@/lib/types"
import { anthropicProvider } from "./anthropic"
import { geminiProvider } from "./gemini"
import { openaiProvider } from "./openai"
import { perplexityProvider } from "./perplexity"
import type { Provider } from "./types"

export const PROVIDERS: Record<ModelId, Provider> = {
  anthropic: anthropicProvider,
  openai: openaiProvider,
  gemini: geminiProvider,
  perplexity: perplexityProvider,
}

export function enabledProviders() {
  return MODEL_IDS.map((id) => PROVIDERS[id]).filter((provider) => provider.enabled())
}

/** What the UI is allowed to say about the current deployment. */
export function providerStatus() {
  return MODEL_IDS.map((id) => ({ id, enabled: PROVIDERS[id].enabled(), model: PROVIDERS[id].enabled() ? PROVIDERS[id].model() : null }))
}
