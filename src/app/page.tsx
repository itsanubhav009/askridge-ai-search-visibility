import Link from "next/link"
import { ArrowRight, FileText, ListChecks, Search, SlidersHorizontal } from "lucide-react"
import { ScoreDial } from "@/components/report/score-dial"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/card"
import { SAMPLE_REPORTS } from "@/lib/samples"
import { WEIGHTS, WEIGHT_LABELS } from "@/lib/score"
import { MODEL_LABELS, MODEL_IDS, type ScoreParts } from "@/lib/types"
import { formatDate } from "@/lib/utils"

const TICKER = [
  "best dentist in Leeds",
  "emergency plumber near me open now",
  "which interior designer in Austin do people recommend?",
  "affordable driving instructor in Cardiff",
  "most trusted accountant in Brisbane",
  "how much does a wedding photographer cost in Manchester?",
  "mobile mechanic in Dublin open on a Sunday",
  "is Harbour Row Dental any good?",
]

const STEPS = [
  {
    icon: Search,
    title: "Ten questions, in your customer's words",
    body: "Askridge writes the questions someone actually types before they spend money in your category and city — discovery, comparison, urgent, price and trust.",
  },
  {
    icon: SlidersHorizontal,
    title: "Every model that has a key gets asked",
    body: "Claude, ChatGPT, Gemini and Perplexity each answer the same question, with no mention of your business in the prompt. Nothing is leading the witness.",
  },
  {
    icon: ListChecks,
    title: "Each answer is read line by line",
    body: "Were you named? Where in the list? In what tone? Which competitors turned up instead, and which pages were cited to get there.",
  },
  {
    icon: FileText,
    title: "A score you can check by hand, and a fix list",
    body: "Five weighted parts, all shown. Then the fixes in order, each one pointing at a failed check or a question that came back empty.",
  },
]

const FEATURES = [
  { title: "Per-model breakdown", body: "Mention rate, best position and failures for each model you asked. A model that refused shows as a failure, not as a miss." },
  { title: "Competitor table", body: "Who turned up instead of you, and how often, across every answer in the report." },
  { title: "Cited sources", body: "The hosts the answers leaned on. That list is usually the whole to-do list." },
  { title: "A real fetch of your site", body: "JSON-LD, title and description, question content and NAP — read from the HTML your site actually serves." },
  { title: "PDF report", body: "The whole thing as a one-file PDF, laid out for sending to a client." },
  { title: "A share link with no account", body: "The report travels in the URL. No sign-up, no database, nothing stored on a server." },
]

export default function HomePage() {
  const featured = SAMPLE_REPORTS[0]
  const weightKeys = Object.keys(WEIGHTS) as (keyof ScoreParts)[]

  return (
    <>
      {/* hero */}
      <section className="border-b-2 border-ink">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-[1.15fr_1fr] lg:items-center">
          <div className="flex flex-col items-start gap-6">
            <Badge tone="yellow">AI search visibility</Badge>
            <h1 className="text-[2.6rem] leading-[1.03] font-bold tracking-tight sm:text-6xl">
              People stopped searching.
              <br />
              They started <span className="bg-yellow px-2 shadow-brut-xs">asking</span>.
            </h1>
            <p className="max-w-xl text-lg text-ink-soft sm:text-xl">
              When someone asks an assistant for the best {"{"}your category{"}"} in {"{"}your city{"}"}, one list of names comes back. Askridge
              shows you whether yours is on it — across four models — and what to fix first if it is not.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <Link href="/check">
                <Button size="lg" variant="accent">
                  Run a check <ArrowRight size={18} aria-hidden="true" />
                </Button>
              </Link>
              <Link href={`/report/${featured.id}`}>
                <Button size="lg" variant="plain">
                  Open a sample report
                </Button>
              </Link>
            </div>
            <p className="font-mono text-sm text-ink-soft">No account. Demo mode works with no keys connected.</p>
          </div>

          <Card className="shadow-brut-lg">
            <CardHeader className="bg-ink text-paper">
              <CardTitle as="p" className="text-paper">
                Sample · {featured.business.city}
              </CardTitle>
              <span className="font-mono text-[0.68rem] tracking-[0.1em] uppercase">{formatDate(featured.createdAt)}</span>
            </CardHeader>
            <CardBody className="flex flex-col gap-5">
              <div>
                <p className="font-display text-2xl font-bold">{featured.business.name}</p>
                <p className="font-mono text-sm text-ink-soft">
                  {featured.business.category} · {featured.business.city}
                </p>
              </div>
              <ScoreDial total={featured.score.total} />
              <dl className="grid grid-cols-2 gap-x-4 gap-y-3 border-t-2 border-ink pt-4 font-mono text-sm">
                {weightKeys.slice(0, 4).map((key) => (
                  <div key={key} className="flex items-baseline justify-between gap-2">
                    <dt className="text-ink-soft">{WEIGHT_LABELS[key]}</dt>
                    <dd className="font-bold tabular-nums">
                      {featured.score.points[key]}
                      <span className="text-ink-soft">/{WEIGHTS[key]}</span>
                    </dd>
                  </div>
                ))}
              </dl>
              <p className="border-t-2 border-ink pt-3 text-sm text-ink-soft">
                Sample report. {featured.business.name} is a fictional business and the answers are illustrative.
              </p>
            </CardBody>
          </Card>
        </div>
      </section>

      {/* ticker */}
      <section className="overflow-hidden border-b-2 border-ink bg-yellow py-3" aria-label="Example questions">
        <div className="brut-marquee flex w-max">
          <div className="flex w-max shrink-0 gap-8 pr-8 font-mono text-sm font-medium whitespace-nowrap">
            {[...TICKER, ...TICKER].map((question, i) => (
              <span key={i} className="flex items-center gap-8">
                <span>{question}</span>
                <span aria-hidden="true">◆</span>
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* steps */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
        <div className="max-w-2xl">
          <Badge>How it works</Badge>
          <h2 className="mt-4 text-3xl font-bold sm:text-4xl">Four steps, and every one of them is shown to you.</h2>
        </div>
        <ol className="mt-10 grid gap-5 sm:grid-cols-2">
          {STEPS.map((step, i) => (
            <li key={step.title}>
              <Card className="h-full">
                <CardBody className="flex h-full flex-col gap-3">
                  <div className="flex items-center gap-3">
                    <span className="flex size-10 shrink-0 items-center justify-center border-2 border-ink bg-blue text-white">
                      <step.icon size={20} aria-hidden="true" />
                    </span>
                    <span className="font-mono text-sm font-bold tracking-[0.14em]">0{i + 1}</span>
                  </div>
                  <h3 className="text-xl font-bold">{step.title}</h3>
                  <p className="text-ink-soft">{step.body}</p>
                </CardBody>
              </Card>
            </li>
          ))}
        </ol>
      </section>

      {/* models */}
      <section className="border-y-2 border-ink bg-paper-sunk">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-12 sm:px-6 md:flex-row md:items-center md:justify-between">
          <div className="max-w-md">
            <h2 className="text-2xl font-bold sm:text-3xl">Four models, four separate switches.</h2>
            <p className="mt-2 text-ink-soft">
              Each adapter turns on with its own API key. Askridge asks only the models that have one, and the report says which those were.
            </p>
          </div>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 md:gap-4">
            {MODEL_IDS.map((id) => (
              <li key={id} className="border-2 border-ink bg-paper px-4 py-5 text-center shadow-brut-xs">
                <p className="font-display text-lg font-bold">{MODEL_LABELS[id]}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* features */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
        <div className="max-w-2xl">
          <Badge tone="blue">In the report</Badge>
          <h2 className="mt-4 text-3xl font-bold sm:text-4xl">Enough detail to argue with.</h2>
          <p className="mt-3 text-lg text-ink-soft">
            A number on its own is a horoscope. Every part of the score links back to the answer it came from.
          </p>
        </div>
        <ul className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feature) => (
            <li key={feature.title}>
              <Card className="h-full">
                <CardBody className="flex h-full flex-col gap-2">
                  <h3 className="text-lg font-bold">{feature.title}</h3>
                  <p className="text-ink-soft">{feature.body}</p>
                </CardBody>
              </Card>
            </li>
          ))}
        </ul>
      </section>

      {/* samples */}
      <section className="border-y-2 border-ink bg-ink text-paper">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-xl">
              <h2 className="text-3xl font-bold sm:text-4xl">Three reports to read before you run one.</h2>
              <p className="mt-3 text-paper/80">
                Three fictional businesses, three very different results. The questions, the weights and the fix lists come out of the same code
                a live run uses.
              </p>
            </div>
            <Link href="/samples">
              <Button variant="primary">See all three</Button>
            </Link>
          </div>
          <ul className="mt-10 grid gap-5 md:grid-cols-3">
            {SAMPLE_REPORTS.map((report) => (
              <li key={report.id}>
                <Link href={`/report/${report.id}`} className="group block h-full">
                  <Card className="h-full transition-transform group-hover:-translate-y-1">
                    <CardBody className="flex h-full flex-col gap-4">
                      <div>
                        <p className="font-display text-xl font-bold">{report.business.name}</p>
                        <p className="font-mono text-sm text-ink-soft">
                          {report.business.category} · {report.business.city}
                        </p>
                      </div>
                      <ScoreDial total={report.score.total} size="sm" />
                      <p className="mt-auto flex items-center gap-2 font-mono text-sm font-bold underline-offset-4 group-hover:underline">
                        Read the report <ArrowRight size={16} aria-hidden="true" />
                      </p>
                    </CardBody>
                  </Card>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* honesty */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
        <Card className="border-4 shadow-brut-lg">
          <CardHeader>
            <CardTitle>What this is not</CardTitle>
          </CardHeader>
          <CardBody className="grid gap-6 md:grid-cols-2">
            <div className="space-y-3">
              <p className="text-lg">
                <strong>A report is a snapshot.</strong> Ask the same question twice and the answer can change — different wording, different
                day, different model version. Askridge timestamps every report and names the models it used, so you can tell what you are
                comparing.
              </p>
              <p className="text-ink-soft">
                Re-run it in a month and compare the two. A single number on a single day is not a trend.
              </p>
            </div>
            <ul className="space-y-3 font-mono text-sm">
              <li className="border-2 border-ink bg-paper-sunk px-3 py-2">No ranking guarantees. Nobody can sell you one.</li>
              <li className="border-2 border-ink bg-paper-sunk px-3 py-2">No scraped review data and no invented numbers.</li>
              <li className="border-2 border-ink bg-paper-sunk px-3 py-2">No account, and no report stored on a server.</li>
              <li className="border-2 border-ink bg-paper-sunk px-3 py-2">Demo mode is clearly labelled everywhere it appears.</li>
            </ul>
          </CardBody>
        </Card>
      </section>

      {/* cta */}
      <section className="border-t-2 border-ink bg-blue text-white">
        <div className="mx-auto flex max-w-6xl flex-col items-start gap-6 px-4 py-16 sm:px-6 md:flex-row md:items-center md:justify-between">
          <h2 className="max-w-xl text-3xl font-bold sm:text-4xl">Find out what the answer says about you.</h2>
          <Link href="/check">
            <Button size="lg" variant="primary">
              Run a check <ArrowRight size={18} aria-hidden="true" />
            </Button>
          </Link>
        </div>
      </section>
    </>
  )
}
