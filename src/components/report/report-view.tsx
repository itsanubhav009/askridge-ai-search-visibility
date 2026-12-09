"use client"

import { useState } from "react"
import { Bar, BarChart, Cell, LabelList, ResponsiveContainer, XAxis, YAxis } from "recharts"
import { AlertTriangle, Check, Download, Link2, Minus, X } from "lucide-react"
import { ScoreDial } from "@/components/report/score-dial"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/card"
import { encodeReport } from "@/lib/share"
import { WEIGHTS, WEIGHT_LABELS, WEIGHT_NOTES, perModelMentionRate, scoreBand } from "@/lib/score"
import { snapshotLine } from "@/lib/site"
import { INTENT_LABELS, MODEL_LABELS, type AnswerResult, type CheckStatus, type Report, type ScoreParts } from "@/lib/types"
import { cn, formatDate, formatDateTime } from "@/lib/utils"

const STATUS_TONE: Record<CheckStatus, string> = {
  pass: "bg-lime",
  warn: "bg-yellow",
  fail: "bg-coral",
  unknown: "bg-paper-sunk",
}

const STATUS_WORD: Record<CheckStatus, string> = { pass: "Pass", warn: "Partly", fail: "Missing", unknown: "Not checked" }

function StatusIcon({ status }: { status: CheckStatus }) {
  if (status === "pass") return <Check size={16} aria-hidden="true" />
  if (status === "warn") return <AlertTriangle size={16} aria-hidden="true" />
  if (status === "fail") return <X size={16} aria-hidden="true" />
  return <Minus size={16} aria-hidden="true" />
}

function AnswerChip({ result }: { result: AnswerResult }) {
  const label = result.error ? "error" : result.mentioned ? `#${result.position ?? "?"}` : "not named"
  const tone = result.error ? "bg-paper-sunk" : result.mentioned ? "bg-lime" : "bg-paper-sunk"
  return (
    <span className={cn("inline-flex items-center gap-1.5 border-2 border-ink px-2 py-1 font-mono text-xs font-bold", tone)}>
      <span>{MODEL_LABELS[result.modelId]}</span>
      <span aria-hidden="true">·</span>
      <span>{label}</span>
    </span>
  )
}

export function ReportView({ report }: { report: Report }) {
  const [busy, setBusy] = useState<"pdf" | "share" | null>(null)
  const [note, setNote] = useState<string | null>(null)
  const [open, setOpen] = useState<string | null>(null)

  const band = scoreBand(report.score.total)
  const weightKeys = Object.keys(WEIGHTS) as (keyof ScoreParts)[]
  const perModel = perModelMentionRate(report.questions, report.models)
  const modelNames = report.models.map((m) => MODEL_LABELS[m])
  const chartData = perModel.map((row) => ({ name: MODEL_LABELS[row.modelId], rate: row.rate }))

  async function downloadPdf() {
    setBusy("pdf")
    setNote(null)
    try {
      const response = await fetch("/api/pdf", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(report),
      })
      if (!response.ok) throw new Error("The PDF could not be built.")
      const blob = await response.blob()
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement("a")
      anchor.href = url
      anchor.download = `askridge-${report.business.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.pdf`
      document.body.append(anchor)
      anchor.click()
      anchor.remove()
      URL.revokeObjectURL(url)
      setNote("PDF downloaded.")
    } catch (error) {
      setNote(error instanceof Error ? error.message : "The PDF could not be built.")
    } finally {
      setBusy(null)
    }
  }

  async function copyShareLink() {
    setBusy("share")
    setNote(null)
    try {
      const encoded = await encodeReport(report)
      const url = `${window.location.origin}/r#${encoded}`
      await navigator.clipboard.writeText(url)
      setNote(`Share link copied — ${Math.round(url.length / 1024)} KB of report, carried in the link itself.`)
    } catch {
      setNote("The link could not be copied. Your browser may be blocking clipboard access.")
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-8 px-4 py-10 sm:px-6 sm:py-14">
      {/* masthead */}
      <Card className="shadow-brut-lg" data-testid="report-masthead">
        <CardHeader className="bg-ink text-paper">
          <CardTitle as="p" className="text-paper">
            Visibility report
          </CardTitle>
          <Badge tone={report.mode === "demo" ? "yellow" : "lime"}>{report.mode === "demo" ? "Sample" : "Live run"}</Badge>
        </CardHeader>
        <CardBody className="grid gap-6 md:grid-cols-[1.2fr_1fr] md:items-center">
          <div className="min-w-0">
            <h1 className="text-3xl font-bold break-words sm:text-4xl">{report.business.name}</h1>
            <p className="mt-1 font-mono text-sm text-ink-soft">
              {report.business.category} · {report.business.city}
            </p>
            <p className="mt-1 font-mono text-sm break-all text-ink-soft">{report.business.website}</p>
            <p className="mt-4 max-w-md text-lg">{band.note}</p>
          </div>
          <ScoreDial total={report.score.total} size="lg" />
        </CardBody>
        <div className="border-t-2 border-ink bg-yellow px-4 py-3 sm:px-5">
          <p className="text-sm font-medium">{snapshotLine(formatDate(report.createdAt), modelNames.length > 0 ? modelNames : ["no models connected"])}</p>
          {report.mode === "demo" ? (
            <p className="mt-1 text-sm">
              Sample report: {report.business.name} is a fictional business and the model answers are illustrative, not captured from a live
              model.
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-3 border-t-2 border-ink px-4 py-4 sm:px-5">
          <Button variant="accent" onClick={downloadPdf} disabled={busy !== null} data-testid="download-pdf">
            <Download size={18} aria-hidden="true" /> {busy === "pdf" ? "Building…" : "Download PDF"}
          </Button>
          <Button variant="plain" onClick={copyShareLink} disabled={busy !== null} data-testid="copy-share">
            <Link2 size={18} aria-hidden="true" /> {busy === "share" ? "Copying…" : "Copy share link"}
          </Button>
          <p aria-live="polite" className="font-mono text-sm text-ink-soft">
            {note}
          </p>
        </div>
      </Card>

      {/* score breakdown */}
      <Card>
        <CardHeader>
          <CardTitle>How the score is made up</CardTitle>
          <span className="font-mono text-sm">
            {report.score.total} <span className="text-ink-soft">/ 100</span>
          </span>
        </CardHeader>
        <CardBody className="flex flex-col gap-4">
          <ul className="flex flex-col gap-4">
            {weightKeys.map((key) => {
              const earned = report.score.points[key]
              const pct = Math.round(report.score.parts[key] * 100)
              return (
                <li key={key} className="min-w-0">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                    <p className="font-bold">{WEIGHT_LABELS[key]}</p>
                    <p className="font-mono text-sm tabular-nums">
                      <span className="font-bold">{earned}</span>
                      <span className="text-ink-soft"> / {WEIGHTS[key]} pts · {pct}%</span>
                    </p>
                  </div>
                  <div className="mt-1.5 h-4 border-2 border-ink bg-paper-sunk">
                    <div className="h-full bg-blue" style={{ width: `${pct}%` }} />
                  </div>
                  <p className="mt-1 text-sm text-ink-soft">{WEIGHT_NOTES[key]}</p>
                </li>
              )
            })}
          </ul>
          <p className="border-t-2 border-ink pt-3 font-mono text-sm text-ink-soft">
            score = 40 × mention rate + 25 × position + 15 × model coverage + 10 × sentiment + 10 × site readiness
          </p>
        </CardBody>
      </Card>

      {/* per model */}
      <Card>
        <CardHeader>
          <CardTitle>By model</CardTitle>
          <span className="font-mono text-sm text-ink-soft">{report.questions.length} questions each</span>
        </CardHeader>
        <CardBody className="grid gap-6 md:grid-cols-2 md:items-center">
          {perModel.length === 0 ? (
            <p className="text-ink-soft">No model was connected for this run.</p>
          ) : (
            <>
              {/* The chart repeats the list beside it. aria-hidden alone leaves
                  Recharts' focusable surface in the tab order, so it is inert too. */}
              <div className="h-56 w-full" aria-hidden="true" inert>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 16, right: 8, bottom: 0, left: -24 }}>
                    <XAxis dataKey="name" tick={{ fontFamily: "var(--font-plex-mono)", fontSize: 11, fill: "#0A0A0A" }} axisLine={{ stroke: "#0A0A0A", strokeWidth: 2 }} tickLine={false} interval={0} />
                    <YAxis domain={[0, 100]} tick={{ fontFamily: "var(--font-plex-mono)", fontSize: 11, fill: "#46433C" }} axisLine={false} tickLine={false} width={44} />
                    <Bar dataKey="rate" stroke="#0A0A0A" strokeWidth={2} isAnimationActive={false}>
                      <LabelList dataKey="rate" position="top" formatter={(value: unknown) => `${value}%`} style={{ fontFamily: "var(--font-plex-mono)", fontSize: 11, fontWeight: 700, fill: "#0A0A0A" }} />
                      {chartData.map((entry) => (
                        <Cell key={entry.name} fill={entry.rate >= 50 ? "#B9F227" : entry.rate > 0 ? "#FFE14D" : "#F7F3E6"} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <ul className="flex flex-col gap-3">
                {perModel.map((row) => (
                  <li key={row.modelId} className="flex flex-wrap items-baseline justify-between gap-2 border-2 border-ink px-3 py-2">
                    <p className="font-bold">{MODEL_LABELS[row.modelId]}</p>
                    <p className="font-mono text-sm tabular-nums">
                      named you in {row.mentioned}/{row.asked} · best #{row.bestPosition ?? "—"}
                      {row.failures > 0 ? ` · ${row.failures} failed` : ""}
                    </p>
                  </li>
                ))}
              </ul>
            </>
          )}
        </CardBody>
      </Card>

      {/* site checks */}
      <Card>
        <CardHeader>
          <CardTitle>On the site</CardTitle>
          <span className="font-mono text-sm break-all text-ink-soft">{report.site.url}</span>
        </CardHeader>
        <CardBody className="flex flex-col gap-3">
          {report.site.checks.length === 0 ? (
            <p className="border-2 border-ink bg-coral/20 px-3 py-2">{report.site.note}</p>
          ) : (
            <>
              <ul className="flex flex-col gap-3">
                {report.site.checks.map((check) => (
                  <li key={check.id} className="flex flex-col gap-2 border-2 border-ink sm:flex-row sm:items-stretch">
                    <p className={cn("flex min-w-0 items-center gap-2 px-3 py-2 font-mono text-xs font-bold tracking-[0.1em] uppercase sm:w-56 sm:shrink-0 sm:border-r-2 sm:border-ink", STATUS_TONE[check.status])}>
                      <StatusIcon status={check.status} />
                      <span className="min-w-0 break-words">
                        {check.label} — {STATUS_WORD[check.status]}
                      </span>
                    </p>
                    <p className="min-w-0 px-3 pb-2 text-sm break-words sm:py-2">{check.detail}</p>
                  </li>
                ))}
              </ul>
              <p className="font-mono text-sm text-ink-soft">{report.site.note}</p>
            </>
          )}
        </CardBody>
      </Card>

      {/* fixes */}
      <Card data-testid="fix-list">
        <CardHeader>
          <CardTitle>Fix list, in order</CardTitle>
          <span className="font-mono text-sm text-ink-soft">{report.fixes.length} items</span>
        </CardHeader>
        <CardBody className="flex flex-col gap-4">
          {report.fixes.length === 0 ? (
            <p className="text-ink-soft">Nothing in this report points at a fix. That is rare — re-run it in a month.</p>
          ) : (
            <ol className="flex flex-col gap-4">
              {report.fixes.map((fix, i) => (
                <li key={fix.id} className="border-2 border-ink">
                  <div className="flex flex-wrap items-center gap-2 border-b-2 border-ink bg-paper-sunk px-3 py-2">
                    <span className="font-mono text-sm font-bold">{String(i + 1).padStart(2, "0")}</span>
                    <Badge tone={fix.impact === "high" ? "yellow" : "paper"}>{fix.impact} impact</Badge>
                    <Badge tone="paper">{fix.effort}</Badge>
                    {fix.points > 0 ? <Badge tone="blue">up to {fix.points} pts</Badge> : null}
                  </div>
                  <div className="flex flex-col gap-2 px-3 py-3">
                    <h3 className="text-lg font-bold">{fix.title}</h3>
                    <p className="text-ink-soft">{fix.why}</p>
                    <p>
                      <span className="font-mono text-xs font-bold tracking-[0.14em] uppercase">What to do · </span>
                      {fix.how}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          )}
          <p className="border-t-2 border-ink pt-3 text-sm text-ink-soft">
            Points are the headroom left in that part of the score, not a promise. Re-run the report once the work lands and compare the two.
          </p>
        </CardBody>
      </Card>

      {/* questions */}
      <Card data-testid="question-table">
        <CardHeader>
          <CardTitle>Every question asked</CardTitle>
          <span className="font-mono text-sm text-ink-soft">{report.questionSource === "claude" ? "written by Claude" : "standard question set"}</span>
        </CardHeader>
        <CardBody className="flex flex-col gap-3">
          <ul className="flex flex-col gap-3">
            {report.questions.map((row) => {
              const hit = row.results.some((r) => r.mentioned)
              const isOpen = open === row.id
              return (
                <li key={row.id} className="border-2 border-ink">
                  <div className={cn("flex flex-wrap items-start gap-x-3 gap-y-2 border-b-2 border-ink px-3 py-2", hit ? "bg-lime/40" : "bg-paper-sunk")}>
                    <p className="min-w-0 flex-1 font-medium break-words">{row.question}</p>
                    <Badge tone="paper">{INTENT_LABELS[row.intent]}</Badge>
                  </div>
                  <div className="flex flex-col gap-3 px-3 py-3">
                    <div className="flex flex-wrap gap-2">
                      {row.results.length === 0 ? <span className="font-mono text-sm text-ink-soft">No model was asked.</span> : null}
                      {row.results.map((result) => (
                        <AnswerChip key={result.modelId} result={result} />
                      ))}
                    </div>
                    {row.results.some((r) => r.excerpt || r.sources.length > 0 || r.error) ? (
                      <>
                        <button
                          type="button"
                          data-testid={`detail-toggle-${row.id}`}
                          onClick={() => setOpen(isOpen ? null : row.id)}
                          aria-expanded={isOpen}
                          aria-controls={`detail-${row.id}`}
                          className="brut-press self-start border-2 border-ink bg-paper px-3 py-1.5 font-mono text-xs font-bold tracking-[0.1em] uppercase shadow-brut-xs"
                        >
                          {isOpen ? "Hide detail" : "Show detail"}
                        </button>
                        <div id={`detail-${row.id}`} hidden={!isOpen} className="flex flex-col gap-3">
                          {row.results.map((result) => (
                            <div key={result.modelId} className="border-l-4 border-ink pl-3">
                              <p className="font-mono text-xs font-bold tracking-[0.1em] uppercase">{MODEL_LABELS[result.modelId]}</p>
                              {result.error ? (
                                <p className="text-sm text-ink-soft">Request failed: {result.error}</p>
                              ) : (
                                <>
                                  {result.excerpt ? <p className="text-sm">“{result.excerpt}”</p> : <p className="text-sm text-ink-soft">No excerpt captured.</p>}
                                  <p className="mt-1 font-mono text-xs text-ink-soft">
                                    {result.namedCount} business{result.namedCount === 1 ? "" : "es"} named
                                    {result.competitors.length > 0 ? ` · others: ${result.competitors.slice(0, 4).join(", ")}` : ""}
                                    {result.sources.length > 0 ? ` · sources: ${result.sources.join(", ")}` : " · no sources cited"}
                                  </p>
                                </>
                              )}
                            </div>
                          ))}
                        </div>
                      </>
                    ) : null}
                  </div>
                </li>
              )
            })}
          </ul>
        </CardBody>
      </Card>

      {/* competitors */}
      {report.competitors.length > 0 ? (
        <Card data-testid="competitors">
          <CardHeader>
            <CardTitle>Who turned up instead</CardTitle>
            <span className="font-mono text-sm text-ink-soft">across {report.questions.length} questions</span>
          </CardHeader>
          <CardBody>
            <ul className="flex flex-col gap-2">
              {report.competitors.slice(0, 10).map((competitor) => (
                <li key={competitor.name} className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
                  <p className="min-w-0 flex-1 break-words">{competitor.name}</p>
                  <div className="h-4 w-24 shrink-0 border-2 border-ink bg-paper-sunk sm:w-40">
                    <div className="h-full bg-violet" style={{ width: `${Math.max(4, competitor.share)}%` }} />
                  </div>
                  <p className="w-24 shrink-0 text-right font-mono text-sm tabular-nums">
                    {competitor.mentions} · {competitor.share}%
                  </p>
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>
      ) : null}

      <p className="font-mono text-sm text-ink-soft">Report {report.id} · generated {formatDateTime(report.createdAt)}</p>
    </div>
  )
}
