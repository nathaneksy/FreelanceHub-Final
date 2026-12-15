import { defineConfig } from "@playwright/test";

if (!process.env.E2E_BASE_URL)
  throw new Error("Set E2E_BASE_URL to the running Supabase-connected app.");
for (const role of [
  "CLIENT",
  "OTHER_CLIENT",
  "FREELANCER",
  "OTHER_FREELANCER",
]) {
  for (const field of ["EMAIL", "PASSWORD"]) {
    if (!process.env[`E2E_${role}_${field}`])
      throw new Error(`Set E2E_${role}_${field} for a dedicated test account.`);
  }
}

export default defineConfig({
  testDir: "./tests",
  testMatch: "*.hosted.spec.js",
  workers: 1,
  timeout: 90000,
  use: {
    baseURL: process.env.E2E_BASE_URL,
    headless: true,
    actionTimeout: 15000,
  },
  reporter: "list",
});
