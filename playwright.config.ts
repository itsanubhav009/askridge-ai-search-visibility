import { defineConfig, devices } from "@playwright/test"

/**
 * Local: pnpm build && pnpm start --port 3950, then pnpm test:e2e
 * Production: BASE_URL=https://askridge-ai-search-visibility.vercel.app pnpm test:e2e
 */
const baseURL = process.env.BASE_URL ?? "http://localhost:3950"

export default defineConfig({
  testDir: "./tests",
  timeout: 60_000,
  expect: { timeout: 15_000 },
  fullyParallel: true,
  workers: process.env.BASE_URL ? 3 : undefined,
  reporter: [["list"]],
  use: { baseURL, trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 }, permissions: ["clipboard-read", "clipboard-write"] }, testIgnore: /mobile\.spec/ },
    { name: "mobile", use: { ...devices["Pixel 7"], viewport: { width: 390, height: 844 } }, testMatch: /mobile\.spec/ },
  ],
  webServer: process.env.BASE_URL ? undefined : { command: "pnpm start --port 3950", url: baseURL, reuseExistingServer: true, timeout: 120_000 },
})
