import type { Metadata } from "next"
import Link from "next/link"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/card"
import { templateQuestions } from "@/lib/questions"
import { WEIGHTS, WEIGHT_LABELS, WEIGHT_NOTES } from "@/lib/score"
import { INTENT_LABELS, MODEL_ENV, MODEL_IDS, MODEL_LABELS, type ScoreParts } from "@/lib/types"

export const metadata: Metadata = {
  title: "How the score works",
  description:
    "The question set, the five weighted parts of the Askridge visibility score, the four on-page checks, and the limits of what a snapshot of AI answers can tell you.",
  alternates: { canonical: "/how-it-works" },
}

const EXAMPLE = templateQuestions({ name: "Harbour Row Dental", city: "Leeds", category: "dentist", website: "https://harbourrowdental.example" })

const CHECKS = [
  { title: "LocalBusiness schema", body: "Every JSON-LD block on the page is parsed and its @type values collected, including inside @graph. A pass needs a type that describes a local business." },
  { title: "Title and description", body: "The title tag has to exist, and a pass needs it to name both the category and the city, with a meta description between 50 and 170 characters." },
  { title: "Questions answered on the page", body: "FAQPage or QAPage schema, or at least three H2–H4 headings that end in a question mark." },
  { title: "Name, address, phone", body: "The business name, a phone number and a postcode or city, all present as selectable text rather than inside an image." },
]

export default function HowItWorksPage() {
  const weightKeys = Object.keys(WEIGHTS) as (keyof ScoreParts)[]

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-10 px-4 py-12 sm:px-6 sm:py-16">
      <header>
        <Badge tone="blue">Method</Badge>
        <h1 className="mt-4 text-4xl font-bold sm:text-5xl">No black box.</h1>
        <p className="mt-4 max-w-2xl text-lg text-ink-soft">
          A visibility score is only worth something if you can check it. Here is every question asked, every weight applied and every limit the
          number has.
        </p>
      </header>

      <Card>
        <CardHeader>
          <CardTitle>1 · The questions</CardTitle>
        </CardHeader>
        <CardBody className="flex flex-col gap-4">
          <p>
            Ten questions, two for each of five intents. Where an Anthropic key is connected, Claude writes the set for your category and city
            and the same five intents are covered; where it is not, the standard set below is used. Your business name appears in two of them —
            that is how a customer checks a name they have already been given.
          </p>
          <ol className="flex flex-col gap-2">
            {EXAMPLE.map((row, i) => (
              <li key={row.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 border-2 border-ink px-3 py-2">
                <span className="font-mono text-sm font-bold">{String(i + 1).padStart(2, "0")}</span>
                <span className="min-w-0 flex-1 break-words">{row.question}</span>
                <Badge tone="paper">{INTENT_LABELS[row.intent]}</Badge>
              </li>
            ))}
          </ol>
          <p className="text-sm text-ink-soft">
            Example set for a fictional dentist in Leeds. Nothing in the prompt tells the model which business the report is about, apart from the
            two questions that name it on purpose.
          </p>
        </CardBody>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>2 · The models</CardTitle>
        </CardHeader>
        <CardBody className="flex flex-col gap-4">
          <p>
            Each model sits behind its own adapter and switches on with its own key. A run asks every model that has one, and the report names
            them. Nothing is simulated: a model with no key is not asked and does not appear.
          </p>
          <ul className="flex flex-col gap-2">
            {MODEL_IDS.map((id) => (
              <li key={id} className="flex flex-wrap items-center justify-between gap-2 border-2 border-ink px-3 py-2">
                <span className="font-bold">{MODEL_LABELS[id]}</span>
                <code className="font-mono text-sm">{MODEL_ENV[id]}</code>
              </li>
            ))}
          </ul>
          <p className="text-sm text-ink-soft">
            With no keys set, a run still writes the question set and still fetches your site for the four checks below. The model half of the
            report needs a key.
          </p>
        </CardBody>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>3 · The score</CardTitle>
          <span className="font-mono text-sm text-ink-soft">0 – 100</span>
        </CardHeader>
        <CardBody className="flex flex-col gap-4">
          <p className="border-2 border-ink bg-yellow px-3 py-3 font-mono text-sm break-words">
            score = 40 × mention rate + 25 × position + 15 × model coverage + 10 × sentiment + 10 × site readiness
          </p>
          <ul className="flex flex-col gap-3">
            {weightKeys.map((key) => (
              <li key={key} className="border-2 border-ink px-3 py-2">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="font-bold">{WEIGHT_LABELS[key]}</p>
                  <p className="font-mono text-sm">{WEIGHTS[key]} pts</p>
                </div>
                <p className="mt-1 text-sm text-ink-soft">{WEIGHT_NOTES[key]}</p>
              </li>
            ))}
          </ul>
          <p className="text-sm text-ink-soft">
            Position is scored 1 for first place and falls by a fifth per place, so sixth or lower scores nothing — and so does an answer that
            left you out, which is why position and mention rate do not say the same thing twice. Sentiment counts only the answers that named
            you. A model whose request failed is left out of coverage rather than counted as a miss. Every part is printed in the report with
            the marks it earned, so the total can be checked by hand.
          </p>
        </CardBody>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>4 · The site fetch</CardTitle>
        </CardHeader>
        <CardBody className="flex flex-col gap-4">
          <p>
            Askridge requests your homepage once over HTTPS, follows redirects, reads at most 800 KB and gives up after nine seconds. Addresses
            that resolve inside a private network are refused rather than fetched. Four things are read from the HTML that comes back:
          </p>
          <ul className="flex flex-col gap-3">
            {CHECKS.map((check) => (
              <li key={check.title} className="border-2 border-ink px-3 py-2">
                <p className="font-bold">{check.title}</p>
                <p className="mt-1 text-sm text-ink-soft">{check.body}</p>
              </li>
            ))}
          </ul>
          <p className="text-sm text-ink-soft">
            The fetch reads the HTML your server sends. A site that renders its content in the browser will look thin here — which is roughly what
            a crawler sees too.
          </p>
        </CardBody>
      </Card>

      <Card className="border-4 shadow-brut-lg">
        <CardHeader>
          <CardTitle>5 · What the number cannot tell you</CardTitle>
        </CardHeader>
        <CardBody className="flex flex-col gap-3">
          <p>
            <strong>It is one snapshot.</strong> Ask the same question tomorrow and the answer can differ — different phrasing, a model update, a
            new page in the index. Every report is stamped with its date and the models used for exactly this reason.
          </p>
          <p>
            <strong>It is ten questions, not every question.</strong> A wider set would move the number. The point is to run the same set again
            later and watch the direction.
          </p>
          <p>
            <strong>Answers are read by rule, not by a model.</strong> Mention, position, sentiment and competitors are extracted with pattern
            matching, which is fast and repeatable and will occasionally mis-read an unusual answer. Every excerpt is shown so you can see what it
            read.
          </p>
          <p>
            <strong>No one can promise a position in an AI answer.</strong> Anyone who does is selling something. The fix list is about being
            easier to find and easier to quote.
          </p>
        </CardBody>
      </Card>

      <div className="flex flex-wrap gap-3">
        <Link href="/check">
          <Button size="lg" variant="accent">
            Run a check
          </Button>
        </Link>
        <Link href="/samples">
          <Button size="lg" variant="plain">
            Read a sample report
          </Button>
        </Link>
      </div>
    </div>
  )
}
