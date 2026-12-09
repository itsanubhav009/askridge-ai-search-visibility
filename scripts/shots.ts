/**
 * Screenshots, walkthrough video and cover images.
 *   BASE_URL=https://askridge-ai-search-visibility.vercel.app pnpm shots
 *   pnpm shots compose   (re-compose covers from existing screenshots)
 */
import { chromium, type Browser, type Page } from "@playwright/test"
import { copyFile, mkdir, readdir, rename, rm } from "node:fs/promises"
import path from "node:path"
import { pathToFileURL } from "node:url"
import { execFileSync } from "node:child_process"

const BASE = process.env.BASE_URL ?? "http://localhost:3950"
const ROOT = process.cwd()
const OUT = path.join(ROOT, "screenshots")
const UPWORK = path.join(ROOT, "upwork")

const SAMPLE = "/report/sample-harbour-row-dental"
const STRONG = "/report/sample-kerrigan-plumbing-co"

async function go(page: Page, url: string) {
  for (let i = 1; ; i++) {
    try {
      await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60_000 })
      return
    } catch (e) {
      if (i >= 3) throw e
      await page.waitForTimeout(1500)
    }
  }
}

async function prep(page: Page, scroll = true) {
  await page.waitForLoadState("networkidle", { timeout: 60_000 }).catch(() => {})
  await page.addStyleTag({ content: "nextjs-portal{display:none!important} *{caret-color:transparent!important}" })
  await page.evaluate(() => document.fonts.ready)
  if (scroll) {
    await page.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += window.innerHeight) {
        window.scrollTo(0, y)
        await new Promise((r) => setTimeout(r, 110))
      }
      window.scrollTo(0, 0)
    })
    await page.waitForLoadState("networkidle").catch(() => {})
  }
  await page.waitForTimeout(700)
}

const shot = async (page: Page, name: string, full = false) => {
  await page.screenshot({ path: path.join(OUT, `${name}.png`), fullPage: full })
  console.log("  ✓", name)
}

const scrollTo = async (page: Page, selector: string, offset = 90) => {
  await page.locator(selector).first().evaluate((el, o) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - o), offset)
  await page.waitForTimeout(600)
}

/** Fills the check form with the example business the README and tests use. */
async function fillCheck(page: Page) {
  await go(page, `${BASE}/check`)
  await prep(page, false)
  await page.getByLabel("Business name").fill("Example Domain")
  await page.getByLabel("Town or city").fill("Leeds")
  await page.getByLabel("What it does").fill("dentist")
  await page.getByLabel("Website").fill("https://example.com")
  await page.waitForTimeout(400)
}

/**
 * The running panel is real and short-lived, so the run is slowed at the network
 * layer: the same bytes from the same route, handed over a line at a time.
 */
async function slowRun(page: Page) {
  await page.route("**/api/run", async (route) => {
    const response = await route.fetch()
    const body = await response.text()
    const lines = body.split("\n").filter(Boolean)
    // Hold back the last event so the panel stays on screen to be photographed.
    await route.fulfill({ response, body: `${lines.slice(0, -1).join("\n")}\n` })
  })
}

async function desktop(browser: Browser) {
  console.log("desktop")
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, reducedMotion: "reduce" })
  const page = await ctx.newPage()

  await go(page, `${BASE}/`)
  await prep(page)
  await shot(page, "desktop-home")
  await shot(page, "desktop-home-full", true)
  await scrollTo(page, "ol:has(li h3)", 72)
  await shot(page, "desktop-steps")

  await go(page, `${BASE}/samples`)
  await prep(page)
  await shot(page, "desktop-samples")

  await go(page, `${BASE}${SAMPLE}`)
  await prep(page)
  await shot(page, "desktop-report")
  await shot(page, "desktop-report-full", true)
  await scrollTo(page, '[data-testid="fix-list"]', 72)
  await shot(page, "desktop-report-fixes")
  await page.getByTestId("detail-toggle-q1").click()
  await scrollTo(page, '[data-testid="question-table"]', 72)
  await shot(page, "desktop-report-questions")

  await go(page, `${BASE}${STRONG}`)
  await prep(page)
  await shot(page, "desktop-report-strong")

  await go(page, `${BASE}/how-it-works`)
  await prep(page)
  await shot(page, "desktop-how-it-works")

  await fillCheck(page)
  await shot(page, "desktop-check")

  await slowRun(page)
  await page.getByTestId("run-check").click()
  await page.getByTestId("running-panel").waitFor()
  await page.waitForTimeout(1200)
  await shot(page, "desktop-running")
  await page.unroute("**/api/run")

  await fillCheck(page)
  await page.getByTestId("run-check").click()
  await page
    .getByTestId("site-only-result")
    .or(page.getByTestId("report-masthead"))
    .first()
    .waitFor({ timeout: 120_000 })
  await prep(page, false)
  await shot(page, "desktop-site-check")

  await ctx.close()
}

async function mobile(browser: Browser) {
  console.log("mobile")
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
    reducedMotion: "reduce",
    userAgent:
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
  })
  const page = await ctx.newPage()

  await go(page, `${BASE}/`)
  await prep(page, false)
  await shot(page, "mobile-home")

  await go(page, `${BASE}${SAMPLE}`)
  await prep(page, false)
  await shot(page, "mobile-report")
  await scrollTo(page, '[data-testid="fix-list"]', 16)
  await shot(page, "mobile-fixes")
  await scrollTo(page, '[data-testid="question-table"]', 16)
  await shot(page, "mobile-questions")

  await go(page, `${BASE}/check`)
  await prep(page, false)
  await shot(page, "mobile-check")

  await go(page, `${BASE}/samples`)
  await prep(page, false)
  await shot(page, "mobile-samples")

  await ctx.close()
}

async function video(browser: Browser) {
  console.log("video")
  for (const url of ["/", "/check", "/samples", SAMPLE]) await fetch(BASE + url).catch(() => {})
  const dir = path.join(OUT, "_video")
  await rm(dir, { recursive: true, force: true })
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    recordVideo: { dir, size: { width: 780, height: 1688 } },
  })
  const page = await ctx.newPage()
  const pause = (ms: number) => page.waitForTimeout(ms)

  await page.goto(`${BASE}/`, { waitUntil: "load" })
  await pause(2000)
  await page.evaluate(() => window.scrollTo({ top: 700, behavior: "smooth" }))
  await pause(1600)

  await page.goto(`${BASE}/check`, { waitUntil: "load" })
  await pause(1400)
  await page.getByLabel("Business name").tap()
  await page.getByLabel("Business name").pressSequentially("Example Domain", { delay: 40 })
  await page.getByLabel("Town or city").pressSequentially("Leeds", { delay: 40 })
  await page.getByLabel("What it does").pressSequentially("dentist", { delay: 40 })
  await page.getByLabel("Website").pressSequentially("https://example.com", { delay: 26 })
  await pause(600)
  await page.getByTestId("run-check").tap()
  await page
    .getByTestId("site-only-result")
    .or(page.getByTestId("report-masthead"))
    .first()
    .waitFor({ timeout: 120_000 })
  await pause(2600)

  await page.goto(`${BASE}${SAMPLE}`, { waitUntil: "load" })
  await pause(2200)
  await page.evaluate(() => window.scrollTo({ top: 760, behavior: "smooth" }))
  await pause(2000)
  await page.evaluate(() => document.querySelector('[data-testid="fix-list"]')?.scrollIntoView({ behavior: "smooth" }))
  await pause(2600)
  await page.evaluate(() => document.querySelector('[data-testid="question-table"]')?.scrollIntoView({ behavior: "smooth" }))
  await pause(1600)
  await page.getByTestId("detail-toggle-q1").tap()
  await pause(2400)

  await ctx.close()
  const file = (await readdir(dir)).find((f) => f.endsWith(".webm"))
  if (file) await rename(path.join(dir, file), path.join(OUT, "walkthrough.webm"))
  await rm(dir, { recursive: true, force: true })
  console.log("  ✓ walkthrough.webm")
  fitVideo(path.join(OUT, "walkthrough.webm"), 29)
  try {
    execFileSync("ffmpeg", [
      "-y", "-loglevel", "error", "-i", path.join(OUT, "walkthrough.webm"),
      "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "20", "-movflags", "+faststart",
      path.join(OUT, "walkthrough.mp4"),
    ])
    console.log("  ✓ walkthrough.mp4")
  } catch {
    console.log("  - ffmpeg not found, skipped mp4")
  }
}

function fitVideo(file: string, maxSeconds: number) {
  try {
    const duration = Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file]).toString().trim())
    console.log(`  · raw length ${duration.toFixed(1)}s`)
    if (!(duration > maxSeconds)) return
    const tmp = file.replace(/\.webm$/, ".fit.webm")
    execFileSync("ffmpeg", [
      "-y", "-loglevel", "error", "-i", file, "-filter:v", `setpts=PTS*${(maxSeconds / duration).toFixed(4)}`,
      "-an", "-c:v", "libvpx-vp9", "-b:v", "0", "-crf", "34", "-row-mt", "1", tmp,
    ])
    execFileSync("mv", [tmp, file])
    console.log(`  ✓ walkthrough sped up ${duration.toFixed(1)}s → ${maxSeconds}s`)
  } catch {
    console.log("  - ffmpeg/ffprobe not found, video length not adjusted")
  }
}

async function compose(browser: Browser) {
  console.log("compose")
  const html = pathToFileURL(path.join(ROOT, "scripts", "cover.html")).href
  const jobs: { mode: string; out: string; w: number; h: number; q?: Record<string, string> }[] = [
    { mode: "cover", out: path.join(OUT, "cover.png"), w: 1600, h: 1200 },
    { mode: "fiverr", out: path.join(OUT, "fiverr.png"), w: 1280, h: 769 },
    { mode: "og", out: path.join(ROOT, "public", "og.png"), w: 1200, h: 630 },
    { mode: "dribbble", out: path.join(OUT, "dribbble.png"), w: 1600, h: 1200 },
    {
      mode: "frame", out: path.join(UPWORK, "02-report.png"), w: 1600, h: 1200,
      q: {
        shot: "desktop-report", code: "02", title: "A score you can check by hand",
        sub: "Five weighted parts, every one of them printed with the marks it earned and the answers it came from. No black box, and no ranking promises.",
      },
    },
    {
      mode: "frame", out: path.join(UPWORK, "03-fixes.png"), w: 1600, h: 1200,
      q: {
        shot: "desktop-report-fixes", code: "03", title: "A fix list that points at evidence",
        sub: "Each item names the failed check or the question that came back empty, with the headroom it can recover — not a generic SEO checklist.",
      },
    },
    {
      mode: "frame", out: path.join(UPWORK, "04-questions.png"), w: 1600, h: 1200,
      q: {
        shot: "desktop-report-questions", code: "04", title: "Every answer, open to inspection",
        sub: "Mention, position, tone, the competitors named instead and the sources cited — per question, per model.",
      },
    },
    {
      mode: "frame", out: path.join(UPWORK, "05-running.png"), w: 1600, h: 1200,
      q: {
        shot: "desktop-running", code: "05", title: "Real progress, streamed",
        sub: "The run reports itself as it happens over NDJSON: questions written, site fetched, each model answering in turn.",
      },
    },
    {
      mode: "frame", out: path.join(UPWORK, "06-method.png"), w: 1600, h: 1200,
      q: {
        shot: "desktop-how-it-works", code: "06", title: "The method is the marketing",
        sub: "The question set, the formula, the four on-page checks and the limits of a snapshot, all published on the site.",
      },
    },
    {
      mode: "phones", out: path.join(UPWORK, "07-mobile.png"), w: 1600, h: 1200,
      q: {
        shots: "mobile-home,mobile-report,mobile-fixes", code: "07", title: "Built for a phone first",
        sub: "No horizontal scroll at 360px, 44px tap targets throughout, and the whole report readable top to bottom.",
      },
    },
  ]
  for (const job of jobs) {
    const ctx = await browser.newContext({ viewport: { width: job.w, height: job.h }, deviceScaleFactor: 1 })
    const page = await ctx.newPage()
    await page.goto(`${html}?${new URLSearchParams({ mode: job.mode, ...(job.q ?? {}) })}`)
    await page.evaluate(() => document.fonts.ready)
    await page.waitForFunction(() => [...document.images].every((i) => i.complete))
    await page.waitForTimeout(400)
    await page.screenshot({ path: job.out })
    await ctx.close()
    console.log("  ✓", path.relative(ROOT, job.out))
  }
  await copyFile(path.join(OUT, "cover.png"), path.join(UPWORK, "01-cover.png"))
}

async function main() {
  const only = process.argv[2]
  const browser = await chromium.launch()
  await mkdir(OUT, { recursive: true })
  await mkdir(UPWORK, { recursive: true })
  if (!only || only === "screens") {
    await desktop(browser)
    await mobile(browser)
  }
  if (!only || only === "video") await video(browser)
  if (!only || only === "compose") await compose(browser)
  await browser.close()
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
