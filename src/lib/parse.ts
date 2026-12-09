import type { AnswerResult, Business, ModelId, Sentiment } from "./types"

/* ── name matching ─────────────────────────────────────────────── */

const LEGAL_SUFFIXES = /\b(ltd|limited|llp|llc|inc|incorporated|plc|pty|co|company|group|practice)\b/g

export function normalise(value: string) {
  return value
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[‘’“”'"`]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(LEGAL_SUFFIXES, " ")
    .replace(/\s+/g, " ")
    .trim()
}

const STOP_WORDS = new Set([
  "the", "and", "of", "in", "at", "for", "a", "an", "centre", "center", "clinic", "studio", "practice",
  "services", "service", "solutions", "care", "co", "company", "group",
])

/** The part of a business name that is actually distinctive: "Harbour Row Dental" → "harbour row". */
export function distinctivePart(business: Business) {
  const categoryWords = new Set(normalise(business.category).split(" "))
  const cityWords = new Set(normalise(business.city).split(" "))
  const words = normalise(business.name)
    .split(" ")
    .filter((w) => w.length > 2 && !STOP_WORDS.has(w) && !categoryWords.has(w) && !cityWords.has(w))
  return words.join(" ")
}

export function mentionsBusiness(text: string, business: Business) {
  const haystack = normalise(text)
  const full = normalise(business.name)
  if (full.length > 2 && haystack.includes(full)) return true
  const part = distinctivePart(business)
  return part.length >= 5 && haystack.includes(part)
}

/* ── entity extraction ────────────────────────────────────────── */

const LIST_LINE = /^\s*(?:\d+[.)]|[-*•‣◦])\s+(.+)$/
const BOLD = /\*\*([^*\n]{2,60})\*\*/g
const HEADING = /^\s*#{2,4}\s+(.+)$/

const NOT_A_NAME = [
  /^(the |a |an )?(best|top|most|cheapest|other|another|also|note|consider|look|check|keep|if |when |how |why |what |for |in )/i,
  /^(summary|conclusion|caveat|disclaimer|sources?|references?|price|cost|tips?|options?|recommendations?)\b/i,
  /\b(you|your|i|we|they)\b/i,
  /^\W*$/,
]

function cleanName(raw: string) {
  let name = raw
    .replace(/\*\*/g, "")
    .replace(/^\[|\]$/g, "")
    .split(/\s[–—-]\s|[:(—]|,\s|\s•\s/)[0]
    .replace(/\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[.;,]$/, "")
  if (name.length > 60) name = name.slice(0, 60).trim()
  return name
}

function looksLikeName(name: string) {
  if (name.length < 3 || name.length > 60) return false
  if (!/[A-Za-z]/.test(name)) return false
  if (name.split(/\s+/).length > 7) return false
  if (NOT_A_NAME.some((re) => re.test(name))) return false
  // A business name carries at least one capitalised word.
  return /(^|\s)[A-Z][A-Za-z'&.-]/.test(name)
}

/**
 * The businesses an answer names, in the order it names them. Lists first,
 * because that is how every one of these models answers a "best X in Y" prompt;
 * bold spans and headings as the fallbacks.
 */
export function namedEntities(text: string) {
  const lines = text.split(/\r?\n/)
  const fromList: string[] = []
  for (const line of lines) {
    const listed = LIST_LINE.exec(line)
    if (listed) {
      const name = cleanName(listed[1])
      if (looksLikeName(name)) fromList.push(name)
      continue
    }
    const heading = HEADING.exec(line)
    if (heading) {
      const name = cleanName(heading[1].replace(/^\d+[.)]\s*/, ""))
      if (looksLikeName(name)) fromList.push(name)
    }
  }

  let names = fromList
  if (names.length < 2) {
    const bold: string[] = []
    for (const match of text.matchAll(BOLD)) {
      const name = cleanName(match[1])
      if (looksLikeName(name)) bold.push(name)
    }
    if (bold.length > names.length) names = bold
  }

  const seen = new Set<string>()
  const ordered: string[] = []
  for (const name of names) {
    const key = normalise(name)
    if (!key || seen.has(key)) continue
    seen.add(key)
    ordered.push(name)
  }
  return ordered
}

/* ── sentiment ────────────────────────────────────────────────── */

const POSITIVE = [
  "highly rated", "well regarded", "well-regarded", "excellent", "outstanding", "popular", "recommended",
  "top rated", "top-rated", "trusted", "reliable", "strong reputation", "praised", "favourite", "favorite",
  "modern", "friendly", "great", "best known", "consistently good", "glowing",
]
const NEGATIVE = [
  "mixed reviews", "mixed feedback", "complaints", "criticised", "criticized", "expensive", "pricey",
  "dated", "poor", "limited availability", "few reviews", "no reviews", "slow", "hard to reach",
  "long wait", "inconsistent", "unclear pricing",
]

function sentences(text: string) {
  return text.split(/(?<=[.!?])\s+|\n+/).filter((s) => s.trim().length > 0)
}

export function sentimentFor(text: string, business: Business): { sentiment: Sentiment; excerpt: string } {
  const all = sentences(text)
  const index = all.findIndex((s) => mentionsBusiness(s, business))
  if (index === -1) {
    return { sentiment: "none", excerpt: (all[0] ?? "").slice(0, 240).trim() }
  }
  const window = all.slice(index, index + 2).join(" ")
  const lower = window.toLowerCase()
  const positives = POSITIVE.filter((w) => lower.includes(w)).length
  const negatives = NEGATIVE.filter((w) => lower.includes(w)).length
  const sentiment: Sentiment = positives > negatives ? "positive" : negatives > positives ? "negative" : "neutral"
  return { sentiment, excerpt: all[index].slice(0, 240).trim() }
}

/* ── sources ──────────────────────────────────────────────────── */

const URL_RE = /https?:\/\/[^\s)\]<>"']+/g

export function sourcesFrom(text: string, extra: string[] = []) {
  const hosts = new Set<string>()
  for (const raw of [...text.matchAll(URL_RE)].map((m) => m[0]).concat(extra)) {
    try {
      hosts.add(new URL(raw).hostname.replace(/^www\./, ""))
    } catch {
      if (/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(raw)) hosts.add(raw.replace(/^www\./, "").toLowerCase())
    }
  }
  return [...hosts].sort()
}

/* ── the whole answer ─────────────────────────────────────────── */

export function parseAnswer(args: {
  modelId: ModelId
  text: string
  business: Business
  citations?: string[]
}): AnswerResult {
  const { modelId, text, business, citations = [] } = args
  const entities = namedEntities(text)
  const mentioned = mentionsBusiness(text, business)
  const ourKeys = [normalise(business.name), distinctivePart(business)].filter((k) => k.length >= 3)
  const index = entities.findIndex((name) => {
    const key = normalise(name)
    return ourKeys.some((ours) => key.includes(ours) || ours.includes(key))
  })
  const cityKey = normalise(business.city)
  const categoryKey = normalise(business.category)
  const competitors = entities.filter((name, i) => {
    if (i === index) return false
    const key = normalise(name)
    if (!key || key === cityKey || key === categoryKey) return false
    return !ourKeys.some((ours) => key.includes(ours) || ours.includes(key))
  })
  const { sentiment, excerpt } = sentimentFor(text, business)

  return {
    modelId,
    mentioned,
    position: mentioned && index >= 0 ? index + 1 : null,
    namedCount: entities.length,
    sentiment: mentioned ? sentiment : "none",
    competitors,
    sources: sourcesFrom(text, citations),
    excerpt,
  }
}
