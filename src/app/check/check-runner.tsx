"use client"

import { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { ArrowRight, Check, Loader2 } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/card"
import { Field } from "@/components/ui/field"
import { businessSchema } from "@/lib/schema"
import { encodeReport } from "@/lib/share"
import { saveReport, useSavedReports } from "@/lib/store"
import { INTENT_LABELS, MODEL_ENV, MODEL_IDS, MODEL_LABELS, type Business, type Intent, type ModelId, type Report, type SiteAudit } from "@/lib/types"
import { cn, formatDate } from "@/lib/utils"

type Status = { models: { id: ModelId; enabled: boolean; model: string | null }[]; live: boolean }
type Draft = { id: string; question: string; intent: Intent }
type Phase = "form" | "running" | "site-only"

type RunState = {
  models: { id: string; label: string }[]
  questions: Draft[]
  source: "claude" | "template" | null
  site: SiteAudit | null
  answered: number
  expected: number
  log: string[]
}

const EMPTY_RUN: RunState = { models: [], questions: [], source: null, site: null, answered: 0, expected: 0, log: [] }

const FIELDS = [
  { name: "name", label: "Business name", placeholder: "Harbour Row Dental", hint: "Exactly as it is written on the site." },
  { name: "city", label: "Town or city", placeholder: "Leeds", hint: "The place a customer would say." },
  { name: "category", label: "What it does", placeholder: "dentist", hint: "One noun: dentist, plumber, wedding photographer." },
  { name: "website", label: "Website", placeholder: "https://harbourrowdental.example", hint: "Fetched once, over HTTPS, for the on-page checks." },
] as const

export function CheckRunner() {
  const router = useRouter()
  const [status, setStatus] = useState<Status | null>(null)
  const [phase, setPhase] = useState<Phase>("form")
  const [values, setValues] = useState<Business>({ name: "", city: "", category: "", website: "" })
  const [errors, setErrors] = useState<Partial<Record<keyof Business, string>>>({})
  const [failure, setFailure] = useState<string | null>(null)
  const [run, setRun] = useState<RunState>(EMPTY_RUN)
  const saved = useSavedReports()
  const logRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const controller = new AbortController()
    fetch("/api/status", { signal: controller.signal })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: Status | null) => data && setStatus(data))
      .catch(() => {
        /* the form still works; the strip just stays quiet */
      })
    return () => controller.abort()
  }, [])

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight })
  }, [run.log])

  function setField(key: keyof Business, value: string) {
    setValues((current) => ({ ...current, [key]: value }))
    setErrors((current) => ({ ...current, [key]: undefined }))
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setFailure(null)
    const parsed = businessSchema.safeParse(values)
    if (!parsed.success) {
      const next: Partial<Record<keyof Business, string>> = {}
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof Business
        next[key] = next[key] ?? issue.message
      }
      setErrors(next)
      return
    }

    setPhase("running")
    setRun({ ...EMPTY_RUN, log: ["Starting the run…"] })

    try {
      const response = await fetch("/api/run", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(parsed.data),
      })
      if (!response.ok || !response.body) {
        const data = await response.json().catch(() => null)
        throw new Error(data?.error ?? "The run could not be started.")
      }

      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ""
      let finished = false

      while (!finished) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split("\n")
        buffer = lines.pop() ?? ""

        for (const line of lines) {
          if (!line.trim()) continue
          const event = JSON.parse(line)

          if (event.type === "models") {
            setRun((state) => ({
              ...state,
              models: event.models,
              log: [...state.log, event.models.length > 0 ? `Models connected: ${event.models.map((m: { label: string }) => m.label).join(", ")}` : "No model keys on this deployment — running the site check only."],
            }))
          } else if (event.type === "questions") {
            setRun((state) => ({
              ...state,
              questions: event.questions,
              source: event.source,
              expected: event.questions.length * state.models.length,
              log: [...state.log, `${event.questions.length} questions written (${event.source === "claude" ? "by Claude" : "standard set"}).`],
            }))
          } else if (event.type === "site") {
            setRun((state) => ({ ...state, site: event.site, log: [...state.log, event.site.fetched ? `Site read: ${event.site.note}` : `Site not read: ${event.site.note}`] }))
          } else if (event.type === "answer") {
            setRun((state) => ({
              ...state,
              answered: state.answered + 1,
              log: [...state.log, `${MODEL_LABELS[event.result.modelId as ModelId]} answered — ${event.result.error ? `failed: ${event.result.error}` : event.result.mentioned ? `named you at #${event.result.position}` : "did not name you"}`],
            }))
          } else if (event.type === "site-only") {
            finished = true
            setPhase("site-only")
          } else if (event.type === "done") {
            finished = true
            const report = event.report as Report
            saveReport(report)
            const encoded = await encodeReport(report)
            router.push(`/r#${encoded}`)
          } else if (event.type === "error") {
            throw new Error(event.message)
          }
        }
      }
    } catch (error) {
      setFailure(error instanceof Error ? error.message : "The run failed.")
      setPhase("form")
    }
  }

  async function openSaved(report: Report) {
    const encoded = await encodeReport(report)
    router.push(`/r#${encoded}`)
  }

  const progress = run.expected > 0 ? Math.round((run.answered / run.expected) * 100) : 0

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-8 px-4 py-12 sm:px-6 sm:py-16">
      <header>
        <Badge tone="blue">Run a check</Badge>
        <h1 className="mt-4 text-4xl font-bold sm:text-5xl">Four fields. One run.</h1>
        <p className="mt-4 max-w-2xl text-lg text-ink-soft">
          Askridge writes the questions, asks every connected model, reads your site and scores what comes back. Nothing is stored on a server.
        </p>
      </header>

      {/* what this deployment can do */}
      <Card data-testid="mode-strip">
        <CardHeader>
          <CardTitle>This deployment</CardTitle>
          <Badge tone={status === null ? "paper" : status.live ? "lime" : "yellow"}>{status === null ? "Checking…" : status.live ? "Live mode" : "Demo mode"}</Badge>
        </CardHeader>
        <CardBody className="flex flex-col gap-3">
          {/* The height is reserved so the answer landing does not shift the form below it. */}
          <div className="min-h-[7rem] sm:min-h-[4rem]">
            {status === null ? (
              <p className="font-mono text-sm text-ink-soft">Checking which models are connected…</p>
            ) : status.live ? (
              <p>
                Connected: {status.models.filter((m) => m.enabled).map((m) => `${MODEL_LABELS[m.id]} (${m.model})`).join(", ")}. Live runs are
                capped at three a day per visitor.
              </p>
            ) : (
              <p>
                No model keys are set here, so a run does the half that needs no account: it writes the question set and fetches your site for
                the four on-page checks. The three{" "}
                <Link href="/samples" className="underline underline-offset-4">
                  sample reports
                </Link>{" "}
                show the full output.
              </p>
            )}
          </div>
          <ul className="flex flex-wrap gap-2">
            {MODEL_IDS.map((id) => {
              const entry = status?.models.find((m) => m.id === id)
              return (
                <li
                  key={id}
                  className={cn("border-2 border-ink px-3 py-1.5 font-mono text-xs font-bold tracking-[0.1em] uppercase", entry?.enabled ? "bg-lime" : "bg-paper-sunk text-ink-soft")}
                >
                  {MODEL_LABELS[id]} · {entry?.enabled ? "on" : MODEL_ENV[id]}
                </li>
              )
            })}
          </ul>
        </CardBody>
      </Card>

      {phase === "form" ? (
        <Card data-testid="check-form">
          <CardHeader>
            <CardTitle>The business</CardTitle>
          </CardHeader>
          <CardBody>
            <form onSubmit={submit} noValidate className="flex flex-col gap-5">
              <div className="grid gap-5 sm:grid-cols-2">
                {FIELDS.map((field) => (
                  <Field
                    key={field.name}
                    name={field.name}
                    label={field.label}
                    placeholder={field.placeholder}
                    hint={field.hint}
                    error={errors[field.name]}
                    value={values[field.name]}
                    onChange={(event) => setField(field.name, event.target.value)}
                    autoComplete="off"
                    inputMode={field.name === "website" ? "url" : "text"}
                  />
                ))}
              </div>
              {failure ? (
                <p role="alert" className="border-2 border-ink bg-coral/25 px-3 py-2 font-medium">
                  {failure}
                </p>
              ) : null}
              <div className="flex flex-wrap items-center gap-3">
                <Button type="submit" size="lg" variant="accent" data-testid="run-check">
                  Run the check <ArrowRight size={18} aria-hidden="true" />
                </Button>
                <p className="font-mono text-sm text-ink-soft">Takes about a minute with four models connected.</p>
              </div>
            </form>
          </CardBody>
        </Card>
      ) : null}

      {phase === "running" ? (
        <Card data-testid="running-panel">
          <CardHeader className="bg-ink text-paper">
            <CardTitle className="text-paper">Running</CardTitle>
            <span className="flex items-center gap-2 font-mono text-xs tracking-[0.1em] uppercase">
              <Loader2 size={14} className="animate-spin" aria-hidden="true" /> {values.name}
            </span>
          </CardHeader>
          <CardBody className="flex flex-col gap-5">
            <ol className="flex flex-col gap-2">
              {[
                { label: "Models connected", done: run.models.length > 0 || run.log.length > 1, detail: run.models.length > 0 ? run.models.map((m) => m.label).join(", ") : "none" },
                { label: "Questions written", done: run.questions.length > 0, detail: run.questions.length > 0 ? `${run.questions.length} questions` : "…" },
                { label: "Site read", done: run.site !== null, detail: run.site ? (run.site.fetched ? "fetched" : "not reachable") : "…" },
                {
                  label: "Answers collected",
                  done: run.expected > 0 && run.answered >= run.expected,
                  detail: run.questions.length > 0 && run.models.length === 0 ? "no models connected" : run.expected > 0 ? `${run.answered} of ${run.expected}` : "…",
                },
              ].map((step) => (
                <li key={step.label} className="flex flex-wrap items-center justify-between gap-2 border-2 border-ink px-3 py-2">
                  <span className="flex items-center gap-2 font-medium">
                    <span className={cn("flex size-6 items-center justify-center border-2 border-ink", step.done ? "bg-lime" : "bg-paper-sunk")}>
                      {step.done ? <Check size={14} aria-hidden="true" /> : null}
                    </span>
                    {step.label}
                  </span>
                  <span className="font-mono text-sm text-ink-soft">{step.detail}</span>
                </li>
              ))}
            </ol>

            {run.expected > 0 ? (
              <div>
                <div className="h-5 border-2 border-ink bg-paper-sunk">
                  <div className="h-full bg-blue transition-[width] duration-300" style={{ width: `${progress}%` }} />
                </div>
                <p className="mt-1 font-mono text-sm text-ink-soft" aria-live="polite">
                  {progress}% · {run.answered} of {run.expected} answers
                </p>
              </div>
            ) : null}

            <div ref={logRef} className="relative max-h-56 overflow-y-auto border-2 border-ink bg-ink p-3 font-mono text-xs leading-relaxed text-paper">
              {run.log.map((line, i) => (
                <p key={i}>
                  <span className="text-yellow">›</span> {line}
                </p>
              ))}
              <p className="brut-blink text-yellow">█</p>
            </div>
          </CardBody>
        </Card>
      ) : null}

      {phase === "site-only" && run.site ? (
        <Card data-testid="site-only-result">
          <CardHeader>
            <CardTitle>Site check · {values.name}</CardTitle>
            <Badge tone="yellow">Demo mode</Badge>
          </CardHeader>
          <CardBody className="flex flex-col gap-5">
            <p>
              No model keys are connected here, so no answers were collected — and nothing has been invented to fill the gap. What follows is a
              real fetch of {run.site.url}.
            </p>
            <ul className="flex flex-col gap-2">
              {run.site.checks.length === 0 ? (
                <li className="border-2 border-ink bg-coral/20 px-3 py-2">{run.site.note}</li>
              ) : (
                run.site.checks.map((check) => (
                  <li key={check.id} className="border-2 border-ink">
                    <p className={cn("border-b-2 border-ink px-3 py-1.5 font-mono text-xs font-bold tracking-[0.1em] uppercase", check.status === "pass" ? "bg-lime" : check.status === "warn" ? "bg-yellow" : "bg-coral")}>
                      {check.label} — {check.status}
                    </p>
                    <p className="px-3 py-2 text-sm">{check.detail}</p>
                  </li>
                ))
              )}
            </ul>
            <div>
              <p className="font-mono text-xs font-bold tracking-[0.14em] uppercase">The questions a live run would ask</p>
              <ol className="mt-2 flex flex-col gap-2">
                {run.questions.map((question, i) => (
                  <li key={question.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 border-2 border-ink px-3 py-2">
                    <span className="font-mono text-sm font-bold">{String(i + 1).padStart(2, "0")}</span>
                    <span className="min-w-0 flex-1 break-words">{question.question}</span>
                    <Badge tone="paper">{INTENT_LABELS[question.intent]}</Badge>
                  </li>
                ))}
              </ol>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link href="/samples">
                <Button variant="accent">Read a complete report</Button>
              </Link>
              <Button variant="plain" onClick={() => setPhase("form")}>
                Check another business
              </Button>
            </div>
          </CardBody>
        </Card>
      ) : null}

      {saved && saved.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>Your recent runs</CardTitle>
            <span className="font-mono text-sm text-ink-soft">kept in this browser</span>
          </CardHeader>
          <CardBody>
            <ul className="flex flex-col gap-2">
              {saved.map((report) => (
                <li key={report.id}>
                  <button
                    type="button"
                    onClick={() => openSaved(report)}
                    className="brut-press flex w-full flex-wrap items-center justify-between gap-2 border-2 border-ink bg-paper px-3 py-2 text-left shadow-brut-xs"
                  >
                    <span className="font-medium">{report.business.name}</span>
                    <span className="font-mono text-sm text-ink-soft">
                      {report.score.total}/100 · {formatDate(report.createdAt)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>
      ) : null}
    </div>
  )
}
