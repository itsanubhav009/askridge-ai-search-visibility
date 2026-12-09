"use client"

import { useEffect, useState, useSyncExternalStore } from "react"
import Link from "next/link"
import { ReportView } from "@/components/report/report-view"
import { Button } from "@/components/ui/button"
import { Card, CardBody } from "@/components/ui/card"
import { reportSchema } from "@/lib/schema"
import { decodeReport } from "@/lib/share"
import type { Report } from "@/lib/types"

type Decoded = { status: "pending" } | { status: "ok"; report: Report } | { status: "bad" }

function subscribeToHash(onChange: () => void) {
  window.addEventListener("hashchange", onChange)
  return () => window.removeEventListener("hashchange", onChange)
}

/** The report travels in the fragment, so it never reaches a server — not even this one. */
export function SharedReport() {
  const payload = useSyncExternalStore(
    subscribeToHash,
    () => window.location.hash.replace(/^#/, ""),
    () => null,
  )
  const [decoded, setDecoded] = useState<Decoded>({ status: "pending" })

  useEffect(() => {
    if (!payload) return
    let cancelled = false
    decodeReport(payload)
      .then((value) => {
        if (cancelled) return
        const parsed = reportSchema.safeParse(value)
        setDecoded(parsed.success ? { status: "ok", report: parsed.data as Report } : { status: "bad" })
      })
      .catch(() => {
        if (!cancelled) setDecoded({ status: "bad" })
      })
    return () => {
      cancelled = true
    }
  }, [payload])

  if (decoded.status === "ok") return <ReportView report={decoded.report} />

  const empty = payload === ""
  const working = payload === null || (decoded.status === "pending" && !empty)

  return (
    <div className="mx-auto max-w-2xl px-4 py-20 sm:px-6">
      <Card>
        <CardBody className="flex flex-col items-start gap-4">
          {working ? (
            <>
              <p className="font-mono text-sm tracking-[0.14em] uppercase">Reading the link</p>
              <p className="text-lg">Unpacking the report…</p>
            </>
          ) : (
            <>
              <p className="font-mono text-sm tracking-[0.14em] uppercase">{empty ? "Nothing in the link" : "That link did not open"}</p>
              <h1 className="text-3xl font-bold">{empty ? "This page needs a share link." : "The report in this link could not be read."}</h1>
              <p className="text-ink-soft">
                {empty
                  ? "A shared Askridge report carries its data after the # in the URL. Copying only part of the link leaves nothing to open."
                  : "The link may have been cut short when it was pasted, or it may be from an older version of the report format."}
              </p>
              <div className="flex flex-wrap gap-3">
                <Link href="/check">
                  <Button variant="accent">Run your own check</Button>
                </Link>
                <Link href="/samples">
                  <Button variant="plain">Open a sample report</Button>
                </Link>
              </div>
            </>
          )}
        </CardBody>
      </Card>
    </div>
  )
}
