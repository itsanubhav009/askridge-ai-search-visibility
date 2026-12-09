import { NextResponse } from "next/server"
import { businessSchema } from "@/lib/schema"
import { enabledProviders } from "@/lib/server/providers"
import { clientIp, limited } from "@/lib/server/rate-limit"
import { runReport, type RunEvent } from "@/lib/server/run"

export const maxDuration = 120

/** Live runs: 3 a day per visitor. Site-only runs are cheap but still fetch, so they get an hourly cap. */
const LIVE_PER_DAY = 3
const SITE_ONLY_PER_HOUR = 12

export async function POST(request: Request) {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Send a JSON body." }, { status: 400 })
  }

  const parsed = businessSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Check the form." }, { status: 400 })
  }

  const ip = clientIp(request)
  const live = enabledProviders().length > 0
  const capped = live
    ? limited(`run:live:${ip}`, LIVE_PER_DAY, 24 * 60 * 60 * 1000)
    : limited(`run:site:${ip}`, SITE_ONLY_PER_HOUR, 60 * 60 * 1000)
  if (capped) {
    return NextResponse.json(
      {
        error: live
          ? `That is ${LIVE_PER_DAY} live runs today from this address. The sample reports stay open.`
          : "That is a lot of site checks in an hour. Try again later.",
      },
      { status: 429 },
    )
  }

  const encoder = new TextEncoder()
  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: RunEvent) => controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`))
      try {
        for await (const event of runReport(parsed.data)) send(event)
      } catch {
        send({ type: "error", message: "The run stopped before it finished." })
      } finally {
        controller.close()
      }
    },
  })

  return new Response(stream, {
    headers: {
      "content-type": "application/x-ndjson; charset=utf-8",
      "cache-control": "no-store, no-transform",
      "x-accel-buffering": "no",
    },
  })
}
