import { expect, test } from "@playwright/test"

const pages = ["/", "/check", "/samples", "/how-it-works", "/report/sample-harbour-row-dental"]

for (const width of [360, 390]) {
  test(`no horizontal scroll at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    for (const path of pages) {
      await page.goto(path)
      await page.waitForLoadState("networkidle")
      const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth)
      expect(scrollWidth, `${path} at ${width}px`).toBeLessThanOrEqual(width)
    }
  })
}

test("tap targets are at least 44px", async ({ page }) => {
  for (const path of pages) {
    await page.goto(path)
    await page.waitForLoadState("networkidle")
    const small = await page.evaluate(() =>
      [...document.querySelectorAll("main a, main button, header a, header button, footer a")]
        .filter((el) => {
          const rect = el.getBoundingClientRect()
          const styles = getComputedStyle(el)
          if (rect.width === 0 || styles.visibility === "hidden" || el.closest("[aria-hidden='true']")) return false
          const block = el.closest("p, li, dd")
          if (el.tagName === "A" && block && block.textContent !== el.textContent) return false
          return rect.height < 43.5 && rect.width < 43.5
        })
        .map((el) => `${el.tagName}: ${el.textContent?.trim().slice(0, 40)}`),
    )
    expect(small, path).toEqual([])
  }
})

test("report reads top to bottom on a phone", async ({ page }) => {
  await page.goto("/report/sample-kerrigan-plumbing-co")
  await expect(page.getByTestId("report-masthead")).toContainText("93")
  await expect(page.getByTestId("report-masthead")).toContainText("Strong")

  const row = page.getByTestId("question-table").getByRole("listitem").filter({ hasText: "best emergency plumbers in Brisbane" }).first()
  await row.getByTestId("detail-toggle-q1").click()
  await expect(row).toContainText("highly rated for after-hours callouts")
})

test("the check form stacks and stays usable", async ({ page }) => {
  await page.goto("/check")
  await page.getByLabel("Business name").fill("Harbour Row Dental")
  await expect(page.getByLabel("Business name")).toHaveValue("Harbour Row Dental")
  const box = await page.getByTestId("run-check").boundingBox()
  expect(box?.height ?? 0).toBeGreaterThanOrEqual(44)
})
