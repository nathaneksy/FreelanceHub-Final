import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("freelancer and client complete invitation, project, task, message and logout journeys", async ({
  browser,
  baseURL,
}) => {
  const freelancerContext = await browser.newContext({ baseURL });
  const clientContext = await browser.newContext({
    baseURL,
    viewport: { width: 390, height: 844 },
  });
  const freelancer = await freelancerContext.newPage();
  const client = await clientContext.newPage();
  const errors = [];
  for (const page of [freelancer, client])
    page.on("pageerror", (error) => errors.push(error.message));
  const suffix = Date.now();
  const clientEmail = `client-${suffix}@example.com`;
  const freelancerEmail = `freelancer-${suffix}@example.com`;
  const password = "LocalTestPassword!123";
  async function register(page, role, email, name) {
    await page.goto("/register");
    await page.getByLabel("Account type").selectOption(role);
    await page.getByLabel("Name", { exact: true }).fill(name);
    await page.getByLabel("Email", { exact: true }).fill(email);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page
      .getByRole("button", { name: "Create an account", exact: true })
      .click();
    await expect(page).toHaveURL(/\/projects$/);
  }
  await register(freelancer, "freelancer", freelancerEmail, "QA Freelancer");
  await freelancer.goto("/projects?view=clients");
  await freelancer.getByText("Add a client", { exact: false }).first().click();
  await freelancer.getByLabel("Client or company name").fill("QA Studio");
  await freelancer.getByLabel("Contact email").fill(clientEmail);
  await freelancer
    .getByRole("button", { name: "Add client", exact: true })
    .click();
  await expect(
    freelancer.getByRole("heading", { name: "QA Studio" }),
  ).toBeVisible();
  await freelancer.getByText("Client invitation", { exact: true }).click();
  await freelancer
    .getByRole("button", { name: "Generate a 7-day invitation" })
    .click();
  const code = await freelancer.locator("code.invite").textContent();
  expect(code).toBeTruthy();
  await register(client, "client", clientEmail, "QA Client");
  await client.goto("/projects?view=settings");
  await client.getByLabel("Invitation code").fill(code);
  await client.getByRole("button", { name: "Link my account" }).click();
  await expect(client).toHaveURL(/\/projects$/);
  await freelancer.goto("/projects?view=clients");
  await expect(
    freelancer.getByText("Account linked", { exact: true }),
  ).toBeVisible();
  await freelancer.goto("/projects?view=projects");
  await freelancer
    .getByLabel("Project name", { exact: true })
    .fill("QA Launch");
  await freelancer
    .getByLabel("Description", { exact: true })
    .fill("Submission workflow validation");
  await freelancer.getByRole("button", { name: "Save project" }).click();
  await expect(
    freelancer.getByRole("heading", { name: "QA Launch", exact: true }),
  ).toBeVisible();
  const projectUrl = freelancer.url();
  await freelancer
    .getByText("Add a task or milestone", { exact: false })
    .click();
  await freelancer
    .getByLabel("Title", { exact: true })
    .fill("Visible milestone");
  await freelancer.getByRole("button", { name: "Save work item" }).click();
  await freelancer
    .getByText("Add a task or milestone", { exact: false })
    .click();
  await freelancer
    .getByLabel("Title", { exact: true })
    .last()
    .fill("Private planning");
  await freelancer.getByLabel("Visible to client").last().uncheck();
  await freelancer
    .getByRole("button", { name: "Save work item" })
    .last()
    .click();
  await client.goto(projectUrl);
  await expect(
    client.getByText("Visible milestone", { exact: true }),
  ).toBeVisible();
  await expect(
    client.getByText("Private planning", { exact: true }),
  ).toHaveCount(0);
  await expect(
    client.getByText("Edit project details", { exact: true }),
  ).toHaveCount(0);
  await client.getByLabel("Your update").fill("Client approval from mobile");
  await client.getByRole("button", { name: "Post message" }).click();
  await freelancer.reload();
  await expect(
    freelancer.getByText("Client approval from mobile", { exact: true }),
  ).toBeVisible();
  await freelancer
    .getByRole("button", { name: "Mark complete", exact: true })
    .first()
    .click();
  await expect(
    freelancer.getByRole("button", { name: "Mark incomplete", exact: true }),
  ).toBeVisible();
  const privateItem = freelancer
    .locator(".work-item")
    .filter({ hasText: "Private planning" });
  await privateItem.getByText("Edit work item", { exact: true }).click();
  await privateItem
    .getByLabel("Title", { exact: true })
    .fill("Revised private planning");
  await privateItem.getByRole("button", { name: "Save work item" }).click();
  const revised = freelancer
    .locator(".work-item")
    .filter({ hasText: "Revised private planning" });
  await revised.getByText("Edit work item", { exact: true }).click();
  await revised.getByLabel("Permanently delete this item").check();
  await revised.getByRole("button", { name: "Delete item" }).click();
  await expect(
    freelancer.getByText("Revised private planning", { exact: true }),
  ).toHaveCount(0);
  await freelancer.reload();
  await freelancer.getByText("Edit project details", { exact: true }).click();
  await freelancer.getByLabel("Progress (%)").fill("50");
  await freelancer
    .getByRole("combobox", { name: "Status", exact: true })
    .selectOption("In review");
  await freelancer.getByRole("button", { name: "Save project" }).click();
  await expect(freelancer.locator(".project-summary")).toContainText("50%");
  await client.reload();
  await expect(client.locator(".project-summary")).toContainText("50%");
  await client.getByText("Edit message", { exact: true }).click();
  await client.getByLabel("Message content").fill("Updated client approval");
  await client.getByRole("button", { name: "Save message" }).click();
  await expect(
    client.getByText("Updated client approval", { exact: true }),
  ).toBeVisible();
  for (const page of [freelancer, client]) {
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    const audit = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    expect(
      audit.violations.map((v) => ({
        id: v.id,
        nodes: v.nodes.map((n) => n.target),
      })),
    ).toEqual([]);
  }
  const denied = await client.request.post("/projects?/mutate", {
    headers: { Origin: baseURL },
    form: {
      kind: "client",
      name: "Forged contact",
      email: "forged@example.com",
    },
  });
  expect(denied.status()).toBe(403);
  await client.screenshot({ path: ".qa/mobile-client.png", fullPage: true });
  await freelancer.screenshot({
    path: ".qa/desktop-freelancer.png",
    fullPage: true,
  });
  await client.getByLabel("Account options for QA Client").click();
  await client.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(client).toHaveURL(baseURL + "/");
  await client.goto(projectUrl);
  await expect(client).toHaveURL(baseURL + "/login");
  await client.getByLabel("Email", { exact: true }).fill(clientEmail);
  await client.getByLabel("Password", { exact: true }).fill(password);
  await client.getByRole("button", { name: "Log in", exact: true }).click();
  await expect(client).toHaveURL(baseURL + "/projects");
  expect(errors).toEqual([]);
  await freelancerContext.close();
  await clientContext.close();
});

test("client submits a proposal, selected freelancer accepts it, and client saves the style guide", async ({
  browser,
  baseURL,
}) => {
  const contexts = await Promise.all([
    browser.newContext({ baseURL }),
    browser.newContext({ baseURL }),
  ]);
  const [freelancer, client] = await Promise.all(
    contexts.map((context) => context.newPage()),
  );
  const suffix = Date.now();
  for (const [page, role, name] of [
    [freelancer, "freelancer", "Proposal Freelancer"],
    [client, "client", "Proposal Client"],
  ]) {
    await page.goto("/register");
    await page.getByLabel("Account type").selectOption(role);
    await page.getByLabel("Name", { exact: true }).fill(name);
    await page
      .getByLabel("Email", { exact: true })
      .fill(`${role}-${suffix}@example.com`);
    await page
      .getByLabel("Password", { exact: true })
      .fill("LocalTestPassword!123");
    await page
      .getByRole("button", { name: "Create an account", exact: true })
      .click();
    await expect(page).toHaveURL(/\/projects$/);
  }
  await client.goto("/projects?view=projects");
  await client
    .getByLabel("Project name", { exact: true })
    .fill("Proposal website");
  await client
    .getByLabel("Statement of purpose and goals")
    .fill("Launch a booking website");
  await client.getByLabel("Target audience").fill("Local customers");
  await client
    .locator('select[name="preferredFreelancerId"]')
    .selectOption({ label: "Proposal Freelancer" });
  await client
    .getByRole("button", { name: "Submit Proposal", exact: true })
    .click();
  await expect(
    client.getByText("Proposal website", { exact: true }),
  ).toBeVisible();
  await freelancer.goto("/workspace");
  await freelancer.getByText("Proposal website", { exact: true }).click();
  await freelancer
    .getByRole("button", { name: "Accept proposal", exact: true })
    .click();
  await expect(
    freelancer.getByText("Proposal accepted.", { exact: true }),
  ).toBeVisible();
  await client.reload();
  await client.getByText("Proposal website", { exact: true }).click();
  await client.getByText("Style guide", { exact: true }).click();
  await client.getByLabel("Branding guidelines").fill("Friendly and clear");
  await client
    .getByRole("button", { name: "Save style guide", exact: true })
    .click();
  await expect(
    client.getByText("Style guide saved.", { exact: true }),
  ).toBeVisible();
  await client.reload();
  await client.getByText("Proposal website", { exact: true }).click();
  await client.getByText("Style guide", { exact: true }).click();
  await expect(client.getByLabel("Branding guidelines")).toHaveValue(
    "Friendly and clear",
  );
  await freelancer.goto("/projects?view=projects");
  await expect(
    freelancer.getByRole("link", { name: /Proposal website/ }),
  ).toBeVisible();
  await Promise.all(contexts.map((context) => context.close()));
});
