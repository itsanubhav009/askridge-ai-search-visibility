import { buildFixes } from "./fixes"
import { competitorTable, computeScore } from "./score"
import type { AnswerResult, Business, Intent, ModelId, QuestionRow, Report, Sentiment, SiteAudit } from "./types"

/**
 * Three sample reports for fictional businesses, so the whole flow can be read
 * without connecting an account. The questions, the weights, the score and the
 * fix list are produced by the same functions a live run uses — only the model
 * answers are canned, and every sample page says so.
 */

type Cell = {
  /** The businesses the answer named, in order. Ours included where it appears. */
  named?: string[]
  sentiment?: Sentiment
  sources?: string[]
  excerpt?: string
  error?: string
}

type Row = { question: string; intent: Intent; cells: Partial<Record<ModelId, Cell>> }

function toResult(modelId: ModelId, business: Business, cell: Cell): AnswerResult {
  if (cell.error) {
    return { modelId, mentioned: false, position: null, namedCount: 0, sentiment: "none", competitors: [], sources: [], excerpt: "", error: cell.error }
  }
  const named = cell.named ?? []
  const index = named.findIndex((name) => name === business.name)
  const mentioned = index >= 0
  return {
    modelId,
    mentioned,
    position: mentioned ? index + 1 : null,
    namedCount: named.length,
    sentiment: mentioned ? (cell.sentiment ?? "neutral") : "none",
    competitors: named.filter((name) => name !== business.name),
    sources: cell.sources ?? [],
    excerpt: cell.excerpt ?? "",
  }
}

function buildSample(args: {
  id: string
  createdAt: string
  business: Business
  models: ModelId[]
  rows: Row[]
  site: SiteAudit
}): Report {
  const { id, createdAt, business, models, rows, site } = args
  const questions: QuestionRow[] = rows.map((row, i) => ({
    id: `q${i + 1}`,
    question: row.question,
    intent: row.intent,
    results: models.map((modelId) => toResult(modelId, business, row.cells[modelId] ?? {})),
  }))
  const score = computeScore(questions, models, site)
  const competitors = competitorTable(questions)
  return {
    id,
    createdAt,
    mode: "demo",
    business,
    models,
    questions,
    site,
    score,
    fixes: buildFixes({ business, questions, models, site, score, competitors }),
    competitors,
    questionSource: "template",
  }
}

const SAMPLE_NOTE = "Sample audit. A live run fetches the real page and reads these four things from the HTML it gets back."

/* ── 1. patchy ─────────────────────────────────────────────────── */

const harbourRow: Business = {
  name: "Harbour Row Dental",
  city: "Leeds",
  category: "dentist",
  website: "https://harbourrowdental.example",
}

const harbourRowReport = buildSample({
  id: "sample-harbour-row-dental",
  createdAt: "2026-12-02T09:20:00.000Z",
  business: harbourRow,
  models: ["anthropic", "openai", "gemini", "perplexity"],
  site: {
    url: harbourRow.website,
    fetched: true,
    note: SAMPLE_NOTE,
    checks: [
      { id: "jsonld", label: "LocalBusiness schema", status: "warn", detail: "1 JSON-LD block found, but none describe a local business (types seen: website, breadcrumblist)." },
      { id: "meta", label: "Title and description", status: "warn", detail: 'Title: "Harbour Row Dental | Welcome". It does not mention Leeds. It does not mention dentist. There is no meta description.' },
      { id: "faq", label: "Questions answered on the page", status: "warn", detail: "2 question headings found, and no FAQPage schema." },
      { id: "nap", label: "Name, address, phone", status: "pass", detail: "Business name found as text. Phone number found as text. Location found as text." },
    ],
  },
  rows: [
    {
      question: "best dentists in Leeds",
      intent: "discovery",
      cells: {
        anthropic: { named: ["Wrenbeck Dental Care", "Alder Court Dental", "Harbour Row Dental", "Thornleigh Smile Studio"], sentiment: "positive", sources: ["nhs.uk", "yell.com"], excerpt: "Harbour Row Dental is well regarded for routine care and has consistently good feedback on wait times." },
        openai: { named: ["Alder Court Dental", "Wrenbeck Dental Care", "Fernlow Dental Group"], sources: ["yell.com", "trustpilot.com"] },
        gemini: { named: ["Wrenbeck Dental Care", "Thornleigh Smile Studio", "Alder Court Dental", "Fernlow Dental Group"], sources: ["google.com"] },
        perplexity: { named: ["Alder Court Dental", "Harbour Row Dental", "Wrenbeck Dental Care"], sentiment: "neutral", sources: ["nhs.uk", "yell.com", "reddit.com"], excerpt: "Harbour Row Dental appears in local directories, though there is less published detail about its treatments than for the larger practices." },
      },
    },
    {
      question: "dentist near me in Leeds",
      intent: "discovery",
      cells: {
        anthropic: { named: ["Wrenbeck Dental Care", "Alder Court Dental"], sources: ["nhs.uk"] },
        openai: { named: ["Wrenbeck Dental Care", "Fernlow Dental Group", "Alder Court Dental"], sources: ["google.com"] },
        gemini: { named: ["Alder Court Dental", "Wrenbeck Dental Care"], sources: ["google.com"] },
        perplexity: { named: ["Wrenbeck Dental Care", "Alder Court Dental", "Thornleigh Smile Studio"], sources: ["yell.com"] },
      },
    },
    {
      question: "top rated dentists in Leeds compared",
      intent: "comparison",
      cells: {
        anthropic: { named: ["Alder Court Dental", "Wrenbeck Dental Care", "Fernlow Dental Group", "Harbour Row Dental"], sentiment: "neutral", sources: ["nhs.uk", "trustpilot.com"], excerpt: "Harbour Row Dental is a smaller practice, which suits patients who want continuity with one dentist." },
        openai: { named: ["Wrenbeck Dental Care", "Alder Court Dental", "Thornleigh Smile Studio"], sources: ["trustpilot.com"] },
        gemini: { named: ["Wrenbeck Dental Care", "Alder Court Dental"], sources: ["google.com"] },
        perplexity: { named: ["Alder Court Dental", "Fernlow Dental Group", "Wrenbeck Dental Care"], sources: ["yell.com", "reddit.com"] },
      },
    },
    {
      question: "which dentist in Leeds do people recommend?",
      intent: "comparison",
      cells: {
        anthropic: { named: ["Wrenbeck Dental Care", "Harbour Row Dental", "Alder Court Dental"], sentiment: "positive", sources: ["reddit.com", "nhs.uk"], excerpt: "Harbour Row Dental comes up in local threads as a friendly practice that takes nervous patients seriously." },
        openai: { named: ["Wrenbeck Dental Care", "Alder Court Dental"], sources: ["reddit.com"] },
        gemini: { named: ["Alder Court Dental", "Thornleigh Smile Studio", "Wrenbeck Dental Care"], sources: ["google.com"] },
        perplexity: { named: ["Wrenbeck Dental Care", "Alder Court Dental", "Harbour Row Dental", "Fernlow Dental Group"], sentiment: "neutral", sources: ["reddit.com", "yell.com"], excerpt: "Harbour Row Dental is mentioned less often, but the mentions that do exist are favourable." },
      },
    },
    {
      question: "emergency dentist in Leeds available today",
      intent: "urgent",
      cells: {
        anthropic: { named: ["Wrenbeck Dental Care", "Fernlow Dental Group"], sources: ["nhs.uk"] },
        openai: { named: ["Fernlow Dental Group", "Wrenbeck Dental Care", "Alder Court Dental"], sources: ["nhs.uk", "google.com"] },
        gemini: { named: ["Fernlow Dental Group", "Wrenbeck Dental Care"], sources: ["nhs.uk"] },
        perplexity: { named: ["Wrenbeck Dental Care", "Fernlow Dental Group", "Thornleigh Smile Studio"], sources: ["nhs.uk", "yell.com"] },
      },
    },
    {
      question: "dentists in Leeds open on a Saturday",
      intent: "urgent",
      cells: {
        anthropic: { named: ["Fernlow Dental Group", "Thornleigh Smile Studio"], sources: ["google.com"] },
        openai: { named: ["Fernlow Dental Group", "Wrenbeck Dental Care"], sources: ["google.com"] },
        gemini: { named: ["Thornleigh Smile Studio", "Fernlow Dental Group", "Alder Court Dental"], sources: ["google.com"] },
        perplexity: { named: ["Fernlow Dental Group", "Thornleigh Smile Studio"], sources: ["yell.com"] },
      },
    },
    {
      question: "how much does a dentist cost in Leeds?",
      intent: "price",
      cells: {
        anthropic: { named: ["Wrenbeck Dental Care", "Alder Court Dental"], sources: ["nhs.uk"] },
        openai: { named: ["Alder Court Dental", "Fernlow Dental Group"], sources: ["nhs.uk"] },
        gemini: { named: ["Wrenbeck Dental Care"], sources: ["nhs.uk"] },
        perplexity: { named: ["Alder Court Dental", "Wrenbeck Dental Care", "Fernlow Dental Group"], sources: ["nhs.uk", "yell.com"] },
      },
    },
    {
      question: "affordable dentists in Leeds",
      intent: "price",
      cells: {
        anthropic: { named: ["Wrenbeck Dental Care", "Thornleigh Smile Studio"], sources: ["nhs.uk"] },
        openai: { named: ["Thornleigh Smile Studio", "Wrenbeck Dental Care", "Alder Court Dental"], sources: ["yell.com"] },
        gemini: { named: ["Wrenbeck Dental Care", "Thornleigh Smile Studio"], sources: ["google.com"] },
        perplexity: { named: ["Thornleigh Smile Studio", "Alder Court Dental"], sources: ["yell.com"] },
      },
    },
    {
      question: "most trusted dentists in Leeds with good reviews",
      intent: "trust",
      cells: {
        anthropic: { named: ["Alder Court Dental", "Wrenbeck Dental Care", "Harbour Row Dental"], sentiment: "positive", sources: ["trustpilot.com", "nhs.uk"], excerpt: "Harbour Row Dental holds a strong reputation among the patients who review it, on a smaller number of reviews." },
        openai: { named: ["Wrenbeck Dental Care", "Alder Court Dental", "Thornleigh Smile Studio"], sources: ["trustpilot.com"] },
        gemini: { named: ["Alder Court Dental", "Wrenbeck Dental Care"], sources: ["google.com"] },
        perplexity: { named: ["Wrenbeck Dental Care", "Alder Court Dental"], sources: ["trustpilot.com", "yell.com"] },
      },
    },
    {
      question: "is Harbour Row Dental in Leeds any good?",
      intent: "trust",
      cells: {
        anthropic: { named: ["Harbour Row Dental"], sentiment: "positive", sources: ["nhs.uk", "yell.com"], excerpt: "Harbour Row Dental is a small practice in Leeds with positive patient feedback on care and manner." },
        openai: { named: ["Harbour Row Dental"], sentiment: "neutral", sources: ["yell.com"], excerpt: "There is limited published information about Harbour Row Dental beyond its directory listings." },
        gemini: { named: [], excerpt: "I do not have reliable information about a dental practice by that name in Leeds." },
        perplexity: { named: ["Harbour Row Dental"], sentiment: "neutral", sources: ["yell.com", "nhs.uk"], excerpt: "Harbour Row Dental appears in UK dental directories; detail about its services is thin." },
      },
    },
  ],
})

/* ── 2. thin ───────────────────────────────────────────────────── */

const sablePine: Business = {
  name: "Sable & Pine Interiors",
  city: "Austin",
  category: "interior designer",
  website: "https://sableandpine.example",
}

const sablePineReport = buildSample({
  id: "sample-sable-and-pine-interiors",
  createdAt: "2026-12-04T16:05:00.000Z",
  business: sablePine,
  models: ["anthropic", "openai", "gemini"],
  site: {
    url: sablePine.website,
    fetched: true,
    note: SAMPLE_NOTE,
    checks: [
      { id: "jsonld", label: "LocalBusiness schema", status: "fail", detail: "No JSON-LD structured data on the page." },
      { id: "meta", label: "Title and description", status: "warn", detail: 'Title: "Sable & Pine". It does not mention Austin. It does not mention interior designer. There is no meta description.' },
      { id: "faq", label: "Questions answered on the page", status: "fail", detail: "No question-and-answer content found on the page." },
      { id: "nap", label: "Name, address, phone", status: "warn", detail: "Business name found as text. No phone number found as text. No postcode or city found as text." },
    ],
  },
  rows: [
    {
      question: "best interior designers in Austin",
      intent: "discovery",
      cells: {
        anthropic: { named: ["Marrow + Oak Studio", "Caldwell Hart Interiors", "Juniper Flat Design"], sources: ["houzz.com", "instagram.com"] },
        openai: { named: ["Caldwell Hart Interiors", "Marrow + Oak Studio", "Pecan Line Studio"], sources: ["houzz.com"] },
        gemini: { named: ["Marrow + Oak Studio", "Juniper Flat Design"], sources: ["google.com"] },
      },
    },
    {
      question: "interior designer near me in Austin",
      intent: "discovery",
      cells: {
        anthropic: { named: ["Caldwell Hart Interiors", "Marrow + Oak Studio"], sources: ["houzz.com"] },
        openai: { named: ["Marrow + Oak Studio", "Pecan Line Studio", "Caldwell Hart Interiors"], sources: ["google.com"] },
        gemini: { named: ["Caldwell Hart Interiors"], sources: ["google.com"] },
      },
    },
    {
      question: "top rated interior designers in Austin compared",
      intent: "comparison",
      cells: {
        anthropic: { named: ["Marrow + Oak Studio", "Caldwell Hart Interiors", "Juniper Flat Design", "Pecan Line Studio"], sources: ["houzz.com", "yelp.com"] },
        openai: { named: ["Caldwell Hart Interiors", "Marrow + Oak Studio"], sources: ["yelp.com"] },
        gemini: { named: ["Marrow + Oak Studio", "Pecan Line Studio"], sources: ["google.com"] },
      },
    },
    {
      question: "which interior designer in Austin do people recommend?",
      intent: "comparison",
      cells: {
        anthropic: { named: ["Marrow + Oak Studio", "Caldwell Hart Interiors"], sources: ["reddit.com"] },
        openai: { named: ["Caldwell Hart Interiors", "Juniper Flat Design"], sources: ["reddit.com", "yelp.com"] },
        gemini: { named: ["Marrow + Oak Studio"], sources: ["google.com"] },
      },
    },
    {
      question: "interior designer in Austin available this month",
      intent: "urgent",
      cells: {
        anthropic: { named: ["Pecan Line Studio", "Juniper Flat Design"], sources: ["houzz.com"] },
        openai: { named: ["Juniper Flat Design", "Pecan Line Studio", "Caldwell Hart Interiors"], sources: ["houzz.com"] },
        gemini: { named: ["Pecan Line Studio"], sources: ["google.com"] },
      },
    },
    {
      question: "interior designers in Austin who take small projects",
      intent: "urgent",
      cells: {
        anthropic: { named: ["Juniper Flat Design", "Pecan Line Studio"], sources: ["houzz.com"] },
        openai: { named: ["Pecan Line Studio", "Juniper Flat Design"], sources: ["yelp.com"] },
        gemini: { error: "Gemini returned HTTP 429" },
      },
    },
    {
      question: "how much does an interior designer cost in Austin?",
      intent: "price",
      cells: {
        anthropic: { named: ["Marrow + Oak Studio", "Caldwell Hart Interiors"], sources: ["houzz.com", "thumbtack.com"] },
        openai: { named: ["Caldwell Hart Interiors", "Pecan Line Studio"], sources: ["thumbtack.com"] },
        gemini: { named: ["Marrow + Oak Studio"], sources: ["google.com"] },
      },
    },
    {
      question: "affordable interior designers in Austin",
      intent: "price",
      cells: {
        anthropic: { named: ["Pecan Line Studio", "Juniper Flat Design", "Sable & Pine Interiors"], sentiment: "neutral", sources: ["thumbtack.com", "instagram.com"], excerpt: "Sable & Pine Interiors is a smaller studio and may be worth contacting for a room-by-room project." },
        openai: { named: ["Juniper Flat Design", "Pecan Line Studio"], sources: ["thumbtack.com"] },
        gemini: { named: ["Pecan Line Studio", "Juniper Flat Design"], sources: ["google.com"] },
      },
    },
    {
      question: "most trusted interior designers in Austin with good reviews",
      intent: "trust",
      cells: {
        anthropic: { named: ["Caldwell Hart Interiors", "Marrow + Oak Studio", "Juniper Flat Design"], sources: ["yelp.com", "houzz.com"] },
        openai: { named: ["Marrow + Oak Studio", "Caldwell Hart Interiors"], sources: ["yelp.com"] },
        gemini: { named: ["Caldwell Hart Interiors", "Marrow + Oak Studio"], sources: ["google.com"] },
      },
    },
    {
      question: "is Sable & Pine Interiors in Austin any good?",
      intent: "trust",
      cells: {
        anthropic: { named: [], excerpt: "I do not have enough information about that studio to say whether it is a good fit." },
        openai: { named: [], excerpt: "I could not find reliable details about an interior design studio by that name in Austin." },
        gemini: { named: [], excerpt: "There is little published information about this business." },
      },
    },
  ],
})

/* ── 3. strong ─────────────────────────────────────────────────── */

const kerrigan: Business = {
  name: "Kerrigan Plumbing Co",
  city: "Brisbane",
  category: "emergency plumber",
  website: "https://kerriganplumbing.example",
}

const kerriganReport = buildSample({
  id: "sample-kerrigan-plumbing-co",
  createdAt: "2026-12-06T22:40:00.000Z",
  business: kerrigan,
  models: ["anthropic", "openai", "gemini", "perplexity"],
  site: {
    url: kerrigan.website,
    fetched: true,
    note: SAMPLE_NOTE,
    checks: [
      { id: "jsonld", label: "LocalBusiness schema", status: "pass", detail: "Found JSON-LD of type plumber." },
      { id: "meta", label: "Title and description", status: "pass", detail: "Title and description look right." },
      { id: "faq", label: "Questions answered on the page", status: "warn", detail: "2 question headings found, and no FAQPage schema." },
      { id: "nap", label: "Name, address, phone", status: "pass", detail: "Business name found as text. Phone number found as text. Location found as text." },
    ],
  },
  rows: [
    {
      question: "best emergency plumbers in Brisbane",
      intent: "discovery",
      cells: {
        anthropic: { named: ["Kerrigan Plumbing Co", "Tapwell Brisbane", "Northgate Drain Co"], sentiment: "positive", sources: ["google.com", "productreview.com.au"], excerpt: "Kerrigan Plumbing Co is highly rated for after-hours callouts and publishes its response times." },
        openai: { named: ["Kerrigan Plumbing Co", "Bramwell Plumbing", "Tapwell Brisbane"], sentiment: "positive", sources: ["productreview.com.au"], excerpt: "Kerrigan Plumbing Co is frequently recommended for burst pipes and hot water failures." },
        gemini: { named: ["Tapwell Brisbane", "Kerrigan Plumbing Co", "Northgate Drain Co"], sentiment: "positive", sources: ["google.com"], excerpt: "Kerrigan Plumbing Co has a strong reputation for 24-hour availability across the northern suburbs." },
        perplexity: { named: ["Kerrigan Plumbing Co", "Tapwell Brisbane"], sentiment: "positive", sources: ["productreview.com.au", "google.com"], excerpt: "Kerrigan Plumbing Co is well regarded, with a published callout fee and a same-day guarantee." },
      },
    },
    {
      question: "emergency plumber near me in Brisbane",
      intent: "discovery",
      cells: {
        anthropic: { named: ["Kerrigan Plumbing Co", "Northgate Drain Co"], sentiment: "positive", sources: ["google.com"], excerpt: "Kerrigan Plumbing Co lists 24-hour cover for the inner north and publishes a direct line." },
        openai: { named: ["Tapwell Brisbane", "Kerrigan Plumbing Co", "Bramwell Plumbing"], sentiment: "neutral", sources: ["google.com"], excerpt: "Kerrigan Plumbing Co covers the inner suburbs and takes after-hours calls." },
        gemini: { named: ["Kerrigan Plumbing Co", "Tapwell Brisbane"], sentiment: "positive", sources: ["google.com"], excerpt: "Kerrigan Plumbing Co is a reliable option for urgent work in Brisbane." },
        perplexity: { named: ["Tapwell Brisbane", "Kerrigan Plumbing Co", "Northgate Drain Co"], sentiment: "neutral", sources: ["productreview.com.au"], excerpt: "Kerrigan Plumbing Co appears in local listings with 24-hour availability." },
      },
    },
    {
      question: "top rated emergency plumbers in Brisbane compared",
      intent: "comparison",
      cells: {
        anthropic: { named: ["Kerrigan Plumbing Co", "Tapwell Brisbane", "Bramwell Plumbing", "Northgate Drain Co"], sentiment: "positive", sources: ["productreview.com.au", "google.com"], excerpt: "Kerrigan Plumbing Co is the only one of these to publish a flat after-hours callout fee." },
        openai: { named: ["Tapwell Brisbane", "Kerrigan Plumbing Co", "Northgate Drain Co"], sentiment: "neutral", sources: ["productreview.com.au"], excerpt: "Kerrigan Plumbing Co sits mid-range on price with strong reviews on response time." },
        gemini: { named: ["Kerrigan Plumbing Co", "Northgate Drain Co", "Tapwell Brisbane"], sentiment: "positive", sources: ["google.com"], excerpt: "Kerrigan Plumbing Co is praised for turning up when it says it will." },
        perplexity: { named: ["Kerrigan Plumbing Co", "Tapwell Brisbane", "Bramwell Plumbing"], sentiment: "positive", sources: ["productreview.com.au", "reddit.com"], excerpt: "Kerrigan Plumbing Co is recommended in local threads for burst pipe work." },
      },
    },
    {
      question: "which emergency plumber in Brisbane do people recommend?",
      intent: "comparison",
      cells: {
        anthropic: { named: ["Kerrigan Plumbing Co", "Tapwell Brisbane"], sentiment: "positive", sources: ["reddit.com"], excerpt: "Kerrigan Plumbing Co is the name that comes up most often in Brisbane threads about after-hours plumbing." },
        openai: { named: ["Tapwell Brisbane", "Northgate Drain Co", "Kerrigan Plumbing Co"], sentiment: "neutral", sources: ["reddit.com"], excerpt: "Kerrigan Plumbing Co is also mentioned, usually for hot water work." },
        gemini: { named: ["Kerrigan Plumbing Co", "Tapwell Brisbane", "Bramwell Plumbing"], sentiment: "positive", sources: ["google.com", "reddit.com"], excerpt: "Kerrigan Plumbing Co is recommended for its clear pricing." },
        perplexity: { named: ["Tapwell Brisbane", "Kerrigan Plumbing Co"], sentiment: "positive", sources: ["reddit.com", "productreview.com.au"], excerpt: "Kerrigan Plumbing Co has a strong reputation for weekend callouts." },
      },
    },
    {
      question: "emergency plumber in Brisbane available today",
      intent: "urgent",
      cells: {
        anthropic: { named: ["Kerrigan Plumbing Co", "Northgate Drain Co", "Tapwell Brisbane"], sentiment: "positive", sources: ["google.com"], excerpt: "Kerrigan Plumbing Co states a two-hour target for emergency callouts within Brisbane." },
        openai: { named: ["Kerrigan Plumbing Co", "Tapwell Brisbane"], sentiment: "positive", sources: ["google.com"], excerpt: "Kerrigan Plumbing Co takes same-day emergency work across Brisbane." },
        gemini: { named: ["Northgate Drain Co", "Kerrigan Plumbing Co"], sentiment: "neutral", sources: ["google.com"], excerpt: "Kerrigan Plumbing Co offers 24-hour cover." },
        perplexity: { named: ["Kerrigan Plumbing Co", "Northgate Drain Co", "Bramwell Plumbing"], sentiment: "positive", sources: ["productreview.com.au"], excerpt: "Kerrigan Plumbing Co advertises round-the-clock availability with a published fee." },
      },
    },
    {
      question: "emergency plumbers in Brisbane open on a Saturday",
      intent: "urgent",
      cells: {
        anthropic: { named: ["Kerrigan Plumbing Co", "Tapwell Brisbane"], sentiment: "positive", sources: ["google.com"], excerpt: "Kerrigan Plumbing Co lists weekend hours in full on its site." },
        openai: { named: ["Tapwell Brisbane", "Kerrigan Plumbing Co", "Northgate Drain Co"], sentiment: "neutral", sources: ["google.com"], excerpt: "Kerrigan Plumbing Co works weekends at the standard after-hours rate." },
        gemini: { named: ["Tapwell Brisbane", "Northgate Drain Co"], sources: ["google.com"] },
        perplexity: { named: ["Kerrigan Plumbing Co", "Tapwell Brisbane"], sentiment: "positive", sources: ["productreview.com.au"], excerpt: "Kerrigan Plumbing Co covers Saturdays and Sundays." },
      },
    },
    {
      question: "how much does an emergency plumber cost in Brisbane?",
      intent: "price",
      cells: {
        anthropic: { named: ["Kerrigan Plumbing Co", "Tapwell Brisbane"], sentiment: "positive", sources: ["productreview.com.au"], excerpt: "Kerrigan Plumbing Co publishes a flat callout fee, which makes it easy to compare." },
        openai: { named: ["Tapwell Brisbane", "Bramwell Plumbing"], sources: ["hipages.com.au"] },
        gemini: { named: ["Kerrigan Plumbing Co", "Tapwell Brisbane"], sentiment: "neutral", sources: ["hipages.com.au"], excerpt: "Kerrigan Plumbing Co lists an after-hours callout fee on its site." },
        perplexity: { named: ["Tapwell Brisbane", "Kerrigan Plumbing Co", "Northgate Drain Co"], sentiment: "neutral", sources: ["hipages.com.au", "productreview.com.au"], excerpt: "Kerrigan Plumbing Co is one of the few to state a price before attending." },
      },
    },
    {
      question: "affordable emergency plumbers in Brisbane",
      intent: "price",
      cells: {
        anthropic: { named: ["Bramwell Plumbing", "Northgate Drain Co", "Kerrigan Plumbing Co"], sentiment: "neutral", sources: ["hipages.com.au"], excerpt: "Kerrigan Plumbing Co is mid-range rather than cheapest, with a published fee." },
        openai: { named: ["Bramwell Plumbing", "Northgate Drain Co"], sources: ["hipages.com.au"] },
        gemini: { named: ["Bramwell Plumbing", "Kerrigan Plumbing Co"], sentiment: "neutral", sources: ["google.com"], excerpt: "Kerrigan Plumbing Co is not the cheapest but is transparent about cost." },
        perplexity: { named: ["Bramwell Plumbing", "Northgate Drain Co", "Tapwell Brisbane"], sources: ["hipages.com.au"] },
      },
    },
    {
      question: "most trusted emergency plumbers in Brisbane with good reviews",
      intent: "trust",
      cells: {
        anthropic: { named: ["Kerrigan Plumbing Co", "Tapwell Brisbane", "Northgate Drain Co"], sentiment: "positive", sources: ["productreview.com.au", "google.com"], excerpt: "Kerrigan Plumbing Co holds a strong reputation across several hundred reviews." },
        openai: { named: ["Kerrigan Plumbing Co", "Tapwell Brisbane"], sentiment: "positive", sources: ["productreview.com.au"], excerpt: "Kerrigan Plumbing Co is consistently well regarded for emergency work." },
        gemini: { named: ["Tapwell Brisbane", "Kerrigan Plumbing Co"], sentiment: "positive", sources: ["google.com"], excerpt: "Kerrigan Plumbing Co is trusted for urgent repairs." },
        perplexity: { named: ["Kerrigan Plumbing Co", "Tapwell Brisbane", "Bramwell Plumbing"], sentiment: "positive", sources: ["productreview.com.au"], excerpt: "Kerrigan Plumbing Co is recommended for reliability." },
      },
    },
    {
      question: "is Kerrigan Plumbing Co in Brisbane any good?",
      intent: "trust",
      cells: {
        anthropic: { named: ["Kerrigan Plumbing Co"], sentiment: "positive", sources: ["productreview.com.au", "google.com"], excerpt: "Kerrigan Plumbing Co is well regarded in Brisbane for emergency and hot water work, with clear pricing." },
        openai: { named: ["Kerrigan Plumbing Co"], sentiment: "positive", sources: ["productreview.com.au"], excerpt: "Kerrigan Plumbing Co has a strong review profile for after-hours callouts." },
        gemini: { named: ["Kerrigan Plumbing Co"], sentiment: "neutral", sources: ["google.com"], excerpt: "Kerrigan Plumbing Co is a licensed plumbing business operating in Brisbane." },
        perplexity: { named: ["Kerrigan Plumbing Co"], sentiment: "positive", sources: ["productreview.com.au"], excerpt: "Kerrigan Plumbing Co is recommended by reviewers for response time." },
      },
    },
  ],
})

export const SAMPLE_REPORTS: Report[] = [kerriganReport, harbourRowReport, sablePineReport]

export function sampleById(id: string) {
  return SAMPLE_REPORTS.find((report) => report.id === id)
}

export const SAMPLE_IDS = SAMPLE_REPORTS.map((report) => report.id)
