import { test, expect } from "@playwright/test";

test("private projects and requests reject anonymous direct POSTs", async ({
  page,
  request,
  baseURL,
}) => {
  await page.goto("/projects?project=00000000-0000-4000-8000-000000000001");
  await expect(page).toHaveURL("/login");
  for (const path of [
    "/projects?/mutate",
    "/workspace?/accept",
    "/workspace?/saveStyleGuide",
  ]) {
    const response = await request.post(path, {
      maxRedirects: 0,
      headers: { Origin: baseURL, Accept: "text/html" },
      form: {
        kind: "profile",
        name: "Injected",
        requestId: "00000000-0000-4000-8000-000000000001",
      },
    });
    expect(response.status()).toBe(303);
    expect(response.headers().location).toBe("/login");
  }
});

test("private route responses prevent caching and MIME sniffing", async ({
  request,
}) => {
  const response = await request.get("/projects", { maxRedirects: 0 });
  expect(response.status()).toBe(303);
  expect(response.headers()["cache-control"]).toBe("private, no-store");
  expect(response.headers()["x-content-type-options"]).toBe("nosniff");
});
