import { test, expect } from "@playwright/test";

test.skip(
  !process.env.E2E_AUTH_CONFIGURED,
  "Requires configured account service",
);

test("configured registration keeps account type and reports field errors", async ({
  page,
}) => {
  await page.goto("/register");
  await expect(page.getByLabel("Account type")).toHaveValue("client");
  await page.getByLabel("Account type").selectOption("freelancer");
  await page.getByLabel("Name", { exact: true }).fill("Test Freelancer");
  await page.getByLabel("Email", { exact: true }).fill("invalid");
  await page.getByLabel("Password", { exact: true }).fill("short");
  await page.locator("form").evaluate((form) => {
    form.noValidate = true;
  });
  await page
    .getByRole("button", { name: "Create an account", exact: true })
    .click();
  await expect(page.getByRole("alert")).toHaveText(
    "Please correct the highlighted fields.",
  );
  await expect(page.getByLabel("Account type")).toHaveValue("freelancer");
  await expect(page.getByLabel("Name", { exact: true })).toHaveValue(
    "Test Freelancer",
  );
  await expect(page.locator("#email-error")).toContainText("valid email");
  await expect(page.locator("#password-error")).toContainText("8 and 1024");
  await expect(
    page.getByRole("button", { name: "Create an account", exact: true }),
  ).toBeEnabled();
});

test("configured registration rejects unsupported roles without echoing passwords", async ({
  request,
  baseURL,
}) => {
  const response = await request.post("/register", {
    headers: { Origin: baseURL },
    form: {
      name: "Test Client",
      email: "client@example.com",
      password: "not-a-real-password",
      role: "admin",
    },
  });
  expect(response.status()).toBe(400);
  const body = await response.text();
  expect(body).toContain("Choose a client or freelancer account.");
  expect(body).not.toContain("not-a-real-password");
});
