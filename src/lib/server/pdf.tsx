import "server-only"
import { Document, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer"
import { WEIGHTS, WEIGHT_LABELS, perModelMentionRate, scoreBand } from "@/lib/score"
import { SITE, snapshotLine } from "@/lib/site"
import { MODEL_LABELS, type Report, type ScoreParts } from "@/lib/types"
import { formatDate } from "@/lib/utils"

const INK = "#0A0A0A"
const PAPER = "#FFFDF5"
const SUNK = "#F2EEE1"
const YELLOW = "#FFE14D"
const BLUE = "#2D5BFF"

const s = StyleSheet.create({
  page: { backgroundColor: PAPER, color: INK, paddingTop: 34, paddingBottom: 46, paddingHorizontal: 34, fontFamily: "Helvetica", fontSize: 9.5 },
  masthead: { borderWidth: 2, borderColor: INK, marginBottom: 14 },
  mastheadTop: { backgroundColor: INK, color: PAPER, paddingVertical: 6, paddingHorizontal: 10, flexDirection: "row", justifyContent: "space-between" },
  mastheadLabel: { fontFamily: "Courier-Bold", fontSize: 8, letterSpacing: 1.4, color: PAPER },
  mastheadBody: { padding: 12, flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end" },
  businessName: { fontFamily: "Helvetica-Bold", fontSize: 19 },
  meta: { fontFamily: "Courier", fontSize: 8.5, color: "#46433C", marginTop: 3 },
  scoreNumber: { fontFamily: "Helvetica-Bold", fontSize: 40, lineHeight: 1 },
  band: { fontFamily: "Courier-Bold", fontSize: 9, letterSpacing: 1.2, textAlign: "right" },
  notice: { borderWidth: 2, borderColor: INK, backgroundColor: YELLOW, padding: 8, marginBottom: 14, fontSize: 9 },
  sectionTitle: { fontFamily: "Courier-Bold", fontSize: 8.5, letterSpacing: 1.6, marginBottom: 6, marginTop: 4 },
  block: { borderWidth: 2, borderColor: INK, marginBottom: 14 },
  row: { flexDirection: "row", borderBottomWidth: 1, borderBottomColor: INK },
  rowLast: { flexDirection: "row" },
  headRow: { flexDirection: "row", backgroundColor: SUNK, borderBottomWidth: 2, borderBottomColor: INK },
  cell: { padding: 6, fontSize: 9 },
  cellHead: { padding: 6, fontFamily: "Courier-Bold", fontSize: 7.6, letterSpacing: 0.9 },
  divider: { borderLeftWidth: 1, borderLeftColor: INK },
  fix: { borderWidth: 2, borderColor: INK, padding: 9, marginBottom: 8 },
  fixTitle: { fontFamily: "Helvetica-Bold", fontSize: 11, marginBottom: 4 },
  tagRow: { flexDirection: "row", marginBottom: 5 },
  tag: { borderWidth: 1, borderColor: INK, paddingVertical: 2, paddingHorizontal: 5, marginRight: 5, fontFamily: "Courier-Bold", fontSize: 7, letterSpacing: 0.8 },
  body: { fontSize: 9, lineHeight: 1.45, marginBottom: 3 },
  label: { fontFamily: "Courier-Bold", fontSize: 7.4, letterSpacing: 0.9, marginBottom: 2 },
  footer: { position: "absolute", bottom: 18, left: 34, right: 34, borderTopWidth: 2, borderTopColor: INK, paddingTop: 6, flexDirection: "row", justifyContent: "space-between", fontSize: 8, color: "#46433C" },
})

const STATUS_FILL: Record<string, string> = { pass: "#B9F227", warn: YELLOW, fail: "#FF5C39", unknown: SUNK }

function ReportDocument({ report }: { report: Report }) {
  const band = scoreBand(report.score.total)
  const weightKeys = Object.keys(WEIGHTS) as (keyof ScoreParts)[]
  const perModel = perModelMentionRate(report.questions, report.models)
  const modelNames = report.models.map((m) => MODEL_LABELS[m])

  return (
    <Document title={`Askridge report — ${report.business.name}`} author={SITE.studio}>
      <Page size="A4" style={s.page}>
        <View style={s.masthead}>
          <View style={s.mastheadTop}>
            <Text style={s.mastheadLabel}>ASKRIDGE · AI SEARCH VISIBILITY</Text>
            <Text style={s.mastheadLabel}>{report.mode === "demo" ? "SAMPLE REPORT" : "LIVE RUN"}</Text>
          </View>
          <View style={s.mastheadBody}>
            <View>
              <Text style={s.businessName}>{report.business.name}</Text>
              <Text style={s.meta}>
                {report.business.category} · {report.business.city}
              </Text>
              <Text style={s.meta}>{report.business.website}</Text>
            </View>
            <View>
              <Text style={s.scoreNumber}>{report.score.total}</Text>
              <Text style={s.band}>{band.label.toUpperCase()} · OF 100</Text>
            </View>
          </View>
        </View>

        <View style={s.notice}>
          <Text>{snapshotLine(formatDate(report.createdAt), modelNames.length > 0 ? modelNames : ["no models connected"])}</Text>
          {report.mode === "demo" ? (
            <Text style={{ marginTop: 4 }}>
              This is a sample report. {report.business.name} is a fictional business and the model answers are illustrative.
            </Text>
          ) : null}
        </View>

        <Text style={s.sectionTitle}>HOW THE SCORE IS MADE UP</Text>
        <View style={s.block}>
          <View style={s.headRow}>
            <Text style={[s.cellHead, { flex: 2 }]}>PART</Text>
            <Text style={[s.cellHead, s.divider, { flex: 1 }]}>WEIGHT</Text>
            <Text style={[s.cellHead, s.divider, { flex: 1 }]}>SCORED</Text>
            <Text style={[s.cellHead, s.divider, { flex: 4 }]}>WHAT IT MEASURES</Text>
          </View>
          {weightKeys.map((key, i) => (
            <View key={key} style={i === weightKeys.length - 1 ? s.rowLast : s.row}>
              <Text style={[s.cell, { flex: 2, fontFamily: "Helvetica-Bold" }]}>{WEIGHT_LABELS[key]}</Text>
              <Text style={[s.cell, s.divider, { flex: 1 }]}>{WEIGHTS[key]}</Text>
              <Text style={[s.cell, s.divider, { flex: 1, fontFamily: "Helvetica-Bold" }]}>{report.score.points[key]}</Text>
              <Text style={[s.cell, s.divider, { flex: 4 }]}>{Math.round(report.score.parts[key] * 100)}% of the available marks.</Text>
            </View>
          ))}
        </View>

        <Text style={s.sectionTitle}>BY MODEL</Text>
        <View style={s.block}>
          <View style={s.headRow}>
            <Text style={[s.cellHead, { flex: 2 }]}>MODEL</Text>
            <Text style={[s.cellHead, s.divider, { flex: 1 }]}>ASKED</Text>
            <Text style={[s.cellHead, s.divider, { flex: 1 }]}>NAMED YOU</Text>
            <Text style={[s.cellHead, s.divider, { flex: 1 }]}>RATE</Text>
            <Text style={[s.cellHead, s.divider, { flex: 1 }]}>BEST POS</Text>
          </View>
          {perModel.length === 0 ? (
            <Text style={[s.cell, { flex: 1 }]}>No models were connected for this run.</Text>
          ) : (
            perModel.map((row, i) => (
              <View key={row.modelId} style={i === perModel.length - 1 ? s.rowLast : s.row}>
                <Text style={[s.cell, { flex: 2, fontFamily: "Helvetica-Bold" }]}>{MODEL_LABELS[row.modelId]}</Text>
                <Text style={[s.cell, s.divider, { flex: 1 }]}>{row.asked}</Text>
                <Text style={[s.cell, s.divider, { flex: 1 }]}>{row.mentioned}</Text>
                <Text style={[s.cell, s.divider, { flex: 1 }]}>{row.rate}%</Text>
                <Text style={[s.cell, s.divider, { flex: 1 }]}>{row.bestPosition ?? "—"}</Text>
              </View>
            ))
          )}
        </View>

        <Text style={s.sectionTitle}>ON THE SITE</Text>
        <View style={s.block}>
          {report.site.checks.length === 0 ? (
            <Text style={[s.cell, { flex: 1 }]}>{report.site.note}</Text>
          ) : (
            report.site.checks.map((check, i) => (
              <View key={check.id} style={i === report.site.checks.length - 1 ? s.rowLast : s.row}>
                <Text style={[s.cell, { flex: 2, fontFamily: "Helvetica-Bold", backgroundColor: STATUS_FILL[check.status] }]}>{check.label}</Text>
                <Text style={[s.cell, s.divider, { flex: 5 }]}>{check.detail}</Text>
              </View>
            ))
          )}
        </View>

        <View style={s.footer} fixed>
          <Text>
            {SITE.name} · {report.business.name} · {formatDate(report.createdAt)}
          </Text>
          <Text render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`} />
        </View>
      </Page>

      <Page size="A4" style={s.page}>
        <Text style={s.sectionTitle}>FIX LIST, IN ORDER</Text>
        {report.fixes.map((fix, i) => (
          <View key={fix.id} style={s.fix} wrap={false}>
            <Text style={s.fixTitle}>
              {i + 1}. {fix.title}
            </Text>
            <View style={s.tagRow}>
              <Text style={[s.tag, { backgroundColor: fix.impact === "high" ? YELLOW : SUNK }]}>{fix.impact.toUpperCase()} IMPACT</Text>
              <Text style={s.tag}>{fix.effort.toUpperCase()}</Text>
              {fix.points > 0 ? <Text style={[s.tag, { backgroundColor: BLUE, color: PAPER, borderColor: INK }]}>UP TO {fix.points} PTS</Text> : null}
            </View>
            <Text style={s.label}>WHY</Text>
            <Text style={s.body}>{fix.why}</Text>
            <Text style={s.label}>WHAT TO DO</Text>
            <Text style={s.body}>{fix.how}</Text>
          </View>
        ))}
        <Text style={s.body}>
          Points are the headroom left in that part of the score, not a promise. Re-run the report after the work lands and compare the two.
        </Text>

        <View style={s.footer} fixed>
          <Text>Built by Boolean Works — booleanworks.com</Text>
          <Text render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`} />
        </View>
      </Page>

      <Page size="A4" style={s.page}>
        <Text style={s.sectionTitle}>EVERY QUESTION ASKED</Text>
        <View style={s.block}>
          <View style={s.headRow}>
            <Text style={[s.cellHead, { flex: 4 }]}>QUESTION</Text>
            {report.models.map((model) => (
              <Text key={model} style={[s.cellHead, s.divider, { flex: 1.1 }]}>
                {MODEL_LABELS[model].toUpperCase()}
              </Text>
            ))}
          </View>
          {report.questions.map((row, i) => (
            <View key={row.id} style={i === report.questions.length - 1 ? s.rowLast : s.row} wrap={false}>
              <Text style={[s.cell, { flex: 4 }]}>{row.question}</Text>
              {report.models.map((model) => {
                const result = row.results.find((r) => r.modelId === model)
                const text = result?.error ? "error" : result?.mentioned ? `#${result.position ?? "?"}` : "—"
                return (
                  <Text
                    key={model}
                    style={[s.cell, s.divider, { flex: 1.1, fontFamily: "Courier-Bold", backgroundColor: result?.mentioned ? "#B9F227" : "transparent" }]}
                  >
                    {text}
                  </Text>
                )
              })}
            </View>
          ))}
        </View>

        {report.competitors.length > 0 ? (
          <>
            <Text style={s.sectionTitle}>WHO TURNED UP INSTEAD</Text>
            <View style={s.block}>
              <View style={s.headRow}>
                <Text style={[s.cellHead, { flex: 4 }]}>BUSINESS</Text>
                <Text style={[s.cellHead, s.divider, { flex: 1 }]}>MENTIONS</Text>
                <Text style={[s.cellHead, s.divider, { flex: 1 }]}>SHARE</Text>
              </View>
              {report.competitors.slice(0, 10).map((competitor, i, list) => (
                <View key={competitor.name} style={i === list.length - 1 ? s.rowLast : s.row}>
                  <Text style={[s.cell, { flex: 4 }]}>{competitor.name}</Text>
                  <Text style={[s.cell, s.divider, { flex: 1 }]}>{competitor.mentions}</Text>
                  <Text style={[s.cell, s.divider, { flex: 1 }]}>{competitor.share}%</Text>
                </View>
              ))}
            </View>
          </>
        ) : null}

        <View style={s.footer} fixed>
          <Text>Built by Boolean Works — booleanworks.com</Text>
          <Text render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`} />
        </View>
      </Page>
    </Document>
  )
}

export async function renderReportPdf(report: Report) {
  return renderToBuffer(<ReportDocument report={report} />)
}
