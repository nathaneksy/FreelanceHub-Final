import { defineConfig } from "@playwright/test";
process.env.E2E_AUTH_CONFIGURED = "1";
export default defineConfig({
  testDir: "./tests",
  testMatch: ["workflow.integration.js", "registration.spec.js"],
  workers: 1,
  timeout: 60000,
  use: {
    baseURL: "http://127.0.0.1:5181",
    headless: true,
    actionTimeout: 10000,
    extraHTTPHeaders: { "x-forwarded-proto": "http" },
    trace: "retain-on-failure",
  },
  reporter: "list",
  webServer: [
    {
      command: "node tests/support/supabase-fixture.mjs",
      url: "http://127.0.0.1:5190/health",
      reuseExistingServer: false,
    },
    {
      command: "npm start",
      url: "http://127.0.0.1:5181/api/health",
      reuseExistingServer: false,
      env: {
        PORT: "5181",
        HOST: "127.0.0.1",
        PROTOCOL_HEADER: "x-forwarded-proto",
        SUPABASE_URL: "http://127.0.0.1:5190",
        SUPABASE_PUBLISHABLE_KEY: "local-test-publishable-key",
      },
    },
  ],
});
