import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests",
  testMatch: "*.spec.js",
  workers: 1,
  timeout: 30000,
  use: {
    baseURL: process.env.E2E_BASE_URL || "http://127.0.0.1:5180",
    headless: true,
    extraHTTPHeaders: { "x-forwarded-proto": "http" },
    actionTimeout: 10000,
    launchOptions: {
      executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined,
    },
  },
  reporter: "list",
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: "npm start",
        url: "http://127.0.0.1:5180/api/health",
        reuseExistingServer: false,
        env: {
          PORT: "5180",
          HOST: "127.0.0.1",
          PROTOCOL_HEADER: "x-forwarded-proto",
          SUPABASE_URL: "",
          SUPABASE_PUBLISHABLE_KEY: "",
        },
      },
});
