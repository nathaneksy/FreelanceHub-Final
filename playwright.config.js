import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests",
  testMatch: "*.spec.js",
  testIgnore: "*.hosted.spec.js",
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: "npm run build && npm start",
        url: "http://127.0.0.1:5180",
        reuseExistingServer: false,
        env: {
          PORT: "5180",
          HOST: "127.0.0.1",
          APP_ORIGIN: "http://127.0.0.1:5180",
          SUPABASE_URL: "",
          SUPABASE_PUBLISHABLE_KEY: "",
        },
      },
  workers: 1,
  timeout: 30000,
  use: {
    baseURL: process.env.E2E_BASE_URL || "http://127.0.0.1:5180",
    headless: true,
    actionTimeout: 10000,
    launchOptions: {
      executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined,
    },
  },
  reporter: "list",
});
