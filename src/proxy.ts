import { NextResponse, type NextRequest } from "next/server"
import { SAMPLE_IDS } from "@/lib/samples"

const known = new Set(SAMPLE_IDS)

/** An unknown report id gets a real 404 status rather than a streamed 200 shell. */
export function proxy(req: NextRequest) {
  const match = /^\/report\/([^/]+)\/?$/.exec(req.nextUrl.pathname)
  if (match && !known.has(decodeURIComponent(match[1]))) {
    return NextResponse.rewrite(new URL("/__not-found", req.url))
  }
  return NextResponse.next()
}

export const config = { matcher: ["/report/:path*"] }
