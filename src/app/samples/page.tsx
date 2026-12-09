import type { Metadata } from "next"
import Link from "next/link"
import { ArrowRight } from "lucide-react"
import { ScoreDial } from "@/components/report/score-dial"
import { Badge } from "@/components/ui/badge"
import { Card, CardBody } from "@/components/ui/card"
import { SAMPLE_REPORTS } from "@/lib/samples"
import { scoreBand } from "@/lib/score"
import { MODEL_LABELS } from "@/lib/types"
import { formatDate } from "@/lib/utils"

export const metadata: Metadata = {
  title: "Sample reports",
  description:
    "Three complete Askridge reports for fictional businesses — a strong one, a patchy one and a thin one — so you can read the whole output before running a check.",
  alternates: { canonical: "/samples" },
}

export default function SamplesPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 sm:py-16">
      <Badge tone="yellow">Sample reports</Badge>
      <h1 className="mt-4 text-4xl font-bold sm:text-5xl">Three businesses, three very different answers.</h1>
      <p className="mt-4 max-w-2xl text-lg text-ink-soft">
        Every business below is fictional and the model answers are illustrative. Everything else — the question set, the weights, the score, the
        fix list — is produced by the same code a live run uses.
      </p>

      <ul className="mt-10 flex flex-col gap-5">
        {SAMPLE_REPORTS.map((report) => {
          const band = scoreBand(report.score.total)
          return (
            <li key={report.id}>
              <Link href={`/report/${report.id}`} className="group block">
                <Card className="transition-transform group-hover:-translate-y-1">
                  <CardBody className="grid gap-5 md:grid-cols-[1.3fr_1fr] md:items-center">
                    <div className="min-w-0">
                      <h2 className="text-2xl font-bold">{report.business.name}</h2>
                      <p className="mt-1 font-mono text-sm text-ink-soft">
                        {report.business.category} · {report.business.city} · {formatDate(report.createdAt)}
                      </p>
                      <p className="mt-3 text-ink-soft">{band.note}</p>
                      <p className="mt-3 font-mono text-xs tracking-[0.1em] uppercase">
                        {report.models.map((m) => MODEL_LABELS[m]).join(" · ")}
                      </p>
                      <p className="mt-4 flex items-center gap-2 font-mono text-sm font-bold underline-offset-4 group-hover:underline">
                        Read the report <ArrowRight size={16} aria-hidden="true" />
                      </p>
                    </div>
                    <ScoreDial total={report.score.total} />
                  </CardBody>
                </Card>
              </Link>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
