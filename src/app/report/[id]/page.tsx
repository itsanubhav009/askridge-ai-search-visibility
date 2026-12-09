import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { ReportView } from "@/components/report/report-view"
import { SAMPLE_IDS, sampleById } from "@/lib/samples"

/* Only the sample reports live at a URL; a live run is carried in its share link.
   Any other id falls through to notFound(). */
export function generateStaticParams() {
  return SAMPLE_IDS.map((id) => ({ id }))
}

export async function generateMetadata({ params }: PageProps<"/report/[id]">): Promise<Metadata> {
  const report = sampleById((await params).id)
  if (!report) return {}
  return {
    title: `Sample report — ${report.business.name}`,
    description: `A sample Askridge visibility report for ${report.business.name}, a fictional ${report.business.category} in ${report.business.city}. Score ${report.score.total}/100.`,
    alternates: { canonical: `/report/${report.id}` },
  }
}

export default async function ReportPage({ params }: PageProps<"/report/[id]">) {
  const report = sampleById((await params).id)
  if (!report) notFound()
  return <ReportView report={report} />
}
