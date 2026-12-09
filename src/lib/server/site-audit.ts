import "server-only"
import { lookup } from "node:dns/promises"
import { isIP } from "node:net"
import type { Business, CheckStatus, SiteAudit, SiteCheck } from "@/lib/types"

const TIMEOUT_MS = 9_000
const MAX_BYTES = 800_000

/** A generic client name. Nothing about the operator goes out in the header. */
const UA = "AskridgeBot/1.0 (+https://github.com/itsanubhav009/askridge-ai-search-visibility)"

const BUSINESS_TYPES = [
  "localbusiness", "dentist", "medicalbusiness", "medicalclinic", "homeandconstructionbusiness",
  "professionalservice", "legalservice", "attorney", "healthandbeautybusiness", "beautysalon",
  "hairsalon", "store", "restaurant", "lodgingbusiness", "automotivebusiness", "plumber",
  "electrician", "generalcontractor", "realestateagent", "insuranceagency", "accountingservice",
  "veterinarycare", "childcare", "school", "educationalorganization", "financialservice",
  "travelagency", "photographstudio", "entertainmentbusiness", "sportsactivitylocation",
]

function isPrivateAddress(address: string): boolean {
  if (isIP(address) === 6) {
    const v6 = address.toLowerCase()
    if (v6 === "::1" || v6 === "::" || v6.startsWith("fc") || v6.startsWith("fd") || v6.startsWith("fe80")) return true
    const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(v6)
    return mapped ? isPrivateAddress(mapped[1]) : false
  }
  const [a, b] = address.split(".").map(Number)
  if (a === 10 || a === 127 || a === 0) return true
  if (a === 169 && b === 254) return true
  if (a === 172 && b >= 16 && b <= 31) return true
  if (a === 192 && b === 168) return true
  if (a === 100 && b >= 64 && b <= 127) return true
  return a >= 224
}

/** Only public http(s) hosts get fetched. Everything else is refused by name. */
export async function assertFetchable(raw: string) {
  let url: URL
  try {
    url = new URL(raw.startsWith("http") ? raw : `https://${raw}`)
  } catch {
    throw new Error("That does not look like a web address.")
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error("Only http and https addresses can be checked.")
  const host = url.hostname.toLowerCase()
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".internal") || host.endsWith(".local")) {
    throw new Error("That address is not reachable from the public internet.")
  }
  const addresses = isIP(host) ? [{ address: host }] : await lookup(host, { all: true, verbatim: true })
  if (addresses.length === 0) throw new Error("That domain does not resolve.")
  if (addresses.some((entry) => isPrivateAddress(entry.address))) {
    throw new Error("That address points inside a private network, so it was not fetched.")
  }
  return url
}

function decodeEntities(value: string) {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCharCode(Number(code)))
    .replace(/&nbsp;/g, " ")
    .trim()
}

function collectTypes(node: unknown, into: Set<string>) {
  if (!node || typeof node !== "object") return
  if (Array.isArray(node)) {
    for (const item of node) collectTypes(item, into)
    return
  }
  const record = node as Record<string, unknown>
  const type = record["@type"]
  if (typeof type === "string") into.add(type.toLowerCase())
  if (Array.isArray(type)) for (const t of type) if (typeof t === "string") into.add(t.toLowerCase())
  for (const value of Object.values(record)) if (value && typeof value === "object") collectTypes(value, into)
}

async function readCapped(response: Response) {
  const reader = response.body?.getReader()
  if (!reader) return ""
  const chunks: Uint8Array[] = []
  let size = 0
  while (size < MAX_BYTES) {
    const { done, value } = await reader.read()
    if (done) break
    chunks.push(value)
    size += value.byteLength
  }
  await reader.cancel().catch(() => {})
  const merged = new Uint8Array(size)
  let offset = 0
  for (const chunk of chunks) {
    const room = Math.min(chunk.byteLength, size - offset)
    merged.set(chunk.subarray(0, room), offset)
    offset += room
  }
  return new TextDecoder("utf-8", { fatal: false }).decode(merged)
}

export function checksFor(html: string, business: Business): SiteCheck[] {
  const head = html.slice(0, 200_000)
  const text = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
  const lowerText = decodeEntities(text).toLowerCase()

  /* JSON-LD */
  const types = new Set<string>()
  let blocks = 0
  for (const match of head.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    blocks += 1
    try {
      collectTypes(JSON.parse(match[1].trim()), types)
    } catch {
      /* a block that does not parse is itself a finding, counted as "not a business type" below */
    }
  }
  const businessType = [...types].find((t) => BUSINESS_TYPES.includes(t))
  const jsonld: SiteCheck = businessType
    ? { id: "jsonld", label: "LocalBusiness schema", status: "pass", detail: `Found JSON-LD of type ${businessType}.` }
    : blocks > 0
      ? { id: "jsonld", label: "LocalBusiness schema", status: "warn", detail: `${blocks} JSON-LD block${blocks === 1 ? "" : "s"} found, but none describe a local business${types.size > 0 ? ` (types seen: ${[...types].slice(0, 4).join(", ")})` : ""}.` }
      : { id: "jsonld", label: "LocalBusiness schema", status: "fail", detail: "No JSON-LD structured data on the page." }

  /* title + description */
  const titleMatch = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(head)
  const title = titleMatch ? decodeEntities(titleMatch[1]) : ""
  const descMatch = /<meta[^>]+name=["']description["'][^>]*>/i.exec(head)
  const descContent = descMatch ? /content=["']([^"']*)["']/i.exec(descMatch[0]) : null
  const description = descContent ? decodeEntities(descContent[1]) : ""
  const categoryWord = business.category.split(/\s+/).pop()?.toLowerCase() ?? ""
  const titleLower = title.toLowerCase()
  const hasCity = titleLower.includes(business.city.toLowerCase())
  const hasCategory = categoryWord.length > 2 && titleLower.includes(categoryWord.replace(/s$/, ""))
  const descOk = description.length >= 50 && description.length <= 170
  const metaStatus: CheckStatus = !title ? "fail" : hasCity && hasCategory && descOk ? "pass" : "warn"
  const metaDetail = !title
    ? "The page has no title tag."
    : `Title: "${title.slice(0, 80)}". ${hasCity ? "" : `It does not mention ${business.city}. `}${hasCategory ? "" : `It does not mention ${business.category}. `}${description ? (descOk ? "" : `The meta description is ${description.length} characters.`) : "There is no meta description."}`.trim()
  const meta: SiteCheck = { id: "meta", label: "Title and description", status: metaStatus, detail: metaDetail || "Title and description look right." }

  /* FAQ content */
  const questionHeadings = [...head.matchAll(/<h[2-4][^>]*>([\s\S]*?)<\/h[2-4]>/gi)]
    .map((m) => decodeEntities(m[1].replace(/<[^>]+>/g, " ")))
    .filter((heading) => heading.includes("?")).length
  const faqSchema = types.has("faqpage") || types.has("qapage")
  const faqStatus: CheckStatus = faqSchema || questionHeadings >= 3 ? "pass" : questionHeadings >= 1 || lowerText.includes("frequently asked") ? "warn" : "fail"
  const faq: SiteCheck = {
    id: "faq",
    label: "Questions answered on the page",
    status: faqStatus,
    detail: faqSchema
      ? `FAQPage schema present, with ${questionHeadings} question heading${questionHeadings === 1 ? "" : "s"}.`
      : questionHeadings > 0
        ? `${questionHeadings} question heading${questionHeadings === 1 ? "" : "s"} found, and no FAQPage schema.`
        : "No question-and-answer content found on the page.",
  }

  /* NAP */
  const phone = /(\+?\d[\d\s().-]{7,}\d)/.test(text) || /tel:/i.test(head)
  const postcode = /\b([A-Z]{1,2}\d[A-Z\d]?\s?\d[A-Z]{2}|\d{5}(-\d{4})?|\d{4})\b/.test(text)
  const cityOnPage = lowerText.includes(business.city.toLowerCase())
  const nameOnPage = lowerText.includes(business.name.toLowerCase())
  const found = [phone, postcode || cityOnPage, nameOnPage].filter(Boolean).length
  const napStatus: CheckStatus = found === 3 ? "pass" : found >= 1 ? "warn" : "fail"
  const nap: SiteCheck = {
    id: "nap",
    label: "Name, address, phone",
    status: napStatus,
    detail: [
      nameOnPage ? "Business name found as text." : "The business name was not found as selectable text.",
      phone ? "Phone number found as text." : "No phone number found as text.",
      postcode || cityOnPage ? "Location found as text." : "No postcode or city found as text.",
    ].join(" "),
  }

  return [jsonld, meta, faq, nap]
}

export async function auditSite(rawUrl: string, business: Business): Promise<SiteAudit> {
  let url: URL
  try {
    url = await assertFetchable(rawUrl)
  } catch (error) {
    return { url: rawUrl, fetched: false, note: error instanceof Error ? error.message : "The address could not be checked.", checks: [] }
  }

  try {
    const response = await fetch(url, {
      headers: { "user-agent": UA, accept: "text/html,application/xhtml+xml" },
      redirect: "follow",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    })
    if (!response.ok) {
      return { url: url.toString(), fetched: false, note: `The site answered with HTTP ${response.status}.`, checks: [] }
    }
    const type = response.headers.get("content-type") ?? ""
    if (!type.includes("html")) {
      return { url: url.toString(), fetched: false, note: `The address returned ${type || "an unknown content type"} rather than HTML.`, checks: [] }
    }
    const html = await readCapped(response)
    if (html.trim().length < 200) {
      return { url: url.toString(), fetched: false, note: "The page returned almost no HTML, which usually means the content is rendered in the browser only.", checks: [] }
    }
    return { url: url.toString(), fetched: true, note: `Fetched ${Math.round(html.length / 1024)} KB of HTML.`, checks: checksFor(html, business) }
  } catch (error) {
    const note = error instanceof Error && error.name === "TimeoutError" ? `The site did not respond within ${TIMEOUT_MS / 1000} seconds.` : "The fetch failed before the page could be read."
    return { url: url.toString(), fetched: false, note, checks: [] }
  }
}
