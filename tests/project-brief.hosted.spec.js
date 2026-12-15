import { test, expect } from "@playwright/test";

// Uses four existing, confirmed test accounts. Never creates accounts or sends mail.
// Run only with playwright.hosted.config.js against the team's test project.
test("client brief survives sign-out, stays private, and becomes a named project after review", async ({
  browser,
  baseURL,
}) => {
  const contexts = [];
  async function session(role, javaScriptEnabled = true) {
    const context = await browser.newContext({ baseURL, javaScriptEnabled });
    contexts.push(context);
    const page = await context.newPage();
    await signIn(page, role);
    return page;
  }
  async function signIn(page, role) {
    await page.goto("/login");
    await page
      .getByLabel("Email", { exact: true })
      .fill(process.env[`E2E_${role}_EMAIL`]);
    await page
      .getByLabel("Password", { exact: true })
      .fill(process.env[`E2E_${role}_PASSWORD`]);
    await page.getByRole("button", { name: "Log in", exact: true }).click();
    await expect(page).toHaveURL(/\/projects/);
  }
  try {
    const freelancer = await session("FREELANCER");
    // Read the selected freelancer's name from their own server-rendered profile.
    await freelancer.goto("/projects?view=settings");
    const freelancerName = await freelancer
      .getByLabel("Your name")
      .inputValue();

    // No JavaScript: server validation must preserve the complete form.
    const client = await session("CLIENT", false);
    await client
      .getByRole("link", { name: "New project request", exact: true })
      .click();
    const form = client.locator("#freelancer-request");
    const title = `QA brief ${Date.now()}`;
    await form.getByLabel("Project name (required)").fill(title);
    await form
      .getByLabel("Statement of purpose and goals")
      .fill("Reduce scheduling calls");
    await form
      .getByLabel("Scope and must-have features")
      .fill("Booking form and appointment history");
    await form.getByLabel("Budget range").fill("USD 2,000–3,000");
    await form.getByLabel("Desired timeline").fill("Six weeks");
    await form.getByLabel("Target audience").fill("Returning clients");
    await form
      .getByLabel("Personas and scenarios")
      .fill("Busy parents booking an appointment");
    await form.getByLabel("Site map").fill("Home, bookings, account");
    await form.getByText("Add wireframe notes or a link").click();
    await form
      .getByLabel("Wireframe notes (optional)")
      .fill("A clear booking button");
    await form.getByLabel("Reference links").fill("javascript:alert(1)");
    await form
      .getByLabel("Preferred freelancer (optional)")
      .selectOption({ label: freelancerName });
    await form.getByRole("button", { name: "Submit Proposal" }).click();
    await expect(client.getByRole("alert")).toContainText("reference links");
    await expect(form.getByLabel("Project name (required)")).toHaveValue(title);
    await expect(form.getByLabel("Scope and must-have features")).toHaveValue(
      "Booking form and appointment history",
    );
    await expect(form.getByLabel("Budget range")).toHaveValue(
      "USD 2,000–3,000",
    );
    await expect(form.getByLabel("Desired timeline")).toHaveValue("Six weeks");
    await form
      .getByLabel("Reference links")
      .fill("https://example.com/reference");
    await form.getByLabel("Wireframe images (optional)").setInputFiles({
      name: "qa-wireframe.png",
      mimeType: "image/png",
      buffer: Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4//8/AAX+Av4N70a4AAAAAElFTkSuQmCC",
        "base64",
      ),
    });
    await form.getByRole("button", { name: "Submit Proposal" }).click();
    await expect(client.getByRole("status")).toContainText(
      "request was submitted",
    );
    await client.locator("details.account-menu > summary").click();
    await client.getByRole("button", { name: "Sign out", exact: true }).click();
    await signIn(client, "CLIENT");
    await client.goto("/workspace");
    await expect(client.getByText(title, { exact: true })).toBeVisible();
    const otherClient = await session("OTHER_CLIENT");
    await otherClient.goto("/workspace");
    await expect(otherClient.getByText(title, { exact: true })).toHaveCount(0);
    const otherFreelancer = await session("OTHER_FREELANCER");
    await otherFreelancer.goto("/workspace");
    await expect(otherFreelancer.getByText(title, { exact: true })).toHaveCount(
      0,
    );
    await freelancer.goto("/workspace");
    await expect(
      freelancer.getByText("Showing proposal summaries.", { exact: false }),
    ).toHaveCount(0);
    await freelancer.getByText(title, { exact: true }).click();
    const proposal = freelancer.getByRole("article", { name: title });
    await expect(proposal).toContainText("Client:");
    for (const text of [
      "Reduce scheduling calls",
      "Booking form and appointment history",
      "USD 2,000–3,000",
      "Six weeks",
      "https://example.com/reference",
      "Returning clients",
      "Busy parents",
      "Home, bookings, account",
      "A clear booking button",
    ])
      await expect(proposal).toContainText(text);
    await expect(proposal.locator("img")).toBeVisible();
    await expect
      .poll(() => proposal.locator("img").evaluate((img) => img.naturalWidth))
      .toBeGreaterThan(0);
    await proposal.getByRole("button", { name: "Accept proposal" }).click();
    await expect(freelancer.getByRole("status")).toHaveText(
      "Proposal accepted.",
    );
    await client.goto("/projects?view=projects");
    await expect(
      client.getByRole("link").filter({ hasText: title }),
    ).toBeVisible();
    await client.goto("/workspace");
    const saved = client.locator("details.proposal").filter({ hasText: title });
    await expect(saved.locator("summary").first()).toContainText("Accepted");
  } finally {
    await Promise.all(contexts.map((context) => context.close()));
  }
});
