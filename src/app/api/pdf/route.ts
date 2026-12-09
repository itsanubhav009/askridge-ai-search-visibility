import { NextResponse } from "next/server"
import { reportSchema } from "@/lib/schema"
import { clientIp, limited } from "@/lib/server/rate-limit"
import { renderReportPdf } from "@/lib/server/pdf"
import type { Report } from "@/lib/types"

export const maxDuration = 60

/** The report comes from the browser, so it is validated before anything is rendered. */
export async function POST(request: Request) {
  if (limited(`pdf:${clientIp(request)}`, 30, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many PDFs from this address in an hour." }, { status: 429 })
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Send a JSON body." }, { status: 400 })
  }

  const parsed = reportSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: "That report could not be read." }, { status: 400 })
  }

  const buffer = await renderReportPdf(parsed.data as Report)
  const slug = parsed.data.business.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "report"
  return new Response(new Uint8Array(buffer), {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `attachment; filename="askridge-${slug}.pdf"`,
      "cache-control": "no-store",
    },
  })
}
