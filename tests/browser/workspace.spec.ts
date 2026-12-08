import { expect, test } from "@playwright/test";

test("demo navigation, theme, lead editing and workspace actions", async ({ page, isMobile }, testInfo) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Sales overview" })).toBeVisible();
  await expect(page.getByText("Sample metrics")).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("dashboard.png") });
  await page.getByRole("button", { name: "Switch theme" }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.reload();
  await expect(page.locator("html")).toHaveClass(/dark/);

  if (isMobile) await page.getByRole("button", { name: "Open navigation" }).click();
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("link", { name: "Leads", exact: true }).click();
  await page.getByRole("button", { name: "Add lead" }).click();
  await page.getByLabel("Customer name").fill("Browser Sample");
  await page.getByRole("button", { name: "Save lead" }).click();
  await expect(page.getByRole("button", { name: /Browser Sample/ })).toBeVisible();
  await page.getByRole("tab", { name: "Table" }).click();
  await expect(page.getByRole("table")).toContainText("Browser Sample");

  await page.getByRole("button", { name: "Search pages" }).click();
  await page.getByRole("textbox", { name: "Search workspace pages" }).fill("Live Inbox");
  await page.getByRole("dialog").getByRole("link", { name: "Live Inbox" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const thread = page.getByRole("link", { name: /Aarav Shah/ });
  if (isMobile) await thread.tap({ timeout: 15_000 });
  else await thread.click({ timeout: 15_000 });
  await expect(page.getByRole("textbox", { name: "Message composer" })).toBeVisible();
  await page.getByRole("textbox", { name: "Message composer" }).fill("Browser demo reply");
  await page.getByRole("button", { name: "Add demo reply" }).click();
  await expect(page.getByRole("log")).toContainText("Browser demo reply");

  await page.goto("/products");
  await page.getByRole("button", { name: "Add product" }).click();
  await page.getByLabel("Product name").fill("Browser Sample Product");
  await page.getByRole("button", { name: "Add variant" }).click();
  await page.getByLabel("SKU", { exact: true }).fill("DEMO SKU");
  await page.getByRole("button", { name: "Add pricing tier" }).click();
  await page.getByLabel("Minimum quantity", { exact: true }).fill("20");
  await page.getByLabel("Unit price", { exact: true }).fill("100");
  await page.getByRole("button", { name: "Save product" }).click();
  await expect(page.getByRole("heading", { name: "Browser Sample Product" })).toBeVisible();
  await expect(page.getByText("1 variant · 1 pricing tier")).toBeVisible();

  await page.goto("/followups");
  await page.getByRole("button", { name: "Schedule Follow-up", exact: true }).click();
  await page.getByLabel("Name", { exact: true }).fill("Demo sales follow-up");
  await page.getByRole("combobox", { name: "Customer", exact: true }).selectOption({ label: "Aarav Shah" });
  await page.getByLabel("Due date and time", { exact: true }).fill("2099-12-01T14:00");
  await page.getByRole("button", { name: "Save follow-up" }).click();
  await page.getByRole("button", { name: "Upcoming", exact: true }).click();
  await page.getByRole("row").filter({ hasText: "Demo sales follow-up" }).getByRole("button", { name: "Complete", exact: true }).click();
  await page.getByRole("button", { name: "Completed", exact: true }).click();
  await expect(page.getByRole("row").filter({ hasText: "Demo sales follow-up" })).toBeVisible();

  await page.goto("/training");
  await page.getByRole("tab", { name: "Conversation Examples", exact: true }).click();
  await page.getByRole("button", { name: "Add Training Example" }).click();
  await page.getByLabel("Name", { exact: true }).fill("Demo training example");
  await page.getByRole("button", { name: "Add message turn" }).click();
  await page.getByLabel("Message", { exact: true }).last().fill("Can I order hoodies?");
  await page.getByRole("button", { name: "Add message turn" }).click();
  await page.getByLabel("Message", { exact: true }).last().fill("How many hoodies do you need?");
  await page.getByRole("button", { name: "Save training example" }).click();
  await expect(page.getByRole("button", { name: "Demo training example" })).toBeVisible();
  await page.getByRole("tab", { name: "Training History", exact: true }).click();
  await expect(page.getByText(/Demo training example · Revision 1/)).toBeVisible();

  await page.goto("/ai-providers");
  await expect(page.getByText("Not Configured", { exact: true })).toHaveCount(2);
  await page.getByRole("button", { name: "Refresh models" }).first().click();
  await expect(page.getByText("Sample reasoning model")).toBeVisible();
  await page.goto("/integrations");
  await page.getByRole("button", { name: "Connect Instagram" }).click();
  await expect(page.getByRole("dialog")).toContainText("authorization is pending");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});
