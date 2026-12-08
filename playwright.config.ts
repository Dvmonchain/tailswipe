import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests. All app API routes are mocked with recorded fixtures
 * (e2e/fixtures), so tests are deterministic and spend no CoinGecko or
 * Jupiter quota. Reuses a dev server on :3100 if one is running.
 */
const PORT = Number(process.env.E2E_PORT ?? 3100);

export default defineConfig({
  testDir: "e2e",
  testMatch: "**/*.spec.ts",
  timeout: 45_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  retries: process.env.CI ? 2 : 0,
  reporter: [["list"]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
  },
  projects: [
    // Phone at 375px (touch, mobile UA) and desktop at 1440px.
    { name: "mobile", use: { ...devices["Pixel 7"], viewport: { width: 375, height: 812 } } },
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
  ],
  webServer: {
    // SERVER_PREFETCH=off: tests mock the API in the browser, so pages must not server-render real data.
    command: `SERVER_PREFETCH=off pnpm dev --port ${PORT}`,
    url: `http://localhost:${PORT}/api/health`,
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
