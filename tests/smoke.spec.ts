import { expect, test } from "@playwright/test"

const SAMPLE = "/report/sample-harbour-row-dental"

test("landing: indexable product page, honest footer, working sample cards", async ({ page }) => {
  await page.goto("/")
  await expect(page.getByRole("heading", { level: 1 })).toContainText("asking")
  // Askridge is a product, not a sample business, so it is deliberately indexable.
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /^index/)
  await expect(page.getByText("Askridge is a Boolean Works product")).toBeVisible()
  await expect(page.getByText("No ranking guarantees. Nobody can sell you one.")).toBeVisible()
  // The sample cards sit on an inked section: their scores have to stay readable.
  const cards = page.getByRole("link", { name: /Read the report/ })
  await expect(cards).toHaveCount(3)
  await expect(cards.first()).toContainText("93")
})

test("samples: three reports, each one opening its own page", async ({ page }) => {
  await page.goto("/samples")
  const links = page.getByRole("link", { name: /Read the report/ })
  await expect(links).toHaveCount(3)
  await links.nth(1).click()
  await expect(page).toHaveURL(/\/report\/sample-/)
  await expect(page.getByTestId("report-masthead")).toBeVisible()
})

test("report: score, breakdown, site checks and competitors all line up", async ({ page }) => {
  await page.goto(SAMPLE)
  const masthead = page.getByTestId("report-masthead")
  await expect(masthead.getByRole("heading", { level: 1 })).toHaveText("Harbour Row Dental")
  await expect(masthead).toContainText("49")
  await expect(masthead).toContainText("Patchy")
  // The honesty line is not optional.
  await expect(masthead).toContainText(/AI answers change\. This is a snapshot taken on .* with Claude, ChatGPT, Gemini, Perplexity\./)
  await expect(masthead).toContainText("fictional business")

  // The five weights add up to the printed total.
  await expect(page.getByText("score = 40 × mention rate + 25 × position + 15 × model coverage + 10 × sentiment + 10 × site readiness")).toBeVisible()
  await expect(page.getByText("Mention rate", { exact: true })).toBeVisible()

  await expect(page.getByText("LocalBusiness schema — Partly")).toBeVisible()
  await expect(page.getByText("Name, address, phone — Pass")).toBeVisible()

  await expect(page.getByTestId("fix-list").getByRole("listitem")).not.toHaveCount(0)
  await expect(page.getByTestId("competitors")).toContainText("Wrenbeck Dental Care")
})

test("report: a question row opens the excerpt and the sources behind it", async ({ page }) => {
  await page.goto(SAMPLE)
  const table = page.getByTestId("question-table")
  const row = table.getByRole("listitem").filter({ hasText: "best dentists in Leeds" }).first()
  const toggle = row.getByTestId("detail-toggle-q1")
  await expect(toggle).toHaveAttribute("aria-expanded", "false")
  await toggle.click()
  await expect(toggle).toHaveAttribute("aria-expanded", "true")
  await expect(row).toContainText("Harbour Row Dental is well regarded")
  await expect(row).toContainText("sources: nhs.uk, yell.com")
})

test("report: the PDF is built from the report on the page", async ({ page }) => {
  await page.goto(SAMPLE)
  const [download] = await Promise.all([page.waitForEvent("download", { timeout: 45_000 }), page.getByTestId("download-pdf").click()])
  expect(download.suggestedFilename()).toBe("askridge-harbour-row-dental.pdf")
  const stream = await download.createReadStream()
  const chunks: Buffer[] = []
  for await (const chunk of stream) chunks.push(chunk as Buffer)
  const pdf = Buffer.concat(chunks)
  expect(pdf.length).toBeGreaterThan(5_000)
  expect(pdf.subarray(0, 5).toString()).toBe("%PDF-")
})

test("share: the link carries the report, and opening it renders the same report", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"])
  await page.goto(SAMPLE)
  await page.getByTestId("copy-share").click()
  await expect(page.getByText(/Share link copied/)).toBeVisible()
  const url = await page.evaluate(() => navigator.clipboard.readText())
  expect(url).toContain("/r#")

  await page.goto(url)
  await expect(page.getByTestId("report-masthead").getByRole("heading", { level: 1 })).toHaveText("Harbour Row Dental")
  await expect(page.getByTestId("report-masthead")).toContainText("49")
})

test("share: a broken link says so instead of showing an empty report", async ({ page }) => {
  await page.goto("/r#z.not-a-real-payload")
  await expect(page.getByRole("heading", { level: 1 })).toContainText("could not be read")
  await page.goto("/r")
  await expect(page.getByRole("heading", { level: 1 })).toContainText("needs a share link")
})

test("check: the form refuses an empty submission with per-field messages", async ({ page }) => {
  await page.goto("/check")
  await page.getByTestId("run-check").click()
  await expect(page.getByText("Enter the business name.")).toBeVisible()
  await expect(page.getByText("Enter the town or city.")).toBeVisible()
  await expect(page.getByTestId("running-panel")).toHaveCount(0)
})

test("check: demo mode says what it cannot do, then really fetches the site", async ({ page }) => {
  await page.goto("/check")
  const strip = page.getByTestId("mode-strip")
  await expect(strip).toContainText(/Demo mode|Live mode/)

  await page.getByLabel("Business name").fill("Example Domain")
  await page.getByLabel("Town or city").fill("Leeds")
  await page.getByLabel("What it does").fill("dentist")
  await page.getByLabel("Website").fill("https://example.com")
  await page.getByTestId("run-check").click()

  await expect(page.getByTestId("running-panel")).toBeVisible()
  const result = page.getByTestId("site-only-result")
  const report = page.getByTestId("report-masthead")
  await expect(result.or(report).first()).toBeVisible({ timeout: 120_000 })

  if (await result.isVisible()) {
    // No keys on this deployment: nothing is invented to fill the gap.
    await expect(result).toContainText("no answers were collected")
    await expect(result.getByRole("listitem").filter({ hasText: "best dentists in Leeds" })).toBeVisible()
  }
})

test("how it works: the formula, the question set and the env names are all published", async ({ page }) => {
  await page.goto("/how-it-works")
  await expect(page.getByText("score = 40 × mention rate + 25 × position + 15 × model coverage + 10 × sentiment + 10 × site readiness")).toBeVisible()
  await expect(page.getByText("ANTHROPIC_API_KEY")).toBeVisible()
  await expect(page.getByText("PERPLEXITY_API_KEY")).toBeVisible()
  await expect(page.getByText("No one can promise a position in an AI answer.")).toBeVisible()
})

test("unknown report ids 404 rather than streaming an empty shell", async ({ page }) => {
  const response = await page.goto("/report/not-a-report")
  expect(response?.status()).toBe(404)
  await expect(page.getByRole("heading", { level: 1 })).toContainText("That page is not here.")
})

test("api: status is honest, and a bad run body is refused", async ({ request }) => {
  const status = await request.get("/api/status")
  expect(status.ok()).toBe(true)
  const body = await status.json()
  expect(body.models).toHaveLength(4)
  expect(typeof body.live).toBe("boolean")

  const bad = await request.post("/api/run", { data: { name: "x" } })
  expect(bad.status()).toBe(400)

  const badPdf = await request.post("/api/pdf", { data: { nope: true } })
  expect(badPdf.status()).toBe(400)
})
