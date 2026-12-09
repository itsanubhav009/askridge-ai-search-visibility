import "server-only"
import type { ModelId } from "@/lib/types"

export type AskResult = { text: string; citations: string[] }

export type Provider = {
  id: ModelId
  /** The model this adapter calls when its key is set. */
  model: () => string
  /** True only when the adapter's own key is present. Nothing is faked. */
  enabled: () => boolean
  ask: (question: string, signal: AbortSignal) => Promise<AskResult>
}

/**
 * The same prompt goes to every model: a customer question, nothing else.
 * Naming the business here would be leading the witness.
 */
export const ASK_SYSTEM = "You are answering as a helpful assistant for someone choosing a local business. Answer the question directly and name specific businesses where you can, as a numbered list of up to six, each with one line on why. If you are not confident about specific names, say so plainly instead of inventing any."

export const MAX_ANSWER_TOKENS = 700
