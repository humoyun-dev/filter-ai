import { defineConfig, devices } from "@playwright/test";

process.env.NEXT_PUBLIC_AUTH_MODE = process.env.NEXT_PUBLIC_AUTH_MODE ?? "dev";
process.env.NEXT_PUBLIC_API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000";

const PORT = process.env.PORT || "3000";

export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  expect: {
    timeout: 10_000,
  },
  use: {
    baseURL: `http://localhost:${PORT}`,
    headless: true,
    viewport: { width: 1280, height: 720 },
    ignoreHTTPSErrors: true,
    video: "off",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    launchOptions: {
      args: ["--disable-features=IsolateOrigins,site-per-process", "--disable-accelerated-2d-canvas"],
    },
    extraHTTPHeaders: {
      "x-test-suite": "playwright",
    },
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    command: `npm run dev -- --hostname 0.0.0.0 --port ${PORT}`,
    port: Number(PORT),
    reuseExistingServer: true,
    stdout: "pipe",
    stderr: "pipe",
  },
});
