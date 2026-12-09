import type { MetadataRoute } from "next"
import { SAMPLE_IDS } from "@/lib/samples"
import { SITE } from "@/lib/site"

export default function sitemap(): MetadataRoute.Sitemap {
  const pages = ["", "/check", "/samples", "/how-it-works"]
  return [
    ...pages.map((path) => ({ url: `${SITE.url}${path}`, changeFrequency: "monthly" as const, priority: path === "" ? 1 : 0.7 })),
    ...SAMPLE_IDS.map((id) => ({ url: `${SITE.url}/report/${id}`, changeFrequency: "monthly" as const, priority: 0.5 })),
  ]
}
