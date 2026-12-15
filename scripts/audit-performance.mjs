import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import lighthouse from "lighthouse";
import { launch } from "chrome-launcher";
import { chromium } from "@playwright/test";

mkdirSync(".qa/lighthouse", { recursive: true });
const server = spawn(process.execPath, ["build/index.js"], {
  stdio: "ignore",
  env: {
    ...process.env,
    PORT: "5182",
    HOST: "127.0.0.1",
    SUPABASE_URL: "",
    SUPABASE_PUBLISHABLE_KEY: "",
  },
  windowsHide: true,
});
let chrome;
try {
  for (let attempt = 0; attempt < 60; attempt++) {
    try {
      if ((await fetch("http://127.0.0.1:5182/api/health")).ok) break;
    } catch {}
    if (attempt === 59) throw new Error("Audit server did not start");
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  chrome = await launch({
    chromePath: process.env.CHROME_PATH || chromium.executablePath(),
    chromeFlags: ["--headless", "--no-sandbox", "--disable-gpu"],
  });
  const summary = [];
  for (const [name, path] of [
    ["homepage", "/"],
    ["login", "/login"],
    ["dashboard", "/demo"],
    ["project", "/demo?project=1"],
  ]) {
    const result = await lighthouse("http://127.0.0.1:5182" + path, {
      port: chrome.port,
      output: ["json", "html"],
      onlyCategories: ["performance", "accessibility", "best-practices", "seo"],
      logLevel: "error",
    });
    writeFileSync(`.qa/lighthouse/${name}.json`, result.report[0]);
    writeFileSync(`.qa/lighthouse/${name}.html`, result.report[1]);
    const row = {
      page: name,
      performance: Math.round(result.lhr.categories.performance.score * 100),
      accessibility: Math.round(
        result.lhr.categories.accessibility.score * 100,
      ),
      bestPractices: Math.round(
        result.lhr.categories["best-practices"].score * 100,
      ),
      seo: Math.round(result.lhr.categories.seo.score * 100),
      lcpSeconds: Number(
        (
          result.lhr.audits["largest-contentful-paint"].numericValue / 1000
        ).toFixed(2),
      ),
    };
    summary.push(row);
    console.log(JSON.stringify(row));
  }
  writeFileSync(
    ".qa/lighthouse/summary.json",
    JSON.stringify(summary, null, 2),
  );
  if (summary.some((row) => row.performance <= 90 || row.accessibility <= 90))
    process.exitCode = 1;
} finally {
  await chrome?.kill();
  server.kill();
}
