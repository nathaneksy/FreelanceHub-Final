import { test, expect } from "@playwright/test";

for (const { name, viewport } of [
  { name: "desktop", viewport: { width: 1440, height: 900 } },
  { name: "mobile", viewport: { width: 390, height: 844 } },
]) {
  test(`signed-out visitors can use the public homepage on ${name}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await page.goto("/");
    await expect(page).toHaveURL("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "For clients" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "For developers" }),
    ).toBeVisible();

    const register = page.getByRole("link", { name: "Create an account" });
    await expect(register).toBeInViewport();
    await expect(register).toHaveAttribute("href", "/register");
    const login = page.getByRole("link", { name: "Log in", exact: true });
    const demo = page.getByRole("link", { name: "View demo" });
    await expect(login).toBeInViewport();
    await expect(demo).toBeInViewport();
    await expect(
      page.getByText("Read-only team preview", { exact: true }),
    ).toHaveCount(0);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);

    await login.click();
    await expect(page).toHaveURL("/login");
    await page.goto("/");
    await demo.click();
    await expect(page).toHaveURL("/demo");
    await expect(
      page.getByText("Read-only team preview", { exact: true }),
    ).toBeVisible();
  });
}

test("requesting a freelancer prompts for an account and keeps the draft", async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("link", { name: "Request a freelancer" }).click();
  const brief = page.getByRole("region", { name: "Request a freelancer" });
  await expect(brief.getByRole("textbox")).toHaveCount(4);
  await expect(brief.getByText("Style guide", { exact: true })).toHaveCount(0);
  await expect(brief.getByLabel("Preferred freelancer (optional)")).toHaveValue(
    "",
  );
  const purpose = brief.getByLabel("Statement of purpose and goals");
  await purpose.fill("Help customers book appointments online.");
  await brief.getByLabel("Target audience").fill("Local customers");
  await brief.getByText("Add wireframe notes or a link").click();
  const wireframes = brief.getByLabel("Wireframe notes (optional)");
  await wireframes.fill("Homepage with a booking button and service list.");
  const wireframeImages = brief.getByLabel("Wireframe images (optional)");
  await wireframeImages.setInputFiles({
    name: "homepage.png",
    mimeType: "image/png",
    buffer: Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMB/6X8V8sAAAAASUVORK5CYII=",
      "base64",
    ),
  });
  await brief.getByRole("button", { name: "Submit request" }).click();

  const prompt = brief.getByRole("region", {
    name: "Log in or create an account",
  });
  await expect(prompt.getByRole("heading")).toBeFocused();
  await expect(
    prompt.getByRole("link", { name: "Create an account" }),
  ).toHaveAttribute("href", "/register?returnTo=%2F%23freelancer-request");
  await prompt.getByRole("link", { name: "Create an account" }).click();
  await expect(page).toHaveURL("/register?returnTo=%2F%23freelancer-request");
  await page.getByRole("link", { name: "Log in" }).click();
  await expect(page).toHaveURL("/login?returnTo=%2F%23freelancer-request");
  await page.getByRole("link", { name: "Back to your request draft" }).click();
  await expect(page).toHaveURL("/#freelancer-request");
  await expect(purpose).toHaveValue("Help customers book appointments online.");
  await expect(
    brief.getByRole("button", { name: "Remove homepage.png" }),
  ).toBeVisible();

  await brief.getByRole("button", { name: "Submit request" }).click();
  await prompt.getByRole("link", { name: "Log in" }).click();
  await expect(page).toHaveURL("/login?returnTo=%2F%23freelancer-request");
  await page.goto("/");
  await expect(purpose).toHaveValue("Help customers book appointments online.");
  await expect(wireframes).toHaveValue(
    "Homepage with a booking button and service list.",
  );
  await expect(
    brief.getByRole("button", { name: "Remove homepage.png" }),
  ).toBeVisible();
  await brief.getByRole("button", { name: "Remove homepage.png" }).click();
  await expect(wireframeImages).toHaveValue("");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);

  const response = await page.request.post("/?/request", {
    headers: { Accept: "text/html", Origin: baseURL },
    form: { purpose: "Website project", audience: "Local customers" },
  });
  expect(response.status()).toBe(401);
  expect(await response.text()).toContain("Log in or create an account");
});

test("the workspace requires sign-in and the demo stays public", async ({
  page,
}) => {
  await page.goto("/workspace?role=client");
  await expect(page).toHaveURL("/login");
  await page.getByRole("link", { name: "Preview client workspace" }).click();
  await expect(page).toHaveURL("/demo?role=client");
  await expect(
    page.getByText("Read-only team preview", { exact: true }),
  ).toBeVisible();
});

test("preview is transparent, read-only, role-filtered, and responsive", async ({
  page,
  baseURL,
}) => {
  await page.goto("/demo");
  await expect(
    page.getByText("Read-only team preview", { exact: true }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Brand refresh", exact: false }).click();
  await page.getByText("Edit project details", { exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Save project" }),
  ).toBeDisabled();
  const response = await page.request.post("/demo?project=1&/mutate", {
    form: { kind: "project-edit", id: "1", name: "Injected" },
    headers: { Origin: baseURL },
  });
  expect(response.status()).toBe(503);
  expect(await response.text()).toContain(
    "Accounts and saving are unavailable",
  );
  await page.getByRole("link", { name: "Preview as client" }).click();
  await expect(page).toHaveURL("/demo?role=client");
  await page.getByRole("link", { name: "Brand refresh", exact: false }).click();
  expect(page.url()).toContain("role=client");
  await expect(
    page.getByText("Share initial concepts", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Prepare internal review notes", { exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByText("Edit project details", { exact: true }),
  ).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: "test-results/mobile-client-preview.png",
    fullPage: true,
  });
  await page.goto("/login");
  await expect(
    page.getByRole("heading", { name: "Accounts are coming next." }),
  ).toBeVisible();
  const login = await page.request.post("/login", {
    form: { email: "test@example.com", password: "NotARealAccount" },
    headers: { Origin: baseURL },
  });
  expect(login.status()).toBe(503);
});

test("registration stays unavailable until auth is connected, including forged roles", async ({
  page,
  baseURL,
}) => {
  await page.goto("/register?role=developer");
  await expect(
    page.getByRole("heading", { name: "Registration is coming next." }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Create an account" }),
  ).toHaveCount(0);
  const response = await page.request.post("/register", {
    headers: { Origin: baseURL },
    form: {
      name: "Test Client",
      email: "client@example.com",
      password: "not-a-real-password",
      role: "developer",
    },
  });
  expect(response.status()).toBe(503);
  expect(await response.text()).not.toContain("not-a-real-password");
});
