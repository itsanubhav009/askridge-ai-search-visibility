import { connection } from "next/server"
import { NextResponse } from "next/server"
import { providerStatus } from "@/lib/server/providers"


/** What this deployment can actually do. The UI says only what this returns. */
export async function GET() {
  await connection()
  const models = providerStatus()
  return NextResponse.json(
    { models, live: models.some((m) => m.enabled) },
    { headers: { "cache-control": "no-store" } },
  )
}
