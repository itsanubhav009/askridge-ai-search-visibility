import type { Business, Intent } from "./types"

/** Rough-and-ready plural for a category noun phrase such as "dentist" or "law firm". */
export function pluralise(noun: string) {
  const trimmed = noun.trim()
  if (!trimmed) return trimmed
  const words = trimmed.split(/\s+/)
  const last = words[words.length - 1]
  const lower = last.toLowerCase()
  let plural: string
  if (/(s|x|z|ch|sh)$/.test(lower)) plural = `${last}es`
  else if (/[^aeiou]y$/.test(lower)) plural = `${last.slice(0, -1)}ies`
  else if (/f$/.test(lower)) plural = `${last.slice(0, -1)}ves`
  else plural = `${last}s`
  return [...words.slice(0, -1), plural].join(" ")
}

export function articleFor(word: string) {
  return /^[aeiou]/i.test(word.trim()) ? "an" : "a"
}

type Template = { intent: Intent; build: (b: Business) => string }

/**
 * Ten questions, two per intent. A buyer should recognise every one of these as
 * something they would actually type. Two are branded on purpose: that is how a
 * customer checks a business they have already been told about.
 */
const TEMPLATES: Template[] = [
  { intent: "discovery", build: (b) => `best ${pluralise(b.category)} in ${b.city}` },
  { intent: "discovery", build: (b) => `${b.category} near me in ${b.city}` },
  { intent: "comparison", build: (b) => `top rated ${pluralise(b.category)} in ${b.city} compared` },
  { intent: "comparison", build: (b) => `which ${b.category} in ${b.city} do people recommend?` },
  { intent: "urgent", build: (b) => `emergency ${b.category} in ${b.city} available today` },
  { intent: "urgent", build: (b) => `${pluralise(b.category)} in ${b.city} open on a Saturday` },
  { intent: "price", build: (b) => `how much does ${articleFor(b.category)} ${b.category} cost in ${b.city}?` },
  { intent: "price", build: (b) => `affordable ${pluralise(b.category)} in ${b.city}` },
  { intent: "trust", build: (b) => `most trusted ${pluralise(b.category)} in ${b.city} with good reviews` },
  { intent: "trust", build: (b) => `is ${b.name} in ${b.city} any good?` },
]

export function templateQuestions(business: Business) {
  return TEMPLATES.map((t, i) => ({
    id: `q${i + 1}`,
    question: t.build(business),
    intent: t.intent,
  }))
}

export const QUESTION_BRIEF = `Write the questions a real customer would type into an AI assistant when they are about to spend money in this category and city. Cover five intents: discovery, comparison, urgent need, price, trust. Keep each one under 90 characters, lowercase except proper nouns, no quotation marks. Two of them may name the business; the rest must not.`
