import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;

export default defineConfig({
  testDir: "./e2e",
  outputDir: "./e2e/.results",
  fullyParallel: true,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "off",
    acceptDownloads: true,
    // Our CSS drops transitions under reduced motion, so axe never sees a colour mid-fade.
    reducedMotion: "reduce",
    // The service worker is tested on its own (f12-offline). Elsewhere it would only add install traffic.
    serviceWorkers: "block",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 900 } }, grepInvert: /@mobile/ },
    { name: "mobile", use: { ...devices["Pixel 7"] }, grep: /@mobile/ },
  ],
  // Tests run against the production build: `npm run e2e` builds first.
  webServer: {
    command: `npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
    // Test-only admin credentials; no MONGODB_URI, so the server keeps counts in memory.
    env: { ADMIN_PASSWORD: "e2e-admin-password", ADMIN_SECRET: "e2e-secret-e2e-secret-e2e-secret-0123" },
  },
});
