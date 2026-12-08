import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/browser",
  outputDir: "test-results/demo",
  timeout: 150_000,
  expect: { timeout: 15_000 },
  workers: 1,
  use: { baseURL: "http://localhost:3000", channel: process.env.PLAYWRIGHT_CHANNEL, screenshot: "only-on-failure" },
  webServer: { command: "npm run dev", url: "http://localhost:3000/dashboard", timeout: 180_000, reuseExistingServer: !process.env.CI },
  projects: [{ name: "desktop", use: { ...devices["Desktop Chrome"] } }, { name: "mobile", use: { ...devices["iPhone 13"], defaultBrowserType: "chromium" } }],
});
