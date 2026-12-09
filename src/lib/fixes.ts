import { WEIGHTS } from "./score"
import { MODEL_LABELS } from "./types"
import type { Business, Competitor, Fix, Intent, ModelId, QuestionRow, Score, SiteAudit } from "./types"
import { INTENT_LABELS } from "./types"

const SITE_FIX_POINTS = WEIGHTS.site / 4

type Candidate = Fix & { sort: number }

function round(value: number) {
  return Math.round(value * 10) / 10
}

function missingIntents(questions: QuestionRow[]) {
  const byIntent = new Map<Intent, { asked: number; hit: number }>()
  for (const q of questions) {
    const entry = byIntent.get(q.intent) ?? { asked: 0, hit: 0 }
    entry.asked += 1
    if (q.results.some((r) => r.mentioned)) entry.hit += 1
    byIntent.set(q.intent, entry)
  }
  return [...byIntent.entries()].filter(([, v]) => v.asked > 0 && v.hit === 0).map(([intent]) => intent)
}

function citedHosts(questions: QuestionRow[]) {
  const counts = new Map<string, number>()
  for (const q of questions) {
    for (const r of q.results) {
      for (const host of r.sources) counts.set(host, (counts.get(host) ?? 0) + 1)
    }
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([host]) => host)
}

/**
 * The fix list. Every item has to point at something in this report — a failed
 * check, a model that never named the business, a question set that came back
 * empty. "Points" is the headroom left in that part of the score, not a promise.
 */
export function buildFixes(args: {
  business: Business
  questions: QuestionRow[]
  models: ModelId[]
  site: SiteAudit
  score: Score
  competitors: Competitor[]
}): Fix[] {
  const { business, questions, models, site, score, competitors } = args
  const { parts } = score
  const mentionGap = (1 - parts.mentionRate) * WEIGHTS.mentionRate
  const positionGap = (1 - parts.position) * WEIGHTS.position
  const coverageGap = (1 - parts.modelCoverage) * WEIGHTS.modelCoverage
  const sentimentGap = (1 - parts.sentiment) * WEIGHTS.sentiment
  const hosts = citedHosts(questions)
  const hostLine = hosts.length > 0 ? hosts.slice(0, 4).join(", ") : "no sources were cited in these answers"
  const candidates: Candidate[] = []

  /* ── on-page checks, straight from the fetch ── */
  const check = (id: SiteAudit["checks"][number]["id"]) => site.checks.find((c) => c.id === id)

  const jsonld = check("jsonld")
  if (jsonld && jsonld.status !== "pass") {
    const points = round(jsonld.status === "warn" ? SITE_FIX_POINTS / 2 : SITE_FIX_POINTS)
    candidates.push({
      id: "schema",
      title: "Put LocalBusiness schema on the homepage",
      why: `${jsonld.detail} Models and the crawlers that feed them read JSON-LD to decide what kind of business this is, where it is and when it opens.`,
      how: `Add one <script type="application/ld+json"> block with @type LocalBusiness (or the closest subtype for ${business.category}), plus name, address, telephone, url, openingHoursSpecification and sameAs links to your listings.`,
      impact: "high",
      effort: "quick",
      points,
      sort: points + 3,
    })
  }

  const meta = check("meta")
  if (meta && meta.status !== "pass") {
    const points = round(meta.status === "warn" ? SITE_FIX_POINTS / 2 : SITE_FIX_POINTS)
    candidates.push({
      id: "meta",
      title: `Say "${business.category}" and "${business.city}" in the title tag`,
      why: `${meta.detail} The title and description are the shortest summary a model gets, and they are quoted back in answers.`,
      how: `Write a title under 60 characters in the shape "${business.name} — ${business.category} in ${business.city}", and a description under 155 characters that names the service, the area and one thing that is specific to you.`,
      impact: "high",
      effort: "quick",
      points,
      sort: points + 2.5,
    })
  }

  const faq = check("faq")
  if (faq && faq.status !== "pass") {
    const points = round((faq.status === "warn" ? SITE_FIX_POINTS / 2 : SITE_FIX_POINTS) + 0.2 * mentionGap)
    candidates.push({
      id: "faq",
      title: "Answer these ten questions on your own site",
      why: `${faq.detail} The questions in this report are the ones being asked. A page that answers them in plain text is the thing a model can quote.`,
      how: "Add an FAQ section with one question per heading, a two to four sentence answer under each, and FAQPage JSON-LD. Use the wording from the question table, not marketing copy.",
      impact: "high",
      effort: "medium",
      points,
      sort: points + 2,
    })
  }

  const nap = check("nap")
  if (nap && nap.status !== "pass") {
    const points = round(nap.status === "warn" ? SITE_FIX_POINTS / 2 : SITE_FIX_POINTS)
    candidates.push({
      id: "nap",
      title: "Make name, address and phone match everywhere",
      why: `${nap.detail} When the details differ between your site and your listings, models hedge or skip the business.`,
      how: "Pick one exact spelling of the business name, one address format and one phone number. Put them as selectable text in the footer of every page, then update your map listing, directories and social profiles to match character for character.",
      impact: "medium",
      effort: "quick",
      points,
      sort: points + 1.5,
    })
  }

  /* ── visibility gaps, from the answers themselves ── */
  if (mentionGap > 1 || coverageGap > 1) {
    const points = round(0.5 * mentionGap + 0.6 * coverageGap)
    candidates.push({
      id: "listings",
      title: "Get into the places these answers actually cite",
      why: `Across ${questions.length} questions, the sources cited were: ${hostLine}. Models lean on a small set of pages per city and category, and this business is not in enough of them.`,
      how: `Claim and complete the map listing, then work through the directories and local roundups above one by one: correct hours, a full service list, photos, and categories that use the words "${business.category}" and "${business.city}".`,
      impact: "high",
      effort: "medium",
      points,
      sort: points + 4,
    })
  }

  const silent = models.filter((m) => !questions.some((q) => q.results.some((r) => r.modelId === m && r.mentioned)))
  if (silent.length > 0 && silent.length < models.length) {
    const points = round(0.4 * coverageGap)
    candidates.push({
      id: "silent-models",
      title: `${silent.map((m) => MODEL_LABELS[m]).join(" and ")} never named the business`,
      why: `Other models did. That gap usually comes down to which sources each one reaches for — ${MODEL_LABELS[silent[0]]} leans on different pages than the models that did name you.`,
      how: "Compare the sources column for a question that worked against one that did not, and get coverage on the hosts that only appear in the failing rows.",
      impact: "medium",
      effort: "medium",
      points,
      sort: points + 1,
    })
  }

  // Below roughly a third of the questions, "get on the list" is the fix, not "move up it".
  if (parts.mentionRate >= 0.3 && positionGap > 1) {
    const points = round(0.7 * positionGap)
    candidates.push({
      id: "position",
      title: "Move up the list, not just onto it",
      why: `Across every answer, the average rank works out at ${Math.round((1 - parts.position) * 5 + 1)}th — counting the answers that left the business out. Answers get truncated, so fourth or lower often means not being read at all.`,
      how: 'Target the "best" and "top rated" roundups for this city: ask to be included, keep the listing details identical to your site, and make sure the page has a current review count next to your name.',
      impact: "high",
      effort: "project",
      points,
      sort: points + 1.2,
    })
  }

  for (const intent of missingIntents(questions)) {
    const asked = questions.filter((q) => q.intent === intent).length
    const points = round((asked / Math.max(1, questions.length)) * WEIGHTS.mentionRate * 0.5)
    const copy: Record<Intent, { title: string; how: string }> = {
      discovery: {
        title: "Nothing on the site frames you as the obvious local choice",
        how: `Write one page per service with "${business.category} in ${business.city}" in the H1, the areas you cover as text, and the problem each service solves.`,
      },
      comparison: {
        title: "Give the models something to compare you on",
        how: "Publish a page that sets out what is included, how long it takes, and who the service is not right for. Specifics are what get quoted in comparison answers.",
      },
      urgent: {
        title: "Publish opening hours and same-day availability as text",
        how: "Put the hours table in HTML, not in an image, add openingHoursSpecification to the JSON-LD, and state plainly whether you take same-day or weekend work.",
      },
      price: {
        title: "Put prices, or honest ranges, on the site",
        how: 'Add a fees page with a from-price per service and what changes it. "From £X" is enough; a model will not invent what you refuse to publish.',
      },
      trust: {
        title: "Make proof readable on the page",
        how: "Show your review count and rating as text next to the service, name the accreditations in full, and link the registers they can be checked against.",
      },
    }
    candidates.push({
      id: `intent-${intent}`,
      title: copy[intent].title,
      why: `All ${asked} ${INTENT_LABELS[intent].toLowerCase()} question${asked === 1 ? "" : "s"} in this report came back without naming the business.`,
      how: copy[intent].how,
      impact: asked > 1 ? "high" : "medium",
      effort: "medium",
      points,
      sort: points + 0.8,
    })
  }

  const leader = competitors[0]
  if (leader && leader.mentions >= 2) {
    candidates.push({
      id: "competitor",
      title: `${leader.name} appears in ${leader.mentions} of these answers`,
      why: `That is ${leader.share}% of all competitor mentions in this report. Whatever a model is reading about them, it is reading it more often than anything about you.`,
      how: `Open the pages cited above and look for ${leader.name}. Wherever they are listed and you are not, that is the gap — and it is usually a directory, a roundup or a review page, not their own website.`,
      impact: "medium",
      effort: "quick",
      points: 0,
      sort: 0.7,
    })
  }

  const hitCount = questions.reduce((sum, q) => sum + q.results.filter((r) => r.mentioned).length, 0)
  if (sentimentGap > 2 && hitCount >= 3) {
    const points = round(sentimentGap)
    candidates.push({
      id: "sentiment",
      title: "The wording around your name is lukewarm",
      why: `Over the ${hitCount} answers that name the business, the surrounding sentences are neutral or negative rather than recommending it. Models mirror the tone of what they read.`,
      how: "Ask recent customers for reviews that say what was done and how it went, reply to the critical ones in public, and keep a steady trickle rather than a burst.",
      impact: "medium",
      effort: "project",
      points,
      sort: points + 0.5,
    })
  }

  if (!site.fetched) {
    candidates.push({
      id: "site-unreachable",
      title: "Askridge could not read your site",
      why: site.note || "The fetch did not complete, so none of the on-page checks could run.",
      how: "Check the site answers a plain GET over HTTPS without a redirect loop, a bot challenge or a JavaScript-only shell. If a model's crawler sees what this fetch saw, it has nothing to work with either.",
      impact: "high",
      effort: "medium",
      points: WEIGHTS.site,
      sort: WEIGHTS.site + 5,
    })
  }

  return candidates
    .sort((a, b) => b.sort - a.sort)
    .slice(0, 8)
    .map((candidate) => ({
      id: candidate.id,
      title: candidate.title,
      why: candidate.why,
      how: candidate.how,
      impact: candidate.impact,
      effort: candidate.effort,
      points: candidate.points,
    }))
}
