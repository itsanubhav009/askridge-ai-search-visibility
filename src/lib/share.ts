import type { Report } from "./types"

/**
 * A shared report travels in the URL fragment, so the payload never reaches a
 * server and there is no database to keep. Gzip where the browser has it, plain
 * base64 where it does not.
 */

function toBase64Url(bytes: Uint8Array) {
  let binary = ""
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")
}

function fromBase64Url(value: string) {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(value.length / 4) * 4, "=")
  const binary = atob(padded)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i)
  return bytes
}

async function squeeze(bytes: Uint8Array) {
  if (typeof CompressionStream === "undefined") return { bytes, gzipped: false }
  const stream = new Blob([bytes as BlobPart]).stream().pipeThrough(new CompressionStream("gzip"))
  const buffer = await new Response(stream).arrayBuffer()
  return { bytes: new Uint8Array(buffer), gzipped: true }
}

async function expand(bytes: Uint8Array) {
  const stream = new Blob([bytes as BlobPart]).stream().pipeThrough(new DecompressionStream("gzip"))
  const buffer = await new Response(stream).arrayBuffer()
  return new Uint8Array(buffer)
}

export async function encodeReport(report: Report) {
  const raw = new TextEncoder().encode(JSON.stringify(report))
  const { bytes, gzipped } = await squeeze(raw)
  return `${gzipped ? "z" : "p"}.${toBase64Url(bytes)}`
}

export async function decodeReport(value: string): Promise<unknown> {
  const [marker, payload] = value.startsWith("z.") || value.startsWith("p.") ? [value.slice(0, 1), value.slice(2)] : ["p", value]
  const bytes = fromBase64Url(payload)
  const raw = marker === "z" ? await expand(bytes) : bytes
  return JSON.parse(new TextDecoder().decode(raw))
}
