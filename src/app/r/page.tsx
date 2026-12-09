import type { Metadata } from "next"
import { SharedReport } from "./shared-report"

export const metadata: Metadata = {
  title: "Shared report",
  description: "An Askridge visibility report opened from a share link.",
  robots: { index: false, follow: false },
}

export default function SharedReportPage() {
  return <SharedReport />
}
