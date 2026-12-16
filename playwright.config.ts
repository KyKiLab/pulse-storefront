import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests run a production build of the storefront against the
 * WooCommerce backend in /backend (wp-env). Start it first: npm run backend:start
 */
const STORE_URL = process.env.WOOCOMMERCE_STORE_URL ?? "http://localhost:8890";
const PORT = Number(process.env.E2E_PORT ?? 3100);

export default defineConfig({
  testDir: "./tests/e2e",
  // Seeds the backend, so every run starts from the same shop.
  globalSetup: "./tests/e2e/global-setup.ts",
  // All tests share one WooCommerce site, its stock and its settings.
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["list"], ["html", { open: "never" }]] : "list",
  timeout: 60_000,
  expect: { timeout: 15_000 },
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "storefront",
      testIgnore: /(store-down|cache)\.spec\.ts/,
      use: { ...devices["Desktop Chrome"] },
    },
    {
      // Waits for the catalogue cache and stops the backend, so it runs after everything else.
      name: "cache-and-outage",
      testMatch: /(store-down|cache)\.spec\.ts/,
      dependencies: ["storefront"],
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    command: `npm run build && npm run start -- --port ${PORT}`,
    url: `http://localhost:${PORT}`,
    // SITE_URL is set as in production, so link previews do not depend on request headers.
    env: { WOOCOMMERCE_STORE_URL: STORE_URL, SITE_URL: `http://localhost:${PORT}` },
    // A running server could still hold catalogue data from before the seed.
    reuseExistingServer: false,
    timeout: 240_000,
    stdout: "ignore",
    stderr: "pipe",
  },
});
